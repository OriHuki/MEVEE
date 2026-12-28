// The website on Cloudflare. The rules and the API are the same files that the local app uses.
import { API_HEADERS, SECURITY_HEADERS, answerApi, errorAnswer, readJsonBody, splitPath } from '../src/api.js';

const DAYS_TO_KEEP = 60;
const DAY = 24 * 60 * 60 * 1000;
const EVENT_ID = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;

function json({ status, body }) {
  return new Response(JSON.stringify(body), { status, headers: API_HEADERS });
}

/** Sends a file from public/. The page address is the only one that is not a file name. */
async function sendPage(request, env, file) {
  const found = await env.ASSETS.fetch(new Request(new URL(file, request.url), request));
  const answer = new Response(found.body, found);
  for (const [name, value] of Object.entries(SECURITY_HEADERS)) answer.headers.set(name, value);
  return answer;
}

/** Returns true if this internet address has sent too many changes in the last minute. */
async function isTooMany(request, env, isNewEvent) {
  const limiter = isNewEvent ? env.NEW_EVENT_LIMIT : env.CHANGE_LIMIT;
  const { success } = await limiter.limit({ key: request.headers.get('CF-Connecting-IP') ?? 'unknown' });
  return !success;
}

async function handle(request, env) {
  const { pathname } = new URL(request.url);
  const parts = splitPath(pathname);
  if (parts === null) return json(errorAnswer('NOT_FOUND'));

  if (parts[0] !== 'api') {
    const isPage = parts.length === 0 || (parts.length === 2 && parts[0] === 'e');
    if (request.method === 'GET' && isPage) return sendPage(request, env, '/');
    if (request.method === 'GET' && ['/app.js', '/style.css'].includes(pathname)) return sendPage(request, env, pathname);
    return json(errorAnswer('NOT_FOUND'));
  }

  if (parts[1] !== 'events') return json(errorAnswer('NOT_FOUND'));
  const isNewEvent = parts.length === 2;
  if (isNewEvent && request.method !== 'POST') return json(errorAnswer('NOT_FOUND'));
  if (!isNewEvent && !EVENT_ID.test(parts[2])) return json(errorAnswer('EVENT_NOT_FOUND'));
  if (request.method !== 'GET' && await isTooMany(request, env, isNewEvent)) return json(errorAnswer('TOO_MANY'));

  const eventId = isNewEvent ? crypto.randomUUID() : parts[2];
  const storage = env.EVENTS.get(env.EVENTS.idFromName(eventId));
  // The storage object of a new event must know the new id, so it travels in a header.
  const inner = new Request(request);
  inner.headers.set('New-Event-Id', eventId);
  return storage.fetch(inner);
}

export default {
  async fetch(request, env) {
    try {
      return await handle(request, env);
    } catch {
      return json(errorAnswer('UNAVAILABLE'));
    }
  },
};

/** The storage of one event. Cloudflare runs one object for each event id. */
export class EventStorage {
  constructor(ctx) {
    this.storage = ctx.storage;
  }

  get() {
    return this.storage.kv.get('event');
  }

  put(event) {
    this.storage.kv.put('event', event);
    this.storage.setAlarm(Date.now() + DAYS_TO_KEEP * DAY);
  }

  /** Deletes the event and its alarm. */
  delete() {
    this.storage.deleteAll();
  }

  /** Cloudflare calls this 60 days after the last change. */
  async alarm() {
    await this.storage.deleteAll();
  }

  async fetch(request) {
    const parts = splitPath(new URL(request.url).pathname).slice(1);
    const input = request.method === 'POST' ? await readJsonBody(request.body) : null;
    const newId = parts.length === 1 ? request.headers.get('New-Event-Id') : crypto.randomUUID();
    return json(answerApi(this, request.method, parts, input, newId));
  }
}
