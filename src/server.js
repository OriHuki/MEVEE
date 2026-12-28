import http from 'node:http';
import crypto from 'node:crypto';
import { readFileSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
import path from 'node:path';
import * as rules from './rules.js';
import { createStore, SaveError } from './store.js';

const MAX_BODY = 10 * 1024;
const PUBLIC_DIR = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'public');

// Fixed list of files that may be served. Request paths are never used to build a file path.
const STATIC_FILES = {
  'index.html': 'text/html; charset=utf-8',
  'app.js': 'text/javascript; charset=utf-8',
  'style.css': 'text/css; charset=utf-8',
};

// One table maps error codes to HTTP statuses.
const STATUS_BY_CODE = {
  INVALID_NAME: 400,
  INVALID_QUANTITY: 400,
  INVALID_JSON: 400,
  EVENT_NOT_FOUND: 404,
  ITEM_NOT_FOUND: 404,
  CLAIM_NOT_FOUND: 404,
  NOT_FOUND: 404,
  HAS_CLAIMS: 409,
  EXCEEDS_MISSING: 409,
  BODY_TOO_LARGE: 413,
  NOT_SAVED: 500,
};

const MESSAGES = {
  INVALID_NAME: 'The name must be 1 to 50 characters',
  INVALID_QUANTITY: 'The quantity must be a whole number from 1 to 99',
  INVALID_JSON: 'The request body must be a JSON object',
  EVENT_NOT_FOUND: 'Event not found',
  ITEM_NOT_FOUND: 'Item not found',
  CLAIM_NOT_FOUND: 'Claim not found',
  NOT_FOUND: 'Not found',
  HAS_CLAIMS: 'Cancel all claims on this item first',
  EXCEEDS_MISSING: 'The quantity is more than what is missing',
  BODY_TOO_LARGE: 'The request body is too large',
  NOT_SAVED: 'The change was not saved',
};

function sendJson(res, status, body) {
  const text = JSON.stringify(body);
  res.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Content-Length': Buffer.byteLength(text),
  });
  res.end(text);
}

function sendError(res, code, extra = {}) {
  sendJson(res, STATUS_BY_CODE[code] ?? 500, { error: code, message: MESSAGES[code] ?? code, ...extra });
}

function eventAnswer(event) {
  const missing = {};
  for (const item of event.items) missing[item.id] = rules.missingOf(item);
  return { event, missing, complete: rules.isComplete(event) };
}

function sendStatic(res, name) {
  try {
    const content = readFileSync(path.join(PUBLIC_DIR, name));
    res.writeHead(200, { 'Content-Type': STATIC_FILES[name], 'Content-Length': content.length });
    res.end(content);
  } catch {
    sendError(res, 'NOT_FOUND');
  }
}

/** Reads the body (max 10 KB) and resolves to {ok, value} or {ok:false, code}. */
function readJsonBody(req) {
  return new Promise((resolve) => {
    const chunks = [];
    let size = 0;
    let tooLarge = false;
    req.on('data', (chunk) => {
      size += chunk.length;
      if (size > MAX_BODY) {
        tooLarge = true;
        chunks.length = 0;
      } else if (!tooLarge) {
        chunks.push(chunk);
      }
    });
    req.on('end', () => {
      if (tooLarge) return resolve({ ok: false, code: 'BODY_TOO_LARGE' });
      let value;
      try {
        value = JSON.parse(Buffer.concat(chunks).toString('utf8'));
      } catch {
        return resolve({ ok: false, code: 'INVALID_JSON' });
      }
      if (value === null || typeof value !== 'object' || Array.isArray(value)) {
        return resolve({ ok: false, code: 'INVALID_JSON' });
      }
      resolve({ ok: true, value });
    });
    req.on('error', () => resolve({ ok: false, code: 'INVALID_JSON' }));
  });
}

export function createServer(filePath) {
  const store = createStore(filePath);

  function saveData(res, data) {
    try {
      store.save(data);
      return true;
    } catch (err) {
      if (!(err instanceof SaveError)) throw err;
      sendError(res, 'NOT_SAVED');
      return false;
    }
  }

  // Item and claim routes. Load, check and save run in one sync step (no await between),
  // so the first of two competing claims wins.
  async function handleSubRoute(req, res, eventId, rest) {
    const [kind, itemId, sub, claimId, extra] = rest;
    if (kind !== 'items' || extra !== undefined) return sendError(res, 'NOT_FOUND');
    let action;
    if (itemId === undefined && req.method === 'POST') action = 'addItem';
    else if (itemId !== undefined && sub === undefined && claimId === undefined && req.method === 'DELETE') action = 'removeItem';
    else if (sub === 'claims' && claimId === undefined && req.method === 'POST') action = 'claim';
    else if (sub === 'claims' && claimId !== undefined && req.method === 'DELETE') action = 'cancel';
    else return sendError(res, 'NOT_FOUND');

    const hasBody = req.method === 'POST';
    const body = hasBody ? await readJsonBody(req) : null;

    // From here on there is no await.
    const data = store.load();
    const event = Object.hasOwn(data.events, eventId) ? data.events[eventId] : undefined;
    if (!event) return sendError(res, 'EVENT_NOT_FOUND');
    if (hasBody && !body.ok) return sendError(res, body.code);

    let result;
    if (action === 'addItem') {
      result = rules.addItem(event, body.value.name, body.value.quantity, crypto.randomUUID());
    } else if (action === 'removeItem') {
      result = rules.removeItem(event, itemId);
    } else if (action === 'claim') {
      result = rules.claimItem(event, itemId, body.value.guest, body.value.quantity, crypto.randomUUID());
    } else {
      result = rules.cancelClaim(event, itemId, claimId);
    }
    if (!result.ok) {
      const extraFields = result.code === 'EXCEEDS_MISSING' ? { missing: result.missing } : {};
      return sendError(res, result.code, extraFields);
    }
    data.events[eventId] = result.event;
    if (!saveData(res, data)) return;
    return sendJson(res, action === 'addItem' || action === 'claim' ? 201 : 200, eventAnswer(result.event));
  }

  async function handleApi(req, res, segments) {
    // segments: path parts after "api"
    const [resource, eventId, ...rest] = segments;
    if (resource !== 'events') return sendError(res, 'NOT_FOUND');
    if (rest.length > 0) return handleSubRoute(req, res, eventId, rest);

    if (eventId === undefined) {
      if (req.method !== 'POST') return sendError(res, 'NOT_FOUND');
      const body = await readJsonBody(req);
      if (!body.ok) return sendError(res, body.code);
      const created = rules.createEvent(body.value.name, crypto.randomUUID());
      if (!created.ok) return sendError(res, created.code);
      const data = store.load();
      data.events[created.event.id] = created.event;
      if (!saveData(res, data)) return;
      return sendJson(res, 201, eventAnswer(created.event));
    }

    if (req.method !== 'GET' && req.method !== 'DELETE') return sendError(res, 'NOT_FOUND');
    const data = store.load();
    const event = Object.hasOwn(data.events, eventId) ? data.events[eventId] : undefined;
    if (!event) return sendError(res, 'EVENT_NOT_FOUND');
    if (req.method === 'GET') return sendJson(res, 200, eventAnswer(event));

    delete data.events[eventId];
    if (!saveData(res, data)) return;
    return sendJson(res, 200, { deleted: true });
  }

  return http.createServer(async (req, res) => {
    try {
      const pathname = (req.url ?? '/').split('?')[0];
      let segments;
      try {
        segments = pathname.split('/').filter(Boolean).map(decodeURIComponent);
      } catch {
        return sendError(res, 'NOT_FOUND');
      }

      if (segments[0] === 'api') return await handleApi(req, res, segments.slice(1));

      if (req.method === 'GET') {
        if (segments.length === 0) return sendStatic(res, 'index.html');
        if (segments.length === 2 && segments[0] === 'e') return sendStatic(res, 'index.html');
        if (segments.length === 1 && Object.hasOwn(STATIC_FILES, segments[0]) && pathname !== '/index.html') {
          return sendStatic(res, segments[0]);
        }
      }
      return sendError(res, 'NOT_FOUND');
    } catch {
      if (!res.headersSent) sendError(res, 'NOT_SAVED');
      else res.end();
    }
  });
}

// Start only when run directly (npm start).
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const dataFile = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'data.json');
  let server;
  try {
    server = createServer(dataFile);
  } catch (err) {
    console.error(`Cannot start: ${err.message}`);
    console.error('The data file was not changed. Fix or remove it and start again.');
    process.exit(1);
  }
  const port = Number(process.env.PORT) || 3000;
  server.listen(port, '127.0.0.1', () => {
    console.log(`MEVEE is running at http://127.0.0.1:${port}`);
  });
}
