const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs/promises');

process.env.MCP_SERVER_URL = 'http://127.0.0.1:1/mcp';
const { main } = require('../dist/src/main.js');
const { McpClient } = require('../dist/src/clients/mcp.client.js');
const { OllamaClient } = require('../dist/src/clients/ollama.client.js');
const { Evaluator } = require('../dist/src/evaluators/llm-evaluator.js');
const { scenarios } = require('../dist/src/scenarios/scenarios.js');

function setup(t) {
  process.env.OLLAMA_HOST = 'http://127.0.0.1:1';
  process.env.OLLAMA_MODEL = 'mock';
  process.env.DESCRIPTION_TYPE = 'concise';
  process.env.EXPERIMENT_REFERENCE_TIME = '2026-12-26T12:00:00Z';
  const log = t.mock.method(console, 'log', () => {});
  const connect = t.mock.method(McpClient.prototype, 'connect', async () => {});
  const close = t.mock.method(McpClient.prototype, 'close', async () => {});
  t.mock.method(McpClient.prototype, 'listTools', async () => [{ name: 'sample' }]);
  const chat = t.mock.method(OllamaClient.prototype, 'chat', async () => ({
    completed: true,
    toolCalls: [],
    metrics: { tools: { executions: [] } },
    history: [],
  }));
  const judge = t.mock.method(Evaluator.prototype, 'evaluate', async () => ({
    passed: false,
  }));
  const reports = [];
  t.mock.method(fs, 'mkdir', async () => {});
  t.mock.method(fs, 'writeFile', async (_, json) => reports.push(JSON.parse(json)));
  const rows = [];
  const reset = t.mock.fn(async () => ({ materiais: [], AidCall: [], Application: [] }));
  const release = t.mock.fn(async () => {});
  const open = t.mock.method(require('../dist/src/benchmark/session.js'), 'openSession',
    async () => ({ reset, snapshot: async () => ({ materiais: [], AidCall: [], Application: [] }), close: release }));
  t.mock.method(require('../dist/src/benchmark/journal.js'), 'createJournal', async () => ({
    runId: 'test', append: async (type, data) => rows.push({ type, ...data }), close: async () => {},
  }));
  return { log, connect, close, chat, judge, reports, rows, reset, release, open };
}

test('list-tools only needs MCP and closes without a report', async (t) => {
  const { log, close, chat, judge, reports, open } = setup(t);
  delete process.env.OLLAMA_HOST;
  delete process.env.OLLAMA_MODEL;
  delete process.env.DESCRIPTION_TYPE;
  await main(['--list-tools']);
  assert.equal(open.mock.callCount(), 0);
  assert.ok(log.mock.calls.some((c) => c.arguments[0] === 'sample'));
  assert.equal(close.mock.callCount(), 1);
  assert.equal(chat.mock.callCount(), 0);
  assert.equal(judge.mock.callCount(), 0);
  assert.equal(reports.length, 0);
});

test('rejects invalid arguments before connecting', async (t) => {
  const { connect } = setup(t);
  await assert.rejects(main(['--scenario', 'sc-999']), /Unknown scenario/);
  await assert.rejects(main(['--scenario']));
  await assert.rejects(main(['--scenario', 'sc-7', '--scenario', 'sc-2']));
  await assert.rejects(main(['--list-tools', '--scenario', 'sc-7']));
  process.env.EXPERIMENT_REFERENCE_TIME = '2026-02-30T00:00:00Z';
  await assert.rejects(main([]), /Invalid UTC timestamp/);
  assert.equal(connect.mock.callCount(), 0);
});

test('scenario selects just sc-7 and keeps the judge by default', async (t) => {
  const { judge, chat, reports } = setup(t);
  await main(['--scenario', 'sc-7']);
  assert.equal(chat.mock.callCount(), 1);
  assert.equal(judge.mock.callCount(), 1);
  assert.deepEqual(chat.mock.calls[0].arguments, [scenarios[6].prompt, [{ name: 'sample' }]]);
  assert.equal(reports[0].runnerReferenceTime, reports[0].benchmarkReference);
  assert.equal(judge.mock.calls[0].arguments[0].referenceTime, reports[0].benchmarkReference);
  assert.equal(reports[0].results.length, 1);
  assert.equal(reports[0].results[0].scenario.scenarioId, 'sc-7');
});

test('no-judge retains deterministic failures without a semantic verdict', async (t) => {
  const { judge, reports } = setup(t);
  await main(['--scenario', 'sc-7', '--no-judge']);
  assert.equal(judge.mock.callCount(), 0);
  assert.equal(reports[0].judgeEnabled, false);
  const { evaluation } = reports[0].results[0];
  assert.equal(evaluation.llmEvaluation, null);
  assert.equal(evaluation.deterministicEvaluation.toolSelection.passed, false);
  assert.equal(evaluation.passed, undefined);
});

test('default run evaluates the entire suite in order', async (t) => {
  const { judge, reports } = setup(t);
  await main([]);
  assert.equal(judge.mock.callCount(), scenarios.length);
  assert.equal(reports[0].reportName, 'single-mock-concise');
  assert.deepEqual(
    reports[0].results.map((r) => r.scenario.scenarioId),
    scenarios.map((s) => s.id),
  );
});

test('reset-only verifies the databases without inference', async (t) => {
  const { rows, chat, release } = setup(t);
  await main(['--reset-only']);
  assert.deepEqual(rows.map(r => r.type), ['start', 'reset_started', 'reset_verified', 'complete']);
  assert.equal(chat.mock.callCount(), 0);
  assert.equal(release.mock.callCount(), 1);
});

test('second reset failure preserves first result, stops inference and releases connections', async (t) => {
  const { reset, chat, rows, release, close } = setup(t);
  reset.mock.mockImplementationOnce(async () => { throw new Error('invalid state'); }, 1);
  await assert.rejects(main([]), /invalid state/);
  assert.equal(chat.mock.callCount(), 1);
  assert.equal(release.mock.callCount(), 1);
  assert.equal(close.mock.callCount(), 1);
  assert.deepEqual(rows.slice(-5).map(r => r.type), ['agent', 'observed', 'result', 'reset_started', 'failure']);
  assert.equal(rows.at(-1).scenarioId, 'sc-2');
  assert.ok(rows.at(-3).result.reset.resetMs >= 0);
});
