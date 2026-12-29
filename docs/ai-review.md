# Review of AI output

AI tools wrote almost all the text and code in this project. This page lists mistakes they made, how each one was found, and what changed. State on 29 December 2026.

Tasks 1 to 9 and the first look of the page were made with Kiro, from written prompts. Tasks 10 to 13 and 15 to 17 were made with another AI assistant, outside Kiro. An AI assistant also did much of the checking, so a person still has to do the final check (task 8).

## Mistakes and fixes

| What the AI did | How it was found | Fix |
|---|---|---|
| structure.md allowed tests to import only from `src/`, but every test needs `node:test` | Reading the rule against the plan for tests | The rule now allows Node's own modules |
| Quantity tests were labeled 1.1 and 1.2, which are about event names | Comparing test names with the requirements | Renamed to 2.1 and 2.3 |
| The README task was marked as done, but there was no README.md | Listing the files | README.md was written |
| Removing a claimed item said "The item has claims". Criterion 3.2 asks for a message that says what to do | Comparing the message with 3.2. All tests passed, because they checked only the error code | New message, and a test that checks the text |
| The proposal promised use on the local network, but the server accepted only its own computer | Reading server.js against proposal.md | At first, one clear decision: this computer only. Later the project got a public website (requirements 11 and 12) |
| Two CSS rules for the progress bar were joined into one. A browser ignores the whole rule if it does not know one of the names, so the bar had the wrong color | Looking at the page. 72 tests passed | Two separate rules |
| On a phone, a long item name was squeezed into seven short lines, and "Confirm delete" touched "Cancel" | Opening the page at 390 pixels | New phone layout, and criteria 9.1 to 9.4 |
| Several tasks ran one after another without a stop for review, and an old prompt that ran late reset the marks of finished tasks | Reading tasks.md after each run | Marks corrected. One task and one chat at a time |
| New criteria 9.1 to 10.3 were written without tasks | The first run of trace-check listed 10 problems | Task 11 and new rows in the criteria table |
| The first test of the 60-day deletion and of saving after a restart talked to an old server that had not stopped | The answers did not match the changed code | The old server was stopped and both checks were run again |
| tasks.md named an automatic test for the number keyboard (11.3), but nobody had written it. trace-check missed it, because the row also named a manual check | Reading the table against the test files | The test was written, and trace-check now looks for each test that the table names |
| Before the page check, Kiro said that app.js has no suggestion buttons, and expected 2.5 and 2.6 to fail | Looking at app.js, and at the page in the browser. The buttons were there, and both criteria passed | No change in the code. The result comes from the page, not from what the AI expects |
| Kiro moved the Share button to its own line and reported the change as done. The page showed "[object HTMLButtonElement]" and no button. All 99 tests passed | Opening the page. No test pressed the button | Kiro corrected it, and two new tests in app.test.js press Share. They fail on the broken version |
| An edit left mixed line endings in requirements.md | A later edit could not find its text | One line ending for all files, set in `.gitattributes` |

## What we learned

- Passing tests show only what the tests check. Three of these mistakes were found by looking at the page or by reading the requirement again.
- "Done" in tasks.md is a claim. Check it against the files.
- Small steps make mistakes easy to find.

## What checks the work now

| Check | When it runs |
|---|---|
| [Tests](../tests) | By hand, after Kiro saves a file ([hook](hook.md)), and on GitHub after every push |
| [Website check](../scripts/check-online.mjs) | By hand, and on GitHub after every push, against Cloudflare's own software |
| [trace-check](skill.md) | When asked, and on GitHub after every push |
| [Page check](mcp.md) | When asked, in Kiro. Last run on 29 December 2026 |
| A person | Task 8, not done yet |
