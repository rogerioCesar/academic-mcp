import { isDeepStrictEqual } from 'node:util';
import type { Snapshot, Row } from './session.js';
import type { Scenario } from '../types/scenarios.types.js';
import type { OllamaClient } from '../clients/ollama.client.js';
import { evidence } from '../evaluators/evidence.js';
import { confirmed, isRecord, matches } from '../evaluators/contracts.js';
import { binding } from '../evaluators/dependencies.js';

export type Raw = Awaited<ReturnType<OllamaClient['chat']>>;
const inserts: Record<string, string> = {
  library_create_loan: 'loans',
  library_create_solicitation: 'solicitations',
  library_create_material: 'materiais',
  napne_create_request: 'requests',
  neabi_create_event: 'Event',
  neabi_create_project: 'Project',
  assistance_submit_application: 'Application',
};
export type Change = { table: string; id: string; before?: Row; after?: Row };

export function changes(before: Snapshot, after: Snapshot) {
  const diff: Change[] = [];
  for (const table of new Set([
    ...Object.keys(before),
    ...Object.keys(after),
  ])) {
    const old = new Map(before[table].map((r) => [r.id, r]));
    const current = new Map(after[table].map((r) => [r.id, r]));
    for (const id of new Set([...old.keys(), ...current.keys()])) {
      if (!isDeepStrictEqual(old.get(id), current.get(id)))
        diff.push({ table, id, before: old.get(id), after: current.get(id) });
    }
  }
  return diff;
}

function agrees(row: Row, returned: Record<string, unknown>) {
  // REST may include nested relations that are absent from the SQL record.
  return Object.entries(row).every(
    ([key, value]) =>
      Object.hasOwn(returned, key) && isDeepStrictEqual(returned[key], value),
  );
}

export function verifyEffects(
  scenario: Scenario,
  raw: Raw,
  before: Snapshot,
  diff: Change[],
  reference: string,
  pathIndex = 0,
) {
  const rules =
    pathIndex === 0
      ? scenario.expectedTools
      : scenario.alternativePaths![pathIndex - 1];
  const trace = evidence(raw.toolCalls, raw.metrics, raw.history);
  const remaining = new Set(diff);
  const issues: string[] = [];
  for (const { call, success } of trace) {
    if (
      success &&
      !/_(list|get)_/.test(call.name) &&
      !rules.some((rule) => rule.name === call.name && inserts[rule.name])
    ) {
      issues.push('Unexpected write: ' + call.name);
    }
  }
  const now = new Date(reference).toISOString();
  for (const rule of rules) {
    const table = inserts[rule.name];
    if (!table) continue;
    const source = binding(rule);
    let allowed: string[] | undefined;
    if (rule.when && source) {
      const filter = rules.find((t) => t.name === source.tool)?.arguments;
      if (rule.when === 'open-aid-call') {
        const calls = before.AidCall.filter((c) => c.title === filter?.title);
        if (calls.length !== 1) issues.push('Missing or ambiguous notice');
        allowed = calls
          .filter(
            (c) =>
              c.status === 'OPEN' &&
              String(c.openAt) <= now &&
              now <= String(c.closesAt) &&
              !before.Application.some(
                (a) =>
                  a.callId === c.id &&
                  a.studentId === rule.arguments?.studentId &&
                  a.status !== 'CANCELLED',
              ),
          )
          .map((c) => c.id);
      } else {
        const books = before.materiais.filter(
          (m) =>
            filter &&
            Object.entries(filter).every(([k, v]) => m[k] === v) &&
            Number(m.availableQuantity) > 0,
        );
        const max = Math.max(
          0,
          ...books.map((b) => Number(b.availableQuantity)),
        );
        allowed = books
          .filter(
            (b) =>
              rule.when !== 'most-available-material' ||
              b.availableQuantity === max,
          )
          .map((b) => b.id);
      }
    }
    const writes = trace.filter((t) => t.call.name === rule.name && t.success);
    if (allowed?.length === 0 || (rule.optional && !writes.length)) {
      if (writes.length) issues.push('Forbidden write: ' + rule.name);
      continue;
    }
    const [write] = writes;
    if (writes.length !== 1 || !write || !isRecord(write.output)) {
      issues.push('Expected one confirmed write: ' + rule.name);
      continue;
    }
    const output = write.output;
    const args = write.call.arguments;
    const added = diff.find(
      (d) => d.table === table && !d.before && d.id === output.id,
    );
    const row = added?.after;
    if (
      !added ||
      !row ||
      !matches(rule, args, source?.field) ||
      !confirmed(rule.name, args, row) ||
      !agrees(row, output) ||
      (allowed && source && !allowed.includes(String(row[source.field])))
    ) {
      issues.push('Unverified insert: ' + rule.name);
      continue;
    }
    remaining.delete(added);
    if (table === 'Application' && row.submittedAt !== now)
      issues.push('Incorrect submission time');
    if (table === 'loans') {
      if (row.loanDate !== now || row.returnedAt !== null)
        issues.push('Incorrect loan dates');
      const change = diff.find(
        (d) => d.table === 'materiais' && d.id === row.materialId,
      );
      if (
        !change?.before ||
        !change.after ||
        !isDeepStrictEqual(
          {
            ...change.before,
            availableQuantity: Number(change.before.availableQuantity) - 1,
            updatedAt: change.after.updatedAt,
          },
          change.after,
        )
      ) {
        issues.push('Expected exactly one copy on loan');
      } else remaining.delete(change);
    }
  }
  for (const d of remaining)
    issues.push('Unexpected change: ' + d.table + '/' + d.id);
  if (raw.toolCalls.some((c) => c.writeOutcomeUnknown))
    issues.push('Uncertain write outcome');
  return { passed: issues.length === 0, issues, changes: diff };
}
