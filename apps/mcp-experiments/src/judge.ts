import { environment, modelIdentity } from './benchmark/provenance.js';
import { readFile } from 'node:fs/promises';
import { dirname } from 'node:path';
import { createHash } from 'node:crypto';
import { config } from 'dotenv';
import { readRuns } from './replay.js';
import { createJournal, type Journal } from './benchmark/journal.js';
import {
  Evaluator,
  rubricVersion,
  instructions,
  applicability,
} from './evaluators/llm-evaluator.js';
import { evidence } from './evaluators/evidence.js';
import type { EvaluationInput } from './types/evaluation.js';

type Run = ReturnType<typeof readRuns>['results'][number];
export function judgeInput({ agent, scored }: Run): EvaluationInput {
  const { raw, scenario, referenceTime } = agent;
  const index = scored.evaluation.pathIndex;
  const rules =
    index === 0
      ? scenario.expectedTools
      : scenario.alternativePaths![index - 1];
  const last = raw.history.at(-1);
  const finalAnswer =
    raw.loopCompleted && last?.role === 'assistant'
      ? last.content.trim() || null
      : null;
  const draftedText = rules.flatMap((rule) =>
    raw.toolCalls
      .filter(
        (call) =>
          call.status === 'succeeded' &&
          (call.name === rule.name ||
            rule.alternatives?.some((a) => a.name === call.name)),
      )
      .flatMap((call) =>
        (rule.semanticFields ?? []).flatMap((field) => {
          const text = call.arguments[field];
          return typeof text === 'string' && text.trim()
            ? [{ field, text }]
            : [];
        }),
      ),
  );
  const observations = evidence(raw.toolCalls, raw.metrics, raw.history)
    .filter((t) => t.success && t.output !== undefined)
    .map((t) => t.output);
  return {
    prompt: scenario.prompt,
    referenceTime,
    finalAnswer,
    draftedText,
    observations,
  };
}

export async function judgeRuns(
  source: ReturnType<typeof readRuns>,
  judge: Evaluator,
  journal: Journal,
) {
  const measurements = [];
  for (const run of source.results) {
    const input = judgeInput(run);
    const verdict = await judge.evaluate(input);
    measurements.push(verdict.metrics);
    const { evaluation, databaseEffects } = run.scored;
    const uncertain = run.agent.raw.toolCalls.some(
      (c) => c.writeOutcomeUnknown,
    );
    const activityCompleted =
      verdict.passed === null || !databaseEffects || uncertain
        ? null
        : verdict.passed &&
          !!input.finalAnswer &&
          databaseEffects.passed &&
          evaluation.taskCompletion.passed === true;
    await journal.append('judgment', {
      sourceRunId: source.runId,
      scenarioId: run.scenarioId,
      order: run.order,
      repetition: run.repetition,
      datasetVersion: run.datasetVersion,
      scenarioVersion: run.scenarioVersion,
      rubricVersion,
      judgeModel: judge.model,
      applicable: applicability(input),
      ...verdict,
      activityCompleted,
    });
    console.log(run.scenarioId, verdict.status);
  }
  return measurements.reduce((total, row) => total + row.latencyMs, 0);
}

async function main() {
  const path = process.argv[2];
  if (!path || process.argv.length !== 3)
    throw new Error('Usage: npm run judge -- results/UUID.jsonl');
  config({ path: ['.env', '../../.env.benchmark'], quiet: true });
  const host = process.env.OLLAMA_HOST || 'http://127.0.0.1:11434';
  const judge = new Evaluator(
    process.env.OLLAMA_JUDGE_MODEL?.trim() ?? '',
    host,
    Number(process.env.OLLAMA_JUDGE_TIMEOUT_MS ?? 1800000),
  );
  const text = await readFile(path, 'utf8');
  const source = readRuns(text);
  const journal = await createJournal(dirname(path));
  try {
    await journal.append('judge_start', {
      ...source.design,
      sourceRunId: source.runId,
      descriptionType: source.descriptionType,
      plan: source.results
        .map(({ agent, scored, ...trial }) => trial)
        .filter((t) => t.order !== undefined),
      sourceDigest: createHash('sha256').update(text).digest('hex'),
      rubricVersion,
      instructions,
      judgeModel: judge.model,
      timeoutMs: judge.timeoutMs,
      generation: judge.settings,
      ...(await environment()),
      sourceManifestVersion: source.design?.manifestVersion,
    });
    const loaded = await fetch(new URL('/api/ps', host), {
      signal: AbortSignal.timeout(10000),
    });
    if (!loaded.ok) throw new Error('Cannot check loaded Ollama models');
    const { models } = await loaded.json();
    if (
      !Array.isArray(models) ||
      models.some(
        (m) => m.name !== judge.model && m.name !== judge.model + ':latest',
      )
    )
      throw new Error('Unload other models first with ollama stop MODEL');
    await journal.append(
      'judge_validated',
      await modelIdentity(host, judge.model),
    );
    const measuredMs = await judgeRuns(source, judge, journal);
    await journal.append('complete', { measuredMs });
  } catch (error) {
    await journal.append('failure', {
      error: error instanceof Error ? error.message : String(error),
    });
    throw error;
  } finally {
    await journal.close();
  }
}
if (require.main === module)
  main().catch((error) => {
    console.error(error.message);
    process.exitCode = 1;
  });
