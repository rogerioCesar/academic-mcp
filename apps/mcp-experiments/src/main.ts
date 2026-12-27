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
import { openSession, type Session } from './benchmark/session.js';
import { createJournal } from './benchmark/journal.js';
import { isolatedRun, restore } from './benchmark/run.js';
import { agentPolicy } from './config/agent-policy.js';

export async function main(args: string[]) {
  const { values } = parseArgs({
    args,
    options: {
      'list-tools': { type: 'boolean' },
      'reset-only': { type: 'boolean' },
      scenario: { type: 'string', multiple: true },
      'no-judge': { type: 'boolean' },
    },
  });
  if (values.scenario && values.scenario.length > 1)
    throw new Error('Specify --scenario only once.');
  const id = values.scenario?.[0];
  const selected =
    id === undefined ? scenarios : scenarios.filter((s) => s.id === id);
  if (!selected.length) throw new Error(`Unknown scenario: ${id}`);
  if ((values['reset-only'] || values['list-tools']) && args.length !== 1)
    throw new Error('Use --reset-only or --list-tools separately.');
  if (values['list-tools']) {
    const client = new McpClient();
    try {
      await client.connect();
      for (const tool of await client.listTools()) console.log(tool.name);
    } finally {
      await client.close();
    }
    return;
  }
  if (process.env.EXPERIMENT_REFERENCE_TIME !== benchmarkReference)
    throw new Error(
      'Invalid UTC timestamp for EXPERIMENT_REFERENCE_TIME. Expected ' +
        benchmarkReference,
    );
  const config = values['reset-only'] ? null : getExperimentConfig();
  const descriptionType =
    config?.descriptionType ?? process.env.DESCRIPTION_TYPE ?? 'concise';
  const policy = agentPolicy();
  const journal = await createJournal();
  let session: Session | undefined;
  let mcp: McpClient | undefined;
  let scenarioId: string | undefined;
  try {
    await journal.append('start', {
      model: config?.model,
      descriptionType,
      referenceTime: benchmarkReference,
      policy,
      judgeEnabled: !!config && !values['no-judge'],
      node: process.version,
      scenarios: config ? selected.map((s) => s.id) : [],
    });
    session = await openSession(descriptionType);
    if (!config) {
      await restore(session, journal, 'manual');
      console.log('[RESET] All four databases verified.');
    } else {
      const { model, host } = config;
      mcp = new McpClient();
      await mcp.connect();
      const tools = await mcp.listTools();
      await journal.append('tools', { tools });
      const ollama = new OllamaClient(model, mcp, host);
      const judge = values['no-judge'] ? null : new Evaluator(model, host);
      const results = [];
      for (const scenario of selected) {
        scenarioId = scenario.id;
        const result = await isolatedRun(
          session,
          journal,
          scenario,
          (observe) => executeScenario(tools, scenario, ollama, judge, observe),
        );
        results.push(result);
        console.log(
          `[INFO] ${scenario.id}: ${result.execution.stopReason}, reset ${result.reset.resetMs.toFixed(1)} ms, effects ${result.evaluation.databaseEffects?.passed}`,
        );
      }
      await createReport(`single-${model}-${descriptionType}`, results, {
        model,
        descriptionType,
        judgeEnabled: judge !== null,
        runId: journal.runId,
      });
    }
    await journal.append('complete', {});
  } catch (error) {
    await journal.append('failure', {
      scenarioId,
      error: error instanceof Error ? error.message : String(error),
    });
    throw error;
  } finally {
    try {
      await session?.close();
      await mcp?.close();
    } finally {
      await journal.close();
    }
  }
}
if (require.main === module)
  main(process.argv.slice(2)).catch((error) => {
    console.error(error instanceof Error ? error.message : error);
    process.exitCode = 1;
  });
