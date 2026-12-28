# MEVEE structure

## Files
- src/rules.js: business rules only. Imports nothing.
- src/api.js: turns a request into an answer, for both servers. Imports only rules.js.
- src/store.js: reads and saves the JSON file. May import only Node built-in modules.
- src/server.js: the server on your own computer. May import api.js, store.js and Node built-in modules.
- worker/online.js: the website's logic. Imports only src/api.js, so it can be tested with Node.
- worker/index.js: connects online.js to Cloudflare. Nothing else.
- wrangler.jsonc: the website's settings. No secrets.
- scripts/check-online.mjs: tries the main actions on a running site.
- public/index.html: the page. Loads app.js.
- public/app.js: page behavior in the browser. Talks to the server only through the API. Imports no src/ file.
- public/style.css: the look of the page.
- data.json: the saved data. Created by store.js. Not a code file.
- tests/: tests with node:test. May import files from src/ and worker/online.js, and Node built-in modules. Tests of tools may also import from .kiro/skills/.
- docs/: short explanations of the Skill, the MCP server and the review of AI output.
- .kiro/hooks/, .kiro/skills/, .kiro/settings/: Kiro automation. Not part of the app.

## Naming rules
- File names are lowercase, for example rules.js.
- Test files end with .test.js, for example rules.test.js.
- A test name starts with its criterion ID, for example "4.4 ...". A test of a development tool starts with "tool:".
- Variables and functions use camelCase.
- Constants use UPPER_SNAKE_CASE.

## Old draft
- _step1-draft/ is an old draft. Ignore it. Do not read it, copy from it or import from it.
