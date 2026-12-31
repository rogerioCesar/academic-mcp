import { supplementary } from './evaluators/supplementary-metrics.js';
import { readJournal } from './benchmark/integrity.js';
import { randomUUID } from 'node:crypto';
import { readFile, writeFile } from 'node:fs/promises';
import { z } from 'zod';

// A permissive envelope keeps the original Sprint 5 and 6 payloads intact.
const envelope = z
  .object({ version: z.literal(1), runId: z.string().min(1), type: z.string() })
  .catchall(z.any());
type Event = z.infer<typeof envelope>;
type Row = Record<string, unknown>;

export function csv(rows: Row[]) {
  const columns = [...new Set(rows.flatMap((r) => Object.keys(r)))];
  function cell(value: unknown) {
    if (value == null) return '';
    if (typeof value === 'number' || typeof value === 'boolean')
      return String(value);
    const text = typeof value === 'string' ? value : JSON.stringify(value);
    const safe = /^[\s]*[=+@-]/.test(text) ? "'" + text : text;
    return '"' + safe.replace(/"/g, '""') + '"';
  }
  return (
    [
      columns.join(','),
      ...rows.map((row) => columns.map((c) => cell(row[c])).join(',')),
    ].join('\r\n') + '\r\n'
  );
}

export function exportJournal(text: string) {
  const { rows, torn } = readJournal(text);
  const events = rows.map((row) => envelope.parse(row));
  const first = events[0];
  if (first?.type === 'failure')
    return {
      complete: false,
      torn,
      events,
      trials: [
        { runId: first.runId, status: 'failed', error: first.error },
      ] as Row[],
      inferences: [] as Row[],
      calls: [] as Row[],
    };
  if (
    !first ||
    !['start', 'judge_start'].includes(first.type) ||
    events.some((e) => e.runId !== first.runId)
  )
    throw new Error('Empty, invalid or mixed journal');
  const judge = first.type === 'judge_start';
  const identity = events.find(
    (e) => e.type === 'validated' || e.type === 'judge_validated',
  );
  const hashes = events.find((e) => e.type === 'tools')?.hashes;
  const base = {
    measuredBatchMs: events.at(-1)?.measuredMs,
    runId: first.runId,
    sourceRunId: first.sourceRunId,
    resumedFrom: first.resumedFrom?.runId,
    rootRunId: first.resumedFrom?.rootRunId ?? first.runId,
    phase: judge ? 'judge' : 'agent',
    commit: first.commit,
    dirty: first.dirty,
    node: first.node,
    hardware: first.hardware,
    evaluatorVersions: first.evaluatorVersions,
    treatment: first.descriptionType,
    model: first.model ?? first.judgeModel,
    modelDigest: identity?.modelDigest,
    ollamaVersion: identity?.ollamaVersion,
    descriptionHash: hashes?.descriptions,
    schemaHash: hashes?.schemas,
    annotationHash: hashes?.annotations,
    toolOrderHash: hashes?.order,
    manifestVersion: judge
      ? first.sourceManifestVersion
      : first.manifestVersion,
    suite: first.suite,
    suiteVersion: first.suiteVersion,
    protocolVersion: first.protocol?.version,
    contextHash: first.protocol?.contextHash,
    domainContext: first.protocol
      ? first.protocol.systemMessage !== null
      : undefined,
    orderSeed: first.orderSeed,
    seed: first.generation?.options?.seed,
    temperature: first.generation?.options?.temperature,
    context: first.generation?.options?.num_ctx,
    thinking: first.generation?.think,
    limits: first.policy ?? first.timeoutMs,
    rubricVersion: first.rubricVersion,
  };
  const trials: Row[] = [],
    inferences: Row[] = [],
    calls: Row[] = [];
  const byOrder = new Map<number, Row>();
  function add(item: Partial<Event>, status: string) {
    const row: Row = {
      ...base,
      scenarioId: item.scenarioId,
      repetition: item.repetition,
      order: item.order,
      scenarioVersion: item.scenarioVersion,
      status,
    };
    trials.push(row);
    if (item.order != null) byOrder.set(item.order, row);
    return row;
  }
  for (const item of first.plan ?? []) add(item, 'not_started');
  let current: Row | undefined;
  for (const e of events) {
    const key = {
      runId: e.runId,
      scenarioId: e.scenarioId,
      repetition: e.repetition,
      order: e.order,
    };
    if (e.type === 'failure') {
      const failure = byOrder.get(e.order) ?? current ?? add(e, 'failed');
      failure.error = e.error;
      if (
        !['reset_failed', 'timeout', 'write_outcome_unknown'].includes(
          String(failure.status),
        )
      )
        failure.status = 'failed';
    }
    if (e.type === 'judgment') {
      const row = byOrder.get(e.order) ?? add(e, e.status);
      Object.assign(row, {
        status: e.status,
        datasetVersion: e.datasetVersion,
        judgeMs: e.metrics.latencyMs,
        inputTokens: e.metrics.inputTokens,
        outputTokens: e.metrics.outputTokens,
        passed: e.passed,
        activityCompleted: e.activityCompleted,
        ratings: e.ratings,
        error: e.error,
      });
      if (e.status !== 'not_applicable')
        inferences.push({
          ...key,
          phase: 'judge',
          ...e.metrics,
          judgmentStatus: e.status,
        });
    }
    if (
      e.type === 'reset_started' ||
      (e.type === 'reset_verified' && !current)
    ) {
      current = byOrder.get(e.order) ?? add(e, 'incomplete');
      current.status = 'incomplete';
    }
    if (!current) continue;
    if (e.type === 'reset_verified' || e.type === 'reset_failed') {
      current.resetMs = e.resetMs;
      current.datasetVersion = e.digest;
      if (e.type === 'reset_failed') current.status = 'reset_failed';
      if (e.scenarioId === 'manual' && e.type === 'reset_verified')
        current.status = 'reset_verified';
    }
    if (e.type === 'agent') {
      const { metrics, stopReason, executionError, toolCalls } = e.raw;
      const extra = supplementary(e.raw);
      Object.assign(current, {
        supplementaryVersion: extra.version,
        supplementarySource: 'recalculated',
        countersConsistent: extra.countersConsistent,
        ...extra.dispatch,
        invalidRepetitionsAvailable: extra.invalidRepetitions !== null,
        recoveryAvailable: extra.recovery !== null,
        ...extra.invalidRepetitions,
        ...extra.recovery,
        callsSucceeded: metrics.tools.callsSucceeded,
        stopReason,
        error: executionError,
        agentMs: metrics.latency?.totalDurationMs,
        inputTokens: metrics.tokens?.totalInputTokens,
        outputTokens: metrics.tokens?.totalOutputTokens,
        inferenceMs: metrics.latency?.totalInferenceMs,
        mcpMs: metrics.latency?.totalToolExecutionMs,
        generationMs: metrics.model?.totalGenerationMs,
        promptMs: metrics.model?.totalPromptEvalDurationMs,
        loadMs: metrics.model?.totalLoadDurationMs,
        modelRequests: metrics.model?.modelRequests,
        callsRequested: metrics.tools.callsRequested,
        callsBlocked: metrics.tools.callsBlocked,
        callsNotAttempted: metrics.tools.callsNotAttempted,
        callsAttempted: metrics.tools.callsAttempted,
        writeOutcomeUnknown: toolCalls.some(
          (c: { writeOutcomeUnknown?: boolean }) => c.writeOutcomeUnknown,
        ),
        callsFailed: metrics.tools.callsFailed,
      });
      for (const step of metrics.inferences ?? [])
        inferences.push({ ...key, phase: 'agent', ...step });
      for (const call of toolCalls)
        calls.push({
          ...key,
          id: call.id,
          round: call.round,
          name: call.name,
          status: call.status,
          durationMs: call.durationMs,
          error: call.error,
          writeOutcomeUnknown: call.writeOutcomeUnknown,
        });
    }
    if (e.type === 'observed') current.observationMs = e.observationMs;
    if (e.type === 'result') {
      const evaluation = e.result.evaluation;
      const d = evaluation.deterministicEvaluation;
      const s = d?.toolSelection;
      Object.assign(current, {
        status: current.stopReason ?? 'recorded',
        evaluationMs: e.result.cost?.evaluationMs,
        totalMs: e.result.cost?.totalMs,
        databasePassed: evaluation.databaseEffects?.passed,
        taskPassed: d?.taskCompletion?.passed,
        tp: s?.tp,
        fp: s?.fp,
        fn: s?.fn,
        precision: s?.precision,
        recall: s?.recall,
        f1: s?.f1,
        exactMatch: s?.exactMatch,
        unresolvedConditions: s?.unresolved?.length,
        unresolvedRequested: s?.unresolvedRequested?.length,
        unobservedConditions: d?.conditionalOperations?.unobserved?.length,
        conditionsTotal: d?.conditionalOperations?.total,
        conditionsCorrect: d?.conditionalOperations?.correct,
        orderTotal: d?.orderDependencies?.total,
        orderCorrect: d?.orderDependencies?.correct,
        dataTotal: d?.dataDependencies?.total,
        dataCorrect: d?.dataDependencies?.correct,
        transferTotal: d?.intersectorTransfers?.total,
        transferCorrect: d?.intersectorTransfers?.correct,
        transferRate: d?.intersectorTransfers?.rate,
        coordinationTotal: d?.coordinationOpportunities?.total,
        coordinationCorrect: d?.coordinationOpportunities?.correct,
      });
      current = undefined;
    }
  }
  const complete = events.at(-1)?.type === 'complete' && !torn;
  if (!complete && !events.some((e) => e.type === 'failure') && !current)
    add({}, 'interrupted');
  return { complete, torn, events, trials, inferences, calls };
}

async function main() {
  const path = process.argv[2];
  if (!path || process.argv.length !== 3)
    throw new Error('Usage: npm run export -- results/UUID.jsonl');
  const data = exportJournal(await readFile(path, 'utf8'));
  const prefix = path + '.' + randomUUID();
  const options = { flag: 'wx', mode: 0o600 };
  await writeFile(prefix + '.json', JSON.stringify(data, null, 2), options);
  for (const key of ['trials', 'inferences', 'calls'] as const) {
    if (data[key].length)
      await writeFile(prefix + '.' + key + '.csv', csv(data[key]), options);
  }
  console.log(
    prefix,
    data.complete ? 'complete' : 'incomplete',
    data.trials.length,
    'records',
  );
}
if (require.main === module)
  main().catch((error) => {
    console.error(error.message);
    process.exitCode = 1;
  });
