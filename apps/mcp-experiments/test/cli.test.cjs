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
  const provenance=require('../dist/src/benchmark/provenance.js');
  t.mock.method(provenance,'environment',async()=>({commit:'mock'}));
  t.mock.method(provenance,'modelIdentity',async()=>({modelDigest:'mock'}));
  t.mock.method(provenance,'verifyCatalog',()=>{});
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

test('scenario selects just sc-7 and defers judgment', async (t) => {
  const { judge, chat, reports } = setup(t);
  await main(['--scenario', 'sc-7']);
  assert.equal(chat.mock.callCount(), 1);
  assert.equal(judge.mock.callCount(), 0);
  assert.deepEqual(chat.mock.calls[0].arguments, [scenarios[6].prompt, [{ name: 'sample' }]]);
  assert.equal(reports[0].runnerReferenceTime, reports[0].benchmarkReference);
  assert.equal(reports[0].judgeEnabled, false);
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
  assert.equal(judge.mock.callCount(), 0);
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
  assert.deepEqual(rows.slice(-5).map(r => r.type), ['observed', 'result', 'reset_started', 'reset_failed', 'failure']);
  assert.equal(rows.at(-1).scenarioId, 'sc-2');
  assert.ok(rows.at(-4).result.reset.resetMs >= 0);
});

test('repetitions restore independently and persist unambiguous trial keys',async t=>{
  const {reset,rows,reports}=setup(t);
  await main(['--scenario','sc-1','--repetitions','2','--order-seed','123']);
  assert.equal(reset.mock.callCount(),2);
  assert.equal(rows[0].orderSeed,123);
  for(const type of ['reset_started','reset_verified','agent','observed','result']){
    assert.deepEqual(rows.filter(e=>e.type===type).map(e=>[e.repetition,e.order]),[[1,1],[2,2]]);
  }
  assert.equal(reports[0].provenance.modelDigest,'mock');
  assert.equal(reports[0].results[1].order,2);
});
test('catalog drift aborts before the first reset and leaves evidence',async t=>{
 const {chat,reset,rows}=setup(t);
 require('../dist/src/benchmark/provenance.js').verifyCatalog.mock.mockImplementation(()=>{throw Error('catalog mismatch')});
 await assert.rejects(main([]),/catalog mismatch/);
 assert.equal(chat.mock.callCount(),0);
 assert.equal(reset.mock.callCount(),0);
 assert.deepEqual(rows.slice(-2).map(r=>r.type),['tools','failure']);
});

async function interrupted(t) {
  const state = setup(t);
  state.chat.mock.mockImplementationOnce(async () => ({
    toolCalls: [
      {
        id: 'failed',
        name: 'write',
        arguments: {},
        status: 'failed',
        writeOutcomeUnknown: true,
      },
    ],
    history: [],
    metrics: { tools: { executions: [] } },
    stopReason: 'write_outcome_unknown',
  }));
  await assert.rejects(
    main(['--scenario', 'sc-7', '--repetitions', '3', '--order-seed', '123']),
    /Uncertain write/,
  );
  const runId = crypto.randomUUID();
  const events = state.rows
    .splice(0)
    .map((row) => ({ ...row, runId, version: 1 }));
  const text = events.map((row) => JSON.stringify(row) + '\n').join('');
  t.mock.method(fs, 'readFile', async () => text);
  const claim = t.mock.method(
    require('../dist/src/benchmark/resume.js'),
    'claimResume',
    async () => {},
  );
  return { ...state, claim, runId, events, text };
}

test('resume restores only the pending suffix and preserves repetition and parent', async (t) => {
  const { claim, runId, reset, chat, rows, reports } = await interrupted(t);
  await main(['--resume', 'failed.jsonl']);
  assert.equal(claim.mock.callCount(), 1);
  assert.equal(claim.mock.calls[0].arguments[1], runId);
  assert.equal(chat.mock.callCount(), 3);
  assert.equal(reset.mock.callCount(), 3);
  assert.equal(rows[0].resumedFrom.runId, runId);
  assert.equal(rows[0].orderSeed, 123);
  assert.deepEqual(
    rows
      .filter((e) => e.type === 'reset_started')
      .map((e) => [e.order, e.repetition]),
    [
      [2, 2],
      [3, 3],
    ],
  );
  assert.equal(reports[0].selectionSummary.scenarios, 2);
});
test('resume rejects malformed, mixed, uncommitted, reordered or finished plans', async (t) => {
  const { events, text } = await interrupted(t);
  const { resumePlan } = require('../dist/src/benchmark/resume.js');
  assert.throws(() => resumePlan(text.trimEnd()), /Incomplete/);
  for (const mutate of [
    (rows) => (rows.at(-1).type = 'complete'),
    (rows) => (rows[3].runId = crypto.randomUUID()),
    (rows) => (rows[0].plan[1].scenarioVersion = 'incompatible'),
    (rows) => rows[0].plan.reverse(),
    (rows) => (rows[3].order = 2),
    (rows) => (rows[4].before = {}),
    (rows) => (rows[5].scenario.prompt = 'different'),
    (rows) => rows.splice(3, 1),
    (rows) => rows[0].plan.splice(1),
  ]) {
    const copy = structuredClone(events);
    mutate(copy);
    assert.throws(() =>
      resumePlan(copy.map((row) => JSON.stringify(row) + '\n').join('')),
    );
  }
});
test('resume rejects changed parameters or model before reset and changed data before inference', async (t) => {
  const { reset, chat, claim } = await interrupted(t);
  await assert.rejects(
    main(['--resume', 'a', '--repetitions', '4']),
    /separately/,
  );
  process.env.DESCRIPTION_TYPE = 'moderate';
  await assert.rejects(main(['--resume', 'a']), /configuration mismatch/);
  process.env.DESCRIPTION_TYPE = 'concise';
  require('../dist/src/benchmark/provenance.js').modelIdentity.mock.mockImplementationOnce(
    async () => ({ modelDigest: 'other' }),
  );
  await assert.rejects(main(['--resume', 'a']), /identity mismatch/);
  assert.equal(reset.mock.callCount(), 1);
  assert.equal(claim.mock.callCount(), 0);
  reset.mock.mockImplementationOnce(async () => ({}));
  await assert.rejects(main(['--resume', 'a']), /dataset mismatch/);
  assert.equal(chat.mock.callCount(), 1);
});

test('a locally blocked write does not censor the next trial and JSON, replay and CSV agree', async (t) => {
  const { rows, chat, reports, reset } = setup(t);
  chat.mock.mockImplementationOnce(async () => ({
    stopReason: 'invalid_arguments',
    toolCalls: [
      {
        id: 'blocked',
        name: 'neabi_create_event',
        arguments: { status: 'BAD' },
        status: 'blocked',
      },
    ],
    history: [],
    metrics: { tools: { executions: [], callsAttempted: 0, callsBlocked: 1 } },
  }));
  await main(['--scenario', 'sc-8', '--repetitions', '2']);
  const text = rows
    .map((row) => JSON.stringify({ ...row, runId: 'test', version: 1 }) + '\n')
    .join('');
  const replay = require('../dist/src/replay.js').replay(text);
  const { trials } = require('../dist/src/export.js').exportJournal(text);
  assert.equal(reset.mock.callCount(), 2);
  assert.deepEqual(replay.selectionSummary, reports[0].selectionSummary);
  assert.equal(replay.selectionSummary.agentCoverage, 1);
  assert.equal(trials[0].status, 'invalid_arguments');
  assert.equal(trials[0].callsBlocked, 1);
  assert.equal(trials[0].taskPassed, false);
  for (const [index, row] of trials.entries()) {
    const scoring = replay.results[index].evaluation;
    for (const field of [
      'tp',
      'fp',
      'fn',
      'precision',
      'recall',
      'f1',
      'exactMatch',
    ])
      assert.equal(row[field], scoring.toolSelection[field]);
    assert.equal(
      row.coordinationTotal,
      scoring.coordinationOpportunities.total,
    );
  }
});

test('a second interruption preserves the shuffled suffix, previous failures and original data digest', async (t) => {
  const { rows, reset, chat } = setup(t);
  const closeJournal = () => {
    const runId = crypto.randomUUID();
    const events = rows.splice(0);
    const text = events
      .map((row) => JSON.stringify({ ...row, runId, version: 1 }) + '\n')
      .join('');
    return { start: events[0], runId, text };
  };
  const stop = async () => {
    throw new Error('reset failed');
  };
  reset.mock.mockImplementationOnce(stop, 1);
  await assert.rejects(
    main(['--repetitions', '2', '--order-seed', '123']),
    /reset failed/,
  );
  const first = closeJournal();
  const read = t.mock.method(fs, 'readFile', async () => first.text);
  t.mock.method(
    require('../dist/src/benchmark/resume.js'),
    'claimResume',
    async () => {},
  );
  reset.mock.mockImplementationOnce(stop);
  await assert.rejects(main(['--resume', 'first.jsonl']), /reset failed/);
  const second = closeJournal();
  assert.deepEqual(second.start.plan, first.start.plan.slice(2));
  read.mock.mockImplementation(async () => second.text);
  await main(['--resume', 'second.jsonl']);
  assert.deepEqual(rows[0].plan, first.start.plan.slice(3));
  assert.equal(rows[0].resumedFrom.runId, second.runId);
  assert.equal(rows[0].resumedFrom.rootRunId, first.runId);
  assert.ok(rows[0].resumedFrom.datasetVersion);
  assert.equal(
    rows[0].resumedFrom.datasetVersion,
    second.start.resumedFrom.datasetVersion,
  );
  assert.equal(chat.mock.callCount(), first.start.plan.length - 2);
  assert.equal(reset.mock.callCount(), first.start.plan.length);
});

test('coordination suite has an independent version and five links across four scenarios', async (t) => {
  const { chat, reports, rows } = setup(t);
  await assert.rejects(main(['--suite', 'invalid']), /Unknown suite/);
  await assert.rejects(
    main(['--suite', 'coordination', '--scenario', 'sc-1']),
    /Unknown scenario/,
  );
  await assert.rejects(
    main(['--suite', 'coordination', '--suite', 'core']),
    /only once/,
  );
  await main(['--suite', 'coordination', '--domain-context']);
  assert.equal(chat.mock.callCount(), 4);
  assert.deepEqual(rows[0].scenarios, ['sc-14', 'sc-31', 'sc-32', 'sc-33']);
  assert.equal(rows[0].suiteVersion, 'coordination-v1');
  assert.match(rows[0].protocol.systemMessage, /DIGITAL and PDF/);
  assert.equal(reports[0].selectionSummary.intersectorTransfers.total, 5);
  const text = rows
    .map((row) => JSON.stringify({ ...row, runId: 'test', version: 1 }) + '\n')
    .join('');
  const replay = require('../dist/src/replay.js').replay(text);
  assert.equal(replay.suiteVersion, 'coordination-v1');
  assert.deepEqual(replay.selectionSummary, reports[0].selectionSummary);
  const { trials } = require('../dist/src/export.js').exportJournal(text);
  assert.deepEqual(
    trials.map((t) => t.transferTotal),
    [1, 1, 1, 2],
  );
  assert.equal(trials[0].contextHash, rows[0].protocol.contextHash);
});

test('resume preserves the suite, order and common context after an interruption', async (t) => {
  const { rows, reset } = setup(t);
  reset.mock.mockImplementationOnce(async () => {
    throw new Error('interrupted');
  }, 1);
  await assert.rejects(
    main(['--suite', 'coordination', '--order-seed', '27', '--domain-context']),
    /interrupted/,
  );
  const runId = crypto.randomUUID();
  const original = rows[0];
  const text = rows
    .splice(0)
    .map((row) => JSON.stringify({ ...row, runId, version: 1 }) + '\n')
    .join('');
  t.mock.method(fs, 'readFile', async () => text);
  t.mock.method(
    require('../dist/src/benchmark/resume.js'),
    'claimResume',
    async () => {},
  );
  await main(['--resume', 'failed.jsonl']);
  assert.deepEqual(rows[0].protocol, original.protocol);
  assert.deepEqual(rows[0].plan, original.plan.slice(2));
  assert.equal(rows[0].suite, 'coordination');
});

test('the model and audit trail use canonical order and preserve received positions', async (t) => {
  const { chat, rows } = setup(t);
  McpClient.prototype.listTools.mock.mockImplementation(async () => [
    { name: 'z' },
    { name: 'a' },
  ]);
  await main(['--scenario', 'sc-1']);
  assert.deepEqual(rows[1].receivedOrder, ['z', 'a']);
  assert.deepEqual(
    rows[1].tools.map((t) => t.name),
    ['a', 'z'],
  );
  assert.deepEqual(chat.mock.calls[0].arguments[1], rows[1].tools);
  assert.equal(rows[0].suite, 'core');
  assert.equal(rows[0].protocol.systemMessage, null);
});
