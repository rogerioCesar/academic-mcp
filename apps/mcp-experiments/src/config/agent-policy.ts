export type AgentPolicy = {
  errorPolicy: 'fail-fast' | 'recover';
  maxRounds: number;
  maxCalls: number;
  timeoutMs: number;
};

function limit(name: string, value: unknown): number {
  const number = Number(value);
  if (!Number.isSafeInteger(number) || number < 1 || number > 2_147_483_647) {
    throw new Error(`${name} must be a positive integer up to 2147483647`);
  }
  return number;
}

export function agentPolicy(maxRounds?: number): AgentPolicy {
  const errorPolicy = process.env.AGENT_ERROR_POLICY ?? 'fail-fast';
  if (errorPolicy !== 'fail-fast' && errorPolicy !== 'recover') {
    throw new Error('AGENT_ERROR_POLICY must be fail-fast or recover');
  }
  return {
    errorPolicy,
    maxRounds: limit(
      'AGENT_MAX_ROUNDS',
      maxRounds ?? process.env.AGENT_MAX_ROUNDS ?? 10,
    ),
    maxCalls: limit('AGENT_MAX_CALLS', process.env.AGENT_MAX_CALLS ?? 100),
    timeoutMs: limit(
      'AGENT_TIMEOUT_MS',
      process.env.AGENT_TIMEOUT_MS ?? 1_800_000,
    ),
  };
}
