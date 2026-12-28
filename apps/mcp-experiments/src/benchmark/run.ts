import type { Trial } from './plan.js';
import { createHash } from 'node:crypto';
import type { Scenario } from '../types/scenarios.types.js';
import type { Session } from './session.js';
import type { Journal } from './journal.js';
import { changes, type Raw } from './effects.js';
import { benchmarkReference } from '../scenarios/reference.js';

export async function restore(
  session: Session,
  journal: Journal,
  scenarioId: string,
  trial?: Trial,
) {
  await journal.append('reset_started', { scenarioId, ...trial });
  const start = performance.now();
  const before = await session.reset().catch(async (error) => {
    const resetMs = performance.now() - start;
    await journal.append('reset_failed', { scenarioId, ...trial, resetMs });
    throw error;
  });
  const resetMs = performance.now() - start;
  const digest = createHash('sha256')
    .update(JSON.stringify(before))
    .digest('hex');
  await journal.append('reset_verified', {
    ...trial,
    datasetVersion: digest,
    scenarioId,
    resetMs,
    digest,
    before,
  });
  return { before, resetMs, digest };
}

export async function isolatedRun<T>(
  session: Session,
  journal: Journal,
  scenario: Scenario,
  execute: (
    observe: (raw: Raw) => Promise<{
      before: Awaited<ReturnType<Session['reset']>>;
      diff: ReturnType<typeof changes>;
    }>,
  ) => Promise<T>,
  trial?: Trial,
  expectedDigest?: string,
) {
  const scenarioId = scenario.id;
  const { before, resetMs, digest } = await restore(
    session,
    journal,
    scenarioId,
    trial,
  );
  if (expectedDigest && digest !== expectedDigest)
    throw new Error('Resume dataset mismatch');
  let uncertain = false;
  let observationMs = 0;
  let agentMs = 0;
  const result = await execute(async (raw) => {
    agentMs = raw.metrics.latency?.totalDurationMs ?? 0;
    await journal.append('agent', {
      ...trial,
      datasetVersion: digest,
      scenarioId,
      scenario,
      raw,
      referenceTime: benchmarkReference,
    });
    uncertain = raw.toolCalls.some((c) => c.writeOutcomeUnknown);
    const started = performance.now();
    const diff = changes(before, await session.snapshot());
    observationMs = performance.now() - started;
    await journal.append('observed', {
      scenarioId,
      ...trial,
      observationMs,
      diff,
    });
    return { before, diff };
  });
  const evaluationMs = (result as { evaluationMs?: number }).evaluationMs ?? 0;
  const record = {
    ...result,
    ...trial,
    datasetVersion: digest,
    cost: {
      resetMs,
      agentMs,
      observationMs,
      evaluationMs,
      totalMs: resetMs + agentMs + observationMs + evaluationMs,
    },
    reset: { verified: true, resetMs, digest },
  };
  await journal.append('result', { scenarioId, ...trial, result: record });
  if (uncertain)
    throw new Error(
      'Uncertain write. Check the local stack before starting another run.',
    );
  return record;
}
