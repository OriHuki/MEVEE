---
inclusion: manual
---

# Page check in a browser

Use the Playwright MCP server to check the page the way a guest sees it. Start it with `/page-check` in the chat.

1. Ask the user to run `node src/server.js`. Open http://127.0.0.1:3000 and create an event named "Page check". Work only in that event.
2. At 390 pixels wide, and again at 1000, check and take a screenshot:
   - 9.1: nothing scrolls sideways.
   - 9.2: every button and field is at least 44 pixels high. Use the sizes in the snapshot.
   - 9.4: moving with Tab shows a visible outline.
3. Do these in the page: 2.5 and 2.6 (a suggestion fills the name and adds nothing), 4.1 and 4.4 (claim, then claim too much), 6.1 (complete list), 7.1 and 7.3 (delete, then Cancel).
4. Look at the screenshots. Name anything that looks broken, even if no criterion mentions it.
5. Delete the "Page check" event with the page's own button.
6. Write a table: criterion, what you did, what you saw, passed or failed. Write "not checked" for anything you did not do. Do not change any file.
