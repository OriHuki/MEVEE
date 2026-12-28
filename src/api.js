// Turns one API request into one answer. Used by the local app and by the website.
// Imports no Node and no Cloudflare module.
import * as rules from './rules.js';

const MAX_BODY = 10 * 1024;

// One table maps error codes to HTTP statuses and messages.
const ERRORS = {
  INVALID_NAME: [400, 'The name must be 1 to 50 characters'],
  INVALID_QUANTITY: [400, 'The quantity must be a whole number from 1 to 99'],
  INVALID_JSON: [400, 'The request body must be a JSON object'],
  EVENT_NOT_FOUND: [404, 'Event not found'],
  ITEM_NOT_FOUND: [404, 'Item not found'],
  CLAIM_NOT_FOUND: [404, 'Claim not found'],
  NOT_FOUND: [404, 'Not found'],
  HAS_CLAIMS: [409, 'Cancel all claims on this item first'],
  EXCEEDS_MISSING: [409, 'The quantity is more than what is missing'],
  LIST_FULL: [409, 'The list is full. An event can have up to 100 items'],
  BODY_TOO_LARGE: [413, 'The request body is too large'],
  TOO_MANY: [429, 'Too many changes. Wait a minute and try again'],
  NOT_SAVED: [500, 'The change was not saved'],
  UNAVAILABLE: [503, 'MEVEE cannot answer now. Try again later'],
};

/** Sent with every answer: only our own code runs, and the event link stays private. */
export const SECURITY_HEADERS = {
  'Content-Security-Policy': "default-src 'none'; script-src 'self'; style-src 'self'; img-src 'self'; "
    + "connect-src 'self'; form-action 'self'; base-uri 'none'; frame-ancestors 'none'",
  'Referrer-Policy': 'no-referrer',
  'X-Content-Type-Options': 'nosniff',
  'X-Robots-Tag': 'noindex, nofollow',
};

/** Sent with every API answer. Names must not stay in a cache. */
export const API_HEADERS = {
  ...SECURITY_HEADERS,
  'Content-Type': 'application/json; charset=utf-8',
  'Cache-Control': 'no-store',
};

export function errorAnswer(code, extra = {}) {
  const [status, message] = ERRORS[code];
  return { status, body: { error: code, message, ...extra } };
}

function eventAnswer(status, event) {
  const missing = {};
  for (const item of event.items) missing[item.id] = rules.missingOf(item);
  return { status, body: { event, missing, complete: rules.isComplete(event) } };
}

/** Splits a path into decoded parts. Returns null if the path cannot be decoded. */
export function splitPath(pathname) {
  try {
    return pathname.split('/').filter(Boolean).map(decodeURIComponent);
  } catch {
    return null;
  }
}

/** Reads a request body (max 10 KB) and resolves to {ok, value} or {ok: false, code}. */
export async function readJsonBody(stream) {
  const decoder = new TextDecoder();
  let size = 0;
  let text = '';
  let value;
  try {
    for await (const chunk of stream ?? []) {
      size += chunk.length;
      if (size <= MAX_BODY) text += decoder.decode(chunk, { stream: true });
    }
    if (size > MAX_BODY) return { ok: false, code: 'BODY_TOO_LARGE' };
    value = JSON.parse(text + decoder.decode());
  } catch {
    return { ok: false, code: 'INVALID_JSON' };
  }
  if (value === null || typeof value !== 'object' || Array.isArray(value)) {
    return { ok: false, code: 'INVALID_JSON' };
  }
  return { ok: true, value };
}

/** Finds the action for a method and the path parts after /api/. Returns null if there is none. */
function findAction(method, [resource, eventId, kind, itemId, sub, claimId, extra]) {
  if (resource !== 'events' || extra !== undefined) return null;
  if (eventId === undefined) return method === 'POST' ? 'createEvent' : null;
  if (kind === undefined) return { GET: 'getEvent', DELETE: 'deleteEvent' }[method] ?? null;
  if (kind !== 'items') return null;
  if (itemId === undefined) return method === 'POST' ? 'addItem' : null;
  if (sub === undefined) return method === 'DELETE' ? 'removeItem' : null;
  if (sub !== 'claims') return null;
  if (claimId === undefined) return method === 'POST' ? 'claimItem' : null;
  return method === 'DELETE' ? 'cancelClaim' : null;
}

/**
 * Answers one API request. Returns {status, body}.
 * - store has get(eventId), put(event) and delete(eventId). put and delete throw if nothing was saved.
 * - parts are the path parts after /api/.
 * - input is the result of readJsonBody.
 * - newId is a new random id, for the event, item or claim that this request may create.
 * Everything here is one step with no await, so the first of two competing claims wins.
 */
export function answerApi(store, method, parts, input, newId) {
  const action = findAction(method, parts);
  if (action === null) return errorAnswer('NOT_FOUND');
  const [, eventId, , itemId, , claimId] = parts;

  let event;
  if (action !== 'createEvent') {
    event = store.get(eventId);
    if (!event) return errorAnswer('EVENT_NOT_FOUND');
    if (action === 'getEvent') return eventAnswer(200, event);
  }
  if (method === 'POST' && !input.ok) return errorAnswer(input.code);

  let result;
  if (action === 'createEvent') result = rules.createEvent(input.value.name, newId);
  else if (action === 'addItem') result = rules.addItem(event, input.value.name, input.value.quantity, newId);
  else if (action === 'removeItem') result = rules.removeItem(event, itemId);
  else if (action === 'claimItem') result = rules.claimItem(event, itemId, input.value.guest, input.value.quantity, newId);
  else if (action === 'cancelClaim') result = rules.cancelClaim(event, itemId, claimId);
  if (result && !result.ok) {
    return errorAnswer(result.code, result.code === 'EXCEEDS_MISSING' ? { missing: result.missing } : {});
  }

  try {
    if (action === 'deleteEvent') store.delete(eventId);
    else store.put(result.event);
  } catch {
    return errorAnswer('NOT_SAVED');
  }
  if (action === 'deleteEvent') return { status: 200, body: { deleted: true } };
  return eventAnswer(method === 'POST' ? 201 : 200, result.event);
}
