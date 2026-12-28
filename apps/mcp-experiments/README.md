# MCP experiments

Follow the [isolated setup and offline replay guide](ISOLATION.md) before running scenarios.
Each scenario replaces all domain records in four dedicated experimental databases.
Run these commands from the **repository root**. Install dependencies once
with `npm --prefix apps/mcp-experiments ci`. See the [local setup](../../README.md#local-experiment-client)
for the MCP and Ollama settings. The standalone `--` passes options through npm.

| Command | Behavior |
| --- | --- |
| `npm --prefix apps/mcp-experiments run dev -- --list-tools` | Print MCP tool names and exit. Only `MCP_SERVER_URL` is required. No inference or report. |
| `npm --prefix apps/mcp-experiments run benchmark -- --scenario sc-7` | Run just sc-7 with deterministic checks. |
| `npm --prefix apps/mcp-experiments run benchmark -- --scenario sc-7 --no-judge` | Run sc-7 with deterministic checks only. |
| `npm --prefix apps/mcp-experiments run benchmark -- --no-judge` | Run the full suite without the semantic judge. |
| `npm --prefix apps/mcp-experiments run benchmark` | Run the full suite in the original order with deterministic checks. |

The default `core` suite keeps the 30 original scenarios. Use `npm --prefix apps/mcp-experiments run benchmark -- --suite coordination --domain-context` for SC14 and SC31–33. The optional `--domain-context` supplies the same fixed clock and vocabulary in every treatment. Keep this option constant across comparison groups. See the [experiment protocol](BENCHMARK.md#sprint-93--coordenação-intersetorial).

To continue a closed, failed collection after checking the stack, follow the [manual resume procedure](ISOLATION.md#retomada-manual). Use `npm --prefix apps/mcp-experiments run benchmark -- --resume results/UUID.jsonl` alone. This resets the databases for each pending trial and never retries a started trial.

Run the [independent semantic judge](BENCHMARK.md#julgamento-independente) separately on an agent JSONL. The benchmark always defers judgment. The legacy `--no-judge` flag remains accepted.

Use one exact [scenario ID](src/scenarios/scenarios.ts). Missing, unknown or
repeated IDs and combining `--scenario` with `--list-tools` cause an error.

**Scenarios can modify the database.** The agent still calls Ollama and can
use MCP tools with `--no-judge`. Reports under `apps/mcp-experiments/results/`
then contain `judgeEnabled: false` and `results[].evaluation.llmEvaluation: null`.
The deterministic checks remain available. No semantic pass or fail is assigned.

## Offline regression tests

The test command builds the module, runs the Vitest suite and executes the original Node regression tests. All external calls are simulated.

```bash
npm --prefix apps/mcp-experiments test
```

## Agent policy and trace

Configure the agent in `apps/mcp-experiments/.env` or export variables before starting the CLI. The report saves the effective policy in each scenario's `execution.policy`. Limits are positive integers.

| Variable | Default | Scope |
| --- | --- | --- |
| `AGENT_ERROR_POLICY` | `fail-fast` | Stop at the first tool error. Use `recover` to allow a new model decision after an unknown tool, locally rejected arguments or a failed read. |
| `AGENT_MAX_ROUNDS` | `10` | Model turns, including the final response. |
| `AGENT_MAX_CALLS` | `100` | Tool requests per scenario across all rounds. Excess requests are recorded and blocked. At the exact limit the model may still return a final answer. |
| `AGENT_TIMEOUT_MS` | `1800000` | Elapsed time across all Ollama agent requests and MCP calls in one scenario. Discovery, the separate judge and report writing are outside this budget. |

For a diagnostic run with bounded recovery, use the following command from the repository root.

```bash
AGENT_ERROR_POLICY=recover AGENT_MAX_ROUNDS=5 AGENT_MAX_CALLS=8 AGENT_TIMEOUT_MS=120000 \
  npm --prefix apps/mcp-experiments run benchmark -- --scenario sc-7 --no-judge
```

A tool failure interrupts the remaining batch. Recovery gives the model the error and the skipped requests in its next turn. The client never resends a batch automatically. Only an explicit MCP `readOnlyHint: true` permits recovery after an attempted tool fails. A failed operation with possible side effects ends the scenario with `writeOutcomeUnknown: true`. Cancellation cannot establish whether the server committed a change. Check the database and wait for pending writes to settle before resuming the remaining trials.

The client checks write arguments locally against the published JSON Schema and forwards the original arguments unchanged. An `invalid_arguments` rejection is blocked before dispatch. An unreadable schema stops the scenario with `invalid_schema`. Validation rules not expressed in the schema may still fail remotely. A remote error message alone cannot prove that a write had no effect.

### Reading a scenario report

- `execution.toolCalls` lists all requests in order with a UUID, one-based round, name, arguments, status and any result, duration or error. Join the UUID to `chatHistory[].callIds` on assistant messages, `chatHistory[].callId` on tool messages and `metrics.tools.executions[].id` on attempted calls. Local IDs and the oracle stay outside the agent prompt.
- `callsRequested = callsAttempted + callsBlocked + callsNotAttempted`. Blocked calls were explicitly refused. A skipped batch tail is recorded as `not_attempted`.
- `callsAttempted = callsSucceeded + callsFailed`. Only actual MCP attempts contribute to tool latency. A later recovery preserves the failed attempt and its error.
- `execution.stopReason` distinguishes `final_response`, `round_limit`, `call_limit`, `timeout`, `model_length_limit`, `model_incomplete`, `model_invalid`, `model_error`, `invalid_arguments`, `invalid_schema`, `unknown_tool`, `tool_error` and `write_outcome_unknown`. Timeout takes precedence when a write times out. Every non-streaming turn must have `done: true`, `done_reason: "stop"`, an assistant message with string content and either valid calls or nonblank text. One malformed request blocks the entire turn. The journal stores the original `raw.rejectedResponse`, an invalid inference and blocked traces for identifiable requests. Malformed entries remain in the raw payload only.
- `execution.loopCompleted` and the compatibility field `execution.completed` are true only for a normal final response.
- Keep reports private. They contain raw arguments, model messages, MCP payloads and errors.

## Reproducible batches and exports

See the [Sprint 7 protocol](BENCHMARK.md#métricas-e-reprodutibilidade-da-sprint-7) for manifest verification, model seeds, timing definitions and handling of incomplete runs.

```bash
npm --prefix apps/mcp-experiments run benchmark -- --repetitions 3 --order-seed 20261228
npm --prefix apps/mcp-experiments run export -- results/UUID.jsonl
```
