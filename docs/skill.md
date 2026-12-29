# Skill: trace-check

A Skill is a set of instructions that Kiro follows when a certain job comes up. [trace-check](../.kiro/skills/trace-check/SKILL.md) answers one question: does every acceptance criterion have a place in the design, a task and a test?

**Why we need it.** Each time the spec or the tests changed, someone had to compare four files by hand. Mistakes slipped through, such as tests with the wrong number.

## How to use it

In Kiro, type `/trace-check`. Without Kiro, run:

`node .kiro/skills/trace-check/scripts/trace-check.mjs`

## How it works

1. A [script](../.kiro/skills/trace-check/scripts/trace-check.mjs) finds what is missing. It gives the same answer every time.
2. Kiro explains each problem, suggests a small fix and asks before it changes anything.

It only reads files, needs no network and no packages, and works for any spec that uses the same format. The format is listed in SKILL.md.

**What it cannot do.** It sees that a test is named 4.4, not that the test is good. A person or Kiro still has to read the test.

## Why our own

A general review Skill would let the AI compare the files itself, and it can miss a number. A script does not. The format of our specs is simple, so the script is short.

## Results so far

Run from a terminal on 28 and 29 December 2026:

| Version | Result |
|---|---|
| First version on GitHub | 31 criteria, 72 tests, all covered |
| After criteria 9.1 to 10.3 were added | 10 problems: 7 criteria had no task, and 3 of them had no test or browser check |
| After task 11 | 40 criteria, 76 tests, all covered |
| After the website was added | 50 criteria, 94 tests, "all covered". This was wrong: tasks.md named a test for 11.3 that did not exist |
| After the Skill learned to look for each named test | 1 problem: the missing test for 11.3 |
| After that test was written | 50 criteria, 95 tests, all covered |

[Tests](../tests/tools.test.js) check that it finds each kind of gap.

## Run in Kiro

On 29 December 2026 `/trace-check` was run inside Kiro 1.4.13. It took 25 seconds and gave the same result as the terminal: 50 criteria, 95 tests, all covered. As the Skill asks, Kiro listed the 8 criteria that are checked only in a browser and asked when that was last done, without inventing an answer.

Kiro skipped step 5, reading the tests of the criteria that changed, and said so. So this run shows that every criterion has a test or a browser check, not that each test is good.

![Kiro's answer to /trace-check](images/kiro-trace-check.png)
