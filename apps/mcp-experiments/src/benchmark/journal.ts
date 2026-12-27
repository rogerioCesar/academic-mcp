import { randomUUID } from 'node:crypto';
import { mkdir, open } from 'node:fs/promises';
import { join } from 'node:path';

export async function createJournal(directory = 'results') {
  await mkdir(directory, { recursive: true });
  const runId = randomUUID();
  const path = join(directory, runId + '.jsonl');
  const file = await open(path, 'ax', 0o600);
  console.log('[JOURNAL]', path);
  let failed = false;
  return {
    runId,
    path,
    async append(type: string, data: object) {
      // Never append a failure marker onto a partially written line.
      if (failed) return;
      failed = true;
      await file.writeFile(
        JSON.stringify({
          version: 1,
          runId,
          at: new Date().toISOString(),
          type,
          ...data,
        }) + '\n',
      );
      await file.sync();
      failed = false;
    },
    close: () => file.close(),
  };
}
export type Journal = Awaited<ReturnType<typeof createJournal>>;
