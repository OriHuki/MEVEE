# Requirements Document

## Introduction

MEVEE helps a group plan a shared meal or picnic. An organizer creates an event with a list of items. Guests claim items from the list, so nobody brings the same thing and nothing is forgotten. Everyone uses the same event link. There are no accounts and no special permissions. The app runs locally and saves data in one JSON file.

## Priorities

| Priority | Requirements | Why |
|---|---|---|
| Must | 1, 2.1 to 2.4, 4, 5, 8 | Without them there is no shared list that people can trust. |
| Should | 3, 6, 7, 9, 10 | The list works without them, but mistakes are harder to fix and the page is harder to use. |
| Could | 2.5, 2.6 | They save typing. |

## Assumptions and boundaries

- The people who use an event know and trust each other. Anyone with the link can change it.
- The app and all its users are on one computer. There is no network access and no public hosting.
- The browser is a current version of Chrome, Edge or Firefox.
- An event has up to 100 items. Larger events may work, but nobody has checked them.

## Glossary

- **System**: The MEVEE app, made of the local server and the web page.
- **Event**: A shared meal or picnic with a name, a list of items, and a link.
- **Item**: One thing to bring to an event. An item has a name and a quantity, which is a whole number from 1 to 99.
- **Suggestion**: A button with an emoji and a common item name, for example 🍞 Bread. It only fills the item name field.
- **Claim**: A guest's promise to bring part or all of an item. A claim has a guest first name and a quantity.
- **Missing**: The quantity of an item minus the sum of its claim quantities.
- **Complete**: An event with at least 1 item where every item has Missing equal to 0.

## Requirements

### Requirement 1: Create and open an event

**User Story:** As an organizer, I want to create an event, so that I can start a shared list.

#### Acceptance Criteria

1. WHEN a user submits an event name with 1 to 50 characters that are not all spaces, THE System SHALL create an event with an empty item list and show its event link.
2. IF a user submits an event name that is empty, has only spaces, or has more than 50 characters, THEN THE System SHALL reject the request, show an error message that says the name is not valid, and not create an event.
3. WHEN a user opens the link of an existing event, THE System SHALL show the event name, all items, and all claims.
4. IF a user opens an event link for an event that does not exist, THEN THE System SHALL show a not-found message and not create an event.
5. IF a user submits a change to an event that no longer exists, THEN THE System SHALL change nothing and show the not-found message.

### Requirement 2: Add items

**User Story:** As an organizer, I want to add items with quantities, so that guests know what to bring.

#### Acceptance Criteria

1. WHEN a user submits an item name of 1 to 50 characters that has at least one non-space character and a quantity that is a whole number from 1 to 99, THE System SHALL add the item to the event with Missing equal to the quantity and show the item in the event's item list.
2. IF a user submits an item name that is empty or has only spaces, THEN THE System SHALL reject the request, show an error message saying the name must be 1 to 50 characters, and leave the item list unchanged.
3. IF a user submits a quantity that is not a whole number from 1 to 99, THEN THE System SHALL reject the request, show an error message that says the quantity must be a whole number from 1 to 99, and leave the item list unchanged.
4. IF a user submits an item name longer than 50 characters, THEN THE System SHALL reject the request, show an error message saying the name must be 1 to 50 characters, and leave the item list unchanged.
5. WHEN a user opens an existing event, THE System SHALL show suggestion buttons next to the add item form, each with an emoji and an item name.
6. WHEN a user chooses a suggestion button, THE System SHALL replace the text in the item name field with the emoji and name of that suggestion and move the cursor to the quantity field, and SHALL NOT add an item until the user submits the form.

### Requirement 3: Remove an item

**User Story:** As an organizer, I want to remove an item, so that I can fix mistakes in the list.

#### Acceptance Criteria

1. WHEN a user removes an item that has 0 claims, THE System SHALL delete the item from the event and show the updated item list without that item.
2. IF a user removes an item that has 1 or more claims, THEN THE System SHALL keep the item and its claims unchanged and show an error message saying that all claims on the item must be cancelled first.
3. IF the item to remove no longer exists in the event, THEN THE System SHALL make no change to the event and show an error message saying that the item was not found.

### Requirement 4: Claim an item

**User Story:** As a guest, I want to claim part or all of an item, so that others know what I will bring.

#### Acceptance Criteria

1. WHEN a guest submits a first name of 1 to 50 characters that is not only spaces and a claim quantity that is a whole number from 1 to 99 and not larger than Missing, THE System SHALL save the claim and reduce Missing by the claim quantity.
2. IF a guest submits a first name that is empty, has only spaces, or has more than 50 characters, THEN THE System SHALL reject the claim, keep Missing and earlier claims unchanged, and show an error message saying the name must be 1 to 50 characters.
3. IF a guest submits a claim quantity that is not a whole number from 1 to 99, THEN THE System SHALL reject the claim, keep Missing and earlier claims unchanged, and show an error message saying the quantity must be a whole number from 1 to 99.
4. IF a guest submits a claim quantity that is a whole number from 1 to 99 and larger than Missing, THEN THE System SHALL reject the claim, keep Missing and earlier claims unchanged, and show an error message with the current Missing quantity.
5. IF a guest submits a claim for an item that no longer exists, THEN THE System SHALL reject the claim, change nothing, and show an error message saying the item was not found.

### Requirement 5: Cancel a claim

**User Story:** As a guest, I want to cancel a claim, so that someone else can bring the item.

#### Acceptance Criteria

1. WHEN a user cancels an existing claim, THE System SHALL delete the claim and increase Missing of that item by the claim quantity.
2. WHEN a claim is deleted, THE System SHALL show the updated Missing value for that item.
3. IF a user cancels a claim that no longer exists, THEN THE System SHALL show an error message saying the claim was not found and leave Missing and all other claims unchanged.

### Requirement 6: Show when the list is complete

**User Story:** As an organizer, I want to see when the list is complete, so that I know nothing is forgotten.

#### Acceptance Criteria

1. WHILE an event has at least 1 item and every item has Missing equal to 0, THE System SHALL show the complete message for that event and SHALL show each item with its Missing quantity of 0.
2. WHILE an event has at least 1 item and at least 1 item has Missing greater than 0, THE System SHALL show each item with its Missing quantity and SHALL NOT show the complete message.
3. WHILE an event has 0 items, THE System SHALL NOT show the complete message and SHALL show a message that the event has no items.

### Requirement 7: Delete an event

**User Story:** As an organizer, I want to delete an event, so that I can remove it when it is no longer needed.

#### Acceptance Criteria

1. WHEN a user asks to delete an event, THE System SHALL show a confirmation prompt that names the event and offers a confirm choice and a cancel choice, and SHALL NOT delete anything until the user chooses one.
2. WHEN a user confirms the deletion, THE System SHALL delete the event with all its items and claims, and SHALL show a message that the event was deleted.
3. WHEN a user cancels the confirmation, THE System SHALL close the prompt and keep the event, its items, and its claims unchanged.

### Requirement 8: Saved data and safe display

**User Story:** As a user, I want my data to be saved and safe to show, so that the list is the same after a refresh and text cannot break the page.

#### Acceptance Criteria

1. WHEN a user refreshes the page, THE System SHALL show the event with the same event name, items, and claims that were last saved in the local JSON file.
2. WHEN the System changes an event, THE System SHALL write the change to the local JSON file before it tells the user the change succeeded.
3. IF the System cannot write a change to the local JSON file, THEN THE System SHALL keep the last saved event data unchanged and show an error message that says the change was not saved.
4. WHEN the System shows an event name, item name, or guest first name, THE System SHALL show the text as plain text, so that characters such as "<" and ">" appear as typed and are not run as HTML.
5. IF a request sent directly to the server has invalid input, THEN THE System SHALL reject it with the same rules as the page and change nothing.

### Requirement 9: A page that is easy to read and use

**User Story:** As a guest, I want to read and use the page on a small screen and with a keyboard, so that I can claim an item without help.

#### Acceptance Criteria

1. WHILE the page is 390 pixels wide or wider, THE System SHALL show it without sideways scrolling.
2. THE System SHALL show every button and input field at least 44 pixels high.
3. THE System SHALL show its text colors with a contrast of at least 4.5 to 1 against their background.
4. WHEN a user moves to a button, link or input field with the keyboard, THE System SHALL show a visible outline around it.

### Requirement 10: Limits of the server

**User Story:** As an organizer, I want the app to stay on my computer and answer quickly, so that strangers cannot open my list and nobody has to wait.

#### Acceptance Criteria

1. THE System SHALL accept connections only from the computer that it runs on.
2. IF a request body is larger than 10 KB, THEN THE System SHALL reject the request and change nothing.
3. WHEN a user opens an event with 100 items, THE System SHALL answer the request within 1 second.
