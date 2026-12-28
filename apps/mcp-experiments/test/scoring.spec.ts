import { createHash } from 'node:crypto';
import { expect, it } from 'vitest';
import { score } from '../src/benchmark/score.js';
import type { Raw, Change } from '../src/benchmark/effects.js';
import type { Row, Snapshot } from '../src/benchmark/session.js';
import { matches, confirmed, type Args } from '../src/evaluators/contracts.js';
import { scenarios } from '../src/scenarios/scenarios.js';
import { benchmarkReference as now } from '../src/scenarios/reference.js';
import { replay } from '../src/replay.js';

const id = (n: number) =>
  '10000001-0000-4000-8000-' + String(n).padStart(12, '0');
type Step = { name: string; arguments?: Args; output: unknown };
function trace(...steps: Step[]): Raw {
  const history: Raw['history'] = [];
  const toolCalls = steps.map((step, index) => {
    const callId = String(index);
    const round = index + 1;
    const result = {
      content: [{ type: 'text' as const, text: JSON.stringify(step.output) }],
    };
    history.push(
      { role: 'assistant', content: '', round, callIds: [callId] },
      {
        role: 'tool',
        content: JSON.stringify(result),
        round,
        callId,
        tool_name: step.name,
      },
    );
    return {
      name: step.name,
      arguments: step.arguments ?? {},
      id: callId,
      round,
      result,
      status: 'succeeded' as const,
    };
  });
  const executions = toolCalls.map((c) => ({
    id: c.id,
    toolName: c.name,
    success: true,
  }));
  return { toolCalls, history, metrics: { tools: { executions } } } as Raw;
}
function insert(table: string, after: Row): Change {
  return { table, id: after.id, after };
}

it.each([
  [4, 0, { priority: 'MEDIUM' }],
  [8, 0, { status: 'PLANNED' }],
  [14, 1, { priority: 'MEDIUM' }],
  [16, 1, { priority: 'MEDIUM' }],
  [24, 0, { status: 'PLANNED' }],
  [26, 3, { priority: 'MEDIUM' }],
  [28, 0, { status: 'PLANNING' }],
  [28, 1, { availableQuantity: 1 }],
] as const)(
  'SC%i step %i accepts only equivalent creation defaults',
  (n, i, defaults) => {
    const t = scenarios[n - 1].expectedTools[i];
    expect(matches(t, { ...t.arguments, ...defaults })).toBe(true);
    expect(
      matches(t, { ...t.arguments, [Object.keys(defaults)[0]]: null }),
    ).toBe(false);
    expect(matches(t, { ...t.arguments, ...defaults, unknown: true })).toBe(
      false,
    );
  },
);

it('SC28 accepts omitted defaults and derives availability from the effective total', () => {
  const [, material, request] = scenarios[27].expectedTools;
  const { totalQuantity, ...args } = material.arguments!;
  const { priority, ...rest } = request.arguments!;
  expect(priority).toBe('MEDIUM');
  expect(matches(material, args)).toBe(true);
  expect(matches(request, rest)).toBe(true);
  expect(
    matches({ ...material, arguments: { ...args, totalQuantity: 3 } }, args),
  ).toBe(false);
  expect(matches(material, { ...args, availableQuantity: 0 })).toBe(false);
  expect(
    confirmed(material.name, args, {
      id: id(1),
      ...args,
      totalQuantity,
      availableQuantity: 1,
    }),
  ).toBe(true);
  expect(
    confirmed(material.name, args, {
      id: id(1),
      ...args,
      totalQuantity: 2,
      availableQuantity: 1,
    }),
  ).toBe(false);
  const high = scenarios[23].expectedTools[2];
  const { priority: required, ...withoutPriority } = high.arguments!;
  expect(required).toBe('HIGH');
  expect(matches(high, withoutPriority)).toBe(false);
  expect(matches(high, { ...withoutPriority, priority: 'MEDIUM' })).toBe(false);
});

it('SC08 scores identical event inserts identically and preserves the raw call', () => {
  const scenario = scenarios[7],
    [rule] = scenario.expectedTools;
  const row = {
    id: id(1),
    ...rule.arguments,
    status: 'PLANNED',
    projectId: null,
  };
  for (const extra of [{}, { status: 'PLANNED' }]) {
    const raw = trace({
      ...rule,
      arguments: { ...rule.arguments, ...extra },
      output: row,
    });
    const original = structuredClone(raw);
    const result = score(scenario, raw, now, {
      before: { Event: [] },
      diff: [insert('Event', row)],
    });
    expect(result.evaluation.argumentAccuracy.passed).toBe(true);
    expect(result.evaluation.argumentAccuracyBeforeDefaults.passed).toBe(
      !('status' in extra),
    );
    expect(result.evaluation.taskCompletion.passed).toBe(true);
    expect(result.databaseEffects?.passed).toBe(true);
    expect(raw).toEqual(original);
  }
});

it('SC04 rejects wrong or missing defaults even if REST and SQL agree', () => {
  const scenario = scenarios[3],
    [rule] = scenario.expectedTools;
  const base = { id: id(1), ...rule.arguments, status: 'OPEN' };
  for (const row of [
    base,
    { ...base, priority: 'URGENT' },
    { ...base, priority: 'MEDIUM', technologyId: id(2) },
  ]) {
    const result = score(scenario, trace({ ...rule, output: row }), now, {
      before: { requests: [] },
      diff: [insert('requests', row)],
    });
    expect(result.evaluation.taskCompletion.passed).toBe(false);
    expect(result.databaseEffects?.passed).toBe(false);
  }
});

const notices = Array.from({ length: 5 }, (_, i) => ({
  id: id(i),
  title: 'Notice ' + i,
  status: 'OPEN',
}));
const before = {
  AidCall: [...notices, { id: id(6), title: 'Closed', status: 'CLOSED' }],
};
const sc9 = scenarios[8];
const search = (output: unknown) => trace({ ...sc9.expectedTools[0], output });
it.each([
  ['partial', notices.slice(0, 1)],
  ['duplicate', [notices[0], ...notices.slice(0, 4)]],
  ['invented', [...notices.slice(1), { ...notices[0], id: id(99) }]],
  ['altered', [...notices.slice(1), { ...notices[0], title: 'Wrong' }]],
  ['missing field', [...notices.slice(1), { id: id(0), status: 'OPEN' }]],
] as const)(
  'SC09 rejects a %s response without blaming selection or transport',
  (_, output) => {
    const { evaluation: e, databaseEffects } = score(sc9, search(output), now, {
      before,
      diff: [],
    });
    expect(e.toolSelection.exactMatch).toBe(true);
    expect(e.argumentAccuracy.passed).toBe(true);
    expect(e.toolExecution.passed).toBe(true);
    expect(e.queryIntegrity.passed).toBe(false);
    expect(e.queryResults.passed).toBe(false);
    expect(e.taskCompletion.passed).toBe(false);
    expect(databaseEffects?.passed).toBe(true);
  },
);
it('SC09 ignores ordering and extra REST relations', () => {
  const output = notices
    .toReversed()
    .map((n) => ({ ...n, _count: { applications: 2 } }));
  expect(
    score(sc9, search(output), now, { before, diff: [] }).evaluation
      .taskCompletion.passed,
  ).toBe(true);
});

it('SC14 requires both actual titles in the persisted request', () => {
  const scenario = scenarios[13],
    [query, request] = scenario.expectedTools;
  const events = [
    { id: id(1), status: 'PLANNED', title: 'One' },
    { id: id(2), status: 'PLANNED', title: 'Two' },
  ];
  for (const output of [events, events.slice(0, 1)]) {
    const args = {
      ...request.arguments,
      description: 'Interpret ' + output.map((e) => e.title).join(' and '),
    };
    const row = { ...args, id: id(3), status: 'OPEN', priority: 'MEDIUM' };
    const raw = trace(
      { ...query, output },
      { ...request, arguments: args, output: row },
    );
    const r = score(scenario, raw, now, {
      before: { Event: events, requests: [] },
      diff: [insert('requests', row)],
    });
    const complete = output.length === 2;
    expect(r.evaluation.queryResults.passed).toBe(complete);
    expect(r.evaluation.dataDependencies.passed).toBe(complete);
    expect(r.evaluation.taskCompletion.passed).toBe(complete);
    expect(r.databaseEffects?.passed).toBe(complete);
  }
});

it('SC01 checks even a legitimate empty response against the snapshot', () => {
  const scenario = scenarios[0],
    [rule] = scenario.expectedTools;
  const raw = trace({ ...rule, output: [] });
  const run = (before: Snapshot) =>
    score(scenario, raw, now, { before, diff: [] }).evaluation.queryResults
      .passed;
  expect(run({ materiais: [] })).toBe(true);
  expect(run({})).toBe(false);
  expect(run({ materiais: [{ id: id(1), ...rule.arguments }] })).toBe(false);
});

it('uses the verified baseline during replay even after an interrupted observation', () => {
  const digest = createHash('sha256')
    .update(JSON.stringify(before))
    .digest('hex');
  const records = [
    { type: 'reset_verified', before, digest },
    {
      type: 'agent',
      raw: search(notices.slice(0, 1)),
      scenario: sc9,
      referenceTime: now,
    },
    { type: 'observed', diff: [] },
  ];
  for (const length of [2, 3]) {
    const data = records
      .slice(0, length)
      .map(
        (r) =>
          JSON.stringify({
            ...r,
            runId: 'test',
            version: 1,
            scenarioId: sc9.id,
          }) + '\n',
      )
      .join('');
    const report = replay(data);
    expect(report.evaluatorVersions).toEqual({
      deterministic: 'structural-v3',
      effects: 'effects-v3',
    });
    const [r] = report.results;
    expect(r.evaluation.taskCompletion.passed).toBe(false);
    expect(r.databaseEffects?.passed ?? null).toBe(length === 2 ? null : true);
  }
});

it('uses the state at read time for a loan followed by a stock check', () => {
  const [query, loan] = scenarios[1].expectedTools;
  const book = { ...query.arguments, id: id(1), availableQuantity: 2 };
  const args = { ...loan.arguments, materialId: book.id };
  const receipt = {
    ...args,
    id: id(2),
    status: 'ACTIVE',
    loanDate: new Date(now).toISOString(),
    returnedAt: null,
  };
  const remaining = { ...book, availableQuantity: 1 };
  const snapshot = { materiais: [book], loans: [] };
  for (const output of [[remaining], [book]]) {
    const raw = trace(
      { ...loan, arguments: args, output: receipt },
      { ...query, output },
    );
    const r = score(scenarios[1], raw, now, {
      before: snapshot,
      diff: [
        insert('loans', receipt),
        { table: 'materiais', id: book.id, before: book, after: remaining },
      ],
    });
    expect(r.evaluation.queryResults.passed).toBe(output[0] === remaining);
    expect(r.evaluation.taskCompletion.passed).toBe(false);
    expect(book.availableQuantity).toBe(2);
  }
});

it('retains the partial response as a failed check after recovery', () => {
  const [query] = sc9.expectedTools;
  const raw = trace(
    { ...query, output: notices.slice(0, 1) },
    { ...query, output: notices },
  );
  const result = score(sc9, raw, now, { before, diff: [] }).evaluation;
  expect(result.queryIntegrity).toMatchObject({
    total: 2,
    correct: 1,
    passed: false,
  });
  expect(result.queryResults.passed).toBe(true);
  expect(result.taskCompletion.passed).toBe(true);
  expect(score(sc9, raw, now).evaluation.queryIntegrity.passed).toBeNull();
});

it('SC10 checks the OPEN alternative against the correct notice and time window', () => {
  const scenario = scenarios[9],
    [query, submit] = scenario.expectedTools;
  const open = {
    ...query.arguments,
    id: id(1),
    status: 'OPEN',
    openAt: '2026-12-10T08:00:00.000Z',
    closesAt: '2027-02-10T23:59:59.000Z',
  };
  const args = { ...submit.arguments, callId: open.id };
  const application = {
    ...args,
    id: id(3),
    status: 'SUBMITTED',
    submittedAt: new Date(now).toISOString(),
  };
  const observation = {
    before: {
      AidCall: [open, { ...open, id: id(2), title: 'Different' }],
      Application: [],
    },
    diff: [insert('Application', application)],
  };
  for (const [openAt, valid] of [
    ['2026-12-10T05:00:00-03:00', true],
    ['2026-12-11T08:00:00Z', false],
  ] as const) {
    const raw = trace(
      { ...query.alternatives![0], output: [{ ...open, openAt }] },
      { ...submit, arguments: args, output: application },
    );
    const result = score(scenario, raw, now, observation);
    expect(result.evaluation.queryIntegrity.passed).toBe(valid);
    expect(result.evaluation.taskCompletion.passed).toBe(valid);
    expect(result.databaseEffects?.passed).toBe(true);
  }
});

it('SC28 verifies each effective value in the three inserts independently of the MCP receipt', () => {
  const scenario = scenarios[27],
    [project, material, request] = scenario.expectedTools;
  const { totalQuantity, ...book } = material.arguments!;
  const { priority, ...support } = request.arguments!;
  const rows = [
    insert('Project', { ...project.arguments, status: 'PLANNING', id: id(1) }),
    insert('materiais', {
      ...book,
      totalQuantity,
      availableQuantity: 1,
      id: id(2),
    }),
    insert('requests', { ...support, priority, status: 'OPEN', id: id(3) }),
  ];
  const raw = trace(
    { ...project, output: rows[0].after },
    { ...material, arguments: book, output: rows[1].after },
    { ...request, arguments: support, output: rows[2].after },
  );
  const run = (diff: Change[]) =>
    score(scenario, raw, now, {
      before: { Project: [], materiais: [], requests: [] },
      diff,
    });
  expect(run(rows).databaseEffects?.passed).toBe(true);
  for (const [i, change] of [
    { status: 'IN_PROGRESS' },
    { availableQuantity: 0 },
    { priority: 'LOW' },
  ].entries()) {
    const altered = structuredClone(rows);
    Object.assign(altered[i].after!, change);
    const result = run(altered);
    expect(result.evaluation.taskCompletion.passed).toBe(true);
    expect(result.databaseEffects?.passed).toBe(false);
  }
});

it('SC22 rejects a partial list before relying on its maximum stock', () => {
  const scenario = scenarios[21],
    [events, projects, materials, loan] = scenario.expectedTools;
  const event = { id: id(1), status: 'PLANNED' },
    project = { id: id(2), type: 'EXTENSION' };
  const books = [2, 4].map((q) => ({
    id: id(q + 1),
    ...materials.arguments,
    availableQuantity: q,
  }));
  const args = { ...loan.arguments, materialId: books[0].id };
  const receipt = {
    ...args,
    id: id(9),
    status: 'ACTIVE',
    loanDate: new Date(now).toISOString(),
    returnedAt: null,
  };
  const raw = trace(
    { ...events, output: [event] },
    { ...projects, output: [project] },
    { ...materials, output: [books[0]] },
    { ...loan, arguments: args, output: receipt },
  );
  const result = score(scenario, raw, now, {
    before: { Event: [event], Project: [project], materiais: books, loans: [] },
    diff: [
      insert('loans', receipt),
      {
        id: books[0].id,
        table: 'materiais',
        before: books[0],
        after: { ...books[0], availableQuantity: 1 },
      },
    ],
  });
  expect(result.evaluation.queryIntegrity.passed).toBe(false);
  expect(result.evaluation.conditionalOperations.passed).toBe(false);
  expect(result.evaluation.taskCompletion.passed).toBe(false);
  expect(result.databaseEffects?.passed).toBe(false);
});

it('SC02 counts the required loan even when the source response was lost', () => {
  const sc = scenarios[1];
  const book = {
    ...sc.expectedTools[0].arguments,
    id: id(1),
    availableQuantity: 1,
  };
  const e = score(sc, trace({ ...sc.expectedTools[0], output: [] }), now, {
    before: { materiais: [book], loans: [] },
    diff: [],
  }).evaluation;
  expect(e.toolSelection).toMatchObject({
    tp: 1,
    fn: 1,
    recall: 0.5,
    exactMatch: false,
    missingTools: ['library_create_loan'],
  });
  expect(e.conditionalOperations).toMatchObject({
    passed: false,
    unobserved: ['library_create_loan'],
  });
  expect(e.taskCompletion.passed).toBe(false);
});
it('SC02 cannot claim justified abstention without observing actual zero stock', () => {
  const sc = scenarios[1];
  const book = {
    ...sc.expectedTools[0].arguments,
    id: id(1),
    availableQuantity: 0,
  };
  for (const rows of [[], [book]]) {
    const e = score(sc, trace({ ...sc.expectedTools[0], output: rows }), now, {
      before: { materiais: [book] },
      diff: [],
    }).evaluation;
    expect(e.toolSelection).toMatchObject({ tp: 1, fn: 0, exactMatch: true });
    expect(e.conditionalOperations.passed).toBe(rows.length > 0);
    expect(e.taskCompletion.passed).toBe(rows.length > 0);
  }
});
it.each([2, 10, 22])(
  'SC%i counts all baseline requirements even with zero requests',
  (n) => {
    const sc = scenarios[n - 1];
    const before = {
      materiais: [
        {
          id: id(1),
          ...sc.expectedTools.at(-2)!.arguments,
          availableQuantity: 2,
        },
      ],
      Application: [],
      AidCall: [
        {
          id: id(3),
          ...sc.expectedTools[0].arguments,
          status: 'OPEN',
          openAt: '2026-01-01T00:00:00Z',
          closesAt: '2027-01-01T00:00:00Z',
        },
      ],
    };
    const e = score(sc, trace(), now, { before, diff: [] }).evaluation;
    expect(e.toolSelection.fn).toBe(sc.expectedTools.length);
    expect(e.conditionalOperations.passed).toBe(false);
  },
);
it('SC14 counts an omitted handoff as a missed opportunity', () => {
  const sc = scenarios[13];
  const event = { id: id(1), status: 'PLANNED', title: 'One' };
  const e = score(sc, trace({ ...sc.expectedTools[0], output: [event] }), now, {
    before: { Event: [event] },
    diff: [],
  }).evaluation;
  expect(e.coordinationOpportunities).toMatchObject({
    total: 1,
    correct: 0,
    passed: false,
  });
  expect(e.dataDependencies.passed).toBeNull();
});

it('SC10 uses the same prior-application condition for selection and SQL effects', () => {
  const sc = scenarios[9],
    [lookup, apply] = sc.expectedTools;
  const notice = {
    id: id(1),
    ...lookup.arguments,
    status: 'OPEN',
    openAt: '2026-01-01T00:00:00Z',
    closesAt: '2027-01-01T00:00:00Z',
  };
  for (const status of ['PENDING', 'CANCELLED']) {
    const before = {
      AidCall: [notice],
      Application: [
        { id: id(2), callId: notice.id, ...apply.arguments, status },
      ],
    };
    const result = score(sc, trace({ ...lookup, output: [notice] }), now, {
      before,
      diff: [],
    });
    expect(result.evaluation.toolSelection.fn).toBe(
      status === 'CANCELLED' ? 1 : 0,
    );
    expect(result.databaseEffects?.passed).toBe(status === 'PENDING');
  }
});
