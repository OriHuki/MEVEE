import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync, writeFileSync, readFileSync, existsSync, mkdirSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { createStore, SaveError } from '../src/store.js';

function tempDir() {
  return mkdtempSync(path.join(tmpdir(), 'mevee-store-'));
}

const event = {
  id: 'a1', name: 'Picnic',
  items: [{ id: 'i1', name: 'Bread', quantity: 4, claims: [{ id: 'c1', guest: 'Dana', quantity: 3 }] }],
};

test('8.1 a missing file starts with empty events', () => {
  const dir = tempDir();
  try {
    const store = createStore(path.join(dir, 'data.json'));
    assert.deepEqual(store.load(), { events: {} });
  } finally { rmSync(dir, { recursive: true, force: true }); }
});

test('8.1 a saved event is the same after reload', () => {
  const dir = tempDir();
  const file = path.join(dir, 'data.json');
  try {
    createStore(file).save({ events: { a1: event } });
    assert.deepEqual(createStore(file).load().events.a1, event);
    assert.equal(existsSync(`${file}.tmp`), false);
  } finally { rmSync(dir, { recursive: true, force: true }); }
});

test('8.1 a file with bad JSON throws and is not changed', () => {
  const dir = tempDir();
  const file = path.join(dir, 'data.json');
  try {
    writeFileSync(file, '{ not json');
    assert.throws(() => createStore(file), /not valid JSON/);
    assert.equal(readFileSync(file, 'utf8'), '{ not json');
  } finally { rmSync(dir, { recursive: true, force: true }); }
});

test('8.2 and 8.3 a failed write keeps old memory and file data and leaves no temp file', () => {
  const dir = tempDir();
  const file = path.join(dir, 'data.json');
  try {
    const store = createStore(file);
    store.save({ events: { a1: event } });
    const before = readFileSync(file, 'utf8');
    // Force the temp-file write to fail: a directory sits where the temp file goes.
    mkdirSync(`${file}.tmp`);
    assert.throws(() => store.save({ events: {} }), SaveError);
    assert.deepEqual(store.load(), { events: { a1: event } });
    assert.equal(readFileSync(file, 'utf8'), before);
    assert.equal(existsSync(`${file}.tmp`), false);
  } finally { rmSync(dir, { recursive: true, force: true }); }
});
