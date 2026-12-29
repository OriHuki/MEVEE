# MEVEE tech choices

- JavaScript only, Node 20 or later, no installed packages. Reason: nothing to install, so it runs on any computer with Node.
- The website is one Cloudflare Worker, with one Durable Object for each event. Reason: it is free at this size, phones can reach it, and a Durable Object handles one request at a time, so the first claim wins.
- To develop and test, one small Node server (node:http) runs the same rules and the same API on your own computer, and saves in one JSON file. Reason: it needs no account and no internet.
- Code that both use must not import Node or Cloudflare modules.
- Business rules live in one file that does not use the network, files or the screen. Reason: it is easy to test on its own.
- Development tools may use the network, but the app may not depend on them. Today there are two: the Playwright MCP server (Apache-2.0 license), which lets Kiro open the page in a browser, and Wrangler (MIT or Apache-2.0 license), which tests and publishes the website. On a computer and on GitHub, both are started with npx and a fixed version. Cloudflare publishes with its own copy of Wrangler.
- Tests use node:test. Each test name starts with its acceptance criterion ID. Reason: node:test is built in, and the IDs link each test to a requirement.
- Check all input on the server. Show user text as text, never as HTML. Reason: the browser cannot be trusted, and this stops script injection.
