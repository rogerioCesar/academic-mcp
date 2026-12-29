import { afterEach, expect, it, vi } from 'vitest';
import { createHash } from 'node:crypto';
import { Evaluator } from '../src/evaluators/llm-evaluator.js';
import { judgeInput, judgeRuns } from '../src/judge.js';
import { readRuns } from '../src/replay.js';
import { scenarios } from '../src/scenarios/scenarios.js';

const input = {
  prompt: 'List books',
  finalAnswer: 'No books',
  draftedText: [],
  observations: [[]],
  referenceTime: '2026-12-26T12:00:00Z',
};
const rating = (score: number | null) => ({
  score,
  reasoning: 'Reason',
  evidence: score === null ? [] : ['No books'],
});
const valid = {
  completeness: rating(3),
  fidelity: rating(4),
  appropriateness: rating(3),
};
const evaluator = new Evaluator('independent', 'http://localhost:11434', 1000);
function answer(raw: string) {
  return Response.json({
    message: { role: 'assistant', content: raw },
    done_reason: 'stop',
    prompt_eval_count: 32,
    eval_count: 10,
    done: true,
  });
}
afterEach(() => vi.unstubAllGlobals());
it.each([
  ['invalid JSON', '{'],
  ['missing dimension', JSON.stringify({ ...valid, fidelity: undefined })],
  [
    'missing evidence',
    JSON.stringify({ ...valid, fidelity: { score: 4, reasoning: 'Text' } }),
  ],
  ['negative', JSON.stringify({ ...valid, completeness: rating(-1) })],
  ['too high', JSON.stringify({ ...valid, completeness: rating(5) })],
  ['fractional', JSON.stringify({ ...valid, completeness: rating(3.2) })],
  [
    'unjustified null',
    JSON.stringify({ ...valid, appropriateness: rating(null) }),
  ],
  [
    'contradictory approval',
    JSON.stringify({ ...valid, fidelity: rating(0), passed: true }),
  ],
])('records %s without assigning a verdict', async (_, raw) => {
  vi.stubGlobal('fetch', async () => answer(raw));
  const result = await evaluator.evaluate(input);
  expect(result).toMatchObject({
    status: 'invalid',
    passed: null,
    ratings: null,
    raw,
    metrics: { inputTokens: 32, outputTokens: 10 },
  });
  expect(result.error).toBeTruthy();
});
it('aborts a timed out request', async () => {
  vi.stubGlobal(
    'fetch',
    (_url: string, { signal }: RequestInit) =>
      new Promise((_, reject) =>
        signal!.addEventListener('abort', () => reject(signal!.reason)),
      ),
  );
  const result = await new Evaluator('judge', 'http://localhost', 10).evaluate(
    input,
  );
  expect(result).toMatchObject({
    status: 'timeout',
    passed: null,
    metrics: { inputTokens: null, outputTokens: null },
  });
  expect(result.metrics.latencyMs).toBeGreaterThan(0);
});
it('skips empty text and excludes inapplicable fidelity without awarding points', async () => {
  const fetch = vi
    .fn()
    .mockResolvedValueOnce(answer(JSON.stringify(valid)))
    .mockResolvedValueOnce(
      answer(
        JSON.stringify({
          ...valid,
          fidelity: rating(null),
          completeness: rating(2),
        }),
      ),
    );
  vi.stubGlobal('fetch', fetch);
  expect(
    (await evaluator.evaluate({ ...input, finalAnswer: null })).status,
  ).toBe('not_applicable');
  expect(fetch).not.toHaveBeenCalled();
  const noSources = { ...input, observations: [] };
  expect((await evaluator.evaluate(noSources)).status).toBe('invalid');
  expect(await evaluator.evaluate(noSources)).toMatchObject({
    passed: false,
    ratings: { fidelity: { score: null } },
  });
});
it('rejudges committed raw records sequentially, preserving invalid judgments and preventing false completion', async () => {
  const before = { materiais: [], loans: [] };
  const digest = createHash('sha256')
    .update(JSON.stringify(before))
    .digest('hex');
  const records = scenarios.slice(0, 2).flatMap((scenario) =>
    [
      { type: 'reset_verified', before, digest },
      {
        type: 'agent',
        referenceTime: input.referenceTime,
        scenario,
        raw: {
          loopCompleted: true,
          toolCalls: [],
          history: [{ role: 'assistant', content: 'No books' }],
          metrics: { tools: { executions: [] } },
        },
      },
      { type: 'observed', diff: [] },
    ].map((row) =>
      JSON.stringify({
        ...row,
        runId: 'test',
        version: 1,
        scenarioId: scenario.id,
      }),
    ),
  );
  const source = readRuns(records.join('\n') + '\n');
  expect(Object.keys(judgeInput(source.results[0])).sort()).toEqual([
    'draftedText',
    'finalAnswer',
    'observations',
    'prompt',
    'referenceTime',
  ]);
  const fetch = vi
    .fn()
    .mockResolvedValueOnce(answer('{'))
    .mockResolvedValueOnce(
      answer(JSON.stringify({ ...valid, fidelity: rating(null) })),
    );
  vi.stubGlobal('fetch', fetch);
  const append = vi.fn();
  await judgeRuns(source, evaluator, {
    append,
    runId: crypto.randomUUID(),
    path: 'mock',
    close: async () => {},
  });
  expect(append.mock.calls[0][1]).toMatchObject({
    status: 'invalid',
    activityCompleted: null,
  });
  expect(append.mock.calls[1][1]).toMatchObject({
    sourceRunId: 'test',
    status: 'valid',
    passed: true,
    activityCompleted: false,
  });
  expect(JSON.parse(fetch.mock.calls[0][1].body).model).toBe('independent');
});

it.each([[], ['Invented'], ['List books'], ['No books', 'fabrication']])(
  'rejects unsupported evidence %j',
  async (...evidence) => {
    const raw = JSON.stringify({
      ...valid,
      completeness: { ...rating(4), evidence },
    });
    vi.stubGlobal('fetch', async () => answer(raw));
    expect(await evaluator.evaluate(input)).toMatchObject({
      status: 'invalid',
      raw,
      passed: null,
      metrics: { status: 'invalid' },
    });
  },
);
it('rejects evidence on an inapplicable dimension', async () => {
  const raw = JSON.stringify({
    ...valid,
    fidelity: { ...rating(null), evidence: ['No books'] },
  });
  vi.stubGlobal('fetch', async () => answer(raw));
  expect(
    (await evaluator.evaluate({ ...input, observations: [] })).status,
  ).toBe('invalid');
});
it.each([
  { done: false },
  { done: undefined },
  { done_reason: 'cancelled' },
  { role: 'user' },
])('rejects incomplete or non-assistant responses %j', async (change) => {
  const raw = JSON.stringify(valid);
  vi.stubGlobal('fetch', async () =>
    Response.json({
      done: true,
      done_reason: 'stop',
      ...change,
      message: {
        role: 'role' in change ? change.role : 'assistant',
        content: raw,
      },
    }),
  );
  expect(await evaluator.evaluate(input)).toMatchObject({
    status: 'invalid',
    raw,
    passed: null,
  });
});

it('accepts a draft citation for fidelity and appropriateness only', async () => {
  const text = 'Special needs request';
  const draft = { ...rating(3), evidence: [text] };
  const inputWithDraft = {
    ...input,
    draftedText: [{ field: 'description', text }],
  };
  const respond = (completeness: ReturnType<typeof rating>) =>
    answer(
      JSON.stringify({ completeness, fidelity: draft, appropriateness: draft }),
    );
  vi.stubGlobal(
    'fetch',
    vi
      .fn()
      .mockResolvedValueOnce(respond(rating(4)))
      .mockResolvedValueOnce(respond(draft)),
  );
  expect((await evaluator.evaluate(inputWithDraft)).status).toBe('valid');
  expect((await evaluator.evaluate(inputWithDraft)).status).toBe('invalid');
});
it.each([
  [200, 'invalid'],
  [503, 'error'],
] as const)('preserves unreadable judge body HTTP %i', async (code, status) => {
  vi.stubGlobal(
    'fetch',
    async () => new Response('bad response', { status: code }),
  );
  expect(await evaluator.evaluate(input)).toMatchObject({
    status,
    passed: null,
    rejectedEnvelope: 'bad response',
    metrics: { status },
  });
});
