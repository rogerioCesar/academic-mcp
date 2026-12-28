import type { TraceMessage } from '../types/agent.js';
import type { ExpectedTools } from '../types/scenarios.types.js';
import type { ExperimentMetrics } from '../types/metrics.types.js';
import {
  confirmed,
  isQuery,
  matches,
  matchesProvided,
  timestamp,
} from './contracts.js';
import type { Snapshot } from '../benchmark/session.js';
import { queryIssues } from './queries.js';
import { evidence, precedes, type Call, type Evidence } from './evidence.js';
import {
  binding,
  descriptionSources,
  includesValues,
  targets,
  referenceTargets,
} from './dependencies.js';
import { Dimension, selection } from './selection.js';

function evaluatePath(
  rules: ExpectedTools[],
  trace: Evidence[],
  now: number,
  problems?: Map<number, string>,
  before?: Snapshot,
) {
  const required: string[] = [],
    missing: string[] = [],
    optional: string[] = [],
    alternatives: string[] = [],
    unresolved: string[] = [],
    unresolvedRequested: string[] = [],
    unobserved: string[] = [];
  const unexpected = new Set(trace.map((e) => e.call.name));
  // Keep temporal evidence separate from evidence that the data was correct.
  const observed = new Map<string, Evidence[]>();
  const proof = new Map<string, Evidence[]>();
  const args = new Dimension(),
    provided = new Dimension(),
    integrity = new Dimension(),
    queries = new Dimension(),
    order = new Dimension(),
    data = new Dimension(),
    conditions = new Dimension(),
    opportunities = new Dimension(),
    transfers = new Dimension(),
    completion = new Dimension();
  const repetitions = new Dimension();
  const previous = new Set<string>();
  for (const { call, success } of trace) {
    const key = JSON.stringify([
      call.name,
      Object.entries(call.arguments).sort(([a], [b]) => a.localeCompare(b)),
    ]);
    repetitions.check(
      !previous.has(key),
      call.name + ': repeated after success',
    );
    if (success) previous.add(key);
  }

  for (const tool of rules) {
    const { name, when } = tool;
    const variants = [
      tool,
      ...(tool.alternatives ?? []).map((alt) => ({ ...tool, ...alt })),
    ];
    const requests = trace.filter((e) =>
      variants.some((v) => v.name === e.call.name),
    );
    observed.set(name, requests);
    const from = binding(tool);
    const sources = from ? proof.get(from.tool) : undefined;
    const source = requests.length
      ? sources?.findLast((p) => precedes(p, requests[0]))
      : sources?.at(-1);
    const eligible = when ? targets(tool, source?.output, now) : undefined;
    const used = requests.length > 0;
    if (when) {
      const expected = before
        ? referenceTargets(tool, rules, before, now)
        : eligible;
      if (!expected) {
        unresolved.push(name);
        if (used) unresolvedRequested.push(name);
      }
      if (!eligible) unobserved.push(name);
      const active = Boolean(expected?.length);
      const witnessed =
        !!expected && !!eligible && Boolean(eligible.length) === active;
      conditions.check(
        witnessed && used === active,
        name +
          (!witnessed
            ? ': unknown condition'
            : active
              ? ': required'
              : ': forbidden'),
      );
      if (!active) {
        if (!expected)
          for (const variant of variants) unexpected.delete(variant.name);
        opportunities.check(
          witnessed && !used,
          name + ': unverified abstention',
        );
        completion.check(
          witnessed && !used,
          name + ': conditional action unresolved or forbidden',
        );
        if (used && from) {
          for (const request of requests) {
            order.check(
              observed.get(from.tool)?.some((p) => precedes(p, request)) ??
                false,
              name + ': missing prior result',
            );
            data.check(false, name + ': no eligible target');
          }
        }
        continue;
      }
    }
    for (const variant of variants) unexpected.delete(variant.name);
    if (tool.optional && !when) {
      if (used) optional.push(name);
    } else {
      required.push(name);
      if (!used) missing.push(name);
    }
    const dependencies = new Set(tool.after ?? []);
    if (from) dependencies.add(from.tool);
    const inputs = descriptionSources(tool);
    const carried = new Set<string>();
    for (const input of inputs) dependencies.add(input.tool);
    const successes: Evidence[] = [];
    for (const e of requests) {
      const call = e.call;
      const label = call.id ?? String(e.index + 1);
      const issue = name + ' #' + label;
      const variant = variants.find(
        (v) => v.name === call.name && matches(v, call.arguments, from?.field),
      );
      if (variant && variant !== tool) alternatives.push(call.name);
      let ordered = true;
      for (const dependency of dependencies) {
        const prior =
          observed.get(dependency)?.some((p) => precedes(p, e)) ?? false;
        if (!order.check(prior, issue + ': requires earlier ' + dependency))
          ordered = false;
      }
      let linked = true;
      if (from) {
        const prior = proof.get(from.tool)?.findLast((p) => precedes(p, e));
        const ids = targets(tool, prior?.output, now);
        linked = data.check(
          Boolean(ids?.includes(call.arguments[from.field] as string)),
          issue + ': unverified ' + from.field,
        );
      }
      for (const input of inputs) {
        const prior = proof.get(input.tool)?.findLast((p) => precedes(p, e));
        const present = data.check(
          includesValues(
            prior?.output,
            input.field,
            call.arguments.description,
          ),
          issue + ': unverified ' + input.field + ' from ' + input.tool,
        );
        linked = present && linked;
        // Score each source separately, even if a different source was omitted.
        if (
          present &&
          variant &&
          e.success &&
          confirmed(call.name, call.arguments, e.output)
        )
          carried.add(input.tool);
      }
      const correct = args.check(
        Boolean(variant) && (!from || linked),
        issue + ': incorrect arguments',
      );
      provided.check(
        (!from || linked) &&
          variants.some(
            (v) =>
              v.name === call.name &&
              matchesProvided(v, call.arguments, from?.field),
          ),
        issue + ': arguments differ before defaults',
      );
      if (problems && correct && e.success && isQuery(call.name)) {
        const problem = problems.get(e.index);
        if (!integrity.check(!problem, issue + ': ' + problem)) continue;
      }
      const verified =
        correct &&
        ordered &&
        linked &&
        e.success &&
        confirmed(call.name, call.arguments, e.output, tool.expectedEmpty);
      if (verified) successes.push(e);
    }
    proof.set(name, successes);
    if (isQuery(name) && (used || !tool.optional))
      queries.check(
        successes.length > 0,
        name + ': missing or inconsistent result',
      );
    if (!tool.optional || when) {
      const duplicateWrite =
        /_create_|_submit_/.test(name) &&
        requests.filter((e) => e.success).length > 1;
      for (const input of inputs)
        transfers.check(
          !duplicateWrite && carried.has(input.tool),
          input.tool + ' -> ' + name + ': missing or duplicated transfer',
        );
      const fulfilled = successes.length > 0 && !duplicateWrite;
      if (dependencies.size || when)
        opportunities.check(fulfilled, name + ': missing coordinated result');
      completion.check(
        fulfilled,
        name +
          (duplicateWrite ? ': multiple mutations' : ': no confirmed result'),
      );
    }
  }

  const toolSelection = selection(
    required,
    missing,
    [...unexpected],
    optional,
    [...new Set(alternatives)],
    unresolved,
    unresolvedRequested,
  );
  const coordination = [order, data, conditions].filter((d) => d.total > 0);
  return {
    toolSelection,
    argumentAccuracy: args.result(),
    argumentAccuracyBeforeDefaults: provided.result(),
    queryIntegrity: integrity.result(),
    repetitions: repetitions.result(),
    orderDependencies: order.result(),
    dataDependencies: data.result(),
    conditionalOperations: { ...conditions.result(), unobserved },
    coordinationOpportunities: opportunities.result(),
    intersectorTransfers: transfers.result(),
    coordination: {
      passed: coordination.length
        ? !coordination.some((d) => d.issues.length)
        : null,
      issues: coordination.flatMap((d) => d.issues),
    },
    queryResults: queries.result(),
    taskCompletion: completion.result(),
  };
}

export function evaluateScenario(
  expectedTools: ExpectedTools[],
  toolCalls: Call[],
  metrics: ExperimentMetrics,
  history: TraceMessage[],
  referenceTime: string,
  alternativePaths: ExpectedTools[][] = [],
  before?: Snapshot,
) {
  const trace = evidence(toolCalls, metrics, history);
  const problems = before ? queryIssues(before, trace) : undefined;
  const execution = new Dimension();
  for (const [index, attempt] of metrics.tools.executions.entries()) {
    const entry = attempt.id
      ? trace.find((e) => e.call.id === attempt.id)
      : trace[index];
    execution.check(
      Boolean(entry?.success),
      attempt.toolName + ': failed attempt',
    );
  }
  const paths = [expectedTools, ...alternativePaths].map(
    (rules, pathIndex) => ({
      pathIndex,
      ...evaluatePath(rules, trace, timestamp(referenceTime), problems, before),
    }),
  );
  // Choose one whole route by selection, then argument errors. No mixing successful substeps.
  const distance = ({ toolSelection: s }: (typeof paths)[number]) =>
    s.fn + s.fp + s.unresolved.length;
  const best = paths.reduce((a, b) => {
    const difference = distance(b) - distance(a);
    if (difference !== 0) return difference < 0 ? b : a;
    return b.argumentAccuracy.issues.length < a.argumentAccuracy.issues.length
      ? b
      : a;
  });
  return { ...best, toolExecution: execution.result() };
}
