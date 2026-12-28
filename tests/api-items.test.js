import { test, before, after, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync, mkdirSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import http from 'node:http';
import { createServer } from '../src/server.js';

let dir;
let file;
let server;
let port;

function listen(srv) {
  return new Promise((resolve) => srv.listen(0, '127.0.0.1', () => resolve(srv.address().port)));
}
function close(srv) {
  return new Promise((resolve) => srv.close(resolve));
}
function request(method, urlPath, body) {
  return new Promise((resolve, reject) => {
    const req = http.request({ host: '127.0.0.1', port, method, path: urlPath }, (res) => {
      const chunks = [];
      res.on('data', (c) => chunks.push(c));
      res.on('end', () => {
        const text = Buffer.concat(chunks).toString('utf8');
        let json;
        try { json = JSON.parse(text); } catch { /* not json */ }
        resolve({ status: res.statusCode, text, json });
      });
    });
    req.on('error', reject);
    if (body !== undefined) req.write(typeof body === 'string' ? body : JSON.stringify(body));
    req.end();
  });
}

before(() => {
  dir = mkdtempSync(path.join(tmpdir(), 'mevee-items-'));
});
after(() => rmSync(dir, { recursive: true, force: true }));
beforeEach(async () => {
  if (server) await close(server);
  file = path.join(dir, `data-${Math.random().toString(36).slice(2)}.json`);
  server = createServer(file);
  port = await listen(server);
});
after(async () => { if (server) await close(server); });

async function makeEvent() {
  return (await request('POST', '/api/events', { name: 'Picnic' })).json.event.id;
}
async function makeItem(eventId, name = 'Bread', quantity = 4) {
  const r = await request('POST', `/api/events/${eventId}/items`, { name, quantity });
  return r.json.event.items.at(-1).id;
}
const itemsUrl = (e) => `/api/events/${e}/items`;
const claimsUrl = (e, i) => `/api/events/${e}/items/${i}/claims`;
const saved = () => readFileSync(file, 'utf8');

test('2.1 POST items adds an item, answers 201, Missing equals quantity, name trimmed', async () => {
  const e = await makeEvent();
  const r = await request('POST', itemsUrl(e), { name: ' Bread ', quantity: 4 });
  assert.equal(r.status, 201);
  const item = r.json.event.items[0];
  assert.equal(item.name, 'Bread');
  assert.equal(item.quantity, 4);
  assert.deepEqual(item.claims, []);
  assert.equal(r.json.missing[item.id], 4);
  assert.equal(r.json.complete, false);
  assert.equal((await request('GET', `/api/events/${e}`)).json.event.items.length, 1);
});

test('2.2 empty or space-only item name gives 400 INVALID_NAME and saves nothing', async () => {
  const e = await makeEvent();
  const before = saved();
  for (const name of ['', '   ', 7, null, undefined]) {
    const r = await request('POST', itemsUrl(e), { name, quantity: 2 });
    assert.equal(r.status, 400);
    assert.equal(r.json.error, 'INVALID_NAME');
  }
  assert.equal(saved(), before);
});

test('2.3 invalid item quantity gives 400 INVALID_QUANTITY and saves nothing', async () => {
  const e = await makeEvent();
  const before = saved();
  for (const quantity of [0, 100, -1, 1.5, '3', null, undefined]) {
    const r = await request('POST', itemsUrl(e), { name: 'Cups', quantity });
    assert.equal(r.status, 400);
    assert.equal(r.json.error, 'INVALID_QUANTITY');
  }
  assert.equal(saved(), before);
});

test('2.4 item name over 50 characters gives 400 INVALID_NAME and saves nothing', async () => {
  const e = await makeEvent();
  const before = saved();
  const r = await request('POST', itemsUrl(e), { name: 'x'.repeat(51), quantity: 2 });
  assert.equal(r.status, 400);
  assert.equal(r.json.error, 'INVALID_NAME');
  assert.equal(saved(), before);
});

test('3.1 DELETE an item without claims answers 200 and removes it', async () => {
  const e = await makeEvent();
  const i = await makeItem(e);
  const r = await request('DELETE', `${itemsUrl(e)}/${i}`);
  assert.equal(r.status, 200);
  assert.deepEqual(r.json.event.items, []);
  assert.deepEqual(r.json.missing, {});
});

test('3.2 DELETE an item with claims gives 409 HAS_CLAIMS and keeps it', async () => {
  const e = await makeEvent();
  const i = await makeItem(e);
  await request('POST', claimsUrl(e, i), { guest: 'Dana', quantity: 1 });
  const before = saved();
  const r = await request('DELETE', `${itemsUrl(e)}/${i}`);
  assert.equal(r.status, 409);
  assert.equal(r.json.error, 'HAS_CLAIMS');
  assert.equal(r.json.message, 'Cancel all claims on this item first');
  assert.equal(saved(), before);
});

test('3.3 DELETE an unknown item gives 404 ITEM_NOT_FOUND and saves nothing', async () => {
  const e = await makeEvent();
  await makeItem(e);
  const before = saved();
  const r = await request('DELETE', `${itemsUrl(e)}/nope`);
  assert.equal(r.status, 404);
  assert.equal(r.json.error, 'ITEM_NOT_FOUND');
  assert.equal(saved(), before);
});

test('4.1 POST claims answers 201 and reduces Missing', async () => {
  const e = await makeEvent();
  const i = await makeItem(e);
  const r = await request('POST', claimsUrl(e, i), { guest: ' Dana ', quantity: 3 });
  assert.equal(r.status, 201);
  assert.equal(r.json.missing[i], 1);
  assert.equal(r.json.event.items[0].claims[0].guest, 'Dana');
  assert.equal(r.json.event.items[0].claims[0].quantity, 3);
  assert.ok(r.json.event.items[0].claims[0].id);
});

test('4.2 invalid guest name gives 400 INVALID_NAME and saves nothing', async () => {
  const e = await makeEvent();
  const i = await makeItem(e);
  const before = saved();
  for (const guest of ['', '  ', 'x'.repeat(51), 3, undefined]) {
    const r = await request('POST', claimsUrl(e, i), { guest, quantity: 1 });
    assert.equal(r.status, 400);
    assert.equal(r.json.error, 'INVALID_NAME');
  }
  assert.equal(saved(), before);
});

test('4.3 invalid claim quantity gives 400 INVALID_QUANTITY and saves nothing', async () => {
  const e = await makeEvent();
  const i = await makeItem(e);
  const before = saved();
  for (const quantity of [0, 100, 2.5, '1', null, undefined]) {
    const r = await request('POST', claimsUrl(e, i), { guest: 'Dana', quantity });
    assert.equal(r.status, 400);
    assert.equal(r.json.error, 'INVALID_QUANTITY');
  }
  assert.equal(saved(), before);
});

test('4.4 first claim wins, second gets 409 EXCEEDS_MISSING with missing', async () => {
  const e = await makeEvent();
  const i = await makeItem(e, 'Bread', 4);
  const [a, b] = await Promise.all([
    request('POST', claimsUrl(e, i), { guest: 'Dana', quantity: 3 }),
    request('POST', claimsUrl(e, i), { guest: 'Ron', quantity: 2 }),
  ]);
  const ok = [a, b].filter((r) => r.status === 201);
  const bad = [a, b].filter((r) => r.status === 409);
  assert.equal(ok.length, 1);
  assert.equal(bad.length, 1);
  assert.equal(bad[0].json.error, 'EXCEEDS_MISSING');
  assert.equal(bad[0].json.missing, ok[0].json.missing[i]);
  const final = (await request('GET', `/api/events/${e}`)).json;
  assert.equal(final.event.items[0].claims.length, 1);
});

test('4.4 sequential: 3 then 2 on quantity 4 gives 409 with missing 1', async () => {
  const e = await makeEvent();
  const i = await makeItem(e, 'Bread', 4);
  assert.equal((await request('POST', claimsUrl(e, i), { guest: 'Dana', quantity: 3 })).status, 201);
  const r = await request('POST', claimsUrl(e, i), { guest: 'Ron', quantity: 2 });
  assert.equal(r.status, 409);
  assert.equal(r.json.error, 'EXCEEDS_MISSING');
  assert.equal(r.json.missing, 1);
});

test('4.5 claim on an unknown item gives 404 ITEM_NOT_FOUND and saves nothing', async () => {
  const e = await makeEvent();
  const before = saved();
  const r = await request('POST', claimsUrl(e, 'nope'), { guest: 'Dana', quantity: 1 });
  assert.equal(r.status, 404);
  assert.equal(r.json.error, 'ITEM_NOT_FOUND');
  assert.equal(saved(), before);
});

test('5.1 and 5.2 DELETE a claim answers 200 with the new Missing', async () => {
  const e = await makeEvent();
  const i = await makeItem(e);
  const c = (await request('POST', claimsUrl(e, i), { guest: 'Dana', quantity: 3 })).json.event.items[0].claims[0].id;
  const r = await request('DELETE', `${claimsUrl(e, i)}/${c}`);
  assert.equal(r.status, 200);
  assert.equal(r.json.missing[i], 4);
  assert.deepEqual(r.json.event.items[0].claims, []);
});

test('5.3 DELETE an unknown claim gives 404 CLAIM_NOT_FOUND and saves nothing', async () => {
  const e = await makeEvent();
  const i = await makeItem(e);
  await request('POST', claimsUrl(e, i), { guest: 'Dana', quantity: 1 });
  const before = saved();
  const r = await request('DELETE', `${claimsUrl(e, i)}/nope`);
  assert.equal(r.status, 404);
  assert.equal(r.json.error, 'CLAIM_NOT_FOUND');
  assert.equal(saved(), before);
});

test('5.3 DELETE a claim on an unknown item gives 404 ITEM_NOT_FOUND', async () => {
  const e = await makeEvent();
  const before = saved();
  const r = await request('DELETE', `${claimsUrl(e, 'nope')}/x`);
  assert.equal(r.status, 404);
  assert.equal(r.json.error, 'ITEM_NOT_FOUND');
  assert.equal(saved(), before);
});

test('6.1 6.2 6.3 complete flag follows the claims', async () => {
  const e = await makeEvent();
  assert.equal((await request('GET', `/api/events/${e}`)).json.complete, false); // 0 items
  const i = await makeItem(e, 'Bread', 2);
  assert.equal((await request('GET', `/api/events/${e}`)).json.complete, false);
  const r1 = await request('POST', claimsUrl(e, i), { guest: 'Dana', quantity: 1 });
  assert.equal(r1.json.complete, false);
  assert.equal(r1.json.missing[i], 1);
  const r2 = await request('POST', claimsUrl(e, i), { guest: 'Ron', quantity: 1 });
  assert.equal(r2.json.complete, true);
  assert.equal(r2.json.missing[i], 0);
  const c = r2.json.event.items[0].claims[0].id;
  assert.equal((await request('DELETE', `${claimsUrl(e, i)}/${c}`)).json.complete, false);
});

test('1.5 every item and claim route gives 404 EVENT_NOT_FOUND and saves nothing', async () => {
  const e = await makeEvent();
  const before = saved();
  const calls = [
    ['POST', '/api/events/nope/items', { name: 'A', quantity: 1 }],
    ['DELETE', '/api/events/nope/items/x', undefined],
    ['POST', '/api/events/nope/items/x/claims', { guest: 'D', quantity: 1 }],
    ['DELETE', '/api/events/nope/items/x/claims/y', undefined],
  ];
  for (const [m, p, b] of calls) {
    const r = await request(m, p, b);
    assert.equal(r.status, 404, `${m} ${p}`);
    assert.equal(r.json.error, 'EVENT_NOT_FOUND');
  }
  assert.equal(saved(), before);
  assert.ok(e);
});

test('8.3 Property 3 rejected request changes nothing', async () => {
  const e = await makeEvent();
  const i = await makeItem(e, 'Bread', 2);
  const c = (await request('POST', claimsUrl(e, i), { guest: 'Dana', quantity: 1 })).json.event.items[0].claims[0].id;
  const before = saved();
  const rejected = [
    ['POST', itemsUrl(e), { name: '', quantity: 1 }],
    ['POST', itemsUrl(e), { name: 'A', quantity: 0 }],
    ['POST', itemsUrl(e), '{bad'],
    ['POST', itemsUrl(e), '[1]'],
    ['DELETE', `${itemsUrl(e)}/${i}`, undefined],
    ['DELETE', `${itemsUrl(e)}/nope`, undefined],
    ['POST', claimsUrl(e, i), { guest: '', quantity: 1 }],
    ['POST', claimsUrl(e, i), { guest: 'R', quantity: 'x' }],
    ['POST', claimsUrl(e, i), { guest: 'R', quantity: 2 }],
    ['POST', claimsUrl(e, 'nope'), { guest: 'R', quantity: 1 }],
    ['DELETE', `${claimsUrl(e, i)}/nope`, undefined],
    ['POST', '/api/events/nope/items', { name: 'A', quantity: 1 }],
  ];
  for (const [m, p, b] of rejected) {
    const r = await request(m, p, b);
    assert.ok(r.status >= 400 && r.status < 500, `${m} ${p} gave ${r.status}`);
    assert.equal(saved(), before, `${m} ${p}`);
  }
  assert.ok(c);
});

test('8.3 a failed save on item and claim routes gives 500 NOT_SAVED and keeps old data', async () => {
  const e = await makeEvent();
  const i = await makeItem(e);
  const before = saved();
  mkdirSync(`${file}.tmp`);
  const calls = [
    ['POST', itemsUrl(e), { name: 'A', quantity: 1 }],
    ['POST', claimsUrl(e, i), { guest: 'D', quantity: 1 }],
    ['DELETE', `${itemsUrl(e)}/${i}`, undefined],
  ];
  for (const [m, p, b] of calls) {
    mkdirSync(`${file}.tmp`, { recursive: true }); // the store removes it after each failure
    const r = await request(m, p, b);
    assert.equal(r.status, 500);
    assert.equal(r.json.error, 'NOT_SAVED');
  }
  assert.equal(saved(), before);
});

test('8.5 invalid JSON and oversize bodies on item routes are rejected', async () => {
  const e = await makeEvent();
  const i = await makeItem(e);
  assert.equal((await request('POST', itemsUrl(e), 'null')).json.error, 'INVALID_JSON');
  assert.equal((await request('POST', claimsUrl(e, i), '{bad')).json.error, 'INVALID_JSON');
  const big = await request('POST', itemsUrl(e), JSON.stringify({ name: 'x'.repeat(11 * 1024), quantity: 1 }));
  assert.equal(big.status, 413);
  assert.equal(big.json.error, 'BODY_TOO_LARGE');
});

test('4.1 Property 1 through the API: claims never go over the quantity', async () => {
  const e = await makeEvent();
  const quantity = 10;
  const i = await makeItem(e, 'Water', quantity);
  const attempts = [3, 4, 5, 1, 99, 2, 2, 7, 1, 1, 1];
  for (const q of attempts) {
    const r = await request('POST', claimsUrl(e, i), { guest: 'G', quantity: q });
    assert.ok([201, 409].includes(r.status));
    const state = (await request('GET', `/api/events/${e}`)).json;
    const sum = state.event.items[0].claims.reduce((s, c) => s + c.quantity, 0);
    assert.ok(sum <= quantity);
    assert.equal(state.missing[i], quantity - sum);
  }
});

test('10.4 item number 101 is rejected and the list stays the same', async () => {
  const e = await makeEvent();
  for (let i = 1; i <= 100; i += 1) await makeItem(e, `Item ${i}`, 1);
  const r = await request('POST', itemsUrl(e), { name: 'One more', quantity: 1 });
  assert.equal(r.status, 409);
  assert.equal(r.json.error, 'LIST_FULL');
  assert.match(r.json.message, /full/);
  assert.equal((await request('GET', `/api/events/${e}`)).json.event.items.length, 100);
});
