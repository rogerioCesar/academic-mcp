import { Client } from 'pg';
import { isDeepStrictEqual } from 'node:util';
import {
  baseline,
  databases,
  readSector,
  restoreSector,
  type Database,
  type Snapshot,
} from './state.js';

const role = 'academic_experiment';
const address = 'http://127.0.0.1:53000/mcp';
const markerPattern = /^academic-mcp:local:v1:[0-9a-f-]{36}$/;

export function assertIdentity(
  row: Record<string, unknown>,
  db: Database,
  marker?: string,
) {
  if (
    row.database !== db ||
    row.role !== role ||
    typeof row.marker !== 'string' ||
    !markerPattern.test(row.marker) ||
    (marker && row.marker !== marker)
  )
    throw new Error('Refusing unmarked or mismatched database: ' + db);
  return row.marker;
}

export async function openBenchmark(
  reference: string,
  descriptionType: string,
) {
  const password = process.env.BENCHMARK_DB_PASSWORD;
  if (
    !password ||
    !/^[a-zA-Z0-9_-]{20,}$/.test(password) ||
    process.env.MCP_SERVER_URL !== address ||
    reference !== '2026-12-26T12:00:00Z' ||
    process.env.EXPERIMENT_REFERENCE_TIME !== reference
  )
    throw new Error(
      'Benchmark requires the dedicated local stack and reference time',
    );
  const clients = new Map<Database, Client>();
  let disconnected = false;
  async function close() {
    await Promise.allSettled([...clients.values()].map((c) => c.end()));
  }
  const expected = baseline(reference);
  async function snapshot() {
    const state: Snapshot = {};
    for (const db of databases)
      Object.assign(state, await readSector(clients.get(db)!, db));
    return state;
  }
  try {
    for (const database of databases) {
      const client = new Client({
        host: '127.0.0.1',
        port: 55432,
        database,
        user: role,
        password,
        ssl: false,
        connectionTimeoutMillis: 5000,
        statement_timeout: 15000,
        lock_timeout: 5000,
      });
      clients.set(database, client);
      client.on('error', () => {
        disconnected = true;
      });
      await client.connect();
      await client.query("SET TIME ZONE 'UTC'");
      const lock = await client.query(
        'SELECT pg_try_advisory_lock(53000,55432) AS acquired',
      );
      if (lock.rows[0].acquired !== true)
        throw new Error('Another benchmark holds the database lock');
    }
    async function preflight() {
      if (disconnected) throw new Error('Lost benchmark connection');
      const response = await fetch(new URL('/benchmark/identity', address), {
        redirect: 'error',
        signal: AbortSignal.timeout(20000),
      });
      if (!response.ok) throw new Error('MCP benchmark identity unavailable');
      const remote = (await response.json()) as {
        descriptionType: string;
        databases: Record<string, unknown>[];
      };
      if (
        remote.descriptionType !== descriptionType ||
        remote.databases.length !== databases.length
      )
        throw new Error('Benchmark configuration mismatch');
      let marker: string | undefined;
      for (const [index, db] of databases.entries()) {
        const { rows } = await clients
          .get(db)!
          .query(
            "SELECT current_database() AS database, current_user AS role, shobj_description(oid, 'pg_database') AS marker FROM pg_database WHERE datname=current_database()",
          );
        marker = assertIdentity(rows[0], db, marker);
        const api = remote.databases[index];
        assertIdentity(api, db, marker);
        if (api.referenceTime !== reference)
          throw new Error('API clock mismatch: ' + db);
        // Check all tables on all connections before the first deletion.
        await readSector(clients.get(db)!, db);
      }
    }
    async function reset() {
      await preflight();
      for (const db of databases)
        await restoreSector(clients.get(db)!, db, expected);
      const actual = await snapshot();
      if (!isDeepStrictEqual(expected, actual))
        throw new Error('Post-commit verification failed');
      return actual;
    }
    return { reset, snapshot, close };
  } catch (error) {
    await close();
    throw error;
  }
}
