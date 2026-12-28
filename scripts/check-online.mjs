// Tries the main actions on a running MEVEE and deletes its own test event.
// Usage: node scripts/check-online.mjs https://the-address   Exit code: 0 = all good, 1 = a problem
import assert from 'node:assert/strict';

const site = new URL(process.argv[2] ?? 'http://127.0.0.1:8787').origin;

async function call(method, path, body) {
  const answer = await fetch(site + path, { method, body: body && JSON.stringify(body) });
  return { status: answer.status, headers: answer.headers, body: await answer.json() };
}

async function step(name, action) {
  try {
    await action();
    console.log(`OK       ${name}`);
  } catch (err) {
    console.log(`PROBLEM  ${name}: ${err.message}`);
    process.exitCode = 1;
  }
}

let eventUrl;
let claimsUrl;

await step('The page opens and keeps the link private', async () => {
  const answer = await fetch(`${site}/e/any`);
  assert.equal(answer.status, 200);
  assert.match(await answer.text(), /<title>MEVEE<\/title>/);
  assert.equal(answer.headers.get('referrer-policy'), 'no-referrer');
  assert.match(answer.headers.get('x-robots-tag'), /noindex/);
});
await step('Create an event', async () => {
  const { status, body } = await call('POST', '/api/events', { name: 'Test of the website' });
  assert.equal(status, 201);
  eventUrl = `/api/events/${body.event.id}`;
});
await step('Add an item', async () => {
  const { status, body } = await call('POST', `${eventUrl}/items`, { name: '🍞 לחם', quantity: 1 });
  assert.equal(status, 201);
  assert.equal(body.event.items[0].name, '🍞 לחם');
  claimsUrl = `${eventUrl}/items/${body.event.items[0].id}/claims`;
});
await step('Of five claims at the same time, exactly one wins', async () => {
  const guests = ['A', 'B', 'C', 'D', 'E'];
  const answers = await Promise.all(guests.map((guest) => call('POST', claimsUrl, { guest, quantity: 1 })));
  assert.deepEqual(answers.map((a) => a.status).sort(), [201, 409, 409, 409, 409]);
});
await step('The event is saved', async () => {
  const { body, headers } = await call('GET', eventUrl);
  assert.equal(body.complete, true);
  assert.equal(headers.get('cache-control'), 'no-store');
});
await step('A bad request is rejected', async () => {
  assert.equal((await call('POST', `${eventUrl}/items`, { name: ' ', quantity: 1 })).status, 400);
  assert.equal((await call('POST', `${eventUrl}/items`, { name: 'x'.repeat(11 * 1024), quantity: 1 })).status, 413);
  assert.equal((await call('GET', '/data.json')).status, 404);
});
await step('Delete the event', async () => {
  assert.equal((await call('DELETE', eventUrl)).status, 200);
  assert.equal((await call('GET', eventUrl)).status, 404);
});
