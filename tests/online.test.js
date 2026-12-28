import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import worker, { EventStorage } from '../worker/index.js';

// These tests run the code of the website with simple stand-ins for Cloudflare's storage and limiter.
// scripts/check-online.mjs checks the same actions on Cloudflare's own software.
const DAY = 24 * 60 * 60 * 1000;

function makeStorage() {
  const values = new Map();
  const storage = {
    failNextSave: false,
    alarmAt: null,
    kv: {
      get: (key) => structuredClone(values.get(key)),
      put: (key, value) => {
        if (storage.failNextSave) { storage.failNextSave = false; throw new Error('Disk is full'); }
        values.set(key, structuredClone(value));
      },
    },
    setAlarm: (time) => { storage.alarmAt = time; },
    deleteAll: async () => { values.clear(); storage.alarmAt = null; },
  };
  return storage;
}

function makeLimiter(limit) {
  const counts = new Map();
  return {
    async limit({ key }) {
      counts.set(key, (counts.get(key) ?? 0) + 1);
      return { success: counts.get(key) <= limit };
    },
  };
}

function start() {
  const storages = new Map();
  const env = {
    storages,
    EVENTS: {
      idFromName: (name) => name,
      get: (id) => {
        if (!storages.has(id)) storages.set(id, makeStorage());
        // A new object for every request shows that nothing is kept only in memory.
        return new EventStorage({ storage: storages.get(id) });
      },
    },
    ASSETS: { fetch: async (request) => new Response(`file ${new URL(request.url).pathname}`) },
    NEW_EVENT_LIMIT: makeLimiter(10),
    CHANGE_LIMIT: makeLimiter(60),
  };
  return env;
}

async function call(env, method, path, body, address = '192.0.2.1') {
  const request = new Request(`https://mevee.example${path}`, {
    method,
    headers: { 'CF-Connecting-IP': address },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  const answer = await worker.fetch(request, env);
  const text = await answer.text();
  let json;
  try { json = JSON.parse(text); } catch { /* not json */ }
  return { status: answer.status, headers: answer.headers, text, json };
}

const createEvent = async (env) => (await call(env, 'POST', '/api/events', { name: 'Picnic' })).json.event.id;

test('8.1 the website saves each change and shows it to the next guest', async () => {
  const env = start();
  const id = await createEvent(env);
  const added = await call(env, 'POST', `/api/events/${id}/items`, { name: '🍞 Bread', quantity: 3 });
  assert.equal(added.status, 201);
  const itemId = added.json.event.items[0].id;
  const claimed = await call(env, 'POST', `/api/events/${id}/items/${itemId}/claims`, { guest: 'דנה', quantity: 1 });
  assert.equal(claimed.json.missing[itemId], 2);
  const opened = await call(env, 'GET', `/api/events/${id}`);
  assert.deepEqual(opened.json, claimed.json);
});

test('4.4 on the website, two claims at the same time cannot take more than what is missing', async () => {
  const env = start();
  const id = await createEvent(env);
  const { json } = await call(env, 'POST', `/api/events/${id}/items`, { name: 'Cake', quantity: 1 });
  const url = `/api/events/${id}/items/${json.event.items[0].id}/claims`;
  const answers = await Promise.all(['Dana', 'Ron'].map((guest) => call(env, 'POST', url, { guest, quantity: 1 })));
  assert.deepEqual(answers.map((a) => a.status).sort(), [201, 409]);
});

test('8.3 if the website cannot save, it says so and keeps the event', async () => {
  const env = start();
  const id = await createEvent(env);
  env.storages.get(id).failNextSave = true;
  const failed = await call(env, 'POST', `/api/events/${id}/items`, { name: 'Bread', quantity: 1 });
  assert.equal(failed.status, 500);
  assert.equal(failed.json.error, 'NOT_SAVED');
  assert.deepEqual((await call(env, 'GET', `/api/events/${id}`)).json.event.items, []);
});

test('8.5 the website rejects a large body and an unknown path', async () => {
  const env = start();
  assert.equal((await call(env, 'POST', '/api/events', { name: 'x'.repeat(11 * 1024) })).status, 413);
  for (const path of ['/data.json', '/index.html', '/src/api.js', '/api', '/api/other', '/api/events', '/e', '/%ff']) {
    assert.equal((await call(env, 'GET', path)).status, 404, path);
  }
});

test('12.1 each event of the website gets its own version 4 UUID', async () => {
  const env = start();
  const ids = [await createEvent(env), await createEvent(env)];
  assert.notEqual(ids[0], ids[1]);
  for (const id of ids) assert.match(id, /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/);
  assert.deepEqual([...env.storages.keys()], ids);
});

test('12.1 an id that is not a version 4 UUID touches no storage', async () => {
  const env = start();
  for (const id of ['1', '__proto__', 'constructor', '00000000-0000-1000-8000-000000000000']) {
    const answer = await call(env, 'GET', `/api/events/${id}`);
    assert.equal(answer.json.error, 'EVENT_NOT_FOUND', id);
  }
  assert.equal(env.storages.size, 0);
});

test('12.2 the 11th new event from one address in a minute is rejected', async () => {
  const env = start();
  for (let i = 0; i < 10; i += 1) await createEvent(env);
  const rejected = await call(env, 'POST', '/api/events', { name: 'Picnic' });
  assert.equal(rejected.status, 429);
  assert.match(rejected.json.message, /Wait a minute/);
  assert.equal(env.storages.size, 10);
  assert.equal((await call(env, 'POST', '/api/events', { name: 'Picnic' }, '192.0.2.2')).status, 201);
});

test('12.2 the 61st change from one address in a minute is rejected, and reading still works', async () => {
  const env = start();
  const id = await createEvent(env);
  const add = () => call(env, 'POST', `/api/events/${id}/items`, { name: 'Bread', quantity: 1 });
  for (let i = 0; i < 60; i += 1) assert.equal((await add()).status, 201);
  assert.equal((await add()).status, 429);
  assert.equal((await call(env, 'DELETE', `/api/events/${id}`)).status, 429);
  assert.equal((await call(env, 'GET', `/api/events/${id}`)).json.event.items.length, 60);
});

test('12.2 the settings of the website hold the limits from the requirement', () => {
  const settings = readFileSync(new URL('../wrangler.jsonc', import.meta.url), 'utf8');
  assert.match(settings, /"NEW_EVENT_LIMIT".*"limit": 10, "period": 60/);
  assert.match(settings, /"CHANGE_LIMIT".*"limit": 60, "period": 60/);
});

test('12.3 each change moves the deletion to 60 days later', async (t) => {
  const env = start();
  t.mock.timers.enable({ apis: ['Date'], now: 0 });
  const id = await createEvent(env);
  const storage = env.storages.get(id);
  assert.equal(storage.alarmAt, 60 * DAY);
  t.mock.timers.setTime(5 * DAY);
  await call(env, 'GET', `/api/events/${id}`);
  assert.equal(storage.alarmAt, 60 * DAY);
  await call(env, 'POST', `/api/events/${id}/items`, { name: 'Bread', quantity: 1 });
  assert.equal(storage.alarmAt, 65 * DAY);
});

test('12.3 when the 60 days pass, the event is gone', async () => {
  const env = start();
  const id = await createEvent(env);
  await env.EVENTS.get(id).alarm();
  assert.equal((await call(env, 'GET', `/api/events/${id}`)).status, 404);
});

test('7.2 deleting an event on the website deletes its data and its alarm', async () => {
  const env = start();
  const id = await createEvent(env);
  assert.deepEqual((await call(env, 'DELETE', `/api/events/${id}`)).json, { deleted: true });
  assert.equal(env.storages.get(id).alarmAt, null);
  assert.equal((await call(env, 'GET', `/api/events/${id}`)).status, 404);
});

test('12.4 every answer of the website keeps the link private', async () => {
  const env = start();
  const id = await createEvent(env);
  for (const path of ['/', `/e/${id}`, '/app.js', `/api/events/${id}`, '/nothing']) {
    const { headers } = await call(env, 'GET', path);
    assert.equal(headers.get('Referrer-Policy'), 'no-referrer', path);
    assert.match(headers.get('X-Robots-Tag'), /noindex/, path);
  }
  assert.equal((await call(env, 'GET', `/e/${id}`)).text, 'file /');
});
