import { createHash } from 'node:crypto';
import { z } from 'zod';
import { catalog, hash } from './catalog.js';
import { benchmarkReference } from '../scenarios/reference.js';

const trial = z.object({
  scenarioId: z.string().min(1),
  scenarioVersion: z.string().regex(/^[a-f0-9]{64}$/),
  order: z.int().positive(),
  repetition: z.int().positive(),
});

// Each checksum covers the previous line and this event. This detects accidental
// edits and gaps, but is not a signature or proof of a complete file.
export function checksum(previous: string, event: object) {
  return createHash('sha256')
    .update(previous)
    .update(JSON.stringify(event))
    .digest('hex');
}

export function readJournal(text: string) {
  const lines = text.split('\n');
  const torn = Boolean(lines.pop());
  const rows = lines.map((line) => JSON.parse(line));
  const first = rows[0];
  const chained = first?.checksum !== undefined;
  if (
    first?.integrityVersion !== undefined &&
    (first.integrityVersion !== 'chain-v1' || !chained)
  )
    throw new Error('Unknown or missing integrity chain');
  let previous = '';
  for (const [index, row] of rows.entries()) {
    if (row.version !== 1 || !row.runId || row.runId !== first.runId)
      throw new Error('Unknown or mixed journal');
    if (chained || row.checksum !== undefined) {
      const { checksum: stored, ...event } = row;
      if (!chained || stored !== checksum(previous, event))
        throw new Error('Invalid journal digest at line ' + (index + 1));
      previous = stored;
    }
  }
  return { rows, chained, torn };
}

export function collection(text: string) {
  const { rows, chained, torn } = readJournal(text);
  const first = rows[0];
  const planned = first?.type === 'start' && first.plan !== undefined;
  const plan = planned ? z.array(trial).parse(first.plan) : [];
  if (
    (plan.length && !first.resumedFrom && plan[0].order !== 1) ||
    plan.some((p, i) => p.order !== plan[0].order + i)
  )
    throw new Error('Invalid plan order');
  if (planned && first.referenceTime !== benchmarkReference)
    throw new Error('Invalid reference time');
  if (first?.type === 'judge_start')
    throw new Error('Replay requires the agent journal');
  if (
    !planned &&
    (first?.suite ||
      rows.some(
        (r) => r.order !== undefined || r.scenarioVersion !== undefined,
      ))
  )
    throw new Error('Missing execution plan');
  let prior = '',
    position = -1,
    dataset: string | undefined = first?.resumedFrom?.datasetVersion;
  const transitions: Record<string, string[]> = {
    start: [''],
    tools: ['start'],
    validated: ['tools'],
    reset_started: ['start', 'tools', 'validated', 'result'],
    reset_failed: ['reset_started'],
    reset_verified: ['reset_started'],
    agent: ['reset_verified'],
    observed: ['agent'],
    result: ['observed'],
    complete: ['result'],
  };
  for (const [index, row] of rows.entries()) {
    if (
      ['complete', 'failure'].includes(prior) ||
      (row.type === 'start' && index !== 0)
    )
      throw new Error('Events after journal closure or duplicate header');
    if (planned) {
      if (
        row.type !== 'failure' &&
        (!Object.hasOwn(transitions, row.type) ||
          !transitions[row.type].includes(prior))
      )
        throw new Error('Unexpected journal event: ' + row.type);
      if (row.type === 'reset_started') {
        if (first.suite && prior !== 'validated' && prior !== 'result')
          throw new Error('Missing catalog validation');
        position++;
      }
      if (row.type === 'complete' && position + 1 !== plan.length)
        throw new Error('Unfinished plan');
      if (
        !['start', 'tools', 'validated', 'complete'].includes(row.type) &&
        !(row.type === 'failure' && row.order === undefined)
      ) {
        const expected = plan[position];
        if (
          !expected ||
          Object.entries(expected).some(([k, v]) => row[k] !== v)
        )
          throw new Error('Journal trial mismatch at line ' + (index + 1));
        if (
          row.type === 'result' &&
          (Object.entries(expected).some(([k, v]) => row.result?.[k] !== v) ||
            row.result.datasetVersion !== dataset)
        )
          throw new Error('Inconsistent recorded result');
      }
    }
    if (row.type === 'tools' && row.hashes) {
      // Older catalogs did not yet record annotations or tool order.
      const computed = catalog(row.tools);
      for (const field of Object.keys(computed) as Array<keyof typeof computed>)
        if (
          (chained || Object.hasOwn(row.hashes, field)) &&
          row.hashes[field] !== computed[field]
        )
          throw new Error('Invalid catalog digest: ' + field);
    }
    if (
      row.type === 'validated' &&
      (row.descriptionType !== first.descriptionType ||
        hash([row.hashes]) !== hash([rows[index - 1].hashes]))
    )
      throw new Error('Inconsistent treatment or catalog');
    if (row.type === 'reset_verified') {
      const digest = createHash('sha256')
        .update(JSON.stringify(row.before))
        .digest('hex');
      if (
        row.digest !== digest ||
        (planned &&
          (row.datasetVersion !== digest || (dataset && dataset !== digest)))
      )
        throw new Error('Invalid baseline digest');
      dataset = digest;
    }
    if (row.type === 'agent') {
      if (
        row.referenceTime !== (first.referenceTime ?? benchmarkReference) ||
        row.referenceTime !== benchmarkReference
      )
        throw new Error('Agent reference time mismatch');
      if (
        planned &&
        (row.scenarioVersion !== hash(row.scenario) ||
          row.datasetVersion !== dataset)
      )
        throw new Error('Invalid scenario or dataset version');
    }
    prior = row.type;
  }
  return {
    rows,
    sourceDigest: createHash('sha256').update(text).digest('hex'),
    integrity: {
      status: chained && planned ? 'verified' : 'partial',
      torn,
      complete: prior === 'complete' && !torn,
    },
  };
}
