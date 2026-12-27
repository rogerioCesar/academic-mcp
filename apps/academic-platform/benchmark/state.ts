import { isDeepStrictEqual } from 'node:util';
import { buildLibraryFixtures } from '../apps/library/prisma/fixtures.js';
import { buildNapneFixtures } from '../apps/napne/prisma/fixtures.js';
import { buildNeabiFixtures } from '../apps/neabi/prisma/fixtures.js';
import { buildStudentAssistanceFixtures } from '../apps/student-assistance/prisma/fixtures.js';

export const tables = {
  library_experiment: ['materiais', 'loans', 'solicitations'],
  napne_experiment: ['assistive_technologies', 'requests', 'follow_ups'],
  neabi_experiment: ['Project', 'Event'],
  student_assistance_experiment: ['AidCall', 'Application'],
} as const;
export type Database = keyof typeof tables;
export const databases = Object.keys(tables) as Database[];
export type Row = Record<string, unknown> & { id: string };
export type Snapshot = Record<string, Row[]>;
export interface Connection {
  query(
    sql: string,
    params?: unknown[],
  ): Promise<{ rows: Record<string, unknown>[] }>;
}

const dates = [
  'createdAt',
  'updatedAt',
  'returnedAt',
  'dueDate',
  'loanDate',
  'date',
  'startDate',
  'endDate',
  'openAt',
  'closesAt',
  'submittedAt',
];
function normalize(row: Record<string, unknown>): Row {
  if (typeof row.id !== 'string') throw new Error('Missing fixture ID');
  for (const key of dates) {
    const value = row[key];
    if (value instanceof Date) row[key] = value.toISOString();
    else if (typeof value === 'string')
      row[key] = new Date(
        value.endsWith('Z') ? value : value + 'Z',
      ).toISOString();
  }
  return row as Row;
}

export function baseline(reference: string): Snapshot {
  const { materials, loans, solicitations } = buildLibraryFixtures();
  const { technologies, requests, followUps } = buildNapneFixtures();
  const { events, projects } = buildNeabiFixtures();
  const { aidCalls, applications } = buildStudentAssistanceFixtures();
  const records = {
    materiais: materials,
    loans,
    solicitations,
    assistive_technologies: technologies,
    requests,
    follow_ups: followUps,
    Project: projects,
    Event: events,
    AidCall: aidCalls,
    Application: applications,
  };
  const snapshot: Snapshot = {};
  const at = new Date(reference).toISOString();
  for (const [name, rows] of Object.entries(records)) {
    const missing: Record<string, unknown> = { createdAt: at };
    if (name !== 'follow_ups') missing.updatedAt = at;
    if (name === 'materiais')
      Object.assign(missing, { author: null, description: null });
    if (name === 'loans') missing.returnedAt = null;
    if (name === 'Event') missing.projectId = null;
    snapshot[name] = rows
      .map((r) => normalize({ ...missing, ...r }))
      .sort((a, b) => a.id.localeCompare(b.id));
  }
  return snapshot;
}

// Table identifiers are exclusively from the static allowlist above.
export async function readSector(client: Connection, db: Database) {
  const state: Snapshot = {};
  for (const table of tables[db]) {
    const { rows } = await client.query(
      `SELECT to_jsonb(t) AS value FROM public."${table}" t ORDER BY id`,
    );
    state[table] = rows.map((r) =>
      normalize(r.value as Record<string, unknown>),
    );
  }
  return state;
}

export async function restoreSector(
  client: Connection,
  db: Database,
  expected: Snapshot,
) {
  await client.query('BEGIN');
  try {
    for (const table of [...tables[db]].reverse())
      await client.query(`DELETE FROM public."${table}"`);
    for (const table of tables[db]) {
      await client.query(
        `INSERT INTO public."${table}" SELECT * FROM jsonb_populate_recordset(NULL::public."${table}", $1::jsonb)`,
        [JSON.stringify(expected[table])],
      );
    }
    const actual = await readSector(client, db);
    for (const table of tables[db]) {
      if (!isDeepStrictEqual(expected[table], actual[table]))
        throw new Error('Fixture mismatch in ' + table);
    }
    await client.query('COMMIT');
  } catch (error) {
    await client.query('ROLLBACK');
    throw error;
  }
}
