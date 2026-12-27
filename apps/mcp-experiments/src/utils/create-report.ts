import { aggregateSelection } from '../evaluators/selection.js';
import { benchmarkReference } from '../scenarios/reference.js';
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
        benchmarkReference,
        runnerReferenceTime: process.env.EXPERIMENT_REFERENCE_TIME || null,
        descriptionType: options.descriptionType,
        model: options.model,
        ...(!options.judgeEnabled && { judgeEnabled: false }),
        selectionSummary: aggregateSelection(
          results.map(
            (r) => r.evaluation.deterministicEvaluation.toolSelection,
          ),
        ),
        results,
      },
      null,
      2,
    ),
  );

  console.log(`[REPORT] Report saved in ${filename}`);
}
