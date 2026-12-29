import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';

// Runs public/app.js with a small stand-in for the browser. It has only what app.js uses.
class Element {
  constructor(tag) { this.tag = tag; this.children = []; this.listeners = {}; this.value = ''; }
  set textContent(text) { this.children = [String(text)]; }
  get textContent() { return this.children.map((c) => (typeof c === 'string' ? c : c.textContent)).join(''); }
  append(...nodes) { this.children.push(...nodes.map((n) => (n instanceof Element ? n : String(n)))); }
  replaceChildren(...nodes) { this.children = []; this.append(...nodes); }
  setAttribute(name, value) { this[name] = value; }
  addEventListener(type, action) { this.listeners[type] = action; }
  focus() {}
  all(tag) {
    const inside = this.children.filter((c) => c instanceof Element);
    return inside.flatMap((c) => [...(c.tag === tag ? [c] : []), ...c.all(tag)]);
  }
}

function openPage(pathname, answer) {
  const parts = { app: new Element('div'), message: new Element('p') };
  const shared = [];
  vm.runInNewContext(readFileSync(new URL('../public/app.js', import.meta.url), 'utf8'), {
    document: { getElementById: (id) => parts[id], createElement: (tag) => new Element(tag) },
    window: { location: { origin: 'https://mevee.example', pathname } },
    navigator: { share: async (data) => { shared.push({ ...data }); } },
    fetch: async () => ({ status: answer.status, json: async () => answer.body }),
  });
  return { ...parts, shared };
}

const settle = () => new Promise((resolve) => setImmediate(resolve));
const event = { id: 'abc', name: 'Picnic', items: [] };
const body = { event, missing: {}, complete: false };

async function pressShare(page) {
  const buttons = page.app.all('button').filter((b) => b.textContent === 'Share');
  assert.equal(buttons.length, 1, 'There must be one Share button');
  await buttons[0].listeners.click();
  assert.deepEqual(page.shared, [{ title: 'Picnic', url: 'https://mevee.example/e/abc' }]);
  assert.doesNotMatch(page.app.textContent, /\[object/);
}

test('1.1 after an event is created, the page shows its link and a Share button that works', async () => {
  const page = openPage('/', { status: 201, body });
  await page.app.all('form')[0].listeners.submit({ preventDefault() {} });
  assert.equal(page.app.all('a')[0].textContent, 'https://mevee.example/e/abc');
  await pressShare(page);
});

test('11.2 the event page has a Share button that opens the share menu with the link', async () => {
  const page = openPage('/e/abc', { status: 200, body });
  await settle();
  await pressShare(page);
});
