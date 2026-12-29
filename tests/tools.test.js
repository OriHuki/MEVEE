import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { check } from '../.kiro/skills/trace-check/scripts/trace-check.mjs';

const requirements = `### Requirement 1: Names

#### Acceptance Criteria

1. The first rule.
2. The second rule.
`;
const design = '## Traceability\n\n| Criteria | Covered by |\n|---|---|\n| 1.1, 1.2 | rules.js |\n';
const tasks = '- [ ] 1. Task\n  - _Requirements: 1.1, 1.2_\n\n| 1.1 | 1 | a.test.js "1.1 ..." |\n| 1.2 | 1 | manual check |\n';
const good = { requirements, design, tasks, testNames: { 'a.test.js': ['1.1 a name', 'tool: something'] } };

test('tool: trace-check accepts a spec where everything is covered', () => {
  assert.deepEqual(check(good), { problems: [], browserOnly: ['1.2'], criteria: ['1.1', '1.2'], tests: 1 });
});

test('tool: trace-check finds each kind of gap', () => {
  const problems = (change) => check({ ...good, ...change }).problems;
  assert.deepEqual(problems({ testNames: {}, tasks: tasks.replace(/.*a\.test\.js.*\n/, '') }), ['1.1 has no test and no browser check']);
  assert.deepEqual(problems({ testNames: { 'b.test.js': ['1.1 a'] } }), ['tasks.md names the test "1.1" in a.test.js, which does not exist']);
  assert.deepEqual(problems({ design: design.replace('1.1, ', '') }), ['1.1 is not in the Traceability table of design.md']);
  assert.deepEqual(problems({ tasks: tasks.replace('1.1, ', '') }), ['1.1 has no task']);
  assert.deepEqual(problems({ testNames: { 'a.test.js': ['1.1 a', '7.9 b'] } }), ['A test names 7.9, which is not in requirements.md']);
  assert.deepEqual(problems({ testNames: { 'a.test.js': ['1.1 a', 'no number'] } }), ['Test "no number" does not start with a criterion']);
});

test('tool: trace-check understands a test name with two criteria', () => {
  const both = { 'a.test.js': ['1.1 and 1.2 a name'] };
  assert.deepEqual(check({ ...good, testNames: both }), { problems: [], browserOnly: [], criteria: ['1.1', '1.2'], tests: 1 });
});

test('tool: the test hook runs after a save in src, public or tests, and not for other files', () => {
  const file = new URL('../.kiro/hooks/run-tests.json', import.meta.url);
  const [hook] = JSON.parse(readFileSync(file, 'utf8')).hooks;
  const matcher = new RegExp(hook.matcher);
  for (const path of ['src/rules.js', 'public/app.js', 'C:\\work\\MEVEE\\tests\\rules.test.js']) assert.match(path, matcher);
  for (const path of ['README.md', 'public/style.css', '_step1-draft/rules.js']) assert.doesNotMatch(path, matcher);
});
