// Business rules. Pure functions, no imports.

const MAX_NAME = 50;
const MIN_QTY = 1;
const MAX_QTY = 99;

export function validateName(text) {
  if (typeof text !== 'string') return { ok: false, code: 'INVALID_NAME' };
  const value = text.trim();
  if (value.length < 1 || value.length > MAX_NAME) {
    return { ok: false, code: 'INVALID_NAME' };
  }
  return { ok: true, value };
}

export function validateQuantity(n) {
  if (typeof n !== 'number' || !Number.isInteger(n) || n < MIN_QTY || n > MAX_QTY) {
    return { ok: false, code: 'INVALID_QUANTITY' };
  }
  return { ok: true, value: n };
}

export function createEvent(name, id) {
  const v = validateName(name);
  if (!v.ok) return v;
  return { ok: true, event: { id, name: v.value, items: [] } };
}

export function missingOf(item) {
  const claimed = item.claims.reduce((sum, c) => sum + c.quantity, 0);
  return item.quantity - claimed;
}

export function isComplete(event) {
  return event.items.length >= 1 && event.items.every((item) => missingOf(item) === 0);
}

const MAX_ITEMS = 100;

export function addItem(event, name, quantity, itemId) {
  const n = validateName(name);
  if (!n.ok) return n;
  const q = validateQuantity(quantity);
  if (!q.ok) return q;
  if (event.items.length >= MAX_ITEMS) return { ok: false, code: 'LIST_FULL' };
  const newItem = { id: itemId, name: n.value, quantity: q.value, claims: [] };
  return { ok: true, event: { ...event, items: [...event.items, newItem] } };
}

export function removeItem(event, itemId) {
  const found = event.items.find((i) => i.id === itemId);
  if (!found) return { ok: false, code: 'ITEM_NOT_FOUND' };
  if (found.claims.length > 0) return { ok: false, code: 'HAS_CLAIMS' };
  return { ok: true, event: { ...event, items: event.items.filter((i) => i.id !== itemId) } };
}

export function claimItem(event, itemId, guest, quantity, claimId) {
  const found = event.items.find((i) => i.id === itemId);
  if (!found) return { ok: false, code: 'ITEM_NOT_FOUND' };
  const g = validateName(guest);
  if (!g.ok) return g;
  const q = validateQuantity(quantity);
  if (!q.ok) return q;
  const missing = missingOf(found);
  if (q.value > missing) return { ok: false, code: 'EXCEEDS_MISSING', missing };
  const claim = { id: claimId, guest: g.value, quantity: q.value };
  const items = event.items.map((i) =>
    i.id === itemId ? { ...i, claims: [...i.claims, claim] } : i
  );
  return { ok: true, event: { ...event, items } };
}

export function cancelClaim(event, itemId, claimId) {
  const found = event.items.find((i) => i.id === itemId);
  if (!found) return { ok: false, code: 'ITEM_NOT_FOUND' };
  if (!found.claims.some((c) => c.id === claimId)) return { ok: false, code: 'CLAIM_NOT_FOUND' };
  const items = event.items.map((i) =>
    i.id === itemId ? { ...i, claims: i.claims.filter((c) => c.id !== claimId) } : i
  );
  return { ok: true, event: { ...event, items } };
}
