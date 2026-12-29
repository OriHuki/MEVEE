# MCP server: Playwright

MCP lets Kiro use a tool outside the chat. The [Playwright MCP server](https://github.com/microsoft/playwright-mcp) gives it a browser, so it can open MEVEE, click, and see the result.

**Why we need it.** While the page was built, Kiro reported several times that it had not seen it. All tests passed, but the bar had the wrong color and the phone layout was broken. Only looking at the page showed that.

## How to use it

Needs Node 20 or later and Microsoft Edge.

1. Run `node src/server.js`.
2. In Kiro, check that `playwright` is connected in the list of MCP servers.
3. In a new chat, type `/page-check`. The steps are in [page-check.md](../.kiro/steering/page-check.md).

## Settings

They are in [mcp.json](../.kiro/settings/mcp.json).

| Setting | Why |
|---|---|
| Version `0.0.88`, not "latest" | The tool does not change by surprise |
| Edge | It comes with Windows, so there is no browser to download |
| 390 pixels wide | The phone width in criterion 9.1 |
| `--snapshot-boxes` | Gives the size of each button, for criterion 9.2 |
| `--isolated` | An empty browser, without your accounts or history |

## Safety

- **Without asking:** read the page, take a screenshot, read the browser's messages, change the window size.
- **Kiro asks first:** open an address, click, type, and everything else.
- **Turned off:** run free code in the page, and upload files.
- The browser may load only http://127.0.0.1:3000. Playwright says this limit is a help and not full protection, so opening an address still needs your approval.
- There are no passwords or keys in the settings.

The app itself does not use this tool and still has no packages.

## Other options

| Option | Why not |
|---|---|
| Write our own MCP server | This one already does the job and is maintained |
| Only automatic browser tests | They need a package, and they check only what someone thought of before |
| Only checking by hand | Easy to skip after a small change |

## What was checked

On 28 December 2026 the server was started outside Kiro with these settings, but with Chromium and no window. It connected, all the tool names in the settings exist, and it opened MEVEE and read the page.

On 29 December 2026 `/page-check` was run inside Kiro, with Edge, at 390 and at 1000 pixels. All the criteria that it checked passed.

| Part | Criteria | Result |
|---|---|---|
| Create and open an event, add an item | 1.1, 1.3, 2.1, 6.3 | Passed |
| Suggestion buttons | 2.5, 2.6 | Passed |
| Claim 1 of 2, claim too much, complete the list | 4.1, 4.4, 6.1 | Passed |
| Delete: the question, Cancel, Confirm delete | 7.1, 7.2, 7.3 | Passed. For 7.2 only the message was checked, not the old link |
| No sideways scrolling | 9.1 | Passed. Judged from the position of each part, not from a measured scroll width |
| Buttons and fields at least 44 pixels high | 9.2 | Passed |
| An outline when moving with Tab | 9.4 | Passed for the parts that were tried |

The check took about 4 minutes. Kiro's own report, as screenshots: [part 1](images/kiro-results-1.png), [part 2](images/kiro-results-2.png), [part 3](images/kiro-results-3.png).

The other criteria are not part of this check. The tool also found a problem that no criterion covers: after an event is created, the Share button touched the end of the link. It was fixed the same day.

Kiro connected to the server. 21 of its 25 tools are on:

![The list of tools in Kiro, with the turned-off tools marked as disabled](images/kiro-mcp-connected.png)

Kiro asked before it opened an address:

![Kiro asks for approval to open 127.0.0.1:3000](images/kiro-mcp-approval.png)

The page after the last claim, saved by the tool:

![The event "Page check" with a complete list, at phone width](images/kiro-page-check.png)
