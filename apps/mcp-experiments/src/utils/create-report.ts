import { summarizeEvaluations } from '../evaluators/selection.js';
import { benchmarkReference } from '../scenarios/reference.js';
import { mkdir, writeFile } from 'fs/promises';
import type { executeScenario } from '../runner.js';

export async function createReport(
  reportName: string,
  results: Awaited<ReturnType<typeof executeScenario>>[],
  options: {
    model: string;
    descriptionType: string;
    judgeEnabled: boolean;
    runId?: string;
    provenance?: Record<string, unknown> & { plan?: unknown[] };
    measuredMs?: number;
  },
) {
  console.log('\n[REPORT] Writing report');
  const now = new Date();
  await mkdir('results', { recursive: true });
  const filename = `results/${reportName.replace(/[^A-Za-z0-9._-]/g, '_')}-${options.runId ?? now.toISOString()}.json`;

  await writeFile(
    filename,
    JSON.stringify(
      {
        reportName,
        runId: options.runId,
        provenance: options.provenance,
        measuredMs: options.measuredMs,
        benchmarkReference,
        runnerReferenceTime: process.env.EXPERIMENT_REFERENCE_TIME || null,
        descriptionType: options.descriptionType,
        model: options.model,
        ...(!options.judgeEnabled && { judgeEnabled: false }),
        selectionSummary: summarizeEvaluations(
          results.map((r) => r.evaluation.deterministicEvaluation),
          options.provenance?.plan?.length,
        ),
        results,
      },
      null,
      2,
    ),
    { flag: 'wx', mode: 0o600 },
  );

  console.log(`[REPORT] Report saved in ${filename}`);
}
