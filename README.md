# MEVEE

A small web app for a shared meal or picnic. One person makes a list, and guests claim what they will bring, so nothing is forgotten and nobody brings the same thing.

![An event with three items, on a computer and on a phone](docs/images/event.png)

## Use it on a phone

Open **https://mevee.mevee.workers.dev**, create an event and send its link. Guests open it in the browser of their phone, and there is nothing to install. How the website is published is in [docs/publish.md](docs/publish.md).

## Run it on your own computer

1. Install [Node](https://nodejs.org) 20 or later. There is nothing else to install.
2. Open a terminal in this folder and run `node src/server.js`.
3. Open http://127.0.0.1:3000 in a browser on the same computer. Other devices cannot open this copy.

To stop the app, press Ctrl+C in the terminal. The events are saved in `data.json`, which the app creates.

## Test

Run `node --test`.

`npm start` and `npm test` do the same two things. Some Windows computers block `npm` in PowerShell, and there the `node` commands still work.

To try the website on your own computer, run `npx wrangler@4.177.0 dev`, and in a second terminal `node scripts/check-online.mjs`.

## Known limits

- There are no accounts. Anyone with the link of an event can change or delete it.
- There are no live updates. Refresh the page to see changes.
- On the website, an event is deleted 60 days after its last change.

The full list, with the remaining work, is in [docs/status.md](docs/status.md).

## Where things are

| What | Where |
|---|---|
| Why this app exists | [proposal.md](proposal.md) |
| Rules for the whole project | [.kiro/steering](.kiro/steering) |
| Requirements, design and tasks | [.kiro/specs/shared-list](.kiro/specs/shared-list) |
| Business plan | [docs/business-plan.md](docs/business-plan.md) |
| Code | [src](src) for the rules and the local app, [worker](worker) for the website, [public](public) for the page |
| Tests | [tests](tests) |
| Mistakes the AI made, and how they were found | [docs/ai-review.md](docs/ai-review.md) |
| The Skill, the browser tool and the hook | [docs/skill.md](docs/skill.md), [docs/mcp.md](docs/mcp.md), [docs/hook.md](docs/hook.md) |

No license has been chosen yet, so please ask before you reuse the code.
