import 'dotenv/config';
import { readFile } from 'node:fs/promises';
import { resumePlan, claimResume } from './benchmark/resume.js';
import { catalog, orderedTools } from './benchmark/catalog.js';
import {
  environment,
  modelIdentity,
  verifyCatalog,
} from './benchmark/provenance.js';
import { generation, schedule, type Trial } from './benchmark/plan.js';
import { parseArgs } from 'node:util';
import { McpClient } from './clients/mcp.client.js';
import { OllamaClient } from './clients/ollama.client.js';
import { getExperimentConfig } from './config/variables.js';
import { benchmarkReference } from './scenarios/reference.js';
import { suite } from './scenarios/suites.js';
import { protocol } from './benchmark/protocol.js';
import { executeScenario } from './runner.js';
import { createReport } from './utils/create-report.js';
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
      'domain-context': { type: 'boolean' },
      suite: { type: 'string', multiple: true },
      scenario: { type: 'string', multiple: true },
      resume: { type: 'string', multiple: true },
      repetitions: { type: 'string' },
      'order-seed': { type: 'string' },
      'no-judge': { type: 'boolean' },
    },
  });
  if (values.scenario && values.scenario.length > 1)
    throw new Error('Specify --scenario only once.');
  if (values.suite && values.suite.length > 1)
    throw new Error('Specify --suite only once.');
  const id = values.scenario?.[0];
  const selection = suite(values.suite?.[0]);
  const { scenarios } = selection;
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
  if (
    values.resume &&
    (values.resume.length !== 1 || Object.keys(values).length !== 1)
  )
    throw new Error('Use --resume separately.');
  const continuation =
    values.resume === undefined
      ? undefined
      : resumePlan(await readFile(values.resume[0], 'utf8'));
  const config = values['reset-only'] ? null : getExperimentConfig();
  const descriptionType =
    config?.descriptionType ?? process.env.DESCRIPTION_TYPE ?? 'concise';
  const policy = agentPolicy();
  const plan =
    continuation?.plan ??
    schedule(config ? selected : [], values.repetitions, values['order-seed']);
  const settings = generation();
  const activeSuite = continuation?.suite ?? selection;
  const inputProtocol = protocol(
    continuation?.withContext ?? values['domain-context'] ?? false,
  );
  const journal = await createJournal();
  let session: Session | undefined;
  let mcp: McpClient | undefined;
  let trial: Trial | undefined;
  let measuredMs = 0;
  try {
    const metadata = {
      suite: activeSuite.name,
      suiteVersion: activeSuite.version,
      protocol: inputProtocol,
      model: config?.model,
      generation: settings,
      transportTimeoutMs: Number(process.env.OLLAMA_TIMEOUT_MS ?? 1800000),
      resumedFrom: continuation?.resumedFrom,
      orderSeed: continuation
        ? continuation.orderSeed
        : values['order-seed'] === undefined
          ? null
          : Number(values['order-seed']),
      plan: plan.map((p) => p.trial),
      ...(await environment()),
      descriptionType,
      referenceTime: benchmarkReference,
      policy,
      judgeEnabled: false,

      scenarios: continuation
        ? continuation.scenarios
        : config
          ? selected.map((s) => s.id)
          : [],
    };
    await journal.append('start', metadata);
    session = await openSession(descriptionType);
    if (!config) {
      measuredMs = (await restore(session, journal, 'manual')).resetMs;
      console.log('[RESET] All four databases verified.');
    } else {
      const { model, host } = config;
      mcp = new McpClient();
      await mcp.connect();
      const received = await mcp.listTools();
      const tools = orderedTools(received);
      const hashes = catalog(tools);
      await journal.append('tools', {
        tools,
        hashes,
        receivedOrder: received.map((t) => t.name),
      });
      verifyCatalog(descriptionType, hashes);
      const identity = await modelIdentity(host, model);
      const validation = { ...identity, hashes, descriptionType };
      await journal.append('validated', validation);
      if (continuation) {
        continuation.check(metadata, validation, tools);
        await claimResume(journal, continuation.resumedFrom.runId);
      }
      const ollama = new OllamaClient(
        model,
        mcp,
        host,
        settings,
        inputProtocol.systemMessage,
      );
      const results = [];
      for (const item of plan) {
        const { scenario } = item;
        trial = item.trial;
        const result = await isolatedRun(
          session,
          journal,
          scenario,
          (observe) => executeScenario(tools, scenario, ollama, observe),
          trial,
          continuation?.resumedFrom.datasetVersion,
        );
        results.push(result);
        console.log(
          `[INFO] ${scenario.id}: ${result.execution.stopReason}, reset ${result.reset.resetMs.toFixed(1)} ms, effects ${result.evaluation.databaseEffects?.passed}`,
        );
      }
      measuredMs = results.reduce((sum, row) => sum + row.cost.totalMs, 0);
      trial = undefined;
      await createReport(`single-${model}-${descriptionType}`, results, {
        model,
        descriptionType,
        judgeEnabled: false,
        runId: journal.runId,
        measuredMs,
        provenance: { ...metadata, ...identity, hashes, tools },
      });
    }
    await journal.append('complete', { measuredMs });
  } catch (error) {
    await journal.append('failure', {
      ...trial,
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
