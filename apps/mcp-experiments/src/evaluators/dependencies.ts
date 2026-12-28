import type { ExpectedTools } from '../types/scenarios.types.js';
import { isRecord, timestamp, validId } from './contracts.js';
import type { Snapshot } from '../benchmark/session.js';
import { filteredRows } from './queries.js';

export function binding(tool: ExpectedTools) {
  if (tool.when === 'open-aid-call')
    return { tool: 'assistance_list_aid_calls', field: 'callId' };
  if (tool.when) return { tool: 'library_list_materials', field: 'materialId' };
  return tool.idFrom;
}

// Undefined denotes missing or ambiguous evidence. [] means no eligible target.
export function targets(
  tool: ExpectedTools,
  output: unknown,
  now: number,
): string[] | undefined {
  if (!output) return;
  const rows = Array.isArray(output) ? output : [output];
  if (rows.some((row) => !isRecord(row) || !validId(row.id))) return;
  if (tool.when === 'open-aid-call') {
    if (rows.length !== 1 || !Number.isFinite(now)) return;
    const [row] = rows;
    const start = timestamp(row.openAt),
      end = timestamp(row.closesAt);
    if (
      !(start < end) ||
      !['OPEN', 'CLOSED', 'SUSPENDED'].includes(row.status as string)
    )
      return;
    return row.status === 'OPEN' && start <= now && now <= end
      ? [String(row.id)]
      : [];
  }
  if (!tool.when) return rows.map((row) => String(row.id));
  const stock = rows.map((row) => row.availableQuantity);
  if (stock.some((q) => !Number.isSafeInteger(q) || Number(q) < 0)) return;
  const max = Math.max(0, ...stock.map(Number));
  return rows
    .filter(
      (row) =>
        Number(row.availableQuantity) > 0 &&
        (tool.when !== 'most-available-material' ||
          row.availableQuantity === max),
    )
    .map((row) => String(row.id));
}

export function descriptionSources(rule: ExpectedTools) {
  // SC14 and historical journals predate the general transfer rule.
  return rule.includeEventTitles
    ? [{ tool: 'neabi_list_events', field: 'title' as const }]
    : (rule.descriptionSources ?? []);
}

export function includesValues(
  rows: unknown,
  field: 'title' | 'name',
  description: unknown,
) {
  if (!Array.isArray(rows) || !rows.length || typeof description !== 'string')
    return false;
  return rows.every((row) => {
    if (!isRecord(row)) return false;
    const value = row[field];
    if (typeof value !== 'string' || !value.trim()) return false;
    // A longer identifier such as "Project AB" cannot prove "Project A".
    const word = String.raw`[\p{L}\p{M}\p{N}_]`;
    const literal = value.replace(/[.*+?^$(){}|[\]\\]/g, '\\$&');
    const pattern = '(?<!' + word + ')' + literal + '(?!' + word + ')';
    return new RegExp(pattern, 'u').test(description);
  });
}

// A failed or partial lookup must not change the selection denominator.
// This reference is private to scoring and cannot establish UUID provenance.
export function referenceTargets(
  rule: ExpectedTools,
  rules: ExpectedTools[],
  before: Snapshot,
  now: number,
) {
  const source = binding(rule);
  if (!rule.when || !source) return;
  const filter = rules.find((t) => t.name === source.tool)?.arguments;
  if (!filter) return;
  const rows = filteredRows(before, source.tool, filter);
  const ids = targets(rule, rows, now);
  if (rule.when !== 'open-aid-call' || !ids) return ids;
  if (!before.Application) return;
  return ids.filter(
    (id) =>
      !before.Application.some(
        (a) =>
          a.callId === id &&
          a.studentId === rule.arguments?.studentId &&
          a.status !== 'CANCELLED',
      ),
  );
}
