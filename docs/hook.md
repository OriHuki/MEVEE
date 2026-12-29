# Hook: run the tests after Kiro saves

A hook reacts to an event by itself. This one runs all the tests each time Kiro saves a JavaScript file in `src/`, `public/`, `tests/` or `worker/`, so Kiro learns about a broken test right away and not at the end of a task.

| File | Purpose |
|---|---|
| [run-tests.json](../.kiro/hooks/run-tests.json) | The event, the files it watches and the command |
| [run-tests.mjs](../.kiro/hooks/run-tests.mjs) | Runs the tests and prints a short result |

## Choices

- **A command, not a prompt.** The tests give the same answer every time, take about half a second and use no AI credits.
- **A small script, not `node --test` directly.** When a command fails, [Kiro reads its error output](https://kiro.dev/docs/hooks/actions/), but Node prints failed tests to the normal output. The script sends them to the right place.
- **A log.** Each run adds a line with the time and the result to `.kiro/hooks/run-tests.log`, which stays out of Git. It shows if the hook really ran.
- **It does not react to your own edits.** [Kiro runs file hooks only for files that Kiro changes](https://kiro.dev/docs/hooks/types/). After you edit a file yourself, run `node --test`.

The hook uses the [version 1 format](https://kiro.dev/docs/ide/whats-new-v1/hooks/). If it does not appear in Kiro's Agent Hooks list, Kiro probably needs an update.

## What was checked

On 28 December 2026 the script was run from a terminal. With correct code it printed "79 passed, 0 failed". With a deliberate mistake (99 changed to 98 in rules.js) it listed the 5 failed tests and ended with an error. A test checks which files the hook watches.

**Not checked yet:** the hook inside Kiro (task 14).
