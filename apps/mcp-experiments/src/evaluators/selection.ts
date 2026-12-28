function ratio(n: number, d: number) {
  return d === 0 ? null : n / d;
}

export class Dimension {
  total = 0;
  issues: string[] = [];
  check(ok: boolean, issue: string) {
    this.total++;
    if (!ok) this.issues.push(issue);
    return ok;
  }
  result() {
    const correct = this.total - this.issues.length;
    return {
      total: this.total,
      correct,
      rate: ratio(correct, this.total),
      passed: this.total ? correct === this.total : null,
      issues: this.issues,
    };
  }
}

function scores(tp: number, fp: number, fn: number) {
  return {
    tp,
    fp,
    fn,
    precision: ratio(tp, tp + fp),
    recall: ratio(tp, tp + fn),
    f1: ratio(2 * tp, 2 * tp + fp + fn),
  };
}

export function selection(
  required: string[],
  missingTools: string[],
  unexpectedTools: string[],
  optionalToolsUsed: string[],
  alternativesUsed: string[],
  unresolved: string[],
  unresolvedRequested: string[] = [],
) {
  const fn = missingTools.length,
    fp = unexpectedTools.length,
    tp = required.length - fn;
  const exactMatch =
    fn || fp ? false : unresolved.length || !required.length ? null : true;
  return {
    ...scores(tp, fp, fn),
    exactMatch,
    passed: exactMatch,
    required,
    missingTools,
    unexpectedTools,
    optionalToolsUsed,
    alternativesUsed,
    unresolved,
    unresolvedRequested,
  };
}

export function aggregateSelection(rows: ReturnType<typeof selection>[]) {
  const applicable = rows.filter((r) => r.exactMatch !== null);
  const sum = (key: 'tp' | 'fp' | 'fn') => rows.reduce((n, r) => n + r[key], 0);
  const tp = sum('tp'),
    fp = sum('fp'),
    fn = sum('fn');
  const unknown = rows.reduce((n, r) => n + r.unresolved.length, 0);
  const requested = rows.reduce((n, r) => n + r.unresolvedRequested.length, 0);
  const exact = applicable.filter((r) => r.exactMatch).length;
  return {
    scenarios: rows.length,
    applicable: applicable.length,
    coverage: ratio(applicable.length, rows.length),
    unresolvedScenarios: rows.filter((r) => r.unresolved.length > 0).length,
    unresolvedConditions: unknown,
    sensitivity: {
      allActive: scores(tp + requested, fp, fn + unknown - requested),
      allInactive: scores(tp, fp + requested, fn),
    },
    exact,
    exactMatch: ratio(exact, applicable.length),
    micro: scores(tp, fp, fn),
  };
}

export function summarizeEvaluations(
  rows: {
    toolSelection: ReturnType<typeof selection>;
    conditionalOperations: { unobserved: string[]; total: number };
    coordinationOpportunities: { correct: number; total: number };
    intersectorTransfers: { correct: number; total: number };
  }[],
  planned?: number,
) {
  const conditions = rows.reduce(
    (n, r) => n + r.conditionalOperations.total,
    0,
  );
  const unobserved = rows.reduce(
    (n, r) => n + r.conditionalOperations.unobserved.length,
    0,
  );
  function totals(key: 'coordinationOpportunities' | 'intersectorTransfers') {
    const correct = rows.reduce((n, r) => n + r[key].correct, 0);
    const total = rows.reduce((n, r) => n + r[key].total, 0);
    return { correct, total, rate: ratio(correct, total) };
  }
  return {
    ...aggregateSelection(rows.map((r) => r.toolSelection)),
    planned: planned ?? null,
    agentCoverage: planned ? ratio(rows.length, planned) : null,
    conditions: {
      total: conditions,
      unobserved,
      coverage: ratio(conditions - unobserved, conditions),
    },
    coordinationOpportunities: totals('coordinationOpportunities'),
    intersectorTransfers: totals('intersectorTransfers'),
  };
}
