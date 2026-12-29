import { afterEach, expect, it, vi } from 'vitest';
import { catalog, hash } from '../src/benchmark/catalog.js';
import { verifyCatalog, modelIdentity } from '../src/benchmark/provenance.js';
import manifest from '../src/benchmark/manifest.json';
import { aggregate, inference } from '../src/benchmark/metrics.js';
import { schedule } from '../src/benchmark/plan.js';
import { scenarios } from '../src/scenarios/scenarios.js';
import { summarize } from '../src/clients/tool-trace.js';
import { csv, exportJournal } from '../src/export.js';
import { isolatedRun } from '../src/benchmark/run.js';
import { replay } from '../src/replay.js';
import type { Raw } from '../src/benchmark/effects.js';
import type { Journal } from '../src/benchmark/journal.js';

afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

it('sums unrounded nanosecond fields and uses measured client time for latency', () => {
  const rows = [1, 2].map((n) =>
    inference(n, 10 * n, 'success', {
      prompt_eval_count: 3 * n,
      eval_count: 2 * n,
      load_duration: 500000,
      prompt_eval_duration: 1000000,
      eval_duration: 2000000 * n,
      total_duration: 7000000,
      done_reason: 'stop',
    }),
  );
  const tools = summarize([
    {
      id: 'x',
      round: 1,
      status: 'failed',
      durationMs: 4,
      name: 'x',
      arguments: {},
    },
    { id: 'y', round: 1, status: 'blocked', name: 'y', arguments: {} },
  ]);
  const m = aggregate(rows, tools, 36);
  expect(m.tokens).toEqual({
    initialPromptTokens: 3,
    totalInputTokens: 9,
    totalOutputTokens: 6,
    totalTokens: 15,
  });
  expect(m.model).toMatchObject({
    modelRequests: 2,
    totalLoadDurationMs: 1,
    totalPromptEvalDurationMs: 2,
    totalGenerationMs: 6,
    totalDurationMs: 14,
    tokensPerSecond: 1000,
  });
  expect(m.latency).toMatchObject({
    averageModelLatencyMs: 15,
    totalInferenceMs: 30,
    totalToolExecutionMs: 4,
    averageToolLatencyMs: 4,
  });
  const partial = aggregate([...rows, inference(3, 10, 'timeout')], tools, 46);
  expect(partial.model.modelRequests).toBe(3);
  expect(partial.model.totalGenerationMs).toBeNull();
  expect(partial.tokens.totalTokens).toBeNull();
  expect(partial.latency.totalInferenceMs).toBe(40);
});
it('recreates a balanced permutation per block while keeping scenario content fixed', () => {
  const plan = schedule(scenarios, '3', '0');
  expect(plan).toEqual(schedule(scenarios, '3', '0'));
  expect(plan).not.toEqual(schedule(scenarios, '3', '1'));
  expect(plan.map((p) => p.trial.order)).toEqual(
    Array.from({ length: 90 }, (_, i) => i + 1),
  );
  for (const n of [1, 2, 3]) {
    const block = plan.filter((p) => p.trial.repetition === n);
    expect(block.map((p) => p.trial.scenarioId).sort()).toEqual(
      scenarios.map((s) => s.id).sort(),
    );
  }
  expect(schedule(scenarios).map((p) => p.scenario)).toEqual(scenarios);
  expect(() => schedule(scenarios, '0')).toThrow();
  expect(() => schedule(scenarios, '2', '1.5')).toThrow();
});
it('detects changes to order and annotations independently of description and schema', () => {
  const a = {
    name: 'a',
    description: 'first',
    inputSchema: {
      type: 'object' as const,
      properties: { x: { type: 'string' } },
    },
  };
  const b = { ...a, name: 'b', description: 'second' };
  const ordered = catalog([a, b]);
  const reversed = catalog([b, a]);
  expect(ordered.order).toBeDefined();
  expect(reversed.order).not.toBe(ordered.order);
  expect(reversed.descriptions).toBe(ordered.descriptions);
  expect(reversed.schemas).toBe(ordered.schemas);
  const read = { ...a, annotations: { readOnlyHint: true } };
  const write = { ...a, annotations: { readOnlyHint: false } };
  expect(catalog([read]).annotations).not.toBe(catalog([write]).annotations);
  for (const key of ['order', 'annotations'] as const) {
    expect(() =>
      verifyCatalog('concise', { ...manifest.concise, [key]: 'modified' }),
    ).toThrow();
  }
  expect(hash({ a: 1, b: 2 })).toBe(hash({ b: 2, a: 1 }));
  expect(catalog([a, b]).descriptions).not.toBe(
    catalog([{ ...a, description: b.description }, b]).descriptions,
  );
  expect(catalog([a]).schemas).not.toBe(
    catalog([{ ...a, inputSchema: { type: 'object' } }]).schemas,
  );
  verifyCatalog('concise', manifest.concise);
  verifyCatalog('coordinated', manifest.coordinated);
  expect(() => verifyCatalog('coordinated', manifest.detailed)).toThrow();
  expect(() => verifyCatalog('detailed', manifest.coordinated)).toThrow();
  expect(() => verifyCatalog('detailed', manifest.moderate)).toThrow();
  expect(() =>
    verifyCatalog('concise', { ...manifest.concise, schemas: 'changed' }),
  ).toThrow();
  expect(() => verifyCatalog('unknown', manifest.concise)).toThrow();
});
it('requires a digest for the exact configured Ollama model', async () => {
  vi.stubGlobal('fetch', async (url: URL) =>
    Response.json(
      url.pathname === '/api/version'
        ? { version: '1' }
        : { models: [{ name: 'a:latest', digest: 'abc' }] },
    ),
  );
  expect(await modelIdentity('http://localhost', 'a')).toMatchObject({
    modelDigest: 'abc',
    ollamaVersion: '1',
  });
  await expect(modelIdentity('http://localhost', 'a:other')).rejects.toThrow();
});
function lines(events: object[]) {
  return events
    .map((e) => JSON.stringify({ version: 1, runId: 'test', ...e }) + '\n')
    .join('');
}
it('excludes journal I/O and retains repeated scenario identity through replay and export', async () => {
  let time = 0;
  vi.spyOn(performance, 'now').mockImplementation(() => time);
  const plan = schedule([scenarios[0]], '2', '13');
  const events: object[] = [
    {
      type: 'start',
      referenceTime: '2026-12-26T12:00:00Z',
      plan: plan.map((p) => p.trial),
    },
  ];
  const journal: Journal = {
    runId: crypto.randomUUID(),
    path: 'mock',
    append: async (type, data) => {
      time += 300;
      events.push({ type, ...data });
    },
    close: async () => {},
  };
  const session = {
    reset: async () => {
      time += 20;
      return {};
    },
    snapshot: async () => {
      time += 4;
      return {};
    },
    close: async () => {},
  };
  for (const { scenario, trial } of plan) {
    const result = await isolatedRun(
      session,
      journal,
      scenario,
      async (observe) => {
        const metrics = aggregate(
          [inference(1, 7, 'timeout')],
          summarize([]),
          8,
        );
        await observe({
          history: [],
          toolCalls: [],
          metrics,
          stopReason: 'timeout',
        } as unknown as Raw);
        return { evaluationMs: 2, evaluation: {} };
      },
      trial,
    );
    expect(result.cost.totalMs).toBe(34);
  }
  const text = lines([...events, { type: 'complete' }]);
  expect(replay(text).results.map((r) => r.repetition)).toEqual([1, 2]);
  const out = exportJournal(text);
  expect(out.trials.map((t) => t.status)).toEqual(['timeout', 'timeout']);
  expect(out.inferences.map((i) => i.order)).toEqual([1, 2]);
  expect(out.trials[0].inputTokens).toBeNull();
});
it('includes aborted and unstarted trials, flags a torn tail and quotes CSV cells', () => {
  const plan = schedule([scenarios[0]], '2').map((p) => p.trial);
  const out = exportJournal(
    lines([
      { type: 'start', plan },
      { type: 'reset_started', ...plan[0] },
      { type: 'reset_failed', ...plan[0], resetMs: 2 },
      { type: 'failure', ...plan[0], error: 'bad,"state"' },
    ]) + '{"broken',
  );
  expect(out.torn).toBe(true);
  expect(out.complete).toBe(false);
  expect(out.trials.map((t) => t.status)).toEqual([
    'reset_failed',
    'not_started',
  ]);
  expect(csv(out.trials)).toContain('"bad,""state"""');
});
it('keeps judge costs and invalid judgments separate from agent metrics', () => {
  const out = exportJournal(
    lines([
      { type: 'judge_start', sourceRunId: 'a' },
      {
        type: 'judgment',
        status: 'invalid',
        metrics: { latencyMs: 5, inputTokens: 10 },
        error: 'invalid JSON',
      },
      { type: 'complete' },
    ]),
  );
  expect(out.trials[0]).toMatchObject({
    sourceRunId: 'a',
    status: 'invalid',
    judgeMs: 5,
  });
  expect(out.trials[0].agentMs).toBeUndefined();
  expect(out.inferences[0].phase).toBe('judge');
});

it('claims a failed journal only once in the results directory', async () => {
  const { claimResume } = await import('../src/benchmark/resume.js');
  const { mkdtemp, readFile, unlink, rmdir } = await import('node:fs/promises');
  const { tmpdir } = await import('node:os');
  const { join } = await import('node:path');
  const dir = await mkdtemp(join(tmpdir(), 'academic-resume-'));
  const parent = crypto.randomUUID();
  const marker = join(dir, parent + '.resume');
  const runId = crypto.randomUUID();
  const journal = { path: join(dir, runId + '.jsonl'), runId } as Journal;
  try {
    await claimResume(journal, parent);
    await expect(
      claimResume({ ...journal, runId: crypto.randomUUID() }, parent),
    ).rejects.toMatchObject({ code: 'EEXIST' });
    expect(JSON.parse(await readFile(marker, 'utf8'))).toEqual({ runId });
  } finally {
    await unlink(marker);
    await rmdir(dir);
  }
});
