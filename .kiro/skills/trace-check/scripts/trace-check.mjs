// Checks that every criterion of a spec has a design row, a task and a test. Only reads files.
// Usage: node trace-check.mjs [spec folder]   Exit code: 0 = all covered, 1 = problems, 2 = cannot check
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import path from 'node:path';

const ID = /\b\d+\.\d+\b/g;

/** Returns the criteria of requirements.md, for example ['1.1', '1.2']. */
export function readCriteria(text) {
  const criteria = [];
  let requirement = null;
  let inList = false;
  for (const line of text.split(/\r?\n/)) {
    const title = line.match(/^### Requirement (\d+)\b/);
    if (title) { requirement = title[1]; inList = false; continue; }
    if (/^#### Acceptance Criteria/i.test(line)) { inList = true; continue; }
    if (/^#/.test(line)) inList = false;
    const item = inList && line.match(/^(\d+)\. /);
    if (item) criteria.push(`${requirement}.${item[1]}`);
  }
  return criteria;
}

/** Returns the ids in the first column of the table under "## Traceability". */
export function readDesign(text) {
  const section = text.split(/^## /m).find((part) => part.startsWith('Traceability')) ?? '';
  return section.split('\n').filter((l) => l.startsWith('|')).flatMap((l) => l.split('|')[1].match(ID) ?? []);
}

/** Returns the ids in the "_Requirements: ..._" lines. */
export function readTasks(text) {
  return [...text.matchAll(/_Requirements: ([^_]*)_/g)].flatMap((m) => m[1].match(ID) ?? []);
}

/** Returns the names of the tests in one test file. */
export function readTestNames(text) {
  return [...text.matchAll(/^\s*test\((['"`])(.*?)\1,/gm)].map((m) => m[2]);
}

/** Returns the criteria at the start of a test name: '5.1 and 5.2 cancel' gives ['5.1', '5.2']. */
function idsOf(testName) {
  return testName.match(/^\d+\.\d+(?:(?: and | )\d+\.\d+)*(?= )/)?.[0].match(ID) ?? [];
}

/** Returns the tests that the table in tasks.md names, for example rules.test.js "1.1 ...". */
export function readNamedTests(text) {
  const rows = text.split(/\r?\n/).filter((l) => /^\| \d+\.\d+ \|/.test(l));
  return rows.flatMap((l) => [...l.matchAll(/([\w-]+\.test\.js) "([^"]+)"/g)])
    .map(([, file, name]) => ({ file, start: name.replace(/\.\.\.$/, '').trim() }));
}

/** Compares everything. testNames holds the test names of each file. Returns { problems, browserOnly, criteria, tests }. */
export function check({ requirements, design, tasks, testNames }) {
  const criteria = readCriteria(requirements);
  const known = new Set(criteria);
  const inDesign = readDesign(design);
  const inTasks = readTasks(tasks);
  const tested = [];
  let tests = 0;
  const problems = [];

  for (const name of Object.values(testNames).flat()) {
    if (name.startsWith('tool:')) continue;
    const ids = idsOf(name);
    if (ids.length === 0) problems.push(`Test "${name}" does not start with a criterion`);
    else tests += 1;
    tested.push(...ids);
  }
  for (const [place, ids] of [['design.md', inDesign], ['tasks.md', inTasks], ['A test', tested]]) {
    for (const id of new Set(ids)) if (!known.has(id)) problems.push(`${place} names ${id}, which is not in requirements.md`);
  }

  for (const { file, start } of readNamedTests(tasks)) {
    const exists = (testNames[file] ?? []).some((name) => name.startsWith(`${start} `) || name.startsWith(`${start},`)
      || name === start || idsOf(name).includes(start));
    if (!exists) problems.push(`tasks.md names the test "${start}" in ${file}, which does not exist`);
  }

  // A criterion without a test is allowed only if the table in tasks.md says how it is checked in a browser.
  const browserRows = new Set(tasks.split('\n')
    .filter((l) => /^\| \d+\.\d+ \|/.test(l) && /manual check|browser check/i.test(l))
    .map((l) => l.split('|')[1].trim()));
  const browserOnly = [];
  for (const id of criteria) {
    if (!inDesign.includes(id)) problems.push(`${id} is not in the Traceability table of design.md`);
    if (!inTasks.includes(id)) problems.push(`${id} has no task`);
    if (tested.includes(id)) continue;
    if (browserRows.has(id)) browserOnly.push(id);
    else problems.push(`${id} has no test and no browser check`);
  }
  return { problems, browserOnly, criteria, tests };
}

function specFolder(argument) {
  if (argument) return argument;
  const all = path.join('.kiro', 'specs');
  const specs = existsSync(all) ? readdirSync(all).filter((n) => existsSync(path.join(all, n, 'requirements.md'))) : [];
  if (specs.length !== 1) throw new Error(`Found ${specs.length} specs in ${all}. Name one spec folder.`);
  return path.join(all, specs[0]);
}

function main() {
  const folder = specFolder(process.argv[2]);
  const read = (name) => readFileSync(path.join(folder, name), 'utf8');
  const testNames = Object.fromEntries(readdirSync('tests').filter((n) => n.endsWith('.test.js'))
    .map((n) => [n, readTestNames(readFileSync(path.join('tests', n), 'utf8'))]));
  const result = check({ requirements: read('requirements.md'), design: read('design.md'), tasks: read('tasks.md'), testNames });
  if (result.criteria.length === 0) throw new Error('No criteria found in requirements.md');

  console.log(`${result.criteria.length} criteria, ${result.tests} tests that name one`);
  if (result.browserOnly.length > 0) console.log(`Browser check only: ${result.browserOnly.join(', ')}`);
  for (const problem of result.problems) console.log(`PROBLEM: ${problem}`);
  console.log(result.problems.length === 0 ? 'All criteria are covered' : `${result.problems.length} problem(s)`);
  process.exitCode = result.problems.length === 0 ? 0 : 1;
}

if (process.argv[1] && path.basename(process.argv[1]) === 'trace-check.mjs') {
  try {
    main();
  } catch (error) {
    console.error(`Cannot check: ${error.message}`);
    process.exitCode = 2;
  }
}
