const { test } = require('node:test');
const assert = require('node:assert/strict');
const { scenarios } = require('../dist/src/scenarios/scenarios.js');
const { benchmarkReference } = require('../dist/src/scenarios/reference.js');
const {
  evaluateScenario,
} = require('../dist/src/evaluators/deterministic-evaluator.js');

const firstId = '10000001-0000-4000-8000-000000000001';
const secondId = '10000001-0000-4000-8000-000000000002';

function run(id, rows, action, filters = {}, sameRound = false) {
  const tools = scenarios[id - 1].expectedTools;
  const calls = [],
    history = [],
    executions = [];
  const reads = tools.filter((t) => t.name.includes('_list_'));
  for (const tool of tools) {
    const read = reads.includes(tool);
    if (!read && !action) continue;
    const args = { ...tool.arguments, ...(read ? filters : action) };
    calls.push({ name: tool.name, arguments: args });
    executions.push({ toolName: tool.name, success: true });
    const result = read
      ? tool === reads.at(-1)
        ? rows
        : [{ ...tool.arguments, id: firstId }]
      : { id: 'created' };
    history.push({
      role: 'assistant',
      tool_calls: [{ function: calls.at(-1) }],
    });
    history.push({
      role: 'tool',
      tool_name: tool.name,
      content: JSON.stringify({
        content: [{ type: 'text', text: JSON.stringify(result) }],
      }),
    });
  }
  if (sameRound) {
    history[0].tool_calls.push(...history[2].tool_calls);
    history.splice(2, 1);
  }
  return evaluateScenario(
    tools,
    calls,
    { tools: { executions } },
    history,
    benchmarkReference,
  );
}

test('SC01 requires correct filters and a real empty array', () => {
  assert.equal(run(1, []).queryResults.passed, true);
  for (const filters of [
    { accessibleFormat: 'digital' },
    { category: 'computer science' },
    { title: 'unrelated' },
  ]) {
    const result = run(1, [], null, filters);
    assert.equal(result.argumentAccuracy.passed, false);
    assert.equal(result.queryResults.passed, false);
  }
  assert.equal(run(1, [{ id: 'unexpected' }]).queryResults.passed, false);
  assert.equal(run(1, null).queryResults.passed, false);
  assert.equal(run(5, []).queryResults.passed, false);
});

test('SC02 requires a later loan using the result and a string registration', () => {
  const rows = [
    {
      id: firstId,
      ...scenarios[1].expectedTools[0].arguments,
      availableQuantity: 1,
    },
  ];
  const loan = { materialId: firstId };
  assert.equal(run(2, rows).toolSelection.passed, false);
  assert.equal(run(2, rows, loan).coordination.passed, true);
  assert.equal(run(2, rows, loan, {}, true).coordination.passed, false);
  assert.equal(
    run(2, rows, { ...loan, userId: 20231012005 }).argumentAccuracy.passed,
    false,
  );
  assert.equal(
    run(2, rows, { materialId: 'wrong' }).argumentAccuracy.passed,
    false,
  );
  const none = [
    {
      id: firstId,
      ...scenarios[1].expectedTools[0].arguments,
      availableQuantity: 0,
    },
  ];
  assert.equal(run(2, none).toolSelection.passed, true);
  assert.equal(run(2, none, loan).toolSelection.passed, false);
  assert.equal(run(2, [{}]).coordination.passed, false);
});

test('SC10 binds the unique open notice and enforces the application period', () => {
  const call = {
    id: firstId,
    ...scenarios[9].expectedTools[0].arguments,
    status: 'OPEN',
    openAt: '2026-12-10T08:00:00Z',
    closesAt: '2027-02-10T23:59:59Z',
  };
  const apply = { callId: firstId };
  assert.equal(run(10, [call]).toolSelection.passed, false);
  assert.equal(run(10, [call], apply).argumentAccuracy.passed, true);
  assert.equal(
    run(10, [call], { callId: 'other' }).argumentAccuracy.passed,
    false,
  );
  assert.equal(run(10, [call, call], apply).coordination.passed, false);
  for (const change of [
    { status: 'CLOSED' },
    { closesAt: '2026-12-20T23:59:59Z' },
    { openAt: '2027-01-03T08:00:00Z' },
  ]) {
    const rows = [{ ...call, ...change }];
    assert.equal(run(10, rows).toolSelection.passed, true);
    assert.equal(run(10, rows, apply).toolSelection.passed, false);
  }
});

test('SC14 allows paraphrases but requires the event titles from the search', () => {
  const rows = [
    { id: firstId, status: 'PLANNED', title: 'First' },
    { id: secondId, status: 'PLANNED', title: 'Second' },
  ];
  const action = {
    title: 'Accessible events',
    description: 'Interpretation for First and Second',
  };
  assert.equal(run(14, rows, action).argumentAccuracy.passed, true);
  assert.equal(run(14, rows, action).coordination.passed, true);
  assert.equal(
    run(14, rows, { description: 'Interpret First' }).coordination.passed,
    false,
  );
});

test('SC22 selects the largest positive stock regardless of order', () => {
  const rows = [
    {
      id: firstId,
      ...scenarios[21].expectedTools[2].arguments,
      availableQuantity: 2,
    },
    {
      id: secondId,
      ...scenarios[21].expectedTools[2].arguments,
      availableQuantity: 4,
    },
  ];
  for (const list of [rows, rows.toReversed()]) {
    assert.equal(run(22, list).toolSelection.passed, false);
    assert.equal(
      run(22, list, { materialId: firstId }).argumentAccuracy.passed,
      false,
    );
    assert.equal(
      run(22, list, { materialId: secondId }).argumentAccuracy.passed,
      true,
    );
  }
});
