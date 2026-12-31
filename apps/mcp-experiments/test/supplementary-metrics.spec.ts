import { it, expect } from 'vitest';
import type { CallTrace, TraceMessage } from '../src/types/agent.js';
import type { Raw } from '../src/benchmark/effects.js';
import { recordOutcome, summarize } from '../src/clients/tool-trace.js';
import { aggregate, inference } from '../src/benchmark/metrics.js';
import { supplementary } from '../src/evaluators/supplementary-metrics.js';

function call(
  round: number,
  value: unknown = 'A',
  status: CallTrace['status'] = 'blocked',
  name = 'loan',
): CallTrace {
  return {
    round,
    id: crypto.randomUUID(),
    name,
    status,
    arguments: { target: 1, value },
    ...(status === 'succeeded'
      ? { durationMs: 2, result: { content: [] } }
      : status === 'failed'
        ? { durationMs: 3, error: { reason: 'mcp_error', message: 'remote' } }
        : status === 'not_attempted'
          ? { error: { reason: 'batch_interrupted', message: 'skip' } }
          : {
              error: { reason: 'invalid_arguments', message: 'value: invalid' },
            }),
  };
}
function raw(...calls: CallTrace[]) {
  const rounds = calls.at(-1)?.round ?? 1;
  const history: TraceMessage[] = [];
  const steps = Array.from({ length: rounds }, (_, i) => {
    const round = i + 1,
      batch = calls.filter((c) => c.round === round);
    history.push({
      role: 'assistant',
      content: '',
      round,
      callIds: batch.map((c) => c.id),
    });
    batch.forEach((c) => recordOutcome(history, c));
    return inference(round, 10, 'success', {
      prompt_eval_count: 15,
      eval_count: 7,
    });
  });
  return {
    rounds,
    toolCalls: calls,
    history,
    metrics: aggregate(steps, summarize(calls), rounds * 20),
    policy: {
      errorPolicy: 'recover',
      maxRounds: 10,
      maxCalls: 100,
      timeoutMs: 1000,
    },
    stopReason: 'round_limit',
    loopCompleted: false,
    completed: false,
  } as Raw;
}
const ok = (round: number, value: unknown = 'A', name = 'loan') =>
  call(round, value, 'succeeded', name);
const analyze = (...calls: CallTrace[]) => supplementary(raw(...calls));
it('successful query and no failures', () => {
  expect(analyze(ok(1))).toMatchObject({
    dispatch: { successfulRequestRate: 1, blockedRequestRate: 0 },
    recovery: { episodesStarted: 0, recoveryRate: null, recoveryInferences: 0 },
  });
});
it('empty requests have no rates', () =>
  expect(Object.values(analyze().dispatch).every((v) => v === null)).toBe(
    true,
  ));
it('matches a correction with stable target and counts only later costs', () => {
  expect(analyze(call(1), ok(2, 'fixed')).recovery).toMatchObject({
    episodesRecovered: 1,
    argumentCorrections: 1,
    recoveryRate: 1,
    recoveryRequests: 1,
    recoveryInputTokens: 15,
    recoveryOutputTokens: 7,
    recoveryInferenceLatencyMs: 10,
    recoveryToolLatencyMs: 2,
  });
});
it('reconstructs the pilot rejection sequence without mutating input', () => {
  const data = raw(
    ok(1, 'book', 'list'),
    ...Array.from('ABABBBBBB', (v, i) => call(i + 2, v)),
  );
  const copy = structuredClone(data);
  expect(supplementary(data)).toMatchObject({
    dispatch: {
      blockedRequestRate: 0.9,
      dispatchedRequestRate: 0.1,
      successfulRequestRate: 0.1,
      attemptedExecutionSuccessRate: 1,
    },
    invalidRepetitions: {
      invalidArgumentRequests: 9,
      distinctInvalidCombinations: 2,
      repeatedInvalidRequests: 7,
      consecutiveInvalidRepeats: 5,
    },
    recovery: {
      episodesStarted: 1,
      episodesUnrecovered: 1,
      episodesRecovered: 0,
      recoveryRequests: 8,
      recoveryInferences: 8,
      recoveryRate: 0,
    },
  });
  expect(data).toEqual(copy);
});
it('canonicalizes nested objects but preserves arrays, types and tool names', () => {
  expect(
    analyze(
      call(1, { b: 2, a: [1, 2] }),
      call(2, { a: [1, 2], b: 2 }),
      call(3, { b: 2, a: [2, 1] }),
      call(4, 1),
      call(5, '1'),
      call(6, '1', 'blocked', 'other'),
    ).invalidRepetitions,
  ).toMatchObject({
    distinctInvalidCombinations: 5,
    repeatedInvalidRequests: 1,
    consecutiveInvalidRepeats: 1,
  });
});
it('success duplicates are not invalid retries', () =>
  expect(
    analyze(ok(1), ok(2)).invalidRepetitions?.repeatedInvalidRequests,
  ).toBe(0));
it('identical rejections and interruption of adjacency', () =>
  expect(
    analyze(call(1), call(2), call(3), ok(4, 'a', 'other'), call(5))
      .invalidRepetitions,
  ).toMatchObject({
    repeatedInvalidRequests: 3,
    consecutiveInvalidRepeats: 2,
  }));
it('remote retry succeeds without an argument correction', () =>
  expect(analyze(call(1, 'A', 'failed'), ok(2)).recovery).toMatchObject({
    episodesRecovered: 1,
    argumentCorrections: 0,
  }));
it('terminal rejection has no recovery opportunity', () =>
  expect(analyze(call(1))).toMatchObject({
    dispatch: { attemptedExecutionSuccessRate: null },
    recovery: { episodesStarted: 0 },
  }));
it('uncertain writes never count as recovered', () => {
  const failed = { ...call(2, 'fixed', 'failed'), writeOutcomeUnknown: true };
  expect(analyze(call(1), failed).recovery).toMatchObject({
    episodesIndeterminate: 1,
    episodesRecovered: 0,
    recoveryRate: null,
  });
  expect(analyze({ ...failed, round: 1 }).recovery?.episodesStarted).toBe(0);
});
it('unrelated success cannot recover a failure', () =>
  expect(analyze(call(1), ok(2, 'A', 'other')).recovery).toMatchObject({
    episodesUnrecovered: 1,
    recoveryRequests: 0,
  }));
it('changed target remains ambiguous', () =>
  expect(
    analyze(call(1), { ...ok(2), arguments: { target: 2, value: 'B' } })
      .recovery?.episodesIndeterminate,
  ).toBe(1));
it('overlapping episodes share one inference and exclude skipped calls', () => {
  expect(
    analyze(
      call(1),
      call(1, 'X', 'not_attempted'),
      call(2, 'A', 'failed', 'read'),
      ok(3, 'B'),
      ok(3, 'A', 'read'),
    ).recovery,
  ).toMatchObject({
    episodesStarted: 2,
    episodesRecovered: 2,
    recoveryInferences: 1,
    recoveryRequests: 2,
    recoveryInputTokens: 15,
    recoveryToolLatencyMs: 4,
    sharedRounds: [3],
  });
});
it('incomplete history or missing telemetry never fabricates costs', () => {
  const data = raw(call(1), ok(2, 'B'));
  data.metrics.inferences[1].inputTokens = null;
  expect(supplementary(data).recovery?.recoveryInputTokens).toBeNull();
  data.history = [];
  expect(supplementary(data).recovery).toBeNull();
});
it('missing counters invalidate rates', () => {
  const data = raw(ok(1));
  data.metrics.tools.callsRequested = 2;
  expect(supplementary(data).dispatch.successfulRequestRate).toBeNull();
});
it('fail-fast does not initiate recovery', () => {
  const data = raw(call(1));
  data.policy.errorPolicy = 'fail-fast';
  expect(supplementary(data).recovery?.episodesStarted).toBe(0);
});
it('does not infer an operation from an unchanged generic flag', () => {
  const first = { ...call(1), arguments: { active: true, value: 'bad' } };
  const next = { ...ok(2), arguments: { active: true, value: 'valid' } };
  expect(analyze(first, next).recovery).toMatchObject({
    episodesIndeterminate: 1,
    recoveryInputTokens: null,
  });
});
it('marks a timeout during an unresolved retry as indeterminate', () => {
  const data = raw(call(1), call(2));
  data.stopReason = 'timeout';
  expect(supplementary(data).recovery).toMatchObject({
    episodesIndeterminate: 1,
    recoveryRate: null,
  });
});
it('separates local correction from downstream error', () => {
  expect(analyze(call(1), call(2, 'fixed', 'failed')).recovery).toMatchObject({
    argumentCorrections: 1,
    episodesUnrecovered: 1,
    episodesRecovered: 0,
  });
});
it('unknown tool does not prove a later tool was a correction', () => {
  const unknown = call(1);
  unknown.error = { reason: 'unknown_tool', message: 'unknown' };
  expect(analyze(unknown, ok(2, 'A', 'other'))).toMatchObject({
    invalidRepetitions: { invalidArgumentRequests: 0 },
    recovery: { episodesIndeterminate: 1 },
  });
});
it('does not select a convenient success among multiple possible targets', () => {
  expect(analyze(call(1), ok(2, 'B'), ok(2, 'C')).recovery).toMatchObject({
    episodesIndeterminate: 1,
    episodesRecovered: 0,
  });
});
it('replays a legacy journal and exports equivalent metrics while keeping the original payload', async () => {
  const { replay } = await import('../src/replay.js');
  const { exportJournal, csv } = await import('../src/export.js');
  const { scenarios } = await import('../src/scenarios/scenarios.js');
  const { benchmarkReference: referenceTime } =
    await import('../src/scenarios/reference.js');
  const { createHash } = await import('node:crypto');
  const before = { materiais: [] },
    scenario = scenarios[0];
  const digest = createHash('sha256')
    .update(JSON.stringify(before))
    .digest('hex');
  const events = [
    { type: 'start', evaluatorVersions: { deterministic: 'old' } },
    { type: 'reset_verified', before, digest },
    { type: 'agent', referenceTime, scenario, raw: raw(call(1), ok(2, 'B')) },
    { type: 'observed', diff: [] },
  ].map((row) => ({
    version: 1,
    runId: 'legacy',
    scenarioId: scenario.id,
    ...row,
  }));
  const text = events.map((row) => JSON.stringify(row) + '\n').join('');
  const report = replay(text);
  const out = exportJournal(text);
  expect(report).toMatchObject({
    sourceEvaluatorVersions: { deterministic: 'old' },
    supplementarySource: 'recalculated',
    integrity: { status: 'partial' },
  });
  const extra = report.results[0].supplementaryMetrics;
  expect(out.trials[0]).toMatchObject({
    ...extra.dispatch,
    ...extra.invalidRepetitions,
    ...extra.recovery,
    supplementaryVersion: extra.version,
  });
  expect(csv(out.trials)).toContain('episodesRecovered');
  expect(out.events).toEqual(JSON.parse(JSON.stringify(events)));
  expect(report.results[0].evaluation.taskCompletion.passed).toBe(false);
});
it('preserves missing execution evidence and unreadable success replies', () => {
  const data = raw(call(1), ok(2, 'fixed'));
  const copy = structuredClone(data);
  data.metrics.tools.executions = [];
  copy.history.at(-1)!.content = 'broken';
  expect(supplementary(data).recovery).toBeNull();
  expect(supplementary(copy).recovery).toBeNull();
});
it('does not count the budget rejection as a validation retry', () => {
  const budget = call(2);
  budget.error = { reason: 'call_limit', message: 'budget' };
  expect(analyze(call(1), budget)).toMatchObject({
    invalidRepetitions: { invalidArgumentRequests: 1 },
    recovery: { episodesUnrecovered: 1, recoveryRequests: 0 },
  });
});
it('preserves unavailable counts in legacy events', () => {
  const data = raw(ok(1));
  Reflect.deleteProperty(data.metrics.tools, 'callsBlocked');
  expect(supplementary(data)).toMatchObject({
    countersConsistent: null,
    dispatch: { blockedRequestRate: null },
    invalidRepetitions: null,
    recovery: null,
  });
});
