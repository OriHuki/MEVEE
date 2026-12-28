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
