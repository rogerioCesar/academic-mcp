import { mkdir, writeFile } from 'fs/promises';
import type { executeScenario } from '../runner.js';

export async function createReport(
  reportName: string,
  results: Awaited<ReturnType<typeof executeScenario>>[],
  options: { model: string; descriptionType: string; judgeEnabled: boolean },
) {
  console.log('\n[REPORT] Writing report');
  const now = new Date();
  await mkdir('results', { recursive: true });
  const filename = `results/${reportName}-${now.toISOString()}.json`;

  await writeFile(
    filename,
    JSON.stringify(
      {
        reportName,
        descriptionType: options.descriptionType,
        model: options.model,
        ...(!options.judgeEnabled && { judgeEnabled: false }),
        results,
      },
      null,
      2,
    ),
  );

  console.log(`[REPORT] Report saved in ${filename}`);
}
