import { mkdtemp, readFile, rm } from 'node:fs/promises';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { expect, it } from 'vitest';
import { changes, verifyEffects, type Raw } from '../src/benchmark/effects.js';
import { createJournal } from '../src/benchmark/journal.js';
import { isolatedRun } from '../src/benchmark/run.js';
import { scenarios } from '../src/scenarios/scenarios.js';
import { benchmarkReference } from '../src/scenarios/reference.js';
import { replay } from '../src/replay.js';

const book = {
  id: '10000001-0000-4000-8000-000000000001',
  title: scenarios[1].expectedTools[0].arguments!.title,
  availableQuantity: 4,
  updatedAt: benchmarkReference,
};
const before = { materiais: [book], loans: [] };
const args = {
  ...scenarios[1].expectedTools[1].arguments,
  materialId: book.id,
};
const loan = {
  ...args,
  id: '10000002-0000-4000-8000-000000000099',
  dueDate: '2027-02-20T00:00:00.000Z',
  loanDate: new Date(benchmarkReference).toISOString(),
  returnedAt: null,
  status: 'ACTIVE',
};
const after = { materiais: [{ ...book, availableQuantity: 3 }], loans: [loan] };
function trace(write = false) {
  const name = 'library_create_loan';
  return {
    toolCalls: write
      ? [
          {
            id: 'one',
            name,
            arguments: args,
            round: 2,
            status: 'succeeded',
            result: { structuredContent: loan, content: [] },
          },
        ]
      : [],
    metrics: {
      tools: {
        executions: write ? [{ id: 'one', toolName: name, success: true }] : [],
      },
    },
    history: [],
  } as unknown as Raw;
}
it('requires both the persisted loan and exactly one copy removed, rejects collateral edits', () => {
  const verify = (state: typeof after) =>
    verifyEffects(
      scenarios[1],
      trace(true),
      before,
      changes(before, state),
      benchmarkReference,
    );
  expect(
    verifyEffects(scenarios[0], trace(true), before, [], benchmarkReference)
      .passed,
  ).toBe(false);
  expect(verify(after).issues).toEqual([]);
  expect(verify(before).passed).toBe(false);
  expect(verify({ ...after, materiais: [book] }).passed).toBe(false);
  expect(
    verify({ ...after, loans: [{ ...loan, status: 'CANCELLED' }] }).passed,
  ).toBe(false);
  expect(
    verify({
      ...after,
      materiais: [...after.materiais, { ...book, id: 'extra' }],
    }).passed,
  ).toBe(false);
  expect(
    verifyEffects(
      scenarios[0],
      trace(),
      before,
      changes(before, after),
      benchmarkReference,
    ).passed,
  ).toBe(false);
});

it('preserves raw records before a snapshot failure and replays a torn journal offline', async () => {
  const directory = await mkdtemp(join(tmpdir(), 'academic-journal-'));
  const journal = await createJournal(directory);
  const session = {
    reset: async () => before,
    snapshot: async () => before,
    close: async () => {},
  };
  try {
    await isolatedRun(session, journal, scenarios[0], (observe) =>
      observe(trace()),
    );
    const failing = {
      ...session,
      snapshot: async () => {
        throw new Error('lost connection');
      },
    };
    await expect(
      isolatedRun(failing, journal, scenarios[1], (observe) =>
        observe(trace(true)),
      ),
    ).rejects.toThrow('lost connection');
    const data = await readFile(journal.path, 'utf8');
    const { results } = replay(data + '{"partial":');
    expect(results).toHaveLength(2);
    expect(results[0].databaseEffects?.passed).toBe(true);
    expect(results[1].databaseEffects).toBeNull();
    expect(() =>
      replay(data.replace('"availableQuantity":4', '"availableQuantity":9')),
    ).toThrow('digest');
    const raw = trace(true);
    raw.toolCalls[0].writeOutcomeUnknown = true;
    await expect(
      isolatedRun(session, journal, scenarios[1], (observe) => observe(raw)),
    ).rejects.toThrow('Uncertain write');
    expect(
      replay(await readFile(journal.path, 'utf8')).results[2].databaseEffects
        ?.passed,
    ).toBe(false);
  } finally {
    await journal.close();
    await rm(directory, { recursive: true });
  }
});

it('requires every planned insert, including multi-sector scenarios and active conditions', () => {
  const initial = {
    materiais: [
      book,
      {
        ...book,
        id: '10000001-0000-4000-8000-000000000002',
        title: 'Culture',
        category: 'Afro-Brazilian and Indigenous culture',
      },
    ],
    AidCall: [
      {
        id: '40000001-0000-4000-8000-000000000001',
        title: scenarios[9].expectedTools[0].arguments!.title,
        status: 'OPEN',
        openAt: '2026-12-10T08:00:00.000Z',
        closesAt: '2027-02-10T23:59:59.000Z',
      },
    ],
    Application: [],
  };
  for (const scenario of scenarios) {
    const planned = scenario.expectedTools.filter((t) =>
      /_(create|submit)_/.test(t.name),
    );
    const result = verifyEffects(
      scenario,
      trace(),
      initial,
      [],
      benchmarkReference,
    );
    expect(result.issues, scenario.id).toEqual(
      planned.map((t) => 'Expected one confirmed write: ' + t.name),
    );
  }
  const closed = {
    ...initial,
    AidCall: [{ ...initial.AidCall[0], status: 'CLOSED' }],
  };
  expect(
    verifyEffects(scenarios[9], trace(), closed, [], benchmarkReference).passed,
  ).toBe(true);
});
