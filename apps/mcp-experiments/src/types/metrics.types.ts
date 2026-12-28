import type { CallTrace } from './agent.js';
import type { aggregate } from '../benchmark/metrics.js';
export type ExperimentMetrics = ReturnType<typeof aggregate>;

export type ToolsMetrics = {
  callsRequested: number;
  callsAttempted: number;
  callsSucceeded: number;
  callsFailed: number;
  callsBlocked: number;
  callsNotAttempted: number;
  executions: ToolExecutionMetrics[];
};

export type ToolExecutionMetrics = Pick<
  CallTrace,
  'id' | 'round' | 'arguments' | 'error' | 'writeOutcomeUnknown'
> & {
  toolName: string;
  durationMs: number;
  success: boolean;
};
