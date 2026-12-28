import type { CallToolResult } from '@modelcontextprotocol/client';
import type { Message } from 'ollama';

export type Rejection =
  'model_invalid' | 'model_incomplete' | 'model_length_limit';
export type StopReason =
  | 'final_response'
  | 'round_limit'
  | 'call_limit'
  | 'timeout'
  | 'model_error'
  | Rejection
  | 'invalid_arguments'
  | 'invalid_schema'
  | 'unknown_tool'
  | 'tool_error'
  | 'write_outcome_unknown';

export type CallStatus = 'succeeded' | 'failed' | 'blocked' | 'not_attempted';

export type CallTrace = {
  id: string;
  round: number;
  name: string;
  arguments: Record<string, unknown>;
  status: CallStatus;
  durationMs?: number;
  result?: CallToolResult;
  error?: {
    reason:
      | 'unknown_tool'
      | 'mcp_error'
      | 'transport_error'
      | 'timeout'
      | 'call_limit'
      | Rejection
      | 'invalid_arguments'
      | 'invalid_schema'
      | 'batch_interrupted';
    message: string;
  };
  writeOutcomeUnknown?: boolean;
};

export type TraceMessage = Message & {
  round?: number;
  callId?: string;
  callIds?: string[];
};
