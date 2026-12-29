import { fork } from 'node:child_process';
import { once } from 'node:events';
// The in-memory integration and the opt-in PostgreSQL test use the same path.
// Script Ollama only. No chat request leaves this process.
import assert from 'node:assert/strict';
import { mock } from 'node:test';
import { readFile, mkdtemp, unlink, rmdir } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const { Ollama } = require('ollama');
const { scenarios } = require('../dist/src/scenarios/scenarios.js');
const { benchmarkReference } = require('../dist/src/scenarios/reference.js');
const { catalog, orderedTools } = require('../dist/src/benchmark/catalog.js');
const { verifyCatalog } = require('../dist/src/benchmark/provenance.js');
const { schedule } = require('../dist/src/benchmark/plan.js');
const { createJournal } = require('../dist/src/benchmark/journal.js');
const { isolatedRun } = require('../dist/src/benchmark/run.js');
const { executeScenario } = require('../dist/src/runner.js');
const { OllamaClient } = require('../dist/src/clients/ollama.client.js');
const { Evaluator } = require('../dist/src/evaluators/llm-evaluator.js');
const { judgeRuns } = require('../dist/src/judge.js');
const { replay, readRuns } = require('../dist/src/replay.js');
const { exportJournal } = require('../dist/src/export.js');
const { DESCRIPTION_TYPE: mode } = process.env;
const stack = process.argv[2] === '--reset-experimental';
if (process.argv.length !== 3 || (!stack && process.argv[2] !== '--memory'))
  throw Error('Specify --memory or explicitly authorize --reset-experimental');
if (!['concise', 'moderate', 'detailed', 'coordinated'].includes(mode))
  throw Error('Unknown treatment');
const cleanup = [];
async function start() {
  if (stack) {
    const { openSession } = require('../dist/src/benchmark/session.js');
    const session = await openSession(mode);
    cleanup.push(() => session.close());
    return session;
  }
  process.env.EXPERIMENT_REFERENCE_TIME = benchmarkReference;
  process.env.NODE_ENV = 'production';
  process.env.LOG_LEVEL = 'silent';
  const { libraryHarness } =
    await import('../../academic-platform/test/library-harness.ts');
  const session = await libraryHarness(benchmarkReference);
  cleanup.push(() => session.close());
  for (const sector of ['ASSISTANCE', 'NAPNE', 'LIBRARY', 'NEABI'])
    process.env[sector + '_API_URL'] = session.url;
  const server = fork(
    new URL('../../mcp-server/test/loopback.mjs', import.meta.url),
    [],
    { execArgv: [] },
  );
  const exit = once(server, 'exit');
  cleanup.push(async () => {
    if (server.connected) server.disconnect();
    await exit;
  });
  const [url] = await Promise.race([
    once(server, 'message'),
    exit.then(() => {
      throw Error('MCP failed to start');
    }),
  ]);
  process.env.MCP_SERVER_URL = url;
  return session;
}
function turn(name, args) {
  return {
    done: true,
    done_reason: 'stop',
    message: {
      role: 'assistant',
      content: name ? '' : 'Done',
      tool_calls: name ? [{ function: { name, arguments: args } }] : [],
    },
  };
}
const decisions = [
  () =>
    turn('library_list_materials', {
      title: 'Clean Code: A Handbook of Agile Software Craftsmanship',
    }),
  ({ messages }) => {
    const result = JSON.parse(messages.at(-1).content);
    const [book] = JSON.parse(result.content[0].text);
    assert.ok(book.availableQuantity > 0);
    return turn('library_create_loan', {
      materialId: book.id,
      userId: '20231012005',
      dueDate: '2027-02-20',
    });
  },
  () => turn(),
  () =>
    turn('library_list_materials', {
      category: 'Computer Science',
      accessibleFormat: 'DIGITAL',
    }),
  () => turn(),
  () => turn('neabi_create_event', { status: 'NOT_A_STATUS' }),
];

async function run() {
  const session = await start();
  const { McpClient } = require('../dist/src/clients/mcp.client.js');
  const client = new McpClient();
  cleanup.push(() => client.close());
  await client.connect();
  const tools = orderedTools(await client.listTools());
  const hashes = catalog(tools);
  verifyCatalog(mode, hashes);
  process.env.AGENT_ERROR_POLICY = 'fail-fast';
  mock.method(Ollama.prototype, 'chat', async (request) =>
    decisions.shift()(request),
  );
  const ollama = new OllamaClient('scripted', client, 'http://127.0.0.1:1');
  const plan = schedule([scenarios[1], scenarios[0], scenarios[7]]);
  const directory = stack
    ? 'results/e2e'
    : await mkdtemp(join(tmpdir(), 'academic-e2e-'));
  const journal = await createJournal(directory);
  cleanup.push(async () => {
    await journal.close();
    if (!stack) {
      await unlink(journal.path);
      await rmdir(directory);
    }
  });
  const results = [];
  let current;
  try {
    await journal.append('start', {
      kind: 'integration-test',
      model: 'scripted',
      descriptionType: mode,
      plan: plan.map((p) => p.trial),
      referenceTime: benchmarkReference,
    });
    await journal.append('tools', { tools, hashes });
    await journal.append('validated', { descriptionType: mode, hashes });
    for (const { scenario, trial } of plan) {
      current = trial;
      const result = await isolatedRun(
        session,
        journal,
        scenario,
        (observe) => executeScenario(tools, scenario, ollama, observe),
        trial,
        results[0]?.datasetVersion,
      );
      results.push(result);
    }
    await journal.append('complete', {});
  } catch (e) {
    await journal.append('failure', { ...current, error: e.message });
    throw e;
  }
  const [loan, empty, blocked] = results;
  assert.equal(
    loan.evaluation.deterministicEvaluation.taskCompletion.passed,
    true,
  );
  assert.equal(loan.evaluation.databaseEffects.passed, true);
  assert.deepEqual(
    loan.evaluation.databaseEffects.changes.map((c) => c.table).sort(),
    ['loans', 'materiais'],
  );
  assert.equal(
    empty.evaluation.deterministicEvaluation.taskCompletion.passed,
    true,
  );
  assert.equal(empty.evaluation.databaseEffects.changes.length, 0);
  assert.equal(blocked.execution.stopReason, 'invalid_arguments');
  assert.equal(blocked.metrics.tools.callsAttempted, 0);
  assert.equal(blocked.evaluation.databaseEffects.changes.length, 0);
  assert.equal(decisions.length, 0);
  const text = await readFile(journal.path, 'utf8');
  const report = replay(text);
  assert.deepEqual(report.integrity, {
    status: 'verified',
    complete: true,
    torn: false,
  });
  assert.deepEqual(
    report.results.map((r) => r.evaluation.taskCompletion.passed),
    [true, true, false],
  );
  assert.deepEqual(
    report.results.map((r) => r.databaseEffects.passed),
    [true, true, false],
  );
  assert.deepEqual(
    exportJournal(text).trials.map((t) => t.status),
    ['final_response', 'final_response', 'invalid_arguments'],
  );
  // Rejudge the committed trace independently. Script one supported excerpt
  // and one fabricated excerpt. Neither may turn a failed trial into success.
  const source = readRuns(text);
  let responses = 0;
  const stub = mock.method(globalThis, 'fetch', async () => {
    const quote = responses++ === 0 ? 'Done' : 'not in the answer';
    const rating = { score: 2, reasoning: 'Partial', evidence: [quote] };
    const content = JSON.stringify({
      completeness: rating,
      fidelity: rating,
      appropriateness: rating,
    });
    return Response.json({
      done: true,
      done_reason: 'stop',
      message: { role: 'assistant', content },
    });
  });
  const judgments = await createJournal(directory);
  cleanup.push(async () => {
    await judgments.close();
    if (!stack) await unlink(judgments.path);
  });
  try {
    await judgments.append('judge_start', {
      kind: 'integration-test',
      sourceRunId: source.runId,
      sourceDigest: source.sourceDigest,
      judgeModel: 'scripted',
    });
    await judgeRuns(
      source,
      new Evaluator('scripted', 'http://127.0.0.1:1', 5000),
      judgments,
    );
    await judgments.append('complete', {});
  } finally {
    stub.mock.restore();
  }
  const judged = exportJournal(await readFile(judgments.path, 'utf8'));
  assert.deepEqual(
    judged.trials.map((t) => t.status),
    ['valid', 'invalid', 'not_applicable'],
  );
  assert.deepEqual(
    judged.trials.map((t) => t.activityCompleted),
    [false, null, null],
  );
  assert.equal(responses, 2);
  assert.equal(await readFile(journal.path, 'utf8'), text);
  console.log(
    'E2E OK',
    mode,
    stack ? 'PostgreSQL' : 'memory',
    loan.datasetVersion,
  );
}
try {
  await run();
} finally {
  mock.restoreAll();
  for (const close of cleanup.reverse()) await close();
}
