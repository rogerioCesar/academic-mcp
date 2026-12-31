import type { Raw } from '../benchmark/effects.js';
import type { CallTrace } from '../types/agent.js';
import { hash } from '../benchmark/catalog.js';
import { evidence } from './evidence.js';

type Episode = {
  origin: CallTrace;
  outcome: 'recovered' | 'unrecovered' | 'indeterminate';
  corrected: boolean;
  requests: string[];
};

function eligible(c: CallTrace) {
  if (c.writeOutcomeUnknown) return false;
  const reason = c.error?.reason;
  return (
    (c.status === 'blocked' &&
      (reason === 'invalid_arguments' || reason === 'unknown_tool')) ||
    (c.status === 'failed' &&
      (reason === 'mcp_error' || reason === 'transport_error'))
  );
}

// Only use an explicit top-level validation path. Never infer identity
// from the scenario, expected tools, or the outcome of a later call.
const identifier = /^(id|target)$|Id$|_id$/u;
function linked(origin: CallTrace, c: CallTrace) {
  if (hash(origin.arguments) === hash(c.arguments)) return true;
  if (origin.error?.reason !== 'invalid_arguments') return false;
  const field = origin.error.message?.match(/^([a-zA-Z_]\w*):/u)?.[1];
  if (!field || identifier.test(field)) return false;
  const stable = (call: CallTrace) =>
    Object.fromEntries(
      Object.entries(call.arguments).filter(([k]) => k !== field),
    );
  const anchor = stable(origin);
  return (
    Object.entries(anchor).some(
      ([k, v]) =>
        identifier.test(k) &&
        ((typeof v === 'string' && v.trim()) || typeof v === 'number'),
    ) && hash(anchor) === hash(stable(c))
  );
}

function sum(values: (number | null | undefined)[]) {
  return values.every(
    (v) => typeof v === 'number' && Number.isFinite(v) && v >= 0,
  )
    ? values.reduce<number>((s, v) => s + v!, 0)
    : null;
}

export function recovery(raw: Raw) {
  const { toolCalls: calls, metrics, history, policy } = raw;
  const steps = metrics.inferences;
  if (
    !['recover', 'fail-fast'].includes(policy?.errorPolicy) ||
    !Array.isArray(steps) ||
    !Array.isArray(history) ||
    !Array.isArray(metrics.tools.executions) ||
    !raw.stopReason ||
    steps.length !== raw.rounds ||
    steps.some((s, i) => s.round !== i + 1) ||
    new Set(calls.map((c) => c.id)).size !== calls.length ||
    calls.some(
      (c, i) =>
        !c.id ||
        !Number.isInteger(c.round) ||
        c.round < 1 ||
        c.round > steps.length ||
        c.round < (calls[i - 1]?.round ?? 1),
    )
  )
    return null;
  if (
    steps.some(
      (s) =>
        s.status === 'success' &&
        !history.some((m) => m.role === 'assistant' && m.round === s.round),
    )
  )
    return null;
  const attempts = metrics.tools.executions;
  const dispatched = calls.filter(
    (c) => c.status === 'succeeded' || c.status === 'failed',
  );
  if (
    attempts.length !== dispatched.length ||
    dispatched.some(
      (c, i) =>
        attempts[i].id !== c.id ||
        attempts[i].toolName !== c.name ||
        attempts[i].round !== c.round ||
        attempts[i].success !== (c.status === 'succeeded'),
    )
  )
    return null;
  const trace = evidence(calls, metrics, history);
  const episodes: Episode[] = [];
  const open = new Map<string, Episode>();
  const associated = new Set<string>();
  const rounds = new Set<number>();
  for (const { index, success, reply, turn } of trace) {
    const call = calls[index];
    if (call.status === 'not_attempted') continue;
    if (
      turn === undefined ||
      reply === undefined ||
      turn >= reply ||
      history[turn].round !== call.round ||
      history[reply].round !== call.round ||
      history[reply].tool_name !== call.name ||
      success !== (call.status === 'succeeded')
    )
      return null;
    if (call.status === 'failed' && !call.error?.reason) return null;
    if (call.status === 'succeeded') {
      try {
        const payload = JSON.parse(history[reply].content);
        if (!Array.isArray(payload?.content) || payload.isError) return null;
      } catch {
        return null;
      }
    }
    if (eligible(call)) {
      try {
        const feedback = JSON.parse(history[reply].content);
        if (
          !feedback?.isError ||
          (call.status === 'blocked' &&
            feedback.error?.reason !== call.error?.reason)
        )
          return null;
      } catch {
        return null;
      }
      const next = history.findIndex(
        (m) => m.role === 'assistant' && m.round === call.round + 1,
      );
      if (steps[call.round]?.status === 'success' && next <= reply) return null;
    }
    if (policy.errorPolicy !== 'recover') continue;
    // A terminal local block (e.g. call budget) is not a validation retry.
    if (call.status === 'blocked' && !eligible(call)) continue;
    const prior = open.get(call.name);
    if (prior && prior.origin.round < call.round) {
      const peers = calls.filter(
        (c) =>
          c.round === call.round &&
          c.name === call.name &&
          c.status !== 'not_attempted',
      );
      if (peers.length > 1 || !linked(prior.origin, call)) {
        prior.outcome = 'indeterminate';
        open.delete(call.name);
      } else {
        associated.add(call.id);
        rounds.add(call.round);
        prior.requests.push(call.id);
        if (
          prior.origin.error?.reason === 'invalid_arguments' &&
          (success || call.status === 'failed') &&
          hash(prior.origin.arguments) !== hash(call.arguments)
        )
          prior.corrected = true;
        if (success || call.writeOutcomeUnknown) {
          prior.outcome = success ? 'recovered' : 'indeterminate';
          open.delete(call.name);
        }
        continue;
      }
    }
    if (eligible(call) && call.round < steps.length) {
      const episode: Episode = {
        origin: call,
        outcome: 'unrecovered',
        corrected: false,
        requests: [],
      };
      episodes.push(episode);
      if (call.error?.reason === 'unknown_tool')
        episode.outcome = 'indeterminate';
      else open.set(call.name, episode);
    }
  }
  if (!['final_response', 'round_limit', 'call_limit'].includes(raw.stopReason))
    for (const ep of open.values()) ep.outcome = 'indeterminate';
  const recovered = episodes.filter((e) => e.outcome === 'recovered').length;
  const unresolved = episodes.filter(
    (e) => e.outcome === 'indeterminate',
  ).length;
  const known = episodes.length - unresolved;
  // When linkage is ambiguous, keep the known IDs but don't report a
  // misleading zero (or a partial sum) for total recovery cost.
  const costKnown = unresolved === 0;
  const selected = steps.filter((s) => rounds.has(s.round));
  const timed = calls.filter(
    (c) =>
      associated.has(c.id) &&
      (c.status === 'succeeded' || c.status === 'failed'),
  );
  return {
    episodesStarted: episodes.length,
    episodesRecovered: recovered,
    episodesUnrecovered: known - recovered,
    episodesIndeterminate: unresolved,
    recoveryRate: known ? recovered / known : null,
    recoveryCoverage: episodes.length ? known / episodes.length : null,
    argumentCorrections: episodes.filter((e) => e.corrected).length,
    recoveryRequests: costKnown ? associated.size : null,
    recoveryInferences: costKnown ? selected.length : null,
    recoveryInputTokens: !costKnown
      ? null
      : sum(selected.map((s) => s.inputTokens)),
    recoveryOutputTokens: !costKnown
      ? null
      : sum(selected.map((s) => s.outputTokens)),
    recoveryInferenceLatencyMs: !costKnown
      ? null
      : sum(selected.map((s) => s.latencyMs)),
    recoveryToolLatencyMs: !costKnown
      ? null
      : sum(timed.map((c) => c.durationMs)),
    sharedRounds: [...rounds].filter(
      (r) => calls.filter((c) => c.round === r).length > 1,
    ),
    episodes: episodes.map(({ origin, ...episode }) => ({
      originId: origin.id,
      tool: origin.name,
      round: origin.round,
      ...episode,
    })),
  };
}
