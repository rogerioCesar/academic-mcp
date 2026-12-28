import type { Rejection } from '../types/agent.js';
import type { ChatResponse, ToolCall } from 'ollama';
import { z } from 'zod';

const request = z.object({
  function: z.object({
    name: z.string().regex(/\S/),
    arguments: z.record(z.string(), z.unknown()),
  }),
});

// The Ollama SDK types describe expected responses, not runtime guarantees.
// Keep traceable requests even if a sibling makes the whole batch unsafe.
export function inspectResponse(response: ChatResponse) {
  const message = response?.message;
  const raw = message?.tool_calls;
  const calls: ToolCall[] = Array.isArray(raw)
    ? raw.filter((call) => request.safeParse(call).success)
    : [];
  const invalid =
    message?.role !== 'assistant' ||
    typeof message.content !== 'string' ||
    (raw !== undefined &&
      (!Array.isArray(raw) || calls.length !== raw.length)) ||
    (!calls.length && !message.content.trim());
  let rejection: { reason: Rejection; message: string } | undefined;
  if (response?.done_reason === 'length') {
    rejection = {
      reason: 'model_length_limit',
      message: 'Ollama reached its generation limit',
    };
  } else if (invalid) {
    rejection = {
      reason: 'model_invalid',
      message: 'Invalid Ollama message or tool request',
    };
  } else if (response.done !== true || response.done_reason !== 'stop') {
    rejection = {
      reason: 'model_incomplete',
      message: 'Ollama did not confirm normal completion',
    };
  }
  return { calls, rejection } as const;
}
