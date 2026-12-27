import { Tool } from '@modelcontextprotocol/client';
import { ChatResponse, Message, Ollama, Tool as OllamaTool } from 'ollama';
import { Agent, fetch as undiciFetch } from 'undici';
import { McpClient } from './mcp.client.js';
import { ExperimentMetrics } from '../types/metrics.types.js';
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
    const toolCalls: CallTrace[] = [];
    let executionError: string | undefined;
    let stopReason: StopReason = 'round_limit';
    let rounds = 0;
    const metrics: ExperimentMetrics = {
      latency: {
        averageToolLatencyMs: 0,
        totalDurationMs: 0,
        averageModelLatencyMs: 0,
        totalToolExecutionMs: 0,
      },
      tokens: {
        initialPromptTokens: 0,
        totalInputTokens: 0,
        totalOutputTokens: 0,
        totalTokens: 0,
      },
      model: {
        modelRequests: 0,
        totalGenerationMs: 0,
        totalPromptEvalDurationMs: 0,
        totalLoadDurationMs: 0,
        tokensPerSecond: 0,
        totalDurationMs: 0,
      },
      tools: summarize([]),
    };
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
        const response = await deadline.run(() =>
          ollama.chat({
            model: this.model,
            messages: input,
            tools: ollamaTools,
            stream: false,
            think: false,
            options: { temperature: 0, num_ctx: 16384 },
          }),
        );

        if (rounds === 1)
          metrics.tokens.initialPromptTokens = response.prompt_eval_count ?? 0;
        this.accumulateMetrics(response, metrics);
        const batch = traceRequests(response.message.tool_calls ?? [], rounds);
        history.push({
          ...response.message,
          round: rounds,
          callIds: batch.map((c) => c.id),
        });
        const prior = toolCalls.length;
        toolCalls.push(...batch);
        // Never dispatch potentially incomplete arguments from a truncated turn.
        if (response.done_reason === 'length') {
          stopReason = 'model_length_limit';
          executionError = 'Ollama reached its generation limit';
          for (const call of batch) {
            call.status = 'blocked';
            call.error = { reason: stopReason, message: executionError };
            recordOutcome(history, call);
          }
          break;
        }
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
      stopReason = deadline.signal.aborted ? 'timeout' : 'model_error';
      executionError = error instanceof Error ? error.message : String(error);
    } finally {
      deadline.close();
      metrics.latency.totalDurationMs = performance.now() - start;
    }
    metrics.tools = summarize(toolCalls);
    metrics.latency.totalToolExecutionMs = metrics.tools.executions.reduce(
      (sum, c) => sum + c.durationMs,
      0,
    );
    metrics.tokens.totalTokens =
      metrics.tokens.totalInputTokens + metrics.tokens.totalOutputTokens;
    const loopCompleted = stopReason === 'final_response';
    return {
      history,
      toolCalls,
      metrics: this.formatMetrics(metrics),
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

  private accumulateMetrics(
    response: ChatResponse,
    metrics: ExperimentMetrics,
  ) {
    metrics.model.modelRequests++;

    metrics.tokens.totalInputTokens += response.prompt_eval_count ?? 0;
    metrics.tokens.totalOutputTokens += response.eval_count ?? 0;

    metrics.model.totalPromptEvalDurationMs +=
      (response.prompt_eval_duration ?? 0) / 1_000_000;

    metrics.model.totalGenerationMs +=
      (response.eval_duration ?? 0) / 1_000_000;

    metrics.model.totalLoadDurationMs +=
      (response.load_duration ?? 0) / 1_000_000;

    metrics.model.totalDurationMs += (response.total_duration ?? 0) / 1_000_000;
  }

  private formatMetrics(metrics: ExperimentMetrics): ExperimentMetrics {
    const round = (num: number) => Number(num.toFixed(2));

    const tokensPerSecond =
      metrics.model.totalGenerationMs > 0
        ? metrics.tokens.totalOutputTokens /
          (metrics.model.totalGenerationMs / 1000)
        : 0;

    const executions = metrics.tools.executions;

    const averageToolLatencyMs =
      executions.length > 0
        ? metrics.latency.totalToolExecutionMs / executions.length
        : 0;
    const averageModelLatencyMs =
      metrics.model.modelRequests > 0
        ? metrics.model.totalDurationMs / metrics.model.modelRequests
        : 0;

    return {
      latency: {
        totalDurationMs: round(metrics.latency.totalDurationMs),
        averageModelLatencyMs: round(averageModelLatencyMs),
        averageToolLatencyMs: round(averageToolLatencyMs),
        totalToolExecutionMs: round(metrics.latency.totalToolExecutionMs),
      },

      tokens: metrics.tokens,

      model: {
        modelRequests: metrics.model.modelRequests,
        totalGenerationMs: round(metrics.model.totalGenerationMs),
        totalPromptEvalDurationMs: round(
          metrics.model.totalPromptEvalDurationMs,
        ),
        totalLoadDurationMs: round(metrics.model.totalLoadDurationMs),
        totalDurationMs: round(metrics.model.totalDurationMs),
        tokensPerSecond: round(tokensPerSecond),
      },

      tools: metrics.tools,
    };
  }
}
