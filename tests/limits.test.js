import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { cpSync, mkdirSync, mkdtempSync, rmSync } from 'node:fs';
import { networkInterfaces, tmpdir } from 'node:os';
import { fileURLToPath } from 'node:url';
import net from 'node:net';
import path from 'node:path';

// These tests run a copy of the app in a temporary folder, so they never touch data.json.
const root = fileURLToPath(new URL('..', import.meta.url));
let dir;
let port;
let app;
let firstLine;

function freePort() {
  return new Promise((resolve) => {
    const probe = net.createServer().listen(0, '127.0.0.1', () => {
      const free = probe.address().port;
      probe.close(() => resolve(free));
    });
  });
}

function canConnect(host) {
  return new Promise((resolve) => {
    const socket = net.connect({ host, port, timeout: 2000 });
    const finish = (result) => { socket.destroy(); resolve(result); };
    socket.on('connect', () => finish(true));
    socket.on('error', () => finish(false));
    socket.on('timeout', () => finish(false));
  });
}

before(async () => {
  dir = mkdtempSync(path.join(tmpdir(), 'mevee-limits-'));
  mkdirSync(path.join(dir, 'src'));
  cpSync(path.join(root, 'src'), path.join(dir, 'src'), { recursive: true });
  cpSync(path.join(root, 'package.json'), path.join(dir, 'package.json'));
  port = await freePort();
  app = spawn(process.execPath, ['src/server.js'], { cwd: dir, env: { ...process.env, PORT: String(port) } });
  firstLine = await new Promise((resolve, reject) => {
    app.stdout.once('data', (chunk) => resolve(String(chunk).trim()));
    app.once('exit', (code) => reject(new Error(`The app stopped with code ${code}`)));
  });
});

after(async () => {
  app.removeAllListeners('exit');
  const stopped = new Promise((resolve) => app.once('exit', resolve));
  app.kill();
  await stopped;
  rmSync(dir, { recursive: true, force: true });
});

test('10.1 the app accepts connections from this computer only', async (t) => {
  assert.equal(firstLine, `MEVEE is running at http://127.0.0.1:${port}`);
  assert.equal(await canConnect('127.0.0.1'), true);
  const outside = Object.values(networkInterfaces()).flat()
    .filter((i) => i.family === 'IPv4' && !i.internal).map((i) => i.address);
  if (outside.length === 0) t.diagnostic('No network address on this computer, so only 127.0.0.1 was checked');
  for (const address of outside) assert.equal(await canConnect(address), false, address);
});

test('10.3 an event with 100 items opens within 1 second', async () => {
  const base = `http://127.0.0.1:${port}/api/events`;
  const send = async (url, body) => (await fetch(url, { method: 'POST', body: JSON.stringify(body) })).json();
  const { event } = await send(base, { name: 'Big picnic' });
  for (let i = 1; i <= 100; i += 1) await send(`${base}/${event.id}/items`, { name: `Item ${i}`, quantity: 1 });
  const start = performance.now();
  const answer = await (await fetch(`${base}/${event.id}`)).json();
  const time = performance.now() - start;
  assert.equal(answer.event.items.length, 100);
  assert.ok(time < 1000, `It took ${Math.round(time)} ms`);
});
