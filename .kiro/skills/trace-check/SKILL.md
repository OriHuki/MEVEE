---
name: trace-check
description: Check that every acceptance criterion of a Kiro spec is covered by the design, a task and a test, and that no test or task names a criterion that does not exist. Use after changing requirements.md, design.md, tasks.md or a test, before marking a task as done, or when asked about traceability or coverage.
compatibility: Node 20 or later. No packages and no network.
metadata:
  version: 1.1.0
---

# Trace check

A script finds what is missing. You explain it and suggest the smallest fix.

## Steps

1. Run this from the project folder. The path is needed only if the project has more than one spec.

   `node .kiro/skills/trace-check/scripts/trace-check.mjs [.kiro/specs/<name>]`

2. Show the script's result as it is. Do not say that a check passed if the script did not run.
3. For each problem, read the criterion and suggest one fix. Usually it is one of these:
   - The criterion is new: add it to the design, a task and a test.
   - The test has the wrong number: correct the number in the test name.
   - The table names a test that does not exist: write the test, or correct the row if it never was needed.
   - The criterion was removed: remove the old test or task line, after asking.
4. For criteria listed as "browser check only", ask when the check was last done. Do not invent an answer.
5. Read the tests of the criteria that changed. The script sees only the number in a test's name. You check that the test really tests the criterion.

## Rules

- The Skill only reads. Do not change files until the user agrees to the fix.
- Never make a problem disappear by deleting a criterion or renaming a test that tests something else.

## What the script expects

| File | Format |
|---|---|
| requirements.md | `### Requirement 4: ...`, then a numbered list under `#### Acceptance Criteria` |
| design.md | A `## Traceability` table with the criteria in the first column |
| tasks.md | A `_Requirements: 4.1, 4.2_` line in each task, and a table with rows such as `\| 4.1 \| 2 \| rules.test.js "4.1 ..." \|`. Each test named there must exist |
| tests/*.test.js | Test names that start with the criterion, such as `4.4 ...`. Tests of tools start with `tool:` |
