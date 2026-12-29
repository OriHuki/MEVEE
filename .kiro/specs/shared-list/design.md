# Design Document: shared-list

## Overview

MEVEE lets guests share the item list of an event. It has one web page and one API, and two servers that run them:

- The **website**, on Cloudflare. Guests open it on their phones.
- The **local app**, on Node. It is for development and tests.

Both use the same rules (rules.js) and the same API code (api.js). Only the way they receive requests and save data is different.

## Architecture

| Part | Job |
|---|---|
| src/rules.js | Business rules as pure functions. Imports nothing. |
| src/api.js | Turns one API request into one answer. Gets a store, the method, the path and the body text. Uses no Node and no Cloudflare module. Also holds the error messages and the security headers. Imports rules.js. |
| src/store.js | Reads and writes the JSON file with sync functions only. Gets the file path as a parameter. Imports only Node built-ins. |
| src/server.js | The local app: a node:http server. Exports `createServer(filePath)`, which creates the server without starting it. Serves the page and passes API requests to api.js. Imports api.js and store.js. |
| worker/index.js | The website: serves the page, limits changes, finds the Durable Object of the event, and deletes old events. Imports api.js. |
| wrangler.jsonc | The settings of the website. |
| scripts/check-online.mjs | Tries the main actions on a running site and deletes its own test event. |
| public/index.html | The page. Loads app.js and style.css. |
| public/app.js | Browser code. Calls the API with fetch. Imports no src/ file. Shows user text with textContent. |
| public/style.css | The look of the page. |
| data.json | The saved data of the local app. Created by store.js. |
| tests/ | node:test files. Test names start with the criterion ID, for example "4.4 ...". Tests call `createServer` with a temporary file and never touch data.json. |

```mermaid
flowchart LR
  index[public/index.html] --> app[public/app.js]
  app -- "HTTP JSON API" --> server[src/server.js]
  app -- "HTTPS JSON API" --> online[worker/index.js]
  server --> api[src/api.js]
  online --> api
  api --> rules[src/rules.js]
  online --> object[(Durable Object per event)]
  server --> store[src/store.js]
  store --> fs[(data.json)]
  tests[tests/] --> rules
  tests --> store
  tests --> server
  tests --> online
```

## Data Models

The website keeps each event in its own Durable Object, as one value with the shape of the inner object below. The local app keeps all events in one file, `data.json`. It holds an object with an `events` map keyed by event id.

```json
{ "events": { "a1b2c3": {
  "id": "a1b2c3", "name": "Park picnic",
  "items": [{ "id": "i1", "name": "Bread", "quantity": 4,
    "claims": [{ "id": "c1", "guest": "Dana", "quantity": 3 }] }]
} } }
```

`missing` and `complete` are not saved. They are computed by rules.js.

```mermaid
classDiagram
  class Event {
    string id
    string name  "1-50 chars"
    Item[] items
  }
  class Item {
    string id
    string name  "1-50 chars"
    int quantity  "1-99"
  }
  class Claim {
    string id
    string guest  "1-50 chars"
    int quantity  "1-99"
  }
  Event "1" *-- "0..*" Item
  Item "1" *-- "0..*" Claim
```

Names are trimmed. A name that is empty after trimming is not valid. Ids are made with `crypto.randomUUID()` and passed into rules.js.

## Components and Interfaces

### API routes

All bodies are JSON. An event answer is `{ event, missing: {itemId: n}, complete: bool }`. An error answer is `{ error: CODE, message, missing? }`.

| Method | Path | Input | Success | Errors |
|---|---|---|---|---|
| GET | `/` and `/e/:eventId` | none | 200 index.html (app.js and style.css by fixed name) | none |
| POST | `/api/events` | `{name}` | 201 event answer | 400 INVALID_NAME, 500 NOT_SAVED |
| GET | `/api/events/:eventId` | none | 200 event answer | 404 EVENT_NOT_FOUND |
| POST | `/api/events/:eventId/items` | `{name, quantity}` | 201 event answer | 400 INVALID_NAME, 400 INVALID_QUANTITY, 404 EVENT_NOT_FOUND, 500 NOT_SAVED |
| DELETE | `/api/events/:eventId/items/:itemId` | none | 200 event answer | 404 EVENT_NOT_FOUND, 404 ITEM_NOT_FOUND, 409 HAS_CLAIMS, 500 NOT_SAVED |
| POST | `/api/events/:eventId/items/:itemId/claims` | `{guest, quantity}` | 201 event answer | 400 INVALID_NAME, 400 INVALID_QUANTITY, 404 EVENT_NOT_FOUND, 404 ITEM_NOT_FOUND, 409 EXCEEDS_MISSING (with `missing`), 500 NOT_SAVED |
| DELETE | `/api/events/:eventId/items/:itemId/claims/:claimId` | none | 200 event answer | 404 EVENT_NOT_FOUND, 404 ITEM_NOT_FOUND, 404 CLAIM_NOT_FOUND, 500 NOT_SAVED |
| DELETE | `/api/events/:eventId` | none | 200 `{deleted: true}` | 404 EVENT_NOT_FOUND, 500 NOT_SAVED |

Other errors: 409 LIST_FULL when an event already has 100 items. 429 TOO_MANY on the website when one address sends too many changes. 503 UNAVAILABLE when the website cannot reach the storage. 413 BODY_TOO_LARGE for a body over 10 KB. 400 INVALID_JSON for a body that is not a JSON object (invalid JSON text, arrays, strings, numbers and null). 404 for an unknown path. The server serves only index.html, app.js and style.css from a fixed list, never a path taken from the request. Any other non-API path returns 404. The confirmation prompt for delete (7.1 and 7.3) is shown by app.js before it calls DELETE.

### Suggestion buttons

app.js holds a fixed list named `SUGGESTIONS` with 10 texts: 🍞 Bread, 🥗 Salad, 🧀 Cheese, 🍗 Chicken, 🍉 Watermelon, 🍰 Cake, 🥤 Drinks, 💧 Water, 🍽️ Plates, 🍴 Forks. A click writes the text in the item name field and moves the cursor to the quantity field. It makes no API call. The server gets the text as a normal item name, so rules.js, the servers and the saved data do not change.

### rules.js functions

All functions are pure. They never change their input. They return `{ ok: true, ... }` or `{ ok: false, code, ... }`.

| Function | Input | Output | Error codes |
|---|---|---|---|
| `validateName(text)` | any value | `{ok, value}` with the trimmed name | INVALID_NAME (not a string, empty after trim, over 50 chars) |
| `validateQuantity(n)` | any value | `{ok, value}` | INVALID_QUANTITY (not an integer from 1 to 99; strings and decimals are rejected) |
| `createEvent(name, id)` | name, new id | `{ok, event}` with no items | INVALID_NAME |
| `addItem(event, name, quantity, itemId)` | event, name, quantity, new id | `{ok, event}` | INVALID_NAME, INVALID_QUANTITY, LIST_FULL (100 items) |
| `removeItem(event, itemId)` | event, item id | `{ok, event}` | ITEM_NOT_FOUND, HAS_CLAIMS |
| `claimItem(event, itemId, guest, quantity, claimId)` | event, item id, guest name, quantity, new id | `{ok, event}` | INVALID_NAME, INVALID_QUANTITY, ITEM_NOT_FOUND, EXCEEDS_MISSING (also returns `missing`) |
| `cancelClaim(event, itemId, claimId)` | event, item id, claim id | `{ok, event}` | ITEM_NOT_FOUND, CLAIM_NOT_FOUND |
| `missingOf(item)` | item | integer: quantity minus sum of claim quantities | none |
| `isComplete(event)` | event | boolean: at least 1 item and every `missingOf` is 0 | none |

Check order in `claimItem`: item exists, then guest name, then quantity format, then quantity against missing. Quantity format is checked before the missing check, so 4.3 and 4.4 do not overlap.

## Claim sequence

```mermaid
sequenceDiagram
  participant B as Browser
  participant S as server and api.js
  participant R as rules.js
  participant T as store (file or Durable Object)
  B->>S: POST claims {guest: Dana, quantity: 3}
  S->>T: load event
  T-->>S: event
  S->>R: claimItem(event, item, Dana, 3, id)
  R-->>S: ok, new event (missing 4 to 1)
  S->>T: save event
  T-->>S: saved
  S-->>B: 201 event answer
  B->>S: POST claims {guest: Ron, quantity: 2}
  S->>T: load event
  T-->>S: event
  S->>R: claimItem(event, item, Ron, 2, id)
  R-->>S: error EXCEEDS_MISSING, missing 1
  Note over S,T: nothing is saved
  S-->>B: 409 {error, missing: 1}
```

## Failed save keeps old data

This section is about the local app. On the website, a Durable Object sends its answer only after Cloudflare has confirmed the save.

store.js takes the data file path as a parameter. It keeps the last saved data in memory and on disk. To save, it follows these steps:

1. Build the new full data object (a copy). Write its JSON text to `data.json.tmp`.
2. Rename `data.json.tmp` to `data.json`. Rename replaces the old file in one step, so the file is never half written.
3. Only after the rename works, replace the in-memory data with the new object.

If step 1 or 2 throws, store.js deletes the temp file if it exists, keeps the old in-memory data, and throws a save error. api.js catches it and answers 500 NOT_SAVED with the message "The change was not saved". The page shows this message and the old data. Because the server answers only after the save, 8.2 holds. store.js uses only synchronous file functions (`readFileSync`, `writeFileSync`, `renameSync`). This is why the first claim wins: load, check and save run in one step with nothing in between, so the second claim always sees the new Missing.

If `data.json` does not exist at start, store.js starts with `{ "events": {} }`. If `data.json` exists but is not valid JSON, the server stops at start with a clear message and does not change the file.

## The website

1. A request for `/` or `/e/:eventId` gets index.html. Requests for app.js and style.css get those files. Only files in `public/` can be served.
2. For a new event the Worker makes a random id. For any other API request it takes the id from the path. An id that is not a version 4 UUID gets EVENT_NOT_FOUND, and no storage is touched.
3. The Worker asks the Durable Object with that id to answer. A Durable Object is a small storage unit that handles one request at a time. It loads the event, runs api.js and saves, with nothing in between, so the first claim wins.
4. Each save sets an alarm for 60 days later, in place of the earlier alarm. When the alarm rings, the object deletes everything it holds.
5. Changes are counted per internet address with Cloudflare's rate limiter. It counts in each Cloudflare location separately and approximately. It is there to stop floods, not to count exactly. MEVEE does not save the address. Guests on the same Wi-Fi share one address, so the limit is high enough for a whole party.

Every answer has headers that keep the event link private (`Referrer-Policy: no-referrer`), ask search engines not to list the page (`X-Robots-Tag: noindex`), and let the page run only its own code (`Content-Security-Policy`).

## Decisions

1. **Rules return error codes, they do not throw.** Alternative: throw exceptions. Not chosen: codes are easy to test with plain asserts, and server.js maps each code to a status in one table.
2. **Server computes `missing` and `complete` on every answer.** Alternative: save them in the JSON file. Not chosen: saved totals can drift from the claims, and computed values are always correct.
3. **Write to a temp file, then rename.** Alternative: write straight to `data.json`. Not chosen: a crash or disk error in the middle could leave a broken file and lose all events.
4. **The emoji is part of the item name.** Alternative: a separate emoji field. Not chosen: it would change the data, the rules and the API, and give the user nothing more.
5. **The website runs on Cloudflare, with one Durable Object per event.** Alternatives:
   - Open the local app to the home network. Not chosen: guests outside the home cannot use it, and the computer must stay on.
   - Host the Node server and its file at a hosting company. Not chosen: free plans usually lose the file when the server restarts, and a lasting disk costs money.
   - Cloudflare with one shared database (D1). Not chosen: two claims at the same time would need extra care, because the check and the save are separate steps.
6. **The local app stays, and shares api.js with the website.** Alternative: only the website, tested with Cloudflare's tools. Not chosen: tests with plain Node are fast and need no packages. The price is two small files that receive requests.
7. **The link is the only key.** Alternative: a separate organizer link that alone can delete. Not chosen for now: it adds a second kind of link to explain. See the risk below.
8. **Cloudflare publishes each push to `main`, after it runs the tests.** Alternative: GitHub Actions publishes, with a Cloudflare key in a GitHub secret. Not chosen: it needs one more key to keep safe. The price is that Cloudflare runs only `node --test` and does not wait for the other GitHub checks, and that the GitHub account should stay connected to this one Cloudflare account.

## Risks

| Risk | What we do |
|---|---|
| Two claims arrive at the same time and both fit | api.js has no `await`, and both stores save in one step, so load, check and save cannot be mixed with another request. The second claim sees the new Missing. |
| User text runs as HTML (script injection) | app.js uses `textContent` only, never `innerHTML` for user text (8.4). |
| Anyone with the link can change or delete the event | Known limit, shown on the page. The link is random and never listed, and delete needs confirmation. If it causes trouble, add an organizer link (decision 7). |
| Someone floods the website | Limits per address (12.2), 100 items per event, 10 KB per request. On the free plan a flood can stop the website until the next day, but it cannot create a bill. MEVEE has its own Cloudflare account, because the daily limit is shared by all sites in one account. |
| Offensive text in an event | Only people with the link see it. There is no public list. Anyone with the link can remove it. |
| Cloudflare changes its free plan or has a failure | Events are short-lived. The local app still works, and api.js can move to another host. |
| A bad request sent straight to the API | api.js checks every input again through rules.js and limits the body size (8.5). |

## Traceability

| Criteria | Covered by |
|---|---|
| 1.1, 1.2 | POST `/api/events`; `createEvent`, `validateName` |
| 1.3, 1.4 | GET event and GET `/e/:eventId`; app.js renders the event or the not-found message (EVENT_NOT_FOUND, 404) |
| 1.5 | EVENT_NOT_FOUND (404) on every POST and DELETE route; nothing saved |
| 2.1, 2.2, 2.3, 2.4 | POST items; `addItem`, `missingOf`, `validateName`, `validateQuantity` |
| 2.5, 2.6 | app.js: the `SUGGESTIONS` list and its buttons; no API call on a click |
| 3.1, 3.2, 3.3 | DELETE item; `removeItem` (HAS_CLAIMS 409, ITEM_NOT_FOUND 404) |
| 4.1, 4.2, 4.3 | POST claims; `claimItem`, `missingOf`, `validateName`, `validateQuantity` |
| 4.4, 4.5 | POST claims; `claimItem` returns EXCEEDS_MISSING with `missing` (409) or ITEM_NOT_FOUND (404) |
| 5.1, 5.2, 5.3 | DELETE claim; `cancelClaim`, `missingOf`; answer carries new `missing`; CLAIM_NOT_FOUND (404) |
| 6.1, 6.2, 6.3 | `missingOf`, `isComplete`; `complete` flag in every event answer; app.js shows complete message, missing per item, or "no items" message |
| 7.1, 7.3 | app.js confirmation prompt with confirm and cancel; no API call until confirm |
| 7.2 | DELETE `/api/events/:eventId`; store.js removes the event; app.js shows "deleted" message |
| 8.1, 8.2, 8.3 | Durable Object storage on the website. In the local app, store.js reads `data.json`; temp file and rename (Failed save keeps old data); api.js answers 500 NOT_SAVED |
| 8.4 | app.js uses `textContent` for event, item and guest names |
| 8.5 | api.js passes every request through rules.js; INVALID_JSON and 413 BODY_TOO_LARGE |
| 9.1, 9.2, 9.3, 9.4 | style.css: wrapping rows, `min-height`, color variables, `:focus-visible` |
| 10.1 | server.js listens on 127.0.0.1 |
| 10.2 | api.js body limit, 413 BODY_TOO_LARGE |
| 10.3 | An event is one value, read in one step |
| 10.4 | `addItem` returns LIST_FULL |
| 11.1 | worker/index.js, wrangler.jsonc |
| 11.2, 11.3, 11.4 | app.js: Share button, `inputMode`, `dir="auto"` |
| 12.1 | `crypto.randomUUID()`; no route lists events |
| 12.2 | worker/index.js and the rate limiters in wrangler.jsonc; TOO_MANY |
| 12.3 | The alarm of the Durable Object |
| 12.4 | The security headers in api.js |
| 12.5 | The text at the bottom of index.html |

## Correctness Properties

*A property is a rule that must hold for all valid inputs. Each one can be checked by an automated test.*

### Property 1: Claims never add up to more than the quantity
For any item, the sum of its claim quantities is at most its quantity.
**Validates: Requirements 4.1, 4.4**

### Property 2: Claim then cancel restores Missing
For any item and any valid claim, claiming and then cancelling that claim gives the same Missing as before.
**Validates: Requirements 4.1, 5.1**

### Property 3: A rejected action changes nothing
For any request that the System rejects, the saved data stays the same.
**Validates: Requirements 1.2, 1.5, 2.2, 2.3, 2.4, 3.2, 3.3, 4.2, 4.3, 4.4, 4.5, 5.3, 8.3, 8.5**

## Testing Strategy

- Unit tests for rules.js, including the three properties above.
- Integration tests for the API, using `createServer` with a temporary file.
- A manual check of the page in a browser.
- Test names start with the criterion ID.
