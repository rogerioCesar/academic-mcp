import { Tool } from '@modelcontextprotocol/client';
import { OllamaClient } from './clients/ollama.client.js';
import { Scenario } from './types/scenarios.types.js';
import { score as scoreRun } from './benchmark/score.js';
import type { Raw, Change } from './benchmark/effects.js';
import type { Snapshot } from './benchmark/session.js';

export async function executeScenario(
  tools: Tool[],
  scenario: Scenario,
  ollama: OllamaClient,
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
  const start = performance.now();
  const { evaluation, databaseEffects, supplementaryMetrics } = scoreRun(
    scenario,
    raw,
    referenceTime,
    observation,
  );

  const evaluationMs = performance.now() - start;
  console.log(
    '\n[RESULT] Tools called:',
    toolCalls.map(({ name }) => name),
  );
  console.log('[RESULT] Deterministic evaluation:', evaluation);

  return {
    evaluationMs,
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
      rejectedResponse: raw.rejectedResponse,
    },

    evaluation: {
      deterministicEvaluation: evaluation,
      supplementaryMetrics,
      databaseEffects,
      llmEvaluation: null,
      activityCompleted: null,
    },

    metrics,
    chatHistory: history,
  };
}
