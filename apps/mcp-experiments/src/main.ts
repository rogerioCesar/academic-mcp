import 'dotenv/config';
import { parseArgs } from 'node:util';
import { McpClient } from './clients/mcp.client.js';
import { OllamaClient } from './clients/ollama.client.js';
import { getExperimentConfig } from './config/variables.js';
import { benchmarkReference } from './scenarios/reference.js';
import { scenarios } from './scenarios/scenarios.js';
import { executeScenario } from './runner.js';
import { createReport } from './utils/create-report.js';
import { Evaluator } from './evaluators/llm-evaluator.js';

export async function main(args: string[]) {
  const { values } = parseArgs({
    args,
    options: {
      'list-tools': { type: 'boolean' },
      scenario: { type: 'string', multiple: true },
      'no-judge': { type: 'boolean' },
    },
  });
  if (values.scenario && values.scenario.length > 1) {
    throw new Error('Specify --scenario only once.');
  }
  const id = values.scenario?.[0];
  const selected =
    id === undefined ? scenarios : scenarios.filter((s) => s.id === id);
  if (!selected.length) {
    throw new Error(`Unknown scenario: ${id}`);
  }
  if (values['list-tools'] && id !== undefined) {
    throw new Error('Use --list-tools separately from --scenario.');
  }

  const config = values['list-tools'] ? null : getExperimentConfig();
  const reference = process.env.EXPERIMENT_REFERENCE_TIME;
  if (config && reference) {
    const date = new Date(reference);
    if (
      !Number.isFinite(date.getTime()) ||
      date.toISOString().replace('.000Z', 'Z') !== reference
    ) {
      throw new Error('Invalid UTC timestamp for EXPERIMENT_REFERENCE_TIME');
    }
  }
  if (config && reference !== benchmarkReference) {
    console.warn(
      '[BENCHMARK] Outside the reference configuration. Set EXPERIMENT_REFERENCE_TIME=' +
        benchmarkReference +
        ' for both APIs and the runner.',
    );
  }
  const mcp = new McpClient();
  try {
    await mcp.connect();
    console.log('[INFO] MCP connected successfully.');

    const tools = await mcp.listTools();
    console.log(`${tools.length} tools loaded.`);

    if (!config) {
      for (const tool of tools) console.log(tool.name);
      return;
    }

    const { model, host, descriptionType } = config;
    console.log(`[INFO] Model: ${model}`);
    const ollama = new OllamaClient(model, mcp, host);
    const llmEvaluator = values['no-judge'] ? null : new Evaluator(model, host);
    const results = [];

    for (const [i, scenario] of selected.entries()) {
      console.log(`\n[INFO] Scenario ${i + 1}/${selected.length}`);

      const result = await executeScenario(
        tools,
        scenario,
        ollama,
        llmEvaluator,
      );

      results.push(result);
      console.log(
        `[INFO] Scenario ${scenario.id} stopped: ${result.execution.stopReason}`,
      );
    }

    await createReport(`single-${model}-${descriptionType}`, results, {
      model,
      descriptionType,
      judgeEnabled: llmEvaluator !== null,
    });
  } finally {
    await mcp.close();
  }
}

if (require.main === module) {
  main(process.argv.slice(2)).catch((error) => {
    console.error(error instanceof Error ? error.message : error);
    process.exitCode = 1;
  });
}
