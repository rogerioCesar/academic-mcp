import { catalog } from '../src/benchmark/catalog.js';
import { exportJournal } from '../src/export.js';
import { it, expect } from 'vitest';
import { createHash } from 'node:crypto';
import { mkdtemp, readFile, unlink, rmdir } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createJournal } from '../src/benchmark/journal.js';
import { schedule } from '../src/benchmark/plan.js';
import { benchmarkReference as referenceTime } from '../src/scenarios/reference.js';
import { scenarios } from '../src/scenarios/scenarios.js';
import { replay } from '../src/replay.js';
const scenario = scenarios[0];
const [{ trial }] = schedule([scenario]);
const before = { materiais: [] };
const digest = createHash('sha256')
  .update(JSON.stringify(before))
  .digest('hex');
const raw = {
  toolCalls: [],
  history: [],
  metrics: { tools: { executions: [] } },
};
const records = [
  { type: 'start', plan: [trial], referenceTime },
  { type: 'reset_started', ...trial },
  { type: 'reset_verified', ...trial, before, digest, datasetVersion: digest },
  {
    type: 'agent',
    ...trial,
    scenario,
    raw,
    referenceTime,
    datasetVersion: digest,
  },
  { type: 'observed', ...trial, diff: [] },
];
const lines = (rows: object[]) =>
  rows
    .map(
      (row) =>
        JSON.stringify({ ...row, runId: 'experiment', version: 1 }) + '\n',
    )
    .join('');
it.each([
  [3, 'scenario', { ...scenario, prompt: 'Different' }],
  [3, 'scenario', { ...scenario, expectedTools: [] }],
  [3, 'referenceTime', '2030-01-01T00:00:00Z'],
  [2, 'datasetVersion', 'other'],
  [3, 'datasetVersion', 'other'],
  [4, 'repetition', 2],
  [4, 'scenarioVersion', 'other'],
  [0, 'plan', [{ ...trial, order: 2 }]],
  [0, 'plan', []],
  [0, 'plan', [trial, trial]],
] as const)(
  'rejects inconsistent row %i field %s before scoring',
  (index, key, value) => {
    const rows = records.map((r, i) =>
      i === index ? { ...r, [key]: value } : r,
    );
    expect(() => replay(lines(rows))).toThrow();
  },
);
it('does not silently downgrade a planned run or reuse a verified position', () => {
  expect(() => replay(lines(records.slice(1)))).toThrow();
  expect(() => replay(lines([...records, ...records.slice(1)]))).toThrow();
});
it('reports partial verification for older journals and preserves the committed prefix', () => {
  const text = lines(records) + '{"partial":';
  expect(replay(text)).toMatchObject({
    sourceDigest: createHash('sha256').update(text).digest('hex'),
    integrity: { status: 'partial', torn: true, complete: false },
  });
});
it('binds raw responses and observed changes in new journals', async () => {
  const dir = await mkdtemp(join(tmpdir(), 'academic-check-'));
  const journal = await createJournal(dir);
  try {
    for (const { type, ...data } of records) await journal.append(type, data);
    const text = await readFile(journal.path, 'utf8');
    expect(replay(text)).toMatchObject({
      integrity: { status: 'verified', complete: false },
    });
    const stripped = lines(
      text
        .trim()
        .split('\n')
        .map((line) => {
          const { checksum, ...row } = JSON.parse(line);
          return row;
        }),
    );
    expect(() => replay(stripped)).toThrow(/integrity chain/);
    expect(() => exportJournal(text.replace('history', 'tampered'))).toThrow(
      /digest/,
    );
    for (const key of ['history', 'diff']) {
      expect(() =>
        replay(text.replace('"' + key + '":[]', '"' + key + '":[{}]')),
      ).toThrow();
    }
  } finally {
    await journal.close();
    await unlink(journal.path);
    await rmdir(dir);
  }
});

it('checks the recorded treatment and catalog even for older planned runs', () => {
  const tools = [
    {
      name: 'read',
      inputSchema: { type: 'object' as const },
      description: 'Look up',
    },
  ];
  const hashes = catalog(tools);
  const rows = [
    { ...records[0], descriptionType: 'concise' },
    { type: 'tools', tools, hashes },
    { type: 'validated', hashes, descriptionType: 'concise' },
    ...records.slice(1),
  ];
  expect(replay(lines(rows)).integrity.status).toBe('partial');
  expect(() => replay(lines(rows).replace('Look up', 'Changed'))).toThrow(
    /catalog digest/,
  );
  expect(() => replay(lines(rows).replace('concise', 'moderate'))).toThrow(
    /treatment/,
  );
});
