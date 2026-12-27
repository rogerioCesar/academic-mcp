import type { TraceMessage, CallTrace } from '../types/agent.js';
import type { ExperimentMetrics } from '../types/metrics.types.js';
import { isRecord } from './contracts.js';

export type Call = Pick<CallTrace, 'name' | 'arguments'> & Partial<CallTrace>;
function decode(payload: unknown): unknown {
  if (!isRecord(payload) || payload.isError) return;
  if (isRecord(payload.structuredContent)) return payload.structuredContent;
  if (!Array.isArray(payload.content) || payload.content.length !== 1) return;
  const [part] = payload.content;
  if (part?.type !== 'text') return;
  try {
    return JSON.parse(part.text);
  } catch {
    return;
  }
}

export function evidence(
  calls: Call[],
  metrics: ExperimentMetrics,
  history: TraceMessage[],
) {
  const attempts = metrics.tools.executions;
  const byId = new Map(attempts.map((e) => [e.id, e]));
  const replies = history.flatMap((m, i) => (m.role === 'tool' ? [i] : []));
  const byCall = new Map(replies.map((i) => [history[i].callId, i]));
  const turnById = new Map(
    history.flatMap((m, i) =>
      m.role === 'assistant'
        ? (m.callIds ?? []).map((id) => [id, i] as const)
        : [],
    ),
  );
  const turns = history.flatMap((m, i) =>
    m.role === 'assistant' ? (m.tool_calls ?? []).map(() => i) : [],
  );
  return calls.map((call, index) => {
    const execution = call.id ? byId.get(call.id) : attempts[index];
    const reply = call.id ? byCall.get(call.id) : replies[index];
    const message = reply === undefined ? undefined : history[reply];
    let payload: unknown = call.result;
    if (message && message.tool_name === call.name) {
      try {
        payload = JSON.parse(message.content);
      } catch {
        payload = undefined;
      }
    } else if (message) payload = undefined;
    const success = Boolean(
      execution?.success &&
      execution.toolName === call.name &&
      (!call.status || call.status === 'succeeded') &&
      !call.writeOutcomeUnknown &&
      !(isRecord(payload) && payload.isError),
    );
    return {
      call,
      index,
      turn: call.id && turnById.size ? turnById.get(call.id) : turns[index],
      reply,
      success,
      output: success ? decode(payload) : undefined,
    };
  });
}
export type Evidence = ReturnType<typeof evidence>[number];

export function precedes(source: Evidence, target: Evidence) {
  if (!source.success || source.index >= target.index) return false;
  const { round } = source.call;
  if (round !== undefined && target.call.round !== undefined) {
    if (round >= target.call.round) return false;
  }
  return (
    source.reply !== undefined &&
    source.turn !== undefined &&
    target.turn !== undefined &&
    source.turn < source.reply &&
    source.reply < target.turn
  );
}
