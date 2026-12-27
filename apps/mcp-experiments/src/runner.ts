import { Tool } from '@modelcontextprotocol/client';
import { OllamaClient } from './clients/ollama.client.js';
import { Scenario } from './types/scenarios.types.js';
import { score as scoreRun } from './benchmark/score.js';
import type { Raw, Change } from './benchmark/effects.js';
import type { Snapshot } from './benchmark/session.js';
import { Evaluator } from './evaluators/llm-evaluator.js';

export async function executeScenario(
  tools: Tool[],
  scenario: Scenario,
  ollama: OllamaClient,
  evaluator: Evaluator | null,
  observe?: (raw: Raw) => Promise<{ before: Snapshot; diff: Change[] }>,
) {
  console.log(`[RUNNER] Running scenario: ${scenario.id}`);
  console.log(`[RUNNER] Scenario prompt: ${scenario.prompt}`);

  console.log(
    '[RUNNER] Expected tools:',
    scenario.expectedTools.map((tool) => tool.name),
  );

  const referenceTime =
    process.env.EXPERIMENT_REFERENCE_TIME || new Date().toISOString();
  const raw = await ollama.chat(scenario.prompt, tools);
  const observation = await observe?.(raw);
  const {
    loopCompleted,
    stopReason,
    rounds,
    policy,
    executionError,
    toolCalls,
    metrics,
    history,
  } = raw;
  const { evaluation, databaseEffects } = scoreRun(
    scenario,
    raw,
    referenceTime,
    observation,
  );

  console.log(
    '\n[RESULT] Tools called:',
    toolCalls.map(({ name }) => name),
  );
  console.log('[RESULT] Deterministic evaluation:', evaluation);

  let llmEvaluation = null;
  let judgeError: string | undefined;
  const finalAnswer = loopCompleted
    ? history.at(-1)?.content.trim() || null
    : null;
  if (evaluator) {
    const rules =
      evaluation.pathIndex === 0
        ? scenario.expectedTools
        : scenario.alternativePaths![evaluation.pathIndex - 1];
    const draftedText = rules.flatMap((rule) =>
      toolCalls
        .filter(
          (call) =>
            call.status === 'succeeded' &&
            (call.name === rule.name ||
              rule.alternatives?.some((a) => a.name === call.name)),
        )
        .flatMap((call) =>
          (rule.semanticFields ?? []).flatMap((field) => {
            const text = call.arguments[field];
            return typeof text === 'string' ? [{ field, text }] : [];
          }),
        ),
    );
    try {
      llmEvaluation = await evaluator.evaluate({
        prompt: scenario.prompt,
        referenceTime,
        finalAnswer,
        draftedText,
      });
    } catch (error) {
      // Preserve the agent trace even if the independent judge is unavailable.
      judgeError = error instanceof Error ? error.message : String(error);
    }
  } else {
    console.log('[INFO] Semantic evaluation disabled (--no-judge).');
  }

  // Language can never compensate for a missing or unconfirmed operation.
  const score = llmEvaluation?.language?.score;
  const activityCompleted =
    typeof score === 'number' &&
    Number.isInteger(score) &&
    score >= 0 &&
    score <= 4 &&
    !toolCalls.some((c) => c.writeOutcomeUnknown)
      ? databaseEffects?.passed !== false &&
        evaluation.taskCompletion.passed === true &&
        finalAnswer !== null &&
        score >= 3
      : null;
  return {
    scenario: {
      referenceTime,
      scenarioId: scenario.id,
      scenarioName: scenario.name,
      complexity: scenario.complexity,
      sectors: scenario.sectors,
      expectedTools: scenario.expectedTools,
      alternativePaths: scenario.alternativePaths,
    },

    execution: {
      completed: loopCompleted,
      loopCompleted,
      stopReason,
      rounds,
      policy,
      toolCalls,
      error: executionError,
    },

    evaluation: {
      deterministicEvaluation: evaluation,
      databaseEffects,
      llmEvaluation,
      judgeError,
      activityCompleted,
    },

    metrics,
    chatHistory: history,
  };
}
