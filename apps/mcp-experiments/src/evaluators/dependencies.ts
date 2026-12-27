import type { ExpectedTools } from '../types/scenarios.types.js';
import { isRecord, timestamp, validId, type Args } from './contracts.js';
import type { Evidence } from './evidence.js';

export function binding(tool: ExpectedTools) {
  if (tool.when === 'open-aid-call')
    return { tool: 'assistance_list_aid_calls', field: 'callId' };
  if (tool.when) return { tool: 'library_list_materials', field: 'materialId' };
  return tool.idFrom;
}

// Undefined denotes missing or ambiguous evidence. [] means no eligible target.
export function targets(
  tool: ExpectedTools,
  source: Evidence | undefined,
  now: number,
): string[] | undefined {
  const output = source?.output;
  if (!output) return;
  const rows: Args[] = Array.isArray(output) ? output : [output];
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

export function includesTitles(
  source: Evidence | undefined,
  description: unknown,
) {
  const events = source?.output;
  return (
    Array.isArray(events) &&
    events.length > 0 &&
    typeof description === 'string' &&
    events.every(
      (row) =>
        isRecord(row) &&
        typeof row.title === 'string' &&
        row.title.trim().length > 0 &&
        description.includes(row.title),
    )
  );
}
