import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync, readFileSync, mkdirSync, existsSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { createServer } from '../src/server.js';

const dir = mkdtempSync(path.join(tmpdir(), 'mevee-api-'));
let counter = 0;
const running = [];

async function start(filePath = path.join(dir, `data-${counter++}.json`)) {
  const server = createServer(filePath);
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  running.push(server);
  const base = `http://127.0.0.1:${server.address().port}`;
  return { server, base, filePath };
}

async function call(base, method, url, body, raw = false) {
  const res = await fetch(base + url, {
    method,
    headers: body === undefined ? {} : { 'Content-Type': 'application/json' },
    body: body === undefined ? undefined : raw ? body : JSON.stringify(body),
  });
  const text = await res.text();
  let json;
  try { json = JSON.parse(text); } catch { json = undefined; }
  return { status: res.status, json, text };
}

after(() => {
  for (const s of running) s.close();
  rmSync(dir, { recursive: true, force: true });
});

test('1.1 creating an event with a valid name gives 201 and an event with no items', async () => {
  const { base } = await start();
  const r = await call(base, 'POST', '/api/events', { name: '  Park picnic  ' });
  assert.equal(r.status, 201);
  assert.equal(r.json.event.name, 'Park picnic');
  assert.deepEqual(r.json.event.items, []);
  assert.ok(r.json.event.id);
  assert.deepEqual(r.json.missing, {});
  assert.equal(r.json.complete, false);
});

test('1.2 invalid event names give 400 INVALID_NAME and create nothing', async () => {
  const { base, filePath } = await start();
  for (const name of ['', '   ', 'x'.repeat(51), 5, null, undefined]) {
    const r = await call(base, 'POST', '/api/events', { name });
    assert.equal(r.status, 400);
    assert.equal(r.json.error, 'INVALID_NAME');
    assert.ok(r.json.message);
  }
  assert.equal(existsSync(filePath), false);
});

test('1.3 getting an existing event gives 200 with event, missing and complete', async () => {
  const { base } = await start();
  const created = await call(base, 'POST', '/api/events', { name: 'Party' });
  const r = await call(base, 'GET', `/api/events/${created.json.event.id}`);
  assert.equal(r.status, 200);
  assert.deepEqual(r.json, created.json);
});

test('1.3 the event page paths give index.html', async () => {
  const { base } = await start();
  const a = await call(base, 'GET', '/');
  const b = await call(base, 'GET', '/e/some-id');
  assert.equal(a.status, 200);
  assert.equal(b.status, 200);
  assert.match(a.text, /<html/i);
  assert.equal(a.text, b.text);
});

test('1.4 getting an unknown event gives 404 EVENT_NOT_FOUND and creates nothing', async () => {
  const { base, filePath } = await start();
  const r = await call(base, 'GET', '/api/events/nope');
  assert.equal(r.status, 404);
  assert.equal(r.json.error, 'EVENT_NOT_FOUND');
  const proto = await call(base, 'GET', '/api/events/__proto__');
  assert.equal(proto.status, 404);
  assert.equal(existsSync(filePath), false);
});

test('1.5 deleting an event that does not exist gives 404 and changes nothing', async () => {
  const { base, filePath } = await start();
  const created = await call(base, 'POST', '/api/events', { name: 'Keep' });
  const before = readFileSync(filePath, 'utf8');
  const r = await call(base, 'DELETE', '/api/events/nope');
  assert.equal(r.status, 404);
  assert.equal(r.json.error, 'EVENT_NOT_FOUND');
  assert.equal(readFileSync(filePath, 'utf8'), before);
  assert.equal((await call(base, 'GET', `/api/events/${created.json.event.id}`)).status, 200);
});

test('7.2 deleting an event gives 200 {deleted:true} and the event is gone', async () => {
  const { base } = await start();
  const created = await call(base, 'POST', '/api/events', { name: 'Gone' });
  const id = created.json.event.id;
  const r = await call(base, 'DELETE', `/api/events/${id}`);
  assert.equal(r.status, 200);
  assert.deepEqual(r.json, { deleted: true });
  assert.equal((await call(base, 'GET', `/api/events/${id}`)).status, 404);
});

test('8.1 data is kept after a new createServer on the same file', async () => {
  const first = await start();
  const created = await call(first.base, 'POST', '/api/events', { name: 'Saved' });
  const second = await start(first.filePath);
  const r = await call(second.base, 'GET', `/api/events/${created.json.event.id}`);
  assert.equal(r.status, 200);
  assert.equal(r.json.event.name, 'Saved');
});

test('8.2 the change is in the file when the answer arrives', async () => {
  const { base, filePath } = await start();
  const created = await call(base, 'POST', '/api/events', { name: 'On disk' });
  const onDisk = JSON.parse(readFileSync(filePath, 'utf8'));
  assert.equal(onDisk.events[created.json.event.id].name, 'On disk');
  await call(base, 'DELETE', `/api/events/${created.json.event.id}`);
  assert.deepEqual(JSON.parse(readFileSync(filePath, 'utf8')).events, {});
});

test('8.3 a failed save gives 500 NOT_SAVED and keeps the old data', async () => {
  const { base, filePath } = await start();
  const created = await call(base, 'POST', '/api/events', { name: 'Old' });
  const id = created.json.event.id;
  const before = readFileSync(filePath, 'utf8');
  // A directory at the temp path makes the write fail.
  mkdirSync(`${filePath}.tmp`);

  const create = await call(base, 'POST', '/api/events', { name: 'New' });
  assert.equal(create.status, 500);
  assert.equal(create.json.error, 'NOT_SAVED');
  assert.equal(create.json.message, 'The change was not saved');

  // The store removes the blocker while cleaning up, so block the temp path again.
  mkdirSync(`${filePath}.tmp`, { recursive: true });
  const del = await call(base, 'DELETE', `/api/events/${id}`);
  assert.equal(del.status, 500);
  assert.equal(del.json.error, 'NOT_SAVED');

  assert.equal(readFileSync(filePath, 'utf8'), before);
  const get = await call(base, 'GET', `/api/events/${id}`);
  assert.equal(get.status, 200);
  assert.equal(get.json.event.name, 'Old');
});

test('10.2 a body over 10 KB gives 413 BODY_TOO_LARGE and changes nothing', async () => {
  const { base, filePath } = await start();
  const r = await call(base, 'POST', '/api/events', { name: 'x'.repeat(11 * 1024) });
  assert.equal(r.status, 413);
  assert.equal(r.json.error, 'BODY_TOO_LARGE');
  assert.equal(existsSync(filePath), false);
});

test('8.5 bodies that are not a JSON object give 400 INVALID_JSON', async () => {
  const { base, filePath } = await start();
  for (const raw of ['{bad json', '', '[]', '[{"name":"a"}]', '"text"', '42', 'null', 'true']) {
    const r = await call(base, 'POST', '/api/events', raw, true);
    assert.equal(r.status, 400, `body: ${raw}`);
    assert.equal(r.json.error, 'INVALID_JSON', `body: ${raw}`);
  }
  assert.equal(existsSync(filePath), false);
});

test('8.5 unknown paths give 404 and no other file is served', async () => {
  const { base } = await start();
  for (const p of ['/nope', '/api/nope', '/package.json', '/data.json', '/src/server.js', '/a/b/c']) {
    const r = await call(base, 'GET', p);
    assert.equal(r.status, 404, p);
    assert.equal(r.json.error, 'NOT_FOUND', p);
  }
});

test('8.5 a path like /..%2fdata.json is not served', async () => {
  const { base } = await start();
  for (const p of ['/..%2fdata.json', '/..%2fpackage.json', '/%2e%2e%2fsrc%2fserver.js']) {
    const r = await call(base, 'GET', p);
    assert.notEqual(r.status, 200, p);
    assert.doesNotMatch(r.text, /"scripts"|createServer/, p);
  }
  // Under /e/ the answer is always index.html, never the file named in the path.
  const e = await call(base, 'GET', '/e/..%2f..%2fpackage.json');
  assert.doesNotMatch(e.text, /"scripts"/);
});

test('8.5 only the fixed static files are served by name', async () => {
  const { base } = await start();
  for (const p of ['/app.js', '/style.css']) {
    const r = await call(base, 'GET', p);
    assert.equal(r.status, 200, p);
  }
});

test('12.1 there is no way to list events', async () => {
  const { base } = await start();
  await call(base, 'POST', '/api/events', { name: 'Picnic' });
  for (const p of ['/api/events', '/api/events/', '/api']) {
    assert.equal((await call(base, 'GET', p)).status, 404, p);
  }
});

test('12.4 the page and the API send the headers that keep the link private', async () => {
  const { base } = await start();
  for (const p of ['/', '/e/some-id', '/api/events/some-id']) {
    const { headers } = await fetch(base + p);
    assert.equal(headers.get('referrer-policy'), 'no-referrer', p);
    assert.match(headers.get('x-robots-tag'), /noindex/, p);
  }
});
