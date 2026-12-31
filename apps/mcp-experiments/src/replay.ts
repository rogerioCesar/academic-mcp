import { supplementaryVersion } from './evaluators/supplementary-metrics.js';
import { collection } from './benchmark/integrity.js';
import { summarizeEvaluations } from './evaluators/selection.js';
import type { Trial } from './benchmark/plan.js';
import { readFile, writeFile } from 'node:fs/promises';
import { randomUUID } from 'node:crypto';
import { score } from './benchmark/score.js';
import { scoringVersions, revision } from './benchmark/provenance.js';
import type { Scenario } from './types/scenarios.types.js';
import type { Raw } from './benchmark/effects.js';
import type { Snapshot } from './benchmark/session.js';

// Only records ending in a newline are committed. Ignore a torn final write.
export function readRuns(text: string) {
  const results = [];
  let before: Snapshot | undefined;
  let agent:
    { scenario: Scenario; raw: Raw; referenceTime: string } | undefined;
  let metadata: Partial<Trial> & { datasetVersion?: string } = {};
  let design: {
    suite?: string;
    suiteVersion?: string;
    protocol?: unknown;
    manifestVersion?: string;
  } = {};
  let planned: number | undefined;
  let resumedFrom: unknown;
  let descriptionType: string | undefined;
  let runId: string | undefined;
  let scenarioId: string | undefined;
  const { rows, integrity, sourceDigest } = collection(text);
  for (const row of rows) {
    runId = row.runId;
    if (row.type === 'start') {
      const { suite, suiteVersion, protocol, manifestVersion } = row;
      design = { suite, suiteVersion, protocol, manifestVersion };
      descriptionType = row.descriptionType;
      planned = row.plan?.length;
      resumedFrom = row.resumedFrom;
    }
    if (row.type === 'reset_started') {
      agent = undefined;
      before = undefined;
    }
    if (row.type === 'reset_verified') {
      metadata = {
        order: row.order,
        repetition: row.repetition,
        scenarioVersion: row.scenarioVersion,
        datasetVersion: row.digest,
      };
      before = row.before;
      scenarioId = row.scenarioId;
      agent = undefined;
    }
    if (row.type === 'agent') {
      if (
        row.order !== metadata.order ||
        agent ||
        !before ||
        row.scenarioId !== scenarioId ||
        row.scenario.id !== scenarioId
      )
        throw new Error('Agent record without verified reset');
      agent = row;
      results.push({
        ...metadata,
        scenarioId,
        agent: row as NonNullable<typeof agent>,
        scored: score(row.scenario, row.raw, row.referenceTime, { before }),
      });
    }
    if (row.type === 'observed') {
      if (
        row.order !== metadata.order ||
        !agent ||
        !before ||
        scenarioId !== row.scenarioId
      )
        throw new Error('Unmatched observation');
      results[results.length - 1] = {
        ...metadata,
        scenarioId,
        agent,
        scored: score(agent.scenario, agent.raw, agent.referenceTime, {
          before,
          diff: row.diff,
        }),
      };
      before = undefined;
    }
  }
  if (!results.length) throw new Error('No complete agent records');
  return {
    sourceEvaluatorVersions: rows[0]?.evaluatorVersions ?? null,
    runId,
    descriptionType,
    results,
    planned,
    resumedFrom,
    design,
    integrity,
    sourceDigest,
  };
}

export function replay(text: string) {
  const {
    sourceEvaluatorVersions,
    runId,
    descriptionType,
    results,
    planned,
    resumedFrom,
    design,
    integrity,
    sourceDigest,
  } = readRuns(text);
  return {
    runId,
    ...design,
    integrity,
    sourceDigest,
    replayVersion: 'replay-v2',
    descriptionType,
    resumedFrom,
    selectionSummary: summarizeEvaluations(
      results.map((row) => row.scored.evaluation),
      planned,
    ),
    sourceEvaluatorVersions,
    supplementarySource: 'recalculated',
    supplementaryVersion,
    evaluatorVersions: scoringVersions,
    results: results.map(({ agent, scored, ...trial }) => ({
      ...trial,
      ...scored,
    })),
  };
}

async function main() {
  const path = process.argv[2];
  if (!path) throw new Error('Specify the path to a JSONL journal');
  const output = path + '.' + randomUUID() + '.replay.json';
  const report = replay(await readFile(path, 'utf8'));
  const replayRevision = await revision().catch(() => null);
  if (!replayRevision) console.warn('Git revision unavailable for replay');
  await writeFile(
    output,
    JSON.stringify({ ...report, replayRevision }, null, 2),
    { flag: 'wx', mode: 0o600 },
  );
  console.log(output);
}
if (require.main === module)
  main().catch((error) => {
    console.error(error.message);
    process.exitCode = 1;
  });
