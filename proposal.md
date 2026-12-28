# Project proposal: MEVEE

**Problem:** At a shared meal or picnic, several people bring the same thing and other things are forgotten. In a WhatsApp group it is hard to see what is already taken and what is still missing.

**Users:** An organizer, who creates the event and its list of items, and a guest, who claims items from the list. Both use the event link, and there are no special permissions.

**Value:** One list that everyone can see, and a page refresh shows the current state. Nobody can claim more than what is missing.

**In scope:** Create an event, add items with quantities, suggestion buttons with emojis for common items, remove an item, share the event by link, also from a phone, claim an item, cancel a claim, show when the list is complete, and delete an event (with confirmation).

**Out of scope:** User accounts, payments, notifications, chat, a phone app from an app store, and live updates.

**Decisions:**
- No live updates. A page refresh shows the current state.
- A guest types a first name when claiming. Anyone with the event link can cancel a claim.
- The first claim wins. If a claim is larger than what is missing, the second guest gets an error that shows what is still missing.
- There is no organizer login or admin link. Anyone with the event link can add or remove items and delete the event.
- The emoji is part of the item name text. There is no separate emoji field.
- Guests open the event link in the browser of their phone. For this the app has a public website. A copy on one computer is used to develop and test.
- On the website, an event is deleted 60 days after its last change. On your own computer, events stay until someone deletes them.
- The event link is long and random, and it works like a key. Whoever has it can see and change the event.
- Deleting an event asks for confirmation first. Anyone with the link can still delete it. This is a known limitation of having no accounts.
