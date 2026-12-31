import { supplementary } from '../evaluators/supplementary-metrics.js';
import { evaluateScenario } from '../evaluators/deterministic-evaluator.js';
import type { Scenario } from '../types/scenarios.types.js';
import type { Snapshot } from './session.js';
import { type Raw, type Change, verifyEffects } from './effects.js';

export function score(
  scenario: Scenario,
  raw: Raw,
  referenceTime: string,
  observation?: { before: Snapshot; diff?: Change[] },
) {
  const evaluation = evaluateScenario(
    scenario.expectedTools,
    raw.toolCalls,
    raw.metrics,
    raw.history,
    referenceTime,
    scenario.alternativePaths,
    observation?.before,
  );
  const databaseEffects = observation?.diff
    ? verifyEffects(
        scenario,
        raw,
        observation.before,
        observation.diff,
        referenceTime,
        evaluation.pathIndex,
      )
    : null;
  return {
    evaluation,
    databaseEffects,
    supplementaryMetrics: supplementary(raw),
  };
}
