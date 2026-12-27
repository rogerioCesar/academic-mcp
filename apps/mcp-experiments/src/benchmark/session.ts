import { existsSync } from 'node:fs';
import { resolve } from 'node:path';
import { require as loadTypeScript } from 'tsx/cjs/api';
import { MCP_SERVER_URL } from '../config/variables.js';
import { benchmarkReference } from '../scenarios/reference.js';

export type Row = Record<string, unknown> & { id: string };
export type Snapshot = Record<string, Row[]>;
export interface Session {
  reset(): Promise<Snapshot>;
  snapshot(): Promise<Snapshot>;
  close(): Promise<void>;
}

export function openSession(descriptionType: string): Promise<Session> {
  if (
    MCP_SERVER_URL !== process.env.MCP_SERVER_URL ||
    process.env.MCP_SERVER_URL !== 'http://127.0.0.1:53000/mcp' ||
    process.env.EXPERIMENT_REFERENCE_TIME !== benchmarkReference
  )
    throw new Error(
      'Use npm run benchmark with the isolated Compose project and the fixed reference time',
    );
  // Load the platform workspace only for a live run. Offline scoring never loads Prisma.
  const root = resolve(
    __dirname,
    existsSync(resolve(__dirname, '../../package.json'))
      ? '../../..'
      : '../../../..',
  );
  const platform = loadTypeScript(
    resolve(root, 'academic-platform/benchmark/session.ts'),
    __filename,
  );
  return platform.openBenchmark(benchmarkReference, descriptionType);
}
