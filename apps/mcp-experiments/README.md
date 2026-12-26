# MCP experiments

Run these commands from the **repository root**. Install dependencies once
with `npm --prefix apps/mcp-experiments ci`. See the [local setup](../../README.md#local-experiment-client)
for the MCP and Ollama settings. The standalone `--` passes options through npm.

| Command | Behavior |
| --- | --- |
| `npm --prefix apps/mcp-experiments run dev -- --list-tools` | Print MCP tool names and exit. Only `MCP_SERVER_URL` is required. No inference or report. |
| `npm --prefix apps/mcp-experiments run dev -- --scenario sc-7` | Run just sc-7 with both evaluators. |
| `npm --prefix apps/mcp-experiments run dev -- --scenario sc-7 --no-judge` | Run sc-7 with deterministic checks only. |
| `npm --prefix apps/mcp-experiments run dev -- --no-judge` | Run the full suite without the semantic judge. |
| `npm --prefix apps/mcp-experiments run dev` | Run the full suite in the original order with both evaluators. |

Use one exact [scenario ID](src/scenarios/scenarios.ts). Missing, unknown or
repeated IDs and combining `--scenario` with `--list-tools` cause an error.

**Scenarios can modify the database.** The agent still calls Ollama and can
use MCP tools with `--no-judge`. Reports under `apps/mcp-experiments/results/`
then contain `judgeEnabled: false` and `results[].evaluation.llmEvaluation: null`.
The deterministic checks remain available. No semantic pass or fail is assigned.

## Offline regression tests

Build first. The tests use the compiled code and simulate MCP, Ollama and report writes.

```bash
npm --prefix apps/mcp-experiments run build
node apps/mcp-experiments/test/cli.test.cjs
```
