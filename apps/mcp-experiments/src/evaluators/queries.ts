import type { Row, Snapshot } from '../benchmark/session.js';
import {
  confirmed,
  isQuery,
  isRecord,
  reflects,
  timestamp,
  validId,
  type Args,
} from './contracts.js';
import type { Evidence } from './evidence.js';

const lists: Record<string, string> = {
  library_list_materials: 'materiais',
  library_list_loans: 'loans',
  library_list_solicitations: 'solicitations',
  napne_list_requests: 'requests',
  napne_list_technologies: 'assistive_technologies',
  neabi_list_events: 'Event',
  neabi_list_projects: 'Project',
  assistance_list_aid_calls: 'AidCall',
  assistance_list_student_applications: 'Application',
};

export const inserts: Record<string, string> = {
  library_create_loan: 'loans',
  library_create_solicitation: 'solicitations',
  library_create_material: 'materiais',
  napne_create_request: 'requests',
  neabi_create_event: 'Event',
  neabi_create_project: 'Project',
  assistance_submit_application: 'Application',
};

export function filteredRows(state: Snapshot, name: string, args: Args) {
  return state[lists[name]]?.filter((row) => reflects(row, args, true));
}

// Compare domain columns only. REST can additionally expand relations and
// the database has technical timestamps that are not part of the task.
const ignored = new Set([
  'createdAt',
  'updatedAt',
  'material',
  'technology',
  'aidCall',
  '_count',
]);
const dates = new Set([
  'openAt',
  'closesAt',
  'startDate',
  'endDate',
  'loanDate',
  'dueDate',
  'returnedAt',
  'submittedAt',
]);

function mismatch(expected: Row[] | undefined, output: unknown) {
  if (!expected) return 'unavailable reference table';
  if (!Array.isArray(output)) return 'unreadable list';
  if (output.length !== expected.length)
    return 'expected ' + expected.length + ' rows, received ' + output.length;
  const remaining = new Map(expected.map((row) => [row.id, row]));
  for (const row of output) {
    if (!isRecord(row) || !validId(row.id)) return 'invalid row identifier';
    const reference = remaining.get(row.id);
    if (!reference) return 'unknown or duplicate identifier: ' + row.id;
    remaining.delete(row.id);
    for (const [key, value] of Object.entries(reference)) {
      if (ignored.has(key) || row[key] === value) continue;
      if (dates.has(key) && timestamp(row[key]) === timestamp(value)) continue;
      return 'inconsistent field: ' + row.id + '.' + key;
    }
  }
}

// Walk the actual execution order, independently of the order of the rules.
// Apply only confirmed benchmark creations. SQL persistence is checked separately.
export function queryIssues(before: Snapshot, trace: Evidence[]) {
  const state = { ...before };
  const issues = new Map<number, string>();
  for (const { call, success, output, index } of trace) {
    if (!success) continue;
    const { name, arguments: args } = call;
    if (isQuery(name)) {
      const problem = mismatch(filteredRows(state, name, args), output);
      if (problem) issues.set(index, problem);
      continue;
    }
    const table = inserts[name];
    if (!table || !isRecord(output) || !confirmed(name, args, output)) continue;
    if (state[table]) state[table] = [...state[table], output as Row];
    if (table === 'loans' && state.materiais) {
      state.materiais = state.materiais.map((book) =>
        book.id === args.materialId
          ? { ...book, availableQuantity: Number(book.availableQuantity) - 1 }
          : book,
      );
    }
  }
  return issues;
}
