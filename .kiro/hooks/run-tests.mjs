// Used by run-tests.json. Runs the tests and tells Kiro the result in a few lines.
// Kiro reads normal output when the exit code is 0, and error output when it is not.
import { spawnSync } from 'node:child_process';
import { appendFileSync } from 'node:fs';

const run = spawnSync(process.execPath, ['--test', '--test-reporter=tap'], { encoding: 'utf8' });
const lines = run.stdout.split('\n');
const count = (word) => lines.findLast((l) => l.startsWith(`# ${word} `))?.split(' ')[2] ?? '?';

const result = `Tests: ${count('pass')} passed, ${count('fail')} failed`;

// Kiro does not show the result of a good run, so each run also leaves a line in a log.
appendFileSync(new URL('run-tests.log', import.meta.url), `${new Date().toISOString()} ${result}\n`);

if (run.status === 0) {
  console.log(result);
} else {
  console.error(result);
  for (const line of lines) if (/^\s*(not ok|error:)/.test(line)) console.error(line.trim());
  console.error('Do not change or delete a test to make it pass. Find the cause first.');
  process.exitCode = 1;
}
