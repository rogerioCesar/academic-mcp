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
) {
  await journal.append('reset_started', { scenarioId });
  const start = performance.now();
  const before = await session.reset();
  const resetMs = performance.now() - start;
  const digest = createHash('sha256')
    .update(JSON.stringify(before))
    .digest('hex');
  await journal.append('reset_verified', {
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
    observe: (
      raw: Raw,
    ) => Promise<{
      before: Awaited<ReturnType<Session['reset']>>;
      diff: ReturnType<typeof changes>;
    }>,
  ) => Promise<T>,
) {
  const scenarioId = scenario.id;
  const { before, resetMs, digest } = await restore(
    session,
    journal,
    scenarioId,
  );
  let uncertain = false;
  const result = await execute(async (raw) => {
    await journal.append('agent', {
      scenarioId,
      scenario,
      raw,
      referenceTime: benchmarkReference,
    });
    uncertain = raw.toolCalls.some((c) => c.writeOutcomeUnknown);
    const diff = changes(before, await session.snapshot());
    await journal.append('observed', { scenarioId, diff });
    return { before, diff };
  });
  const record = { ...result, reset: { verified: true, resetMs, digest } };
  await journal.append('result', { scenarioId, result: record });
  if (uncertain)
    throw new Error(
      'Uncertain write. Check the local stack before starting another run.',
    );
  return record;
}
