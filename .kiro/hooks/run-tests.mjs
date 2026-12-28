// Used by run-tests.json. Runs the tests and tells Kiro the result in a few lines.
// Kiro reads normal output when the exit code is 0, and error output when it is not.
import { spawnSync } from 'node:child_process';

const run = spawnSync(process.execPath, ['--test', '--test-reporter=tap'], { encoding: 'utf8' });
const lines = run.stdout.split('\n');
const count = (word) => lines.findLast((l) => l.startsWith(`# ${word} `))?.split(' ')[2] ?? '?';

if (run.status === 0) {
  console.log(`Tests: ${count('pass')} passed, 0 failed`);
} else {
  console.error(`Tests: ${count('pass')} passed, ${count('fail')} failed`);
  for (const line of lines) if (/^\s*(not ok|error:)/.test(line)) console.error(line.trim());
  console.error('Do not change or delete a test to make it pass. Find the cause first.');
  process.exitCode = 1;
}
