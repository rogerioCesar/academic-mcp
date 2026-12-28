import { z } from 'zod';
import type { ExpectedTools } from '../types/scenarios.types.js';

export type Args = Record<string, unknown>;
export const isRecord = (value: unknown): value is Args =>
  value !== null && typeof value === 'object' && !Array.isArray(value);
const uuid = z.uuid();
export const validId = (value: unknown): value is string =>
  uuid.safeParse(value).success;
const day = z.iso.date();
const instant = z.iso.datetime({ offset: true });
export const timestamp = (value: unknown) =>
  typeof value === 'string' && instant.safeParse(value).success
    ? Date.parse(value)
    : NaN;
export const isQuery = (name: string) => name.includes('_list_');
const dateFields = ['dueDate', 'startDate', 'endDate', 'openAt', 'closesAt'];
const identifiers = [
  'id',
  'callId',
  'materialId',
  'technologyId',
  'projectId',
  'eventId',
  'loanId',
  'requestId',
  'applicationId',
  'solicitationId',
];
const registrations = ['userId', 'requesterId', 'studentId'];
const statuses: Record<string, string[]> = {
  neabi_list_events: [
    'PLANNED',
    'IN_PROGRESS',
    'PENDING',
    'COMPLETED',
    'CANCELLED',
  ],
  neabi_list_projects: [
    'PLANNING',
    'IN_PROGRESS',
    'COMPLETED',
    'SUSPENDED',
    'CANCELLED',
  ],
  library_list_loans: ['ACTIVE', 'RETURNED', 'OVERDUE', 'CANCELLED'],
  library_list_solicitations: [
    'OPEN',
    'UNDER_REVIEW',
    'FULFILLED',
    'REJECTED',
    'CANCELLED',
  ],
  napne_list_requests: [
    'OPEN',
    'UNDER_REVIEW',
    'IN_PROGRESS',
    'COMPLETED',
    'CANCELLED',
  ],
  napne_list_technologies: [
    'AVAILABLE',
    'IN_USE',
    'UNDER_MAINTENANCE',
    'UNAVAILABLE',
  ],
  assistance_list_aid_calls: ['OPEN', 'CLOSED', 'SUSPENDED'],
  assistance_list_student_applications: [
    'SUBMITTED',
    'APPROVED',
    'REJECTED',
    'CANCELLED',
  ],
};

function validField(name: string, key: string, value: unknown) {
  if (identifiers.includes(key)) return validId(value);
  if (registrations.includes(key))
    return typeof value === 'string' && /^\d+$/.test(value);
  if (key === 'priority')
    return ['LOW', 'MEDIUM', 'HIGH', 'URGENT'].includes(value as string);
  if (key === 'status' && statuses[name])
    return statuses[name].includes(value as string);
  if (key === 'type' && name.startsWith('neabi_'))
    return ['EXTENSION', 'RESEARCH', 'TEACH', 'INTEGRATED'].includes(
      value as string,
    );
  if (key.endsWith('Quantity') || key === 'quantity')
    return (
      typeof value === 'number' &&
      Number.isSafeInteger(value) &&
      value >= (key === 'availableQuantity' ? 0 : 1)
    );
  if (dateFields.includes(key)) {
    const dateOnly = key === 'dueDate' || name.includes('project');
    return dateOnly
      ? day.safeParse(value).success
      : Number.isFinite(timestamp(value));
  }
  if (typeof value === 'number') return Number.isFinite(value);
  return typeof value === 'string'
    ? value.trim().length > 0
    : typeof value === 'boolean';
}

// Only defaults applied by the creation DTOs or service. Never default a
// filter or PATCH, or change the original arguments in the execution trace.
function effective(name: string, args: Args): Args {
  switch (name) {
    case 'napne_create_request':
      return { priority: 'MEDIUM', ...args };
    case 'neabi_create_event':
      return { status: 'PLANNED', ...args };
    case 'neabi_create_project':
      return { status: 'PLANNING', ...args };
    case 'library_create_material': {
      const material = { totalQuantity: 1, ...args };
      return { availableQuantity: material.totalQuantity, ...material };
    }
    default:
      return args;
  }
}

export function matches(
  tool: ExpectedTools,
  args: Args,
  dynamicField?: string,
) {
  return matchesProvided(
    { ...tool, arguments: effective(tool.name, tool.arguments ?? {}) },
    effective(tool.name, args),
    dynamicField,
  );
}

export function matchesProvided(
  tool: ExpectedTools,
  args: Args,
  dynamicField?: string,
) {
  const expected = tool.arguments ?? {};
  if (
    Object.keys(args).some(
      (key) => key !== dynamicField && !Object.hasOwn(expected, key),
    )
  )
    return false;
  // No benchmark prompt supplies database UUIDs. A named source is mandatory.
  if (
    Object.keys(args).some(
      (key) => identifiers.includes(key) && key !== dynamicField,
    )
  )
    return false;
  if (dynamicField && !validId(args[dynamicField])) return false;
  if (
    'startDate' in args &&
    'endDate' in args &&
    !(Date.parse(String(args.startDate)) < Date.parse(String(args.endDate)))
  )
    return false;
  if (
    'availableQuantity' in args &&
    'totalQuantity' in args &&
    Number(args.availableQuantity) > Number(args.totalQuantity)
  )
    return false;
  for (const [key, value] of Object.entries(expected)) {
    const actual = args[key];
    if (!validField(tool.name, key, actual)) return false;
    if (tool.semanticFields?.some((field) => field === key)) {
      if (typeof actual !== 'string' || actual.trim().length < 3) return false;
      continue;
    }
    if (actual === value) continue;
    if (
      ['title', 'description', 'location', 'name'].includes(key) &&
      typeof actual === 'string'
    ) {
      if (tool.textEquivalents?.[key]?.includes(actual)) continue;
      if (
        isQuery(tool.name) &&
        key !== 'description' &&
        actual.toLowerCase() === String(value).toLowerCase()
      )
        continue;
    }
    if (dateFields.includes(key) && timestamp(actual) === timestamp(value))
      continue;
    return false;
  }
  return true;
}

// The API stores date-only arguments at midnight UTC and returns ISO instants.
export function reflects(row: Args, args: Args, query: boolean) {
  for (const [key, value] of Object.entries(args)) {
    const actual = row[key];
    if (actual === value) continue;
    if (
      query &&
      ['title', 'location', 'name', 'requestingSector'].includes(key) &&
      typeof actual === 'string' &&
      actual.toLowerCase().includes(String(value).toLowerCase())
    )
      continue;
    if (
      dateFields.includes(key) &&
      timestamp(actual) === Date.parse(String(value))
    )
      continue;
    return false;
  }
  return true;
}

export function confirmed(
  name: string,
  args: Args,
  output: unknown,
  expectedEmpty = false,
) {
  if (isQuery(name)) {
    if (!Array.isArray(output)) return false;
    if (!output.length) return expectedEmpty;
    if (expectedEmpty) return false;
    const seen = new Set<string>();
    for (const row of output) {
      if (
        !isRecord(row) ||
        !validId(row.id) ||
        seen.has(row.id) ||
        !reflects(row, args, true)
      )
        return false;
      seen.add(row.id);
    }
    return true;
  }
  if (
    !isRecord(output) ||
    !validId(output.id) ||
    !reflects(output, effective(name, args), false)
  )
    return false;
  // An omitted optional field must not silently acquire a value or a link.
  const optional = nullableFields[name] ?? [];
  if (optional.some((key) => !Object.hasOwn(args, key) && output[key] != null))
    return false;
  if (name === 'library_create_solicitation' || name === 'napne_create_request')
    return output.status === 'OPEN';
  if (name === 'library_create_loan') return output.status === 'ACTIVE';
  if (name === 'assistance_submit_application')
    return output.status === 'SUBMITTED';
  return true;
}

const nullableFields: Record<string, string[]> = {
  neabi_create_event: ['projectId'],
  napne_create_request: ['technologyId', 'requesterId'],
  library_create_solicitation: ['requesterId'],
  library_create_material: [
    'author',
    'type',
    'description',
    'accessibleFormat',
  ],
};
