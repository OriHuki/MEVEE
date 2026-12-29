# Implementation Plan: shared-list

## Overview

We build MEVEE in this order: rules.js, store.js, server.js, the page, a final check, and the README. Each task has its code and its tests together. Tests use node:test, and each test name starts with its criterion ID. API tests call `createServer(filePath)` with a temporary file and never touch data.json. No task is optional. Do not read or copy from `_step1-draft/`.

## Tasks

- [x] 1. Project setup and basic rules in rules.js
  - Files: `package.json`, `src/rules.js`, `tests/rules.test.js`.
  - Create `package.json` with `"type": "module"` and the scripts `"test": "node --test"` and `"start": "node src/server.js"`. Do not add `dependencies` or `devDependencies`. All code uses `import` and `export` (ES modules), never `require`.
  - In `src/rules.js` (imports nothing, pure functions, returns `{ok, ...}` or `{ok:false, code}`) write `validateName`, `validateQuantity`, `createEvent`, `missingOf`, `isComplete`.
  - `validateName` trims, and gives INVALID_NAME for a non-string, an empty name, or a name over 50 chars. `validateQuantity` gives INVALID_QUANTITY unless the value is an integer from 1 to 99 (strings and decimals fail).
  - Tests in `tests/rules.test.js`: valid and invalid names and quantities, `createEvent` has no items, `missingOf`, `isComplete` with 0 items, some missing, and none missing.
  - Criteria: 1.1, 1.2, 6.1, 6.2, 6.3 (the rules part).
  - Depends on: nothing.
  - Done when: `npm test` passes and `package.json` has no packages.
  - _Requirements: 1.1, 1.2, 6.1, 6.2, 6.3_

- [x] 2. Item and claim rules in rules.js
  - Files: `src/rules.js`, `tests/rules.test.js`.
  - Add `addItem`, `removeItem`, `claimItem`, `cancelClaim`. They never change their input and they take new ids as parameters.
  - Error codes: INVALID_NAME, INVALID_QUANTITY, ITEM_NOT_FOUND, HAS_CLAIMS, CLAIM_NOT_FOUND, EXCEEDS_MISSING (also returns `missing`).
  - `claimItem` check order: item exists, guest name, quantity format, quantity against Missing.
  - Tests: every success and error case, and that the input event is not changed. Property tests (plain loops over many generated inputs, no packages): Property 1 (the sum of claims never goes over the quantity), Property 2 (claim then cancel restores Missing), Property 3 (a rejected rule call returns an event equal to the input).
  - Criteria: 2.1, 2.2, 2.3, 2.4, 3.1, 3.2, 3.3, 4.1, 4.2, 4.3, 4.4, 4.5, 5.1, 5.2, 5.3.
  - Depends on: task 1.
  - Done when: `npm test` passes and the three property tests are in `tests/rules.test.js`.
  - _Requirements: 2.1, 2.2, 2.3, 2.4, 3.1, 3.2, 3.3, 4.1, 4.2, 4.3, 4.4, 4.5, 5.1, 5.2, 5.3_

- [x] 3. Saving data in store.js
  - Files: `src/store.js`, `tests/store.test.js`.
  - Imports only Node built-ins. Uses only sync functions (`readFileSync`, `writeFileSync`, `renameSync`). Gets the file path as a parameter.
  - If the file does not exist, start with `{ "events": {} }`. If the file exists but is not valid JSON, throw a clear error and do not change the file.
  - To save: build a copy of the data, write it to `<file>.tmp`, rename it over the data file, and only then replace the in-memory data. If a step throws, delete the temp file if it exists, keep the old in-memory data, and throw a save error.
  - Tests use a temporary directory: load of a missing file, a save and reload gives the same event, a bad JSON file throws and is not changed, a forced write failure keeps the old memory and file data and leaves no temp file.
  - Criteria: 8.1, 8.2, 8.3 (store part).
  - Depends on: task 1.
  - Done when: `npm test` passes.
  - _Requirements: 8.1, 8.2, 8.3_

- [x] 4. Server core and event routes in server.js
  - Files: `src/server.js`, `tests/api-events.test.js`.
  - Export `createServer(filePath)`, which makes the server without starting it. It imports only rules.js, store.js and Node built-ins. When the file is run directly (`npm start`), it starts on a local port, and if `data.json` is invalid it prints a clear message and exits without changing the file.
  - Serve only `index.html`, `app.js` and `style.css` from a fixed list (GET `/` and `/e/:eventId` give index.html). Never use a path from the request. Other non-API paths give 404.
  - Routes: POST `/api/events` (201, INVALID_NAME 400, NOT_SAVED 500), GET `/api/events/:eventId` (200 or EVENT_NOT_FOUND 404), DELETE `/api/events/:eventId` (200 `{deleted:true}` or 404). Every event answer is `{event, missing, complete}`. Errors are `{error, message}`. NOT_SAVED has the message "The change was not saved".
  - Read the body with a 10 KB limit: 413 BODY_TOO_LARGE. Give 400 INVALID_JSON for invalid JSON and for a body that is not an object (array, string, number, null). Ids come from `crypto.randomUUID()`. One table maps error codes to statuses.
  - Tests with a temporary file: create, invalid names, get, not found, delete, delete not found, data kept after a new `createServer` on the same file, a failed save gives 500 and the old data, oversize body, each INVALID_JSON case, unknown path 404, a path like `/..%2fdata.json` is not served.
  - Criteria: 1.1 to 1.5 (API part), 7.2, 8.1, 8.2, 8.3, 8.5.
  - Depends on: tasks 1, 2, 3.
  - Done when: `npm test` passes and the tests never use `data.json`.
  - _Requirements: 1.1, 1.2, 1.3, 1.4, 1.5, 7.2, 8.1, 8.2, 8.3, 8.5_

- [x] 5. Item and claim routes in server.js
  - Files: `src/server.js`, `tests/api-items.test.js`.
  - Add the routes from design.md: POST items (201), DELETE item (200), POST claims (201), DELETE claim (200). Use the error codes and statuses in the design table, including 409 HAS_CLAIMS and 409 EXCEEDS_MISSING with `missing`. Every route gives 404 EVENT_NOT_FOUND for an unknown event and saves nothing then.
  - Load, check and save happen in one sync step, so the first claim wins.
  - Tests: every success and every error code per route; two claims on the same item where the first wins and the second gets 409 with `missing`; the event answer has the right `missing` and `complete`; Property 3 at API level (for each rejected request, the saved file content is the same as before); Property 1 through the API (a loop of claims never goes over the quantity).
  - Criteria: 2.1 to 2.4, 3.1 to 3.3, 4.1 to 4.5, 5.1 to 5.3, 6.1 to 6.3 (`complete` flag), 1.5, 8.3, 8.5.
  - Depends on: task 4.
  - Done when: `npm test` passes.
  - _Requirements: 1.5, 2.1, 2.2, 2.3, 2.4, 3.1, 3.2, 3.3, 4.1, 4.2, 4.3, 4.4, 4.5, 5.1, 5.2, 5.3, 6.1, 6.2, 6.3, 8.3, 8.5_

- [x] 6. The page: create, open and list
  - Files: `public/index.html`, `public/style.css`, `public/app.js`.
  - `index.html` loads `style.css` and `app.js`. `app.js` runs in the browser, calls the API with fetch, and imports no `src/` file.
  - Home page: a form to create an event, and then show its link. Event page (`/e/:eventId`): show the event name, the items with quantity, Missing and claims, the complete message, or the "no items" message. Show a not-found message for an unknown event. Show API error messages (for example "The change was not saved").
  - Show all user text (event, item and guest names) with `textContent`, never `innerHTML`.
  - Add a small test `tests/page.test.js` named "8.4 app.js does not use innerHTML" that reads `public/app.js` and fails if it finds `innerHTML`.
  - Criteria: 1.1, 1.3, 1.4, 6.1, 6.2, 6.3, 8.1, 8.4.
  - Depends on: tasks 4, 5.
  - Done when: `npm test` passes, and a manual check in a browser shows an event, the not-found message, and the complete and no-items messages. A name like `<b>x</b>` appears as typed.
  - _Requirements: 1.1, 1.3, 1.4, 6.1, 6.2, 6.3, 8.1, 8.4_

- [x] 7. The page: items, claims and delete
  - Files: `public/app.js`, `public/index.html`, `public/style.css`, `tests/page.test.js`.
  - Add forms and buttons: add item, remove item, claim with a first name and quantity, cancel claim. Show the new Missing after each change, and show the error message from the server (for example the current Missing for EXCEEDS_MISSING).
  - Delete event: show a confirmation prompt that names the event with a confirm choice and a cancel choice. Call DELETE only after confirm. On cancel, close the prompt and change nothing. After a delete, show a message that the event was deleted.
  - Keep using `textContent` for all user text. The test "8.4 app.js does not use innerHTML" must still pass.
  - Criteria: 2.1 to 2.4, 3.1 to 3.3, 4.1 to 4.5, 5.1 to 5.3, 7.1, 7.2, 7.3, 8.3, 8.4.
  - Depends on: task 6.
  - Done when: `npm test` passes, and a manual check in a browser covers add and remove item, claim, a claim that is too large, cancel claim, and delete with confirm and with cancel.
  - _Requirements: 2.1, 2.2, 2.3, 2.4, 3.1, 3.2, 3.3, 4.1, 4.2, 4.3, 4.4, 4.5, 5.1, 5.2, 5.3, 7.1, 7.2, 7.3, 8.3, 8.4_

- [ ] 8. Final check
  - Files: no new files. Fix only what the check finds.
  - Run `npm test` and check that every test name starts with a criterion ID from the table below. Check that every criterion in the table has its test or manual check.
  - Check that `package.json` has no `dependencies` or `devDependencies`, that no test uses `data.json`, and that no file imports `_step1-draft`.
  - Run `npm start`, open the app in a browser, and do the manual checks in the table. Refresh the page to check that the data is the same.
  - Criteria: all.
  - Depends on: tasks 1 to 7, 10, 11, 17 and 18.
  - Done when: `npm test` passes and every manual check in the table is done.
  - _Requirements: 1.1, 1.2, 1.3, 1.4, 1.5, 2.1, 2.2, 2.3, 2.4, 3.1, 3.2, 3.3, 4.1, 4.2, 4.3, 4.4, 4.5, 5.1, 5.2, 5.3, 6.1, 6.2, 6.3, 7.1, 7.2, 7.3, 8.1, 8.2, 8.3, 8.4, 8.5_

- [x] 9. README
  - Files: `README.md`.
  - Explain how to run the app (Node 20 or later, `npm start`, open the address it prints) and how to run the tests (`npm test`).
  - List the known limits: anyone with the link can change or delete an event; there are no accounts; it works only on the computer that runs it; there are no live updates, so refresh the page to see changes.
  - Criteria: none (documentation).
  - Depends on: task 7.
  - Done when: README.md has the run steps and all four limits.
  - _Requirements: none (documentation of product.md limits)_

- [x] 10. Suggestion buttons
  - Files: `public/app.js`, `public/style.css`, `tests/page.test.js`.
  - Add the `SUGGESTIONS` list and a button for each text, under the add item form. A click fills the item name field and moves the cursor to the quantity field. It does not send anything.
  - The buttons have `type="button"`, look quieter than Add item, are at least 44px high, and wrap to a new line on a phone.
  - Test: every text in `SUGGESTIONS` starts with an emoji, appears once, and is a valid name for `validateName`.
  - Criteria: 2.5, 2.6.
  - Depends on: task 7.
  - Done when: `node --test` passes, and a check in a browser shows that a click fills the field and adds nothing.
  - _Requirements: 2.5, 2.6_

- [x] 11. Page quality and server limits
  - Files: `tests/page.test.js`, `tests/limits.test.js`, `README.md`.
  - The page and the server already work this way. This task adds the missing tests: color contrast, connections from this computer only, and an event with 100 items.
  - The tests in `tests/limits.test.js` run a copy of the app in a temporary folder.
  - Criteria: 9.1, 9.2, 9.3, 9.4, 10.1, 10.2, 10.3.
  - Depends on: tasks 7, 10.
  - Done when: `node --test` passes, and 9.1, 9.2 and 9.4 are checked in a browser.
  - _Requirements: 9.1, 9.2, 9.3, 9.4, 10.1, 10.2, 10.3_

- [x] 12. Skill, hook and automatic tests
  - Files: `.kiro/skills/trace-check/`, `.kiro/hooks/`, `.github/workflows/tests.yml`, `tests/tools.test.js`, `docs/skill.md`, `docs/hook.md`.
  - Criteria: none (development tools). Test names start with "tool:".
  - Depends on: task 11.
  - Done when: `node --test` passes and trace-check finds no problem.
  - _Requirements: none (development tools)_

- [x] 13. Browser tool for Kiro
  - Files: `.kiro/settings/mcp.json`, `.kiro/steering/page-check.md`, `docs/mcp.md`.
  - Criteria: none (development tool).
  - Depends on: task 7.
  - Done when: the server starts with this configuration and can open the page.
  - _Requirements: none (development tool)_

- [ ] 14. Try the tools inside Kiro
  - Files: `docs/skill.md`, `docs/hook.md`, `docs/mcp.md`.
  - Run `/trace-check` and `/page-check`, and let Kiro save a file in `src/` so that the hook runs. Write in the three documents what happened.
  - Done so far: `/page-check` and `/trace-check`, on 29 December 2026. Still open: the hook.
  - Criteria: none (evidence of use).
  - Depends on: tasks 12, 13.
  - Done when: each document has a dated result from a run in Kiro.
  - _Requirements: none (evidence of use)_

- [x] 15. One API for both servers
  - Files: `src/api.js`, `src/server.js`, `src/rules.js`, `tests/rules.test.js`, `tests/api-items.test.js`, `tests/api-events.test.js`.
  - Move the API out of server.js to api.js without changing its answers. Add the 100-item limit and the security headers.
  - Criteria: 10.4, 12.1, 12.4.
  - Depends on: task 5.
  - Done when: all earlier API tests pass without a change to what they expect.
  - _Requirements: 10.4, 12.1, 12.4_

- [x] 16. The website on Cloudflare
  - Files: `worker/index.js`, `wrangler.jsonc`, `tests/online.test.js`, `scripts/check-online.mjs`, `.github/workflows/tests.yml`.
  - index.js gets its storage and limiters as parameters, so tests can pass simple stand-ins.
  - Criteria: 8.1, 8.2, 8.3 (website part), 12.1, 12.2, 12.3, 12.4.
  - Depends on: task 15.
  - Done when: `node --test` passes, and check-online.mjs passes against Cloudflare's own local copy (`npx wrangler@4.177.0 dev`).
  - _Requirements: 8.1, 8.2, 8.3, 12.1, 12.2, 12.3, 12.4_

- [x] 17. The page on a phone
  - Files: `public/index.html`, `public/app.js`, `public/style.css`, `tests/page.test.js`.
  - Add the Share button, the number keyboard, the direction of names and the text about privacy.
  - Criteria: 11.2, 11.3, 11.4, 12.5.
  - Depends on: tasks 10, 11.
  - Done when: `node --test` passes, and the page is checked in a browser at 390 pixels with touch.
  - _Requirements: 11.2, 11.3, 11.4, 12.5_

- [ ] 18. Publish the website
  - Files: `docs/publish.md`, `README.md`, `wrangler.jsonc`.
  - Published on 29 December 2026. The main actions were checked on the public address. The check on a real phone is still open.
  - Only after the owner of the project agrees. Then run check-online.mjs on the public address, and open an event on a real phone.
  - Criteria: 11.1.
  - Depends on: tasks 16, 17.
  - Done when: a guest claims an item from a real phone, without the home network.
  - _Requirements: 11.1_

## Criteria Table

Test files are in `tests/`. Test names start with the criterion ID.

| Criterion | Task | Test (file and name) or manual check |
|---|---|---|
| 1.1 | 1, 4, 6, 17 | rules.test.js "1.1 ..."; api-events.test.js "1.1 ..."; app.test.js "1.1 ..."; manual check of the shown link |
| 1.2 | 1, 4 | rules.test.js "1.2 ..."; api-events.test.js "1.2 ..." |
| 1.3 | 4, 6 | api-events.test.js "1.3 ..."; manual check of the page |
| 1.4 | 4, 6 | api-events.test.js "1.4 ..."; manual check of the not-found message |
| 1.5 | 4, 5 | api-events.test.js "1.5 ..."; api-items.test.js "1.5 ..." |
| 2.1 | 2, 5, 7 | rules.test.js "2.1 ..."; api-items.test.js "2.1 ..."; manual check |
| 2.2 | 2, 5, 7 | rules.test.js "2.2 ..."; api-items.test.js "2.2 ..." |
| 2.3 | 2, 5, 7 | rules.test.js "2.3 ..."; api-items.test.js "2.3 ..." |
| 2.4 | 2, 5, 7 | rules.test.js "2.4 ..."; api-items.test.js "2.4 ..." |
| 2.5 | 10 | page.test.js "2.5 ..."; browser check of the buttons |
| 2.6 | 10 | browser check: a click fills the field and adds nothing |
| 3.1 | 2, 5, 7 | rules.test.js "3.1 ..."; api-items.test.js "3.1 ..."; manual check |
| 3.2 | 2, 5, 7 | rules.test.js "3.2 ..."; api-items.test.js "3.2 ..." |
| 3.3 | 2, 5, 7 | rules.test.js "3.3 ..."; api-items.test.js "3.3 ..." |
| 4.1 | 2, 5, 7 | rules.test.js "4.1 ..."; api-items.test.js "4.1 ..."; rules.test.js "4.1 Property 1 ..." |
| 4.2 | 2, 5, 7 | rules.test.js "4.2 ..."; api-items.test.js "4.2 ..." |
| 4.3 | 2, 5, 7 | rules.test.js "4.3 ..."; api-items.test.js "4.3 ..." |
| 4.4 | 2, 5, 7 | rules.test.js "4.4 ..."; api-items.test.js "4.4 first claim wins ..." |
| 4.5 | 2, 5, 7 | rules.test.js "4.5 ..."; api-items.test.js "4.5 ..." |
| 5.1 | 2, 5, 7 | rules.test.js "5.1 ..."; rules.test.js "5.1 Property 2 claim then cancel ..."; api-items.test.js "5.1 ..." |
| 5.2 | 2, 5, 7 | rules.test.js "5.2 ..."; api-items.test.js "5.2 ..."; manual check |
| 5.3 | 2, 5, 7 | rules.test.js "5.3 ..."; api-items.test.js "5.3 ..." |
| 6.1 | 1, 5, 6 | rules.test.js "6.1 ..."; api-items.test.js "6.1 ..."; manual check of the complete message |
| 6.2 | 1, 5, 6 | rules.test.js "6.2 ..."; api-items.test.js "6.2 ..."; manual check |
| 6.3 | 1, 5, 6 | rules.test.js "6.3 ..."; api-items.test.js "6.3 ..."; manual check of the no-items message |
| 7.1 | 7 | manual check |
| 7.2 | 4, 7 | api-events.test.js "7.2 ..."; manual check of the deleted message |
| 7.3 | 7 | manual check |
| 8.1 | 3, 4, 6 | store.test.js "8.1 ..."; api-events.test.js "8.1 ..."; manual check after a refresh |
| 8.2 | 3, 4 | store.test.js "8.2 ..."; api-events.test.js "8.2 ..." |
| 8.3 | 3, 4, 5, 7 | store.test.js "8.3 ..."; api-events.test.js "8.3 ..."; api-items.test.js "8.3 Property 3 rejected request changes nothing ..." |
| 8.4 | 6, 7 | page.test.js "8.4 app.js does not use innerHTML"; manual check with `<b>x</b>` |
| 8.5 | 4, 5 | api-events.test.js "8.5 ..." (INVALID_JSON); api-items.test.js "8.5 ..." |
| 9.1 | 11 | browser check at 390 and 1000 pixels |
| 9.2 | 11 | browser check of the height of every button and field |
| 9.3 | 11 | page.test.js "9.3 ..." |
| 9.4 | 11 | browser check with the Tab key |
| 10.1 | 11 | limits.test.js "10.1 ..." |
| 10.2 | 11 | api-events.test.js "10.2 ..." |
| 10.3 | 11 | limits.test.js "10.3 ..." |
| 10.4 | 15 | rules.test.js "10.4 ..."; api-items.test.js "10.4 ..." |
| 11.1 | 18 | manual check with a real phone |
| 11.2 | 17 | app.test.js "11.2 ..."; browser check: the menu opens, or the link is copied |
| 11.3 | 17 | page.test.js "11.3 ..."; manual check with a real phone |
| 11.4 | 17 | browser check with a Hebrew name |
| 12.1 | 15, 16 | api-events.test.js "12.1 ..."; online.test.js "12.1 ..." |
| 12.2 | 16 | online.test.js "12.2 ..." |
| 12.3 | 16 | online.test.js "12.3 ..." |
| 12.4 | 15, 16 | api-events.test.js "12.4 ..."; online.test.js "12.4 ..." |
| 12.5 | 17 | page.test.js "12.5 ..." |

## Notes

- No task is optional. Tests are written in the same task as the code.
- Each task references the criteria it covers.
- The three correctness properties are tested in tasks 2 and 5.
- `npm test` and `node --test` run the same tests.
- This plan only creates the task list. Start a task by opening this file and clicking "Start task".

## Task Dependency Graph

```json
{
  "waves": [
    { "id": 0, "tasks": ["1"] },
    { "id": 1, "tasks": ["2", "3"] },
    { "id": 2, "tasks": ["4"] },
    { "id": 3, "tasks": ["5"] },
    { "id": 4, "tasks": ["6"] },
    { "id": 5, "tasks": ["7"] },
    { "id": 6, "tasks": ["9", "10", "13"] },
    { "id": 7, "tasks": ["11"] },
    { "id": 8, "tasks": ["12"] },
    { "id": 9, "tasks": ["14", "15", "17"] },
    { "id": 10, "tasks": ["16"] },
    { "id": 11, "tasks": ["18"] },
    { "id": 12, "tasks": ["8"] }
  ]
}
```
