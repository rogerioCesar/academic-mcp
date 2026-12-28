const { test, beforeEach } = require('node:test');
const assert = require('node:assert/strict');
const { Ollama } = require('ollama');
const { OllamaClient } = require('../dist/src/clients/ollama.client.js');
const { executeScenario } = require('../dist/src/runner.js');

const tools = [
  { name: 'read', annotations: { readOnlyHint: true } },
  {
    name: 'write',
    inputSchema: { type: 'object' },
    annotations: { readOnlyHint: false },
  },
  { name: 'unspecified', inputSchema: { type: 'object' } },
];
const response = (...names) => ({
  done: true,
  done_reason: 'stop',
  message: {
    role: 'assistant',
    content: names.length ? '' : 'Done',
    tool_calls: names.map((name) => ({
      function: { name, arguments: { x: 1 } },
    })),
  },
});
const ok = { content: [{ type: 'text', text: '[{"id":"10000001-0000-4000-8000-000000000001","x":1}]' }] };
const failure = {
  isError: true,
  content: [{ type: 'text', text: 'invalid filter' }],
};
const pending = () => new Promise(() => {});
const scenario = {
  id: 'mock',
  name: 'mock',
  prompt: 'Find an entry',
  expectedTools: [{ name: 'read', arguments: { x: 1 } }],
};

beforeEach((t) => {
  for (const key of [
    'AGENT_ERROR_POLICY',
    'AGENT_MAX_ROUNDS',
    'AGENT_MAX_CALLS',
    'AGENT_TIMEOUT_MS',
  ])
    delete process.env[key];
  t.mock.method(console, 'log', () => {});
});

function setup(t, answers, results = []) {
  const next = (queue) => {
    assert.ok(queue.length, 'unexpected invocation');
    const item = queue.shift();
    if (item instanceof Error) throw item;
    return typeof item === 'function' ? item() : item;
  };
  const chat = t.mock.method(Ollama.prototype, 'chat', async () =>
    next(answers),
  );
  const callTool = t.mock.fn(async () => next(results));
  const agent = new OllamaClient('fake', { callTool }, 'http://127.0.0.1:1');
  return {
    agent,
    chat,
    callTool,
    run: () => agent.chat('Find an entry', tools),
  };
}

function check(result, statuses) {
  const {
    toolCalls,
    history,
    metrics: { tools: m },
  } = result;
  assert.deepEqual(
    toolCalls.map((c) => c.status),
    statuses,
  );
  assert.equal(new Set(toolCalls.map((c) => c.id)).size, statuses.length);
  assert.equal(m.callsRequested, statuses.length);
  assert.equal(
    m.callsRequested,
    m.callsAttempted + m.callsBlocked + m.callsNotAttempted,
  );
  assert.equal(m.callsAttempted, m.callsSucceeded + m.callsFailed);
  assert.equal(m.executions.length, m.callsAttempted);
  for (const call of toolCalls) {
    assert.match(call.id, /^[0-9a-f-]{36}$/);
    const msg = history.find((m) => m.callId === call.id);
    assert.equal(msg.round, call.round);
    assert.ok(
      history.find(
        (m) => m.callIds?.includes(call.id) && m.round === call.round,
      ),
    );
    const attempted = ['succeeded', 'failed'].includes(call.status);
    assert.equal(
      m.executions.some((e) => e.id === call.id && e.round === call.round),
      attempted,
    );
    if (call.result) assert.deepEqual(JSON.parse(msg.content), call.result);
    else assert.equal(JSON.parse(msg.content).isError, true);
  }
}

test('repeated names have unique IDs and one-based rounds across the entire trace', async (t) => {
  const { run, chat } = setup(
    t,
    [response('read', 'read'), response('read'), response()],
    [ok, ok, ok],
  );
  const result = await run();
  check(result, ['succeeded', 'succeeded', 'succeeded']);
  assert.deepEqual(
    result.toolCalls.map((c) => c.round),
    [1, 1, 2],
  );
  assert.equal(result.rounds, 3);
  assert.equal(result.stopReason, 'final_response');
  assert.equal(result.loopCompleted, true);
  assert.deepEqual(result.toolCalls[0].arguments, { x: 1 });
  assert.deepEqual(result.toolCalls[0].result, ok);
  assert.equal(
    chat.mock.calls[2].arguments[0].messages.some(
      (m) => 'round' in m || 'callId' in m || 'callIds' in m,
    ),
    false,
  );
});

test('default fail-fast records the MCP payload and skips the remainder', async (t) => {
  const { run, callTool, chat } = setup(
    t,
    [response('read', 'read', 'write')],
    [ok, failure],
  );
  const result = await run();
  check(result, ['succeeded', 'failed', 'not_attempted']);
  assert.equal(result.stopReason, 'tool_error');
  assert.equal(result.executionError, 'invalid filter');
  assert.deepEqual(result.toolCalls[1].result, failure);
  assert.equal(callTool.mock.callCount(), 2);
  assert.equal(chat.mock.callCount(), 1);
});

test('unknown tools are blocked before transport, not counted as failed attempts', async (t) => {
  const { run, callTool } = setup(t, [response('missing', 'write')]);
  const result = await run();
  check(result, ['blocked', 'not_attempted']);
  assert.equal(result.stopReason, 'unknown_tool');
  assert.equal(callTool.mock.callCount(), 0);
});

test('recover hands a read error to the next round without replaying the batch', async (t) => {
  process.env.AGENT_ERROR_POLICY = 'recover';
  const { run, callTool, chat } = setup(
    t,
    [response('read', 'write'), response('read'), response()],
    [new Error('lost connection'), ok],
  );
  const result = await run();
  check(result, ['failed', 'not_attempted', 'succeeded']);
  assert.match(
    chat.mock.calls[1].arguments[0].messages.at(-2).content,
    /lost connection/,
  );
  assert.deepEqual(
    callTool.mock.calls.map((c) => c.arguments[0]),
    ['read', 'read'],
  );
  assert.equal(result.stopReason, 'final_response');
});

test('uncertain writes stop recovery, including tools without annotations', async (t) => {
  process.env.AGENT_ERROR_POLICY = 'recover';
  const { run, callTool, chat } = setup(
    t,
    [response('write', 'write'), response('unspecified')],
    [new Error('lost response'), failure],
  );
  for (const statuses of [['failed', 'not_attempted'], ['failed']]) {
    const result = await run();
    check(result, statuses);
    assert.equal(result.stopReason, 'write_outcome_unknown');
    assert.equal(result.toolCalls[0].writeOutcomeUnknown, true);
  }
  assert.equal(callTool.mock.callCount(), 2);
  assert.equal(chat.mock.callCount(), 2);
});

test('round budget bounds recovery and does not imply completion', async (t) => {
  process.env.AGENT_ERROR_POLICY = 'recover';
  process.env.AGENT_MAX_ROUNDS = '2';
  const result = await setup(
    t,
    [response('missing'), response('read')],
    [failure],
  ).run();
  check(result, ['blocked', 'failed']);
  assert.equal(result.stopReason, 'round_limit');
  assert.equal(result.loopCompleted, false);
});

test('call budget applies across rounds, including a partial batch', async (t) => {
  process.env.AGENT_MAX_CALLS = '2';
  const { run, callTool } = setup(
    t,
    [response('read'), response('read', 'write', 'read')],
    [ok, ok],
  );
  const result = await run();
  check(result, ['succeeded', 'succeeded', 'blocked', 'blocked']);
  assert.equal(callTool.mock.callCount(), 2);
  assert.equal(result.stopReason, 'call_limit');
});

test('an unresponsive model is bounded while prior evidence survives', async (t) => {
  process.env.AGENT_TIMEOUT_MS = '40';
  const result = await setup(t, [response('read'), pending], [ok]).run();
  check(result, ['succeeded']);
  assert.equal(result.stopReason, 'timeout');
  assert.equal(result.rounds, 2);
});

test('a timed-out MCP write is aborted, never replayed and marked uncertain', async (t) => {
  process.env.AGENT_ERROR_POLICY = 'recover';
  process.env.AGENT_TIMEOUT_MS = '40';
  const { run, callTool } = setup(t, [response('write', 'read')], [pending]);
  const result = await run();
  check(result, ['failed', 'not_attempted']);
  assert.equal(result.stopReason, 'timeout');
  assert.equal(result.toolCalls[0].writeOutcomeUnknown, true);
  assert.equal(callTool.mock.calls[0].arguments[2].aborted, true);
  assert.equal(callTool.mock.callCount(), 1);
});

test('model failures preserve partial results', async (t) => {
  const result = await setup(
    t,
    [response('read'), new Error('model unavailable')],
    [ok],
  ).run();
  check(result, ['succeeded']);
  assert.equal(result.stopReason, 'model_error');
  assert.match(result.executionError, /model unavailable/);
});

test('invalid policies fail before contacting the model', async (t) => {
  const { run, chat } = setup(t, []);
  for (const key of [
    'AGENT_ERROR_POLICY',
    'AGENT_MAX_ROUNDS',
    'AGENT_MAX_CALLS',
    'AGENT_TIMEOUT_MS',
  ]) {
    process.env[key] = '0';
    await assert.rejects(run(), new RegExp(key));
    delete process.env[key];
  }
  assert.equal(chat.mock.callCount(), 0);
});

test('loop termination is independent of task assessment and judge availability', async (t) => {
  const { agent, chat } = setup(t, [response(), response(), response()]);
  const report = await executeScenario(tools, scenario, agent);
  assert.equal(report.execution.loopCompleted, true);
  assert.equal(report.evaluation.activityCompleted, null);
  assert.deepEqual(chat.mock.calls[0].arguments[0].messages, [
    { role: 'user', content: scenario.prompt },
  ]);
});

test('truncated model output never triggers a partial write', async (t) => {
  const { run, callTool } = setup(t, [
    { ...response('write'), done_reason: 'length' },
  ]);
  const result = await run();
  check(result, ['blocked']);
  assert.equal(result.stopReason, 'model_length_limit');
  assert.equal(callTool.mock.callCount(), 0);
});

test('the evaluator links recovered query results by ID after a blocked request', async (t) => {
  process.env.AGENT_ERROR_POLICY = 'recover';
  const name = 'library_list_materials';
  const { agent } = setup(
    t,
    [response('missing'), response(name), response(name), response()],
    [failure, ok],
  );
  const report = await executeScenario(
    [{ name, annotations: { readOnlyHint: true } }],
    { ...scenario, expectedTools: [{ name, arguments: { x: 1 } }] },
    agent,
  );
  const checks = report.evaluation.deterministicEvaluation;
  assert.equal(checks.queryResults.passed, true);
  assert.equal(checks.toolExecution.passed, false);
  assert.equal(checks.toolSelection.passed, false);
  assert.equal(checks.taskCompletion.passed, true);
  assert.equal(report.evaluation.llmEvaluation, null);
  assert.equal(report.metrics.tools.callsAttempted, 2);
  assert.equal(report.execution.policy.errorPolicy, 'recover');
});

test('the MCP wrapper forwards the deadline signal without injecting trace arguments', async (t) => {
  process.env.MCP_SERVER_URL = 'http://127.0.0.1:1/mcp';
  const { Client } = require('@modelcontextprotocol/client');
  const { McpClient } = require('../dist/src/clients/mcp.client.js');
  const invoke = t.mock.method(Client.prototype, 'callTool', async () => ok);
  const controller = new AbortController();
  await new McpClient().callTool('read', { x: 1 }, controller.signal);
  const [params, options] = invoke.mock.calls[0].arguments;
  assert.deepEqual(params, { name: 'read', arguments: { x: 1 } });
  assert.equal(options.signal, controller.signal);
});

test('one deadline covers cumulative model and tool time across rounds', async (t) => {
  process.env.AGENT_TIMEOUT_MS = '1000';
  let clock = 0;
  t.mock.method(performance, 'now', () => clock);
  const { run, callTool } = setup(
    t,
    [
      () => {
        clock += 400;
        return response('read');
      },
      () => {
        clock += 400;
        return response('write');
      },
    ],
    [
      () => {
        clock += 300;
        return ok;
      },
    ],
  );
  const result = await run();
  assert.equal(result.stopReason, 'timeout');
  assert.equal(result.rounds, 2);
  assert.equal(callTool.mock.callCount(), 1);
  assert.equal(result.metrics.latency.totalToolExecutionMs, 300);
  assert.equal(result.metrics.latency.totalDurationMs, 1100);
  assert.deepEqual(result.metrics.inferences.map(i => [i.latencyMs,i.status]), [[400,'success'],[400,'timeout']]);
});

test('a lost response leaves completion unknown', async (t) => {
  const { agent } = setup(
    t,
    [response('write')],
    [new Error('connection reset')],
  );
  const report = await executeScenario(
    tools,
    { ...scenario, expectedTools: [{ name: 'write', arguments: { x: 1 } }] },
    agent,
  );
  assert.equal(report.execution.stopReason, 'write_outcome_unknown');
  assert.equal(report.evaluation.activityCompleted, null);
  assert.equal(report.execution.toolCalls[0].writeOutcomeUnknown, true);
});

test('retains the failed inference and derives request totals without inventing tokens', async (t) => {
  const { run, chat } = setup(t, [
    { ...response('read'), done_reason: 'stop', prompt_eval_count: 21, eval_count: 4 },
    new Error('inference failed'),
  ], [ok]);
  const {metrics, stopReason} = await run();
  assert.equal(stopReason, 'model_error');
  assert.equal(metrics.model.modelRequests, 2);
  assert.deepEqual(metrics.inferences.map(i => i.doneReason), ['stop', 'error']);
  assert.equal(metrics.tokens.initialPromptTokens, 21);
  assert.equal(metrics.tokens.totalTokens, null);
  assert.equal(metrics.inferences[1].inputTokens, null);
  assert.equal(metrics.latency.totalInferenceMs, metrics.inferences.reduce((sum,i)=>sum+i.latencyMs,0));
  assert.equal(chat.mock.calls[0].arguments[0].options.seed, Number(process.env.OLLAMA_SEED ?? 42));
});

test('a non-final envelope never dispatches, including a partial write', async (t) => {
  const cases = [
    { ...response('write'), done: false },
    { ...response(), done: false },
    { ...response('write'), done: undefined },
    { ...response('write'), done_reason: 'cancelled' },
  ];
  for (const answer of cases) {
    const { run, callTool } = setup(t, [answer], [ok]);
    const result = await run();
    assert.equal(callTool.mock.callCount(), 0);
    assert.equal(result.loopCompleted, false);
    assert.equal(result.stopReason, 'model_incomplete');
    assert.deepEqual(result.rejectedResponse, answer);
    assert.equal(result.metrics.inferences[0].status, 'invalid');
    check(
      result,
      answer.message.tool_calls.map(() => 'blocked'),
    );
  }
});

test('one malformed call invalidates the entire turn before any write', async (t) => {
  const malformed = response('write', 'write');
  malformed.message.tool_calls[1].function.arguments = [];
  const { run, callTool } = setup(t, [malformed], [ok, ok]);
  const result = await run();
  assert.equal(callTool.mock.callCount(), 0);
  assert.equal(result.stopReason, 'model_invalid');
  assert.deepEqual(result.rejectedResponse, malformed);
  check(result, ['blocked']);
});

test('unexpected roles, malformed envelopes and empty answers are not normal stops', async (t) => {
  const answers = [
    null,
    {},
    { ...response(), message: { role: 'user', content: 'Done' } },
    { ...response(), message: { role: 'assistant', content: '  ' } },
    {
      ...response(),
      message: { role: 'assistant', content: 'Done', tool_calls: 'invalid' },
    },
  ];
  const { run, callTool } = setup(t, [...answers]);
  for (const answer of answers) {
    const result = await run();
    assert.equal(result.stopReason, 'model_invalid');
    assert.equal(result.loopCompleted, false);
    assert.deepEqual(result.rejectedResponse, answer);
  }
  assert.equal(callTool.mock.callCount(), 0);
});

const contract = {
  name: 'write',
  annotations: { readOnlyHint: false },
  inputSchema: {
    type: 'object',
    properties: { x: { type: 'integer', enum: [2] } },
    required: ['x'],
    additionalProperties: false,
  },
};

test('a local schema rejection is blocked, never attempted or uncertain', async (t) => {
  const { agent, callTool } = setup(t, [response('write', 'write')], [ok, ok]);
  const result = await agent.chat('test', [contract]);
  check(result, ['blocked', 'not_attempted']);
  assert.equal(result.stopReason, 'invalid_arguments');
  assert.equal(result.toolCalls[0].error.reason, 'invalid_arguments');
  assert.equal(result.toolCalls[0].writeOutcomeUnknown, undefined);
  assert.equal(callTool.mock.callCount(), 0);
});

test('only a new model decision can correct a rejected write, and a remote error remains uncertain', async (t) => {
  process.env.AGENT_ERROR_POLICY = 'recover';
  const fixed = response('write');
  fixed.message.tool_calls[0].function.arguments.x = 2;
  const { agent, callTool, chat } = setup(
    t,
    [response('write'), fixed, response()],
    [failure],
  );
  const result = await agent.chat('test', [contract]);
  check(result, ['blocked', 'failed']);
  assert.equal(callTool.mock.callCount(), 1);
  assert.deepEqual(callTool.mock.calls[0].arguments[1], { x: 2 });
  assert.equal(chat.mock.callCount(), 2);
  assert.equal(result.stopReason, 'write_outcome_unknown');
  assert.equal(result.toolCalls[1].writeOutcomeUnknown, true);
});

test('SC08 rejects an invalid status locally without injecting a default into a valid request', async (t) => {
  const name = 'neabi_create_event';
  const event = {
    name,
    inputSchema: {
      type: 'object',
      properties: {
        status: {
          type: 'string',
          enum: ['PLANNED', 'PENDING'],
          default: 'PLANNED',
        },
        title: { type: 'string', minLength: 3 },
      },
      required: ['title'],
    },
  };
  const turn = (status) => {
    const r = response(name);
    r.message.tool_calls[0].function.arguments = status
      ? { title: 'Event', status }
      : { title: 'Event' };
    return r;
  };
  const { agent, callTool } = setup(
    t,
    [turn('INVALID'), turn(), response()],
    [ok],
  );
  const invalid = await agent.chat('test', [event]);
  assert.equal(invalid.stopReason, 'invalid_arguments');
  assert.equal(callTool.mock.callCount(), 0);
  const valid = await agent.chat('test', [event]);
  assert.equal(valid.stopReason, 'final_response');
  assert.deepEqual(callTool.mock.calls[0].arguments[1], { title: 'Event' });
});

test('missing write schema prevents transport and a malformed remote response stays uncertain', async (t) => {
  const { agent, callTool } = setup(
    t,
    [response('write'), response('write')],
    [{}],
  );
  const invalid = await agent.chat('test', [{ name: 'write' }]);
  assert.equal(invalid.stopReason, 'invalid_schema');
  const uncertain = await agent.chat('test', tools);
  assert.equal(callTool.mock.callCount(), 1);
  assert.equal(uncertain.stopReason, 'write_outcome_unknown');
});

test('all four treatments share the same optional clock and vocabulary with no extra user turns', async (t) => {
  const { protocol } = require('../dist/src/benchmark/protocol.js');
  const { chat, callTool } = setup(t, [
    response(),
    response(),
    response(),
    response(),
  ]);
  const { systemMessage } = protocol(true);
  for (const description of [
    'concise',
    'moderate',
    'detailed',
    'coordinated',
  ]) {
    const client = new OllamaClient(
      'fake',
      { callTool },
      'http://127.0.0.1:1',
      undefined,
      systemMessage,
    );
    const result = await client.chat('My question', [
      { ...tools[0], description },
    ]);
    const messages = chat.mock.calls.at(-1).arguments[0].messages;
    assert.deepEqual(messages, [
      { role: 'system', content: systemMessage },
      { role: 'user', content: 'My question' },
    ]);
    assert.deepEqual(result.history.slice(0, 2), messages);
  }
});
