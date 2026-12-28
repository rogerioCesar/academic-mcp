import type { Tool } from '@modelcontextprotocol/client';
import { createHash } from 'node:crypto';
import { writeFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { z } from 'zod';
import { suite } from '../scenarios/suites.js';
import { hash } from './catalog.js';
import { schedule } from './plan.js';
import type { Journal } from './journal.js';

const header = z.looseObject({
  type: z.literal('start'),
  runId: z.uuid(),
  suite: z.string(),
  protocol: z.looseObject({
    systemMessage: z.string().nullable(),
    version: z.string(),
    contextHash: z.string(),
  }),
  scenarios: z.array(z.string()).nonempty(),
  orderSeed: z.int().nullable(),
  plan: z
    .array(
      z.object({
        order: z.int().positive(),
        repetition: z.int().positive(),
        scenarioId: z.string(),
        scenarioVersion: z.string(),
      }),
    )
    .nonempty(),
  resumedFrom: z
    .object({ rootRunId: z.uuid(), datasetVersion: z.string().optional() })
    .optional(),
});

// Accept only a closed, failed collection. A torn journal cannot establish
// which requests may already have reached the server.
export function resumePlan(text: string) {
  if (!text.endsWith('\n')) throw new Error('Incomplete journal');
  const rows = text
    .slice(0, -1)
    .split('\n')
    .map((line) => JSON.parse(line));
  const start = header.parse(rows[0]);
  const validated = rows[2];
  if (
    rows.some((r) => r.version !== 1 || r.runId !== start.runId) ||
    rows[1]?.type !== 'tools' ||
    validated?.type !== 'validated' ||
    rows.at(-1)?.type !== 'failure'
  )
    throw new Error('Expected a failed collection from one run');

  const activeSuite = suite(start.suite);
  const selected = activeSuite.scenarios.filter((s) =>
    start.scenarios.includes(s.id),
  );
  const offset = start.plan[0].order - 1;
  if (
    !selected.length ||
    hash(start.scenarios) !== hash(selected.map((s) => s.id)) ||
    Boolean(offset) !== Boolean(start.resumedFrom)
  )
    throw new Error('Invalid original scenario selection');
  const plan = schedule(
    selected,
    String(start.plan.at(-1)!.repetition),
    start.orderSeed?.toString(),
  ).slice(offset);
  if (hash(plan.map((p) => p.trial)) !== hash(start.plan))
    throw new Error('Plan or scenario version mismatch');

  const previousTools = hash(rows[1].tools);
  let count = 0;
  let datasetVersion = start.resumedFrom?.datasetVersion;
  let previous = 'validated';
  const after: Record<string, string[]> = {
    reset_started: ['validated', 'result'],
    reset_failed: ['reset_started'],
    reset_verified: ['reset_started'],
    agent: ['reset_verified'],
    observed: ['agent'],
    result: ['observed'],
  };
  for (const row of rows.slice(3)) {
    if (row.type === 'reset_started') count++;
    const trial = plan[count - 1]?.trial;
    if (
      !trial ||
      Object.entries(trial).some(([field, value]) => row[field] !== value)
    )
      throw new Error('Journal order mismatch');
    if (row.type === 'failure' && row === rows.at(-1)) break;
    if (
      row.type === 'agent' &&
      (hash(row.scenario) !== trial.scenarioVersion ||
        row.referenceTime !== start.referenceTime ||
        row.datasetVersion !== datasetVersion)
    )
      throw new Error('Agent record does not match plan');
    if (!Object.hasOwn(after, row.type) || !after[row.type].includes(previous))
      throw new Error('Invalid journal sequence');
    if (row.type === 'reset_verified') {
      const digest = createHash('sha256')
        .update(JSON.stringify(row.before))
        .digest('hex');
      if (
        digest !== row.digest ||
        (datasetVersion && digest !== datasetVersion)
      )
        throw new Error('Invalid baseline digest');
      datasetVersion = digest;
    }
    previous = row.type;
  }
  if (count >= plan.length) throw new Error('No pending trials');
  const resumedFrom = {
    runId: start.runId,
    rootRunId: start.resumedFrom?.rootRunId ?? start.runId,
    journalDigest: createHash('sha256').update(text).digest('hex'),
    datasetVersion,
  };
  return {
    suite: activeSuite,
    withContext: start.protocol.systemMessage !== null,
    plan: plan.slice(count),
    scenarios: start.scenarios,
    orderSeed: start.orderSeed,
    resumedFrom,
    check(metadata: object, identity: object, tools: Tool[]) {
      if (hash(tools) !== previousTools)
        throw new Error('Resume catalog mismatch');
      for (const [field, value] of Object.entries(metadata)) {
        if (field === 'plan' || field === 'resumedFrom') continue;
        if (hash([value]) !== hash([start[field]]))
          throw new Error('Resume configuration mismatch: ' + field);
      }
      for (const [field, value] of Object.entries(identity))
        if (hash([value]) !== hash([validated[field]]))
          throw new Error('Resume identity mismatch: ' + field);
    },
  };
}

export async function claimResume(journal: Journal, parent: string) {
  const path = join(dirname(journal.path), z.uuid().parse(parent) + '.resume');
  await writeFile(path, JSON.stringify({ runId: journal.runId }), {
    mode: 0o600,
    flag: 'wx',
  });
}
