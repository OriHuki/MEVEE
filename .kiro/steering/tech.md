# MEVEE tech choices

- JavaScript only, Node 20 or later, no installed packages. Reason: nothing to install, so it runs on any computer with Node.
- One small Node server (node:http) serves one web page and a JSON API. Reason: the app is small, so one server is enough.
- Data is saved in one JSON file. Reason: it is simple, and it matches the decision to run locally.
- Business rules live in one file that does not use the network, files or the screen. Reason: it is easy to test on its own.
- Development tools may use the network, but the app may not depend on them. Today there is one: the Playwright MCP server (Apache-2.0 license), which lets Kiro open the page in a browser.
- Tests use node:test. Each test name starts with its acceptance criterion ID. Reason: node:test is built in, and the IDs link each test to a requirement.
- Check all input on the server. Show user text as text, never as HTML. Reason: the browser cannot be trusted, and this stops script injection.
