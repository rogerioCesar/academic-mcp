import { hash } from '../benchmark/catalog.js';
import type { Raw } from '../benchmark/effects.js';
import { summarize } from '../clients/tool-trace.js';
import { recovery } from './recovery.js';

export const supplementaryVersion = 'supplementary-v1';

function invalidRepetitions(calls: Raw['toolCalls']) {
  const seen = new Set<string>();
  let previous: string | undefined;
  let invalidArgumentRequests = 0,
    consecutiveInvalidRepeats = 0;
  for (const c of calls) {
    if (
      c.status !== 'blocked' ||
      c.error?.reason !== 'invalid_arguments' ||
      c.writeOutcomeUnknown
    ) {
      previous = undefined;
      continue;
    }
    const key = hash([c.name, c.arguments]);
    invalidArgumentRequests++;
    if (previous === key) consecutiveInvalidRepeats++;
    seen.add(key);
    previous = key;
  }
  return {
    invalidArgumentRequests,
    distinctInvalidCombinations: seen.size,
    repeatedInvalidRequests: invalidArgumentRequests - seen.size,
    consecutiveInvalidRepeats,
  };
}

export function supplementary(raw: Raw) {
  const calls = raw.toolCalls;
  const tools = raw.metrics.tools;
  const counts = [
    'callsRequested',
    'callsAttempted',
    'callsSucceeded',
    'callsFailed',
    'callsBlocked',
    'callsNotAttempted',
  ] as const;
  const observed = Array.isArray(calls) ? summarize(calls) : null;
  const consistent =
    observed !== null &&
    counts.every((k) => tools[k] === observed[k]) &&
    tools.callsRequested ===
      tools.callsAttempted + tools.callsBlocked + tools.callsNotAttempted &&
    tools.callsAttempted === tools.callsSucceeded + tools.callsFailed;
  const rate = (n: number, d: number) => (consistent && d > 0 ? n / d : null);
  const complete =
    consistent &&
    calls.every(
      (c) =>
        c.name && c.arguments && (c.status !== 'blocked' || c.error?.reason),
    );
  return {
    version: supplementaryVersion,
    countersConsistent:
      observed && counts.every((k) => Number.isSafeInteger(tools[k]))
        ? consistent
        : null,
    dispatch: {
      blockedRequestRate: rate(tools.callsBlocked, tools.callsRequested),
      dispatchedRequestRate: rate(tools.callsAttempted, tools.callsRequested),
      successfulRequestRate: rate(tools.callsSucceeded, tools.callsRequested),
      attemptedExecutionSuccessRate: rate(
        tools.callsSucceeded,
        tools.callsAttempted,
      ),
    },
    invalidRepetitions: complete ? invalidRepetitions(calls) : null,
    recovery: complete ? recovery(raw) : null,
  };
}
