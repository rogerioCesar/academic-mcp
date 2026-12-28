import { z } from 'zod';
import type { Tool } from '@modelcontextprotocol/client';
import type { ToolCall } from 'ollama';
import type { CallTrace, StopReason, TraceMessage } from '../types/agent.js';
import type { ToolsMetrics } from '../types/metrics.types.js';
import type { AgentPolicy } from '../config/agent-policy.js';
import type { McpClient } from './mcp.client.js';
import type { Deadline } from './deadline.js';

export function traceRequests(
  requests: ToolCall[],
  round: number,
): CallTrace[] {
  return requests.map(({ function: fn }) => ({
    id: crypto.randomUUID(),
    round,
    name: fn.name,
    arguments: fn.arguments ?? {},
    status: 'not_attempted',
  }));
}

export function summarize(calls: CallTrace[]): ToolsMetrics {
  const executions = calls
    .filter((c) => c.status === 'succeeded' || c.status === 'failed')
    .map((c) => ({
      id: c.id,
      round: c.round,
      arguments: c.arguments,
      toolName: c.name,
      durationMs: c.durationMs!,
      success: c.status === 'succeeded',
      error: c.error,
      writeOutcomeUnknown: c.writeOutcomeUnknown,
    }));
  const count = (status: CallTrace['status']) =>
    calls.filter((c) => c.status === status).length;
  return {
    callsRequested: calls.length,
    callsAttempted: executions.length,
    callsSucceeded: count('succeeded'),
    callsFailed: count('failed'),
    callsBlocked: count('blocked'),
    callsNotAttempted: count('not_attempted'),
    executions,
  };
}

const schemas = new WeakMap<Tool, z.ZodType>();

function checkWrite(tool: Tool, call: CallTrace): CallTrace['error'] {
  if (tool.annotations?.readOnlyHint === true) return;
  try {
    let schema = schemas.get(tool);
    if (!schema) {
      schema = z.fromJSONSchema(
        tool.inputSchema as z.core.JSONSchema.JSONSchema,
      );
      schemas.set(tool, schema);
    }
    // Validate without forwarding parsed data, defaults or coercions.
    const result = schema.safeParse(call.arguments);
    if (!result.success)
      return {
        reason: 'invalid_arguments',
        message: result.error.issues
          .map((i) => i.path.join('.') + ': ' + i.message)
          .join(', '),
      };
  } catch {
    return {
      reason: 'invalid_schema',
      message: 'Cannot validate MCP input schema',
    };
  }
}

async function attempt(
  call: CallTrace,
  tool: Tool,
  client: McpClient,
  deadline: Deadline,
) {
  const rejection = checkWrite(tool, call);
  if (rejection) {
    call.status = 'blocked';
    call.error = rejection;
    return;
  }
  let dispatched = false;
  const start = performance.now();
  try {
    const result = await deadline.run(() => {
      dispatched = true;
      return client.callTool(call.name, call.arguments, deadline.signal);
    });
    call.durationMs = performance.now() - start;
    call.result = result;
    if (
      !Array.isArray(result.content) ||
      (result.isError !== undefined && typeof result.isError !== 'boolean')
    )
      throw new Error('Invalid MCP tool response');
    if (result.isError) {
      call.error = {
        reason: 'mcp_error',
        message:
          result.content
            .map((item) => (item.type === 'text' ? item.text : ''))
            .filter(Boolean)
            .join('\n') || 'MCP tool returned an error',
      };
    }
  } catch (error) {
    if (!dispatched) {
      call.error = {
        reason: 'timeout',
        message: 'Agent time limit exceeded before dispatch',
      };
      return;
    }
    call.durationMs ??= performance.now() - start;
    call.error = {
      reason: deadline.signal.aborted ? 'timeout' : 'transport_error',
      message: error instanceof Error ? error.message : String(error),
    };
  }
  call.status = call.error ? 'failed' : 'succeeded';
  // Aborting a request cannot roll back a write that reached the server.
  if (call.error && tool.annotations?.readOnlyHint !== true)
    call.writeOutcomeUnknown = true;
}

function failureReason(
  call: CallTrace,
  policy: AgentPolicy,
): StopReason | undefined {
  if (call.error?.reason === 'timeout') return 'timeout';
  if (call.writeOutcomeUnknown) return 'write_outcome_unknown';
  if (call.error?.reason === 'invalid_schema') return 'invalid_schema';
  if (policy.errorPolicy === 'recover') return;
  if (call.error?.reason === 'invalid_arguments') return 'invalid_arguments';
  return call.status === 'blocked' ? 'unknown_tool' : 'tool_error';
}

export async function executeBatch(
  batch: CallTrace[],
  alreadyRequested: number,
  tools: Map<string, Tool>,
  client: McpClient,
  history: TraceMessage[],
  policy: AgentPolicy,
  deadline: Deadline,
) {
  let interrupted = false;
  let stop: { reason: StopReason; message: string } | undefined;
  for (const [index, call] of batch.entries()) {
    const tool = tools.get(call.name);
    if (interrupted) {
      call.error = {
        reason: 'batch_interrupted',
        message: 'Not attempted after an earlier error in this round',
      };
    } else if (alreadyRequested + index >= policy.maxCalls) {
      call.status = 'blocked';
      call.error = {
        reason: 'call_limit',
        message: 'Tool call limit exceeded',
      };
      stop = { reason: 'call_limit', message: call.error.message };
    } else {
      if (deadline.expired) {
        call.error = {
          reason: 'timeout',
          message: 'Agent time limit exceeded before dispatch',
        };
      } else if (!tool) {
        call.status = 'blocked';
        call.error = {
          reason: 'unknown_tool',
          message: `Tool "${call.name}" is not available.`,
        };
      } else {
        await attempt(call, tool, client, deadline);
      }
      if (call.error) {
        // Even in recovery mode, let the model reconsider the rest of the batch.
        interrupted = true;
        const reason = failureReason(call, policy);
        if (reason) stop = { reason, message: call.error.message };
      }
    }
    recordOutcome(history, call);
  }
  return stop;
}

export function recordOutcome(history: TraceMessage[], call: CallTrace) {
  history.push({
    role: 'tool',
    tool_name: call.name,
    callId: call.id,
    round: call.round,
    content: JSON.stringify(
      call.result ?? { isError: true, status: call.status, error: call.error },
    ),
  });
}
