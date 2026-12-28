// Browser code. Calls the JSON API with fetch. All user text is shown with textContent.
const appEl = document.getElementById('app');
const messageEl = document.getElementById('message');

// Suggestions for the item name. Change a line here to change a button.
const SUGGESTIONS = [
  '🍞 Bread',
  '🥗 Salad',
  '🧀 Cheese',
  '🍗 Chicken',
  '🍉 Watermelon',
  '🍰 Cake',
  '🥤 Drinks',
  '💧 Water',
  '🍽️ Plates',
  '🍴 Forks',
];

function el(tag, text, className) {
  const node = document.createElement(tag);
  if (text !== undefined) node.textContent = text;
  if (className) node.className = className;
  return node;
}

function showMessage(text, isSuccess) {
  messageEl.textContent = text || '';
  messageEl.hidden = !text;
  messageEl.className = isSuccess ? 'ok' : '';
}

/** Calls the API. Resolves to {status, body}; a network failure gives an error body. */
async function api(method, url, payload) {
  try {
    const options = { method, headers: {} };
    if (payload !== undefined) {
      options.headers['Content-Type'] = 'application/json';
      options.body = JSON.stringify(payload);
    }
    const res = await fetch(url, options);
    const body = await res.json();
    return { status: res.status, body };
  } catch {
    return { status: 0, body: { error: 'NETWORK', message: 'The server could not be reached' } };
  }
}

function renderHome() {
  appEl.replaceChildren();
  const form = el('form');
  const input = el('input');
  input.type = 'text';
  input.name = 'name';
  input.placeholder = 'Event name';
  input.setAttribute('aria-label', 'Event name');
  const button = el('button', 'Create event');
  button.type = 'submit';
  form.append(input, button);
  const result = el('div');

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    showMessage('');
    result.replaceChildren();
    const { status, body } = await api('POST', '/api/events', { name: input.value });
    if (status !== 201) {
      showMessage(body.message);
      return;
    }
    const link = el('a', window.location.origin + '/e/' + body.event.id);
    link.href = '/e/' + encodeURIComponent(body.event.id);
    result.append(el('p', 'Event created. Share this link:'), link);
    input.value = '';
  });

  appEl.append(el('h2', 'Create an event'), form, result);
}

function field(name, label, type) {
  const input = el('input');
  input.type = type || 'text';
  input.name = name;
  input.placeholder = label;
  input.setAttribute('aria-label', label);
  return input;
}

function errorText(body) {
  let text = body.message || 'Something went wrong';
  if (body.error === 'EXCEEDS_MISSING' && body.missing !== undefined) {
    text += '. Missing now: ' + body.missing;
  }
  return text;
}

/** Sends a change. On success shows the new answer; on failure shows the server message. */
async function change(method, url, payload) {
  showMessage('');
  const { status, body } = await api(method, url, payload);
  if (status >= 200 && status < 300 && body.event) {
    renderEvent(body);
    return;
  }
  if (body.error === 'EVENT_NOT_FOUND') {
    appEl.replaceChildren();
  }
  showMessage(errorText(body));
}

function renderDeletePrompt(event, holder) {
  holder.replaceChildren();
  const box = el('div', undefined, 'prompt');
  box.setAttribute('role', 'dialog');
  box.append(el('p', 'Delete the event "' + event.name + '" with all its items and claims?'));
  const confirmBtn = el('button', 'Confirm delete');
  confirmBtn.type = 'button';
  const cancelBtn = el('button', 'Cancel', 'quiet');
  cancelBtn.type = 'button';
  cancelBtn.addEventListener('click', () => holder.replaceChildren());
  confirmBtn.addEventListener('click', async () => {
    showMessage('');
    const { status, body } = await api('DELETE', '/api/events/' + encodeURIComponent(event.id));
    if (status === 200) {
      appEl.replaceChildren();
      showMessage('The event was deleted', true);
      return;
    }
    holder.replaceChildren();
    showMessage(errorText(body));
  });
  box.append(confirmBtn, cancelBtn);
  holder.append(box);
}

/** Buttons that fill the item name field. A click adds nothing to the event. */
function suggestionButtons(nameInput, qtyInput) {
  const box = el('div', undefined, 'suggestions');
  for (const text of SUGGESTIONS) {
    const button = el('button', text, 'suggestion');
    button.type = 'button';
    button.addEventListener('click', () => {
      nameInput.value = text;
      qtyInput.focus();
    });
    box.append(button);
  }
  return box;
}

function renderEvent(answer) {
  const { event, missing, complete } = answer;
  const base = '/api/events/' + encodeURIComponent(event.id);
  appEl.replaceChildren();
  const promptHolder = el('div');
  const deleteBtn = el('button', 'Delete event', 'danger');
  deleteBtn.type = 'button';
  deleteBtn.addEventListener('click', () => renderDeletePrompt(event, promptHolder));
  const header = el('div', undefined, 'row event-header');
  header.append(el('h2', event.name), deleteBtn);
  appEl.append(header, promptHolder);

  const addForm = el('form');
  const nameInput = field('name', 'Item name');
  const qtyInput = field('quantity', 'Quantity');
  const addBtn = el('button', 'Add item');
  addBtn.type = 'submit';
  addForm.append(nameInput, qtyInput, addBtn);
  addForm.addEventListener('submit', (e) => {
    e.preventDefault();
    change('POST', base + '/items', { name: nameInput.value, quantity: Number(qtyInput.value) });
  });
  appEl.append(addForm, suggestionButtons(nameInput, qtyInput));

  if (event.items.length === 0) {
    appEl.append(el('p', 'This event has no items'));
    return;
  }
  if (complete) appEl.append(el('p', 'The list is complete', 'complete'));

  const list = el('ul');
  for (const item of event.items) {
    const itemUrl = base + '/items/' + encodeURIComponent(item.id);
    const li = el('li', undefined, 'item');
    const left = missing[item.id];
    const missingEl = left === 0
      ? el('span', '✓ Missing: 0', 'missing done')
      : el('span', 'Missing: ' + left, 'missing');
    const removeBtn = el('button', 'Remove item', 'quiet');
    removeBtn.type = 'button';
    removeBtn.addEventListener('click', () => change('DELETE', itemUrl));
    const itemRow = el('div', undefined, 'row item-row');
    itemRow.append(el('span', item.name + ' x' + item.quantity + ' ', 'item-name'), missingEl, removeBtn);
    const bar = el('progress', undefined, 'bar');
    bar.max = item.quantity;
    bar.value = item.quantity - left;
    bar.setAttribute('aria-label', 'Claimed so far');
    li.append(itemRow, bar);

    if (item.claims.length > 0) {
      const claims = el('ul', undefined, 'claims');
      for (const claim of item.claims) {
        const cli = el('li', claim.guest + ': ' + claim.quantity + ' ');
        const cancelBtn = el('button', 'Cancel claim', 'quiet');
        cancelBtn.type = 'button';
        cancelBtn.addEventListener('click', () =>
          change('DELETE', itemUrl + '/claims/' + encodeURIComponent(claim.id)));
        cli.append(cancelBtn);
        claims.append(cli);
      }
      li.append(claims);
    }

    const claimForm = el('form');
    const guestInput = field('guest', 'First name');
    const claimQty = field('quantity', 'Quantity');
    const claimBtn = el('button', 'Claim');
    claimBtn.type = 'submit';
    claimForm.append(guestInput, claimQty, claimBtn);
    claimForm.addEventListener('submit', (e) => {
      e.preventDefault();
      change('POST', itemUrl + '/claims', { guest: guestInput.value, quantity: Number(claimQty.value) });
    });
    li.append(claimForm);
    list.append(li);
  }
  appEl.append(list);
}

async function renderEventPage(eventId) {
  appEl.replaceChildren();
  const { status, body } = await api('GET', '/api/events/' + encodeURIComponent(eventId));
  if (status === 404) {
    showMessage('Event not found');
    return;
  }
  if (status !== 200) {
    showMessage(body.message);
    return;
  }
  showMessage('');
  renderEvent(body);
}

const match = window.location.pathname.match(/^\/e\/([^/]+)$/);
if (match) {
  renderEventPage(decodeURIComponent(match[1]));
} else {
  renderHome();
}
