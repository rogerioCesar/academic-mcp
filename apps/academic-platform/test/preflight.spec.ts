import { afterEach, expect, it, vi } from 'vitest';
import { databases } from '../benchmark/state.js';
import { openBenchmark } from '../benchmark/session.js';

const reference = '2026-12-26T12:00:00Z';
const identities = databases.map((database) => ({
  database,
  role: 'academic_experiment',
  referenceTime: reference,
  marker: 'academic-mcp:local:v1:10000001-0000-4000-8000-000000000001',
}));
const queries: string[] = [];
const closed: string[] = [];
vi.mock('pg', () => ({
  Client: class {
    constructor(
      private config: { database: string; host: string; port: number },
    ) {
      expect(config.host).toBe('127.0.0.1');
      expect(config.port).toBe(55432);
    }
    on() {}
    async connect() {}
    async end() {
      closed.push(this.config.database);
    }
    async query(sql: string) {
      queries.push(sql);
      if (sql.includes('pg_try_advisory_lock'))
        return { rows: [{ acquired: true }] };
      if (sql.includes('current_database'))
        return {
          rows: identities.filter((r) => r.database === this.config.database),
        };
      return { rows: [] };
    }
  },
}));

afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
  queries.length = closed.length = 0;
});

it.each([
  { referenceTime: '2025-01-01T00:00:00Z' },
  { marker: null },
  { database: 'student_assistance' },
])(
  'checks even the last API before any destructive SQL (%o)',
  async (mismatch) => {
    vi.stubEnv('EXPERIMENT_REFERENCE_TIME', reference);
    vi.stubEnv('BENCHMARK_DB_PASSWORD', 'x'.repeat(32));
    vi.stubEnv('MCP_SERVER_URL', 'http://127.0.0.1:53000/mcp');
    vi.stubGlobal('fetch', async () =>
      Response.json({
        descriptionType: 'concise',
        databases: identities.map((identity, i) =>
          i === 3 ? { ...identity, ...mismatch } : identity,
        ),
      }),
    );
    const session = await openBenchmark(reference, 'concise');
    try {
      await expect(session.reset()).rejects.toThrow(/mismatch|unmarked/);
      expect(
        queries.filter((q) => q.includes('current_database')),
      ).toHaveLength(4);
      expect(queries.every((q) => /^(SELECT|SET) /.test(q))).toBe(true);
    } finally {
      await session.close();
    }
    expect(closed).toEqual(databases);
  },
);
