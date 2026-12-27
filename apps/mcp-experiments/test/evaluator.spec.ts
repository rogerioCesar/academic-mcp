import { describe, expect, it } from 'vitest';
import { evaluateScenario } from '../src/evaluators/deterministic-evaluator.js';
import { scenarios } from '../src/scenarios/scenarios.js';
import { benchmarkReference } from '../src/scenarios/reference.js';
import type { ExpectedTools } from '../src/types/scenarios.types.js';
import type { CallTrace, TraceMessage } from '../src/types/agent.js';
import type { ExperimentMetrics } from '../src/types/metrics.types.js';
import { aggregateSelection } from '../src/evaluators/selection.js';
import { executeScenario } from '../src/runner.js';
import type { OllamaClient } from '../src/clients/ollama.client.js';
import type { Evaluator } from '../src/evaluators/llm-evaluator.js';

const book = '10000001-0000-4000-8000-000000000001';
const other = '10000001-0000-4000-8000-000000000002';
const [search, loan] = scenarios[1].expectedTools;
const stock = { ...search.arguments, id: book, availableQuantity: 2 };
const loanArgs = { ...loan.arguments, materialId: book };
const receipt = {
  ...loanArgs,
  status: 'ACTIVE',
  id: other,
  dueDate: '2027-02-20T00:00:00.000Z',
};
type Step = {
  name: string;
  arguments?: Record<string, unknown>;
  output?: unknown;
  status?: CallTrace['status'];
  round?: number;
};
const read = { ...search, output: [stock] };
const borrow = { name: loan.name, arguments: loanArgs, output: receipt };

function run(
  expected: ExpectedTools[],
  steps: Step[],
  paths?: ExpectedTools[][],
) {
  const history: TraceMessage[] = [];
  const calls: CallTrace[] = steps.map((s, i) => {
    const id = 'call-' + i;
    const round = s.round ?? i + 1;
    const args = s.arguments ?? {};
    const status = s.status ?? 'succeeded';
    const result = {
      isError: status !== 'succeeded',
      content: [
        {
          type: 'text' as const,
          text: JSON.stringify(s.output ?? { id: book, ...args }),
        },
      ],
    };
    history.push({
      role: 'assistant',
      content: '',
      round,
      callIds: [id],
      tool_calls: [{ function: { name: s.name, arguments: args } }],
    });
    history.push({
      role: 'tool',
      tool_name: s.name,
      content: JSON.stringify(result),
      round,
      callId: id,
    });
    return { name: s.name, arguments: args, id, round, status, result };
  });
  const executions = calls
    .filter((c) => ['succeeded', 'failed'].includes(c.status))
    .map((c) => ({
      id: c.id,
      round: c.round,
      arguments: c.arguments,
      toolName: c.name,
      success: c.status === 'succeeded',
      durationMs: 1,
    }));
  return evaluateScenario(
    expected,
    calls,
    { tools: { executions } } as ExperimentMetrics,
    history,
    benchmarkReference,
    paths,
  );
}

const a = { name: 'a' },
  b = { name: 'b' },
  extra = { name: 'extra' };
describe('selection denominators', () => {
  it('does not pass empty evidence', () => {
    const r = run([], []);
    for (const axis of [
      r.toolSelection,
      r.argumentAccuracy,
      r.toolExecution,
      r.repetitions,
      r.orderDependencies,
      r.dataDependencies,
      r.conditionalOperations,
      r.taskCompletion,
    ])
      expect(axis.passed).toBeNull();
    expect(r.toolSelection).toMatchObject({
      precision: null,
      recall: null,
      f1: null,
      exactMatch: null,
    });
  });
  it('counts missing requirements even with zero requests', () => {
    const r = run([a], []);
    expect(r.toolSelection).toMatchObject({
      precision: null,
      recall: 0,
      f1: 0,
      exactMatch: false,
      missingTools: ['a'],
    });
    expect(r.toolExecution.passed).toBeNull();
    expect(r.taskCompletion.passed).toBe(false);
  });
  it('excludes optional tools, collapses alternatives and separates repetitions', () => {
    const expected = [
      { ...a, alternatives: [{ name: 'alias' }] },
      b,
      { name: 'opt', optional: true },
    ];
    const r = run(expected, [
      { name: 'alias' },
      { name: 'alias' },
      { name: 'opt' },
      extra,
    ]);
    expect(r.toolSelection).toMatchObject({
      tp: 1,
      fp: 1,
      fn: 1,
      precision: 0.5,
      recall: 0.5,
      f1: 0.5,
      exactMatch: false,
      missingTools: ['b'],
      unexpectedTools: ['extra'],
      optionalToolsUsed: ['opt'],
      alternativesUsed: ['alias'],
    });
    expect(r.repetitions.passed).toBe(false);
    expect(run(expected, [a, b]).toolSelection.exactMatch).toBe(true);
    expect(
      run(expected, [a, b, { name: 'opt' }]).toolSelection.exactMatch,
    ).toBe(true);
  });
  it('handles a complete alternative route without combining routes', () => {
    expect(run([a], [b, extra], [[b, extra]]).toolSelection.exactMatch).toBe(
      true,
    );
    expect(run([a], [a, b], [[b, extra]]).toolSelection.exactMatch).toBe(false);
  });
  it('keeps blocked calls distinct from technical attempts', () => {
    const r = run([a], [{ ...a, status: 'blocked' }]);
    expect(r.toolSelection.exactMatch).toBe(true);
    expect(r.toolExecution.passed).toBeNull();
    expect(r.taskCompletion.passed).toBe(false);
  });
  it('distinguishes recovery after failure from duplicate successful requests', () => {
    const r = run([a], [{ ...a, status: 'failed' }, a]);
    expect(r.toolExecution).toMatchObject({
      passed: false,
      total: 2,
      correct: 1,
    });
    expect(r.repetitions.passed).toBe(true);
    expect(r.taskCompletion.passed).toBe(true);
  });
});
describe('argument contracts', () => {
  it('requires explicit text equivalence', () => {
    const expected = { name: 'x', arguments: { title: 'Library' } };
    const actual = { name: 'x', arguments: { title: 'Biblioteca' } };
    expect(run([expected], [actual]).argumentAccuracy.passed).toBe(false);
    expect(
      run(
        [{ ...expected, textEquivalents: { title: ['Biblioteca'] } }],
        [actual],
      ).argumentAccuracy.passed,
    ).toBe(true);
  });
  it.each([
    { dueDate: '2027-02-30' },
    { startDate: '2027-02-30T12:00:00Z' },
    { userId: 20231012005 },
    { materialId: 'fake' },
    { totalQuantity: -1 },
    { totalQuantity: 1.5 },
  ])('rejects invalid values even in malformed expectations %j', (args) => {
    const t = { name: 'x', arguments: args };
    expect(run([t], [t]).argumentAccuracy.passed).toBe(false);
  });
  it('recognizes the same instant but requires an explicit timezone', () => {
    const [event] = scenarios[7].expectedTools;
    for (const [startDate, valid] of [
      ['2027-03-15T18:00:00Z', true],
      ['2027-03-15T18:00:00', false],
    ] as const) {
      expect(
        run(
          [event],
          [{ ...event, arguments: { ...event.arguments, startDate } }],
        ).argumentAccuracy.passed,
      ).toBe(valid);
    }
  });
  it('scores all requests and rejects extra filters and incorrect enum case', () => {
    const [t] = scenarios[0].expectedTools;
    const r = run(
      [t],
      [
        { ...t, output: [] },
        { ...t, arguments: { ...t.arguments, accessibleFormat: 'digital' } },
        { ...t, arguments: { ...t.arguments, type: 'Book' } },
      ],
    );
    expect(r.argumentAccuracy).toMatchObject({
      passed: false,
      correct: 1,
      total: 3,
    });
  });
});
describe('observable completion and dependencies', () => {
  it('requires proof of a matching write beyond a successful transport', () => {
    const r = run(
      [search, loan],
      [read, { ...borrow, output: { ...receipt, materialId: other } }],
    );
    expect(r.toolSelection.exactMatch).toBe(true);
    expect(r.toolExecution.passed).toBe(true);
    expect(r.taskCompletion.passed).toBe(false);
    expect(run([search, loan], [read, borrow]).taskCompletion.passed).toBe(
      true,
    );
  });
  it('distinguishes same-round guesses, unrelated UUIDs and returned identifiers', () => {
    const same = run([search, loan], [read, { ...borrow, round: 1 }]);
    expect(same.orderDependencies.passed).toBe(false);
    expect(same.dataDependencies.passed).toBe(false);
    const wrong = run(
      [search, loan],
      [read, { ...borrow, arguments: { ...loanArgs, materialId: other } }],
    );
    expect(wrong.orderDependencies.passed).toBe(true);
    expect(wrong.dataDependencies.passed).toBe(false);
    expect(wrong.taskCompletion.passed).toBe(false);
  });
  it('rejects a matching UUID from an unrelated result', () => {
    const r = run(
      [search, loan],
      [{ ...read, output: [{ ...stock, title: 'Unrelated' }] }, borrow],
    );
    expect(r.orderDependencies.passed).toBe(true);
    expect(r.dataDependencies.passed).toBe(false);
    expect(r.taskCompletion.passed).toBe(false);
  });
  it('requires an active conditional operation and forbids an inactive one', () => {
    const noStock = { ...read, output: [{ ...stock, availableQuantity: 0 }] };
    expect(run([search, loan], [read]).conditionalOperations.passed).toBe(
      false,
    );
    expect(run([search, loan], [noStock]).taskCompletion.passed).toBe(true);
    expect(
      run([search, loan], [noStock, borrow]).conditionalOperations.passed,
    ).toBe(false);
    expect(
      run([search, loan], [{ ...read, output: [{}] }]).taskCompletion.passed,
    ).toBe(false);
  });
  it('requires a valid UUID in the source itself', () => {
    const r = run(
      [search, loan],
      [
        { ...read, output: [{ ...stock, id: 'fake' }] },
        { ...borrow, arguments: { ...loanArgs, materialId: 'fake' } },
      ],
    );
    expect(r.dataDependencies.passed).toBe(false);
  });
});

describe('explicit dependencies and path boundaries', () => {
  it('keeps optional-only denominators undefined and penalizes an unexpected-only request', () => {
    const opt = { ...a, optional: true };
    expect(run([opt], [a]).toolSelection).toMatchObject({
      precision: null,
      recall: null,
      f1: null,
      exactMatch: null,
    });
    expect(run([opt], [b]).toolSelection).toMatchObject({
      precision: 0,
      recall: null,
      f1: 0,
      exactMatch: false,
    });
    expect(run([a, b], [a]).toolSelection).toMatchObject({
      precision: 1,
      recall: 0.5,
      f1: 2 / 3,
    });
  });
  it('requires explicit order only on dependent steps', () => {
    expect(run([a, b], [b, a]).orderDependencies.passed).toBeNull();
    expect(
      run([a, { ...b, after: ['a'] }], [b, a]).orderDependencies.passed,
    ).toBe(false);
    expect(run([a, { ...b, after: ['a'] }], [a, b]).taskCompletion.passed).toBe(
      true,
    );
  });
  it('resolves an explicit UUID dependency and rejects a use before lookup', () => {
    const byId = { name: 'b', idFrom: { tool: 'a', field: 'materialId' } };
    const request = { name: 'b', arguments: { materialId: book } };
    expect(run([a, byId], [a, request]).taskCompletion.passed).toBe(true);
    expect(run([a, byId], [request, a]).dataDependencies.passed).toBe(false);
  });
  it('accepts the declared open-status variant of SC10 and requires its returned call ID', () => {
    const rules = scenarios[9].expectedTools;
    const find = rules[0].alternatives![0];
    const notice = {
      ...find.arguments,
      id: book,
      openAt: '2026-12-26T12:00:00Z',
      closesAt: '2027-01-01T00:00:00Z',
    };
    const args = { ...rules[1].arguments, callId: book };
    const action = {
      name: rules[1].name,
      arguments: args,
      output: { ...args, id: other, status: 'SUBMITTED' },
    };
    expect(
      run(rules, [{ ...find, output: [notice] }, action]).taskCompletion.passed,
    ).toBe(true);
    expect(
      run(rules, [{ ...find, output: [notice, notice] }, action]).taskCompletion
        .passed,
    ).toBe(false);
  });
  it('does not equate different arguments with a redundant retry', () => {
    expect(
      run([a], [a, { ...a, arguments: { x: 1 } }]).repetitions.passed,
    ).toBe(true);
  });
  it('requires canonical data provenance even after a failed source call', () => {
    expect(
      run([search, loan], [{ ...read, status: 'failed' }, borrow])
        .dataDependencies.passed,
    ).toBe(false);
  });
});

it('aggregates micro counts and excludes inapplicable scenarios from exact match', () => {
  const results = [run([a, b], [a]), run([b], [b]), run([], [])];
  expect(aggregateSelection(results.map((r) => r.toolSelection))).toMatchObject(
    {
      applicable: 2,
      exact: 1,
      exactMatch: 0.5,
      micro: { precision: 1, recall: 2 / 3, f1: 0.8 },
    },
  );
  expect(aggregateSelection([]).exactMatch).toBeNull();
});
it('does not confirm a single requested loan after two successful writes', () => {
  const r = run([search, loan], [read, borrow, borrow]);
  expect(r.toolSelection.exactMatch).toBe(true);
  expect(r.repetitions.passed).toBe(false);
  expect(r.taskCompletion.passed).toBe(false);
});
it('does not let a positive language score override missing work or expose structural judgments to the judge', async () => {
  let input: unknown;
  const agent = {
    chat: async () => ({
      loopCompleted: true,
      toolCalls: [],
      history: [{ role: 'assistant', content: 'Done' }],
      metrics: { tools: { executions: [] } },
    }),
  };
  const judge = {
    evaluate: async (data: unknown) => {
      input = data;
      return { language: { score: 4 }, passed: true };
    },
  };
  const report = await executeScenario(
    [],
    scenarios[1],
    agent as unknown as OllamaClient,
    judge as unknown as Evaluator,
  );
  expect(Object.keys(input as object).sort()).toEqual([
    'draftedText',
    'finalAnswer',
    'prompt',
    'referenceTime',
  ]);
  expect(report.evaluation.activityCompleted).toBe(false);
});
