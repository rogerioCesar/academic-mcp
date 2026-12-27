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
  };
}

export function aggregateSelection(rows: ReturnType<typeof selection>[]) {
  const applicable = rows.filter((r) => r.exactMatch !== null);
  const sum = (key: 'tp' | 'fp' | 'fn') =>
    applicable.reduce((n, r) => n + r[key], 0);
  const exact = applicable.filter((r) => r.exactMatch).length;
  return {
    scenarios: rows.length,
    applicable: applicable.length,
    exact,
    exactMatch: ratio(exact, applicable.length),
    micro: scores(sum('tp'), sum('fp'), sum('fn')),
  };
}
