import { inspectResponse } from './model-response.js';
import { Tool } from '@modelcontextprotocol/client';
import { ChatResponse, Message, Ollama, Tool as OllamaTool } from 'ollama';
import { Agent, fetch as undiciFetch } from 'undici';
import { McpClient } from './mcp.client.js';
import { aggregate, inference, type Inference } from '../benchmark/metrics.js';
import { generation } from '../benchmark/plan.js';
import { agentPolicy } from '../config/agent-policy.js';
import type { CallTrace, StopReason, TraceMessage } from '../types/agent.js';
import { Deadline } from './deadline.js';
import {
  executeBatch,
  recordOutcome,
  summarize,
  traceRequests,
} from './tool-trace.js';

export class OllamaClient {
  private readonly dispatcher: Agent;

  constructor(
    private readonly model: string,
    private readonly mcpClient: McpClient,
    private readonly host: string,
    readonly settings = generation(),
    private readonly systemMessage: string | null = null,
  ) {
    const timeoutMs = Number(process.env.OLLAMA_TIMEOUT_MS ?? 30 * 60 * 1000);

    this.dispatcher = new Agent({
      headersTimeout: timeoutMs,
      bodyTimeout: timeoutMs,
    });
  }

  private modelClient(signal: AbortSignal) {
    return new Ollama({
      host: this.host,
      fetch: (async (input: unknown, init: unknown) =>
        undiciFetch(input as Parameters<typeof undiciFetch>[0], {
          ...(init as Parameters<typeof undiciFetch>[1]),
          dispatcher: this.dispatcher,
          signal,
        })) as unknown as typeof fetch,
    });
  }

  async chat(messages: string | string[], tools: Tool[], maxRounds?: number) {
    const ollamaTools = tools.map((tool): OllamaTool => ({
      type: 'function',
      function: {
        name: tool.name,
        description: tool.description,
        parameters: tool.inputSchema as unknown as NonNullable<
          OllamaTool['function']['parameters']
        >,
      },
    }));

    const policy = agentPolicy(maxRounds);
    const availableTools = new Map(tools.map((tool) => [tool.name, tool]));
    const history: TraceMessage[] = this.toMessages(messages);
    if (this.systemMessage)
      history.unshift({ role: 'system', content: this.systemMessage });
    const toolCalls: CallTrace[] = [];
    let rejectedResponse: unknown;
    let executionError: string | undefined;
    let stopReason: StopReason = 'round_limit';
    let rounds = 0;
    const inferences: Inference[] = [];
    let wallMs = 0;
    const start = performance.now();
    const deadline = new Deadline(policy.timeoutMs);
    try {
      const ollama = this.modelClient(deadline.signal);
      while (rounds < policy.maxRounds) {
        deadline.check();
        rounds++;
        // Keep local trace identifiers out of the model input.
        const input = history.map(
          ({ round, callId, callIds, ...message }) => message,
        );
        const request = {
          model: this.model,
          messages: input,
          tools: ollamaTools,
          stream: false as const,
          ...this.settings,
        };
        let response: ChatResponse;
        const started = performance.now();
        try {
          response = await deadline.run(() => ollama.chat(request));
        } catch (error) {
          const timedOut =
            deadline.signal.aborted ||
            (error instanceof Error &&
              (error.name === 'TimeoutError' ||
                /timeout/i.test(String(error.cause))));
          inferences.push(
            inference(
              rounds,
              performance.now() - started,
              timedOut ? 'timeout' : 'error',
            ),
          );
          throw error;
        }
        const latencyMs = performance.now() - started;
        const { calls, rejection } = inspectResponse(response);
        inferences.push(
          inference(
            rounds,
            latencyMs,
            rejection ? 'invalid' : 'success',
            response,
          ),
        );
        const batch = traceRequests(calls, rounds);
        const prior = toolCalls.length;
        toolCalls.push(...batch);
        const callIds = batch.map((c) => c.id);
        if (rejection) {
          rejectedResponse = response;
          stopReason = rejection.reason;
          executionError = rejection.message;
          if (batch.length)
            history.push({
              role: 'assistant',
              content: '',
              tool_calls: calls,
              round: rounds,
              callIds,
            });
          for (const call of batch) {
            call.status = 'blocked';
            call.error = { reason: stopReason, message: executionError };
            recordOutcome(history, call);
          }
          break;
        }
        history.push({ ...response.message, round: rounds, callIds });
        if (!batch.length) {
          stopReason = 'final_response';
          break;
        }

        const stop = await executeBatch(
          batch,
          prior,
          availableTools,
          this.mcpClient,
          history,
          policy,
          deadline,
        );
        if (stop) {
          stopReason = stop.reason;
          executionError = stop.message;
          break;
        }
      }
    } catch (error) {
      stopReason =
        deadline.signal.aborted || inferences.at(-1)?.status === 'timeout'
          ? 'timeout'
          : 'model_error';
      executionError = error instanceof Error ? error.message : String(error);
    } finally {
      wallMs = performance.now() - start;
      deadline.close();
    }
    const loopCompleted = stopReason === 'final_response';
    return {
      history,
      toolCalls,
      metrics: aggregate(inferences, summarize(toolCalls), wallMs),
      rejectedResponse,
      executionError,
      stopReason,
      rounds,
      policy,
      loopCompleted,
      completed: loopCompleted, // Legacy reports used this for normal loop termination.
    };
  }

  private toMessages(messages: string | string[]): Message[] {
    return Array.isArray(messages)
      ? messages.map((message) => ({
          role: 'user',
          content: message,
        }))
      : [{ role: 'user', content: messages }];
  }
}
