import type { ToolsMetrics } from '../types/metrics.types.js';

type ResponseStats = {
  prompt_eval_count?: number;
  eval_count?: number;
  load_duration?: number;
  total_duration?: number;
  prompt_eval_duration?: number;
  eval_duration?: number;
  done_reason?: string;
};
function numberOrNull(value?: number) {
  return typeof value === 'number' && Number.isFinite(value) && value >= 0
    ? value
    : null;
}
function milliseconds(ns?: number) {
  return numberOrNull(ns) === null ? null : ns! / 1e6;
}
export function inference(
  round: number,
  latencyMs: number,
  status: 'success' | 'invalid' | 'timeout' | 'error',
  response?: ResponseStats,
) {
  return {
    round,
    latencyMs,
    status,
    doneReason:
      typeof response?.done_reason === 'string' && response.done_reason
        ? response.done_reason
        : status === 'success'
          ? 'unknown'
          : status,
    inputTokens: numberOrNull(response?.prompt_eval_count),
    outputTokens: numberOrNull(response?.eval_count),
    loadMs: milliseconds(response?.load_duration),
    promptMs: milliseconds(response?.prompt_eval_duration),
    generationMs: milliseconds(response?.eval_duration),
    serverMs: milliseconds(response?.total_duration),
  };
}
export type Inference = ReturnType<typeof inference>;
export function aggregate(
  inferences: Inference[],
  tools: ToolsMetrics,
  wallMs: number,
) {
  const sum = (
    field:
      | 'inputTokens'
      | 'outputTokens'
      | 'loadMs'
      | 'promptMs'
      | 'generationMs'
      | 'serverMs',
  ) => {
    let total = 0;
    for (const row of inferences) {
      const value = row[field];
      if (value === null) return null;
      total += value;
    }
    return total;
  };
  const totalInputTokens = sum('inputTokens'),
    totalOutputTokens = sum('outputTokens'),
    totalGenerationMs = sum('generationMs');
  const totalToolExecutionMs = tools.executions.reduce(
    (s, c) => s + c.durationMs,
    0,
  );
  const totalInferenceMs = inferences.reduce((s, c) => s + c.latencyMs, 0);
  return {
    tools,
    inferences,
    latency: {
      totalDurationMs: wallMs,
      totalToolExecutionMs,
      totalInferenceMs,
      averageToolLatencyMs: tools.executions.length
        ? totalToolExecutionMs / tools.executions.length
        : null,
      averageModelLatencyMs: inferences.length
        ? totalInferenceMs / inferences.length
        : null,
    },
    tokens: {
      initialPromptTokens: inferences[0]?.inputTokens ?? null,
      totalInputTokens,
      totalOutputTokens,
      totalTokens:
        totalInputTokens === null || totalOutputTokens === null
          ? null
          : totalInputTokens + totalOutputTokens,
    },
    model: {
      modelRequests: inferences.length,
      totalGenerationMs,
      totalPromptEvalDurationMs: sum('promptMs'),
      totalLoadDurationMs: sum('loadMs'),
      totalDurationMs: sum('serverMs'),
      tokensPerSecond:
        totalGenerationMs && totalOutputTokens !== null
          ? (1000 * totalOutputTokens) / totalGenerationMs
          : null,
    },
  };
}
