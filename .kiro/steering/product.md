# MEVEE product

## Purpose
MEVEE helps a group plan a shared meal or picnic. It gives one list of items, so people do not bring the same thing and nothing is forgotten.

## Users
- Organizer: creates the event and its list of items.
- Guest: claims items from the list.
- Both use the event link. There are no special permissions.

## Business rules
- An event has items, and each item has a quantity.
- A guest types a first name when claiming an item.
- Nobody can claim more than what is missing.
- The first claim wins. If a claim is larger than what is missing, the guest gets an error that shows what is still missing.
- Anyone with the link can cancel a claim, add or remove items, and delete the event.
- The app shows when the list is complete.
- Deleting an event asks for confirmation first.
- There are no live updates. A page refresh shows the current state.

## Privacy
- There are no accounts. Guests give only a first name.
- Data is saved to a local JSON file. Events stay until someone deletes them.
- Links work only on the computer that runs the app.
- Anyone with the link can see and change the event. This is a known limitation.

## Legal and data rules
- Collect only what the list needs: a first name and a quantity. Do not ask for a phone number, an email or an address.
- Do not send data to any other service. There is no analytics and no advertising.
- Never commit data.json. It can hold people's names.
- Deleting an event deletes its items and claims from the data file.
- Do not copy code, images or fonts into the project without checking their license and naming the source. Today the app has none: emojis are drawn by the user's own device.
- These are project rules, not legal advice.

## Out of scope
User accounts, payments, notifications, chat, a phone app, and public hosting.
