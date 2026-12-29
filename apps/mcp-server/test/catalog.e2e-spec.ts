import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { resolve } from 'node:path';
import { expect, it } from 'vitest';

it.each(['concise', 'moderate', 'detailed', 'coordinated'])(
  'runs SC02, SC01 and a rejected write through the %s MCP and REST transports',
  async (mode) => {
    const { stdout } = await promisify(execFile)(
      process.execPath,
      [
        '--import',
        'tsx',
        resolve('../mcp-experiments/scripts/e2e.mjs'),
        '--memory',
      ],
      {
        cwd: resolve('../academic-platform'),
        env: {
          ...process.env,
          DESCRIPTION_TYPE: mode,
          TSX_TSCONFIG_PATH: resolve(
            '../academic-platform/apps/library/tsconfig.app.json',
          ),
        },
        timeout: 45000,
      },
    );
    expect(stdout).toContain('E2E OK ' + mode + ' memory');
  },
  50000,
);
