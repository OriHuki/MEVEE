import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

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
