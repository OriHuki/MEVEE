import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { validateName } from '../src/rules.js';

test('8.4 app.js does not use innerHTML', () => {
  const source = readFileSync(new URL('../public/app.js', import.meta.url), 'utf8');
  assert.equal(source.includes('innerHTML'), false);
});

test('7.1 app.js has an in-page delete prompt and does not use window.confirm', () => {
  const source = readFileSync(new URL('../public/app.js', import.meta.url), 'utf8');
  assert.equal(source.includes('confirm('), false);
  assert.equal(source.includes('Confirm delete'), true);
  assert.equal(source.includes('Cancel'), true);
});

test('2.5 every suggestion starts with an emoji, appears once and is a valid item name', () => {
  const source = readFileSync(new URL('../public/app.js', import.meta.url), 'utf8');
  const list = source.match(/const SUGGESTIONS = \[([^\]]*)\]/)[1];
  const suggestions = [...list.matchAll(/'([^']*)'/g)].map((m) => m[1]);
  assert.equal(suggestions.length, 10);
  assert.equal(new Set(suggestions).size, 10);
  for (const text of suggestions) {
    assert.match(text, /^\p{Extended_Pictographic}/u);
    assert.deepEqual(validateName(text), { ok: true, value: text });
  }
});

test('9.3 text colors have a contrast of at least 4.5 to 1', () => {
  const css = readFileSync(new URL('../public/style.css', import.meta.url), 'utf8');
  const colors = { white: '#ffffff' };
  for (const [, name, hex] of css.matchAll(/--([\w-]+): (#[0-9a-f]{6})/g)) colors[name] = hex;
  const light = (hex) => {
    const [r, g, b] = [1, 3, 5].map((i) => {
      const c = parseInt(hex.slice(i, i + 2), 16) / 255;
      return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
    });
    return 0.2126 * r + 0.7152 * g + 0.0722 * b;
  };
  // Each pair is a text color and the background that style.css puts behind it.
  const pairs = [
    ['text', 'page'], ['text', 'card'], ['quiet', 'page'], ['quiet', 'card'],
    ['main', 'page'], ['main', 'card'], ['white', 'main'], ['error', 'page'],
    ['error', 'error-bg'], ['done', 'done-bg'], ['missing', 'missing-bg'],
  ];
  for (const [front, back] of pairs) {
    const [low, high] = [light(colors[front]), light(colors[back])].sort((a, b) => a - b);
    const contrast = (high + 0.05) / (low + 0.05);
    assert.ok(contrast >= 4.5, `${front} on ${back} is ${contrast.toFixed(2)}`);
  }
});

test('12.5 every page says who can see an event and when it is deleted', () => {
  const page = readFileSync(new URL('../public/index.html', import.meta.url), 'utf8');
  assert.match(page, /Anyone who has the link of an event can see it and change it/);
  assert.match(page, /deleted 60 days after its last change/);
});

test('11.3 every quantity field asks for the number keyboard', () => {
  const source = readFileSync(new URL('../public/app.js', import.meta.url), 'utf8');
  assert.match(source, /if \(name === 'quantity'\) input\.inputMode = 'numeric';/);
  // Every field is made by field(), so no quantity field can miss the line above.
  assert.equal(source.match(/el\('input'\)/g).length, 1);
  assert.equal(source.match(/field\('quantity'/g).length, 2);
});
