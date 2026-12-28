import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  validateName,
  validateQuantity,
  createEvent,
  missingOf,
  isComplete,
  addItem,
  removeItem,
  claimItem,
  cancelClaim,
} from '../src/rules.js';

const item = (quantity, ...claimQtys) => ({
  id: 'i',
  name: 'Bread',
  quantity,
  claims: claimQtys.map((q, k) => ({ id: `c${k}`, guest: 'Dana', quantity: q })),
});

test('1.1 validateName accepts and trims a valid name', () => {
  assert.deepEqual(validateName('  Park picnic  '), { ok: true, value: 'Park picnic' });
  assert.equal(validateName('a').ok, true);
  assert.equal(validateName('x'.repeat(50)).ok, true);
});

test('1.1 createEvent makes an event with no items', () => {
  const r = createEvent(' Picnic ', 'e1');
  assert.equal(r.ok, true);
  assert.deepEqual(r.event, { id: 'e1', name: 'Picnic', items: [] });
});

test('1.2 validateName rejects empty, spaces, too long and non-strings', () => {
  for (const bad of ['', '   ', 'x'.repeat(51), null, undefined, 5, {}, []]) {
    assert.deepEqual(validateName(bad), { ok: false, code: 'INVALID_NAME' });
  }
});

test('1.2 createEvent rejects an invalid name', () => {
  assert.deepEqual(createEvent('   ', 'e1'), { ok: false, code: 'INVALID_NAME' });
});

test('2.1 validateQuantity accepts integers 1 to 99', () => {
  for (const n of [1, 50, 99]) assert.deepEqual(validateQuantity(n), { ok: true, value: n });
});

test('2.3 validateQuantity rejects non-integers and out of range values', () => {
  for (const bad of [0, 100, -1, 1.5, '3', NaN, Infinity, null, undefined]) {
    assert.deepEqual(validateQuantity(bad), { ok: false, code: 'INVALID_QUANTITY' });
  }
});

test('6.1 missingOf subtracts claims from quantity', () => {
  assert.equal(missingOf(item(4)), 4);
  assert.equal(missingOf(item(4, 3)), 1);
  assert.equal(missingOf(item(4, 3, 1)), 0);
});

test('6.3 isComplete is false with 0 items', () => {
  assert.equal(isComplete({ id: 'e', name: 'E', items: [] }), false);
});

test('6.2 isComplete is false when some item is missing', () => {
  assert.equal(isComplete({ id: 'e', name: 'E', items: [item(2, 2), item(3, 1)] }), false);
});

test('6.1 isComplete is true when no item is missing', () => {
  assert.equal(isComplete({ id: 'e', name: 'E', items: [item(2, 2), item(3, 1, 2)] }), true);
});

// ---- Task 2: item and claim rules ----

const clone = (x) => structuredClone(x);
const evt = (...items) => ({ id: 'e', name: 'E', items });

test('2.1 addItem adds a trimmed item with Missing equal to quantity, input unchanged', () => {
  const e = evt();
  const before = clone(e);
  const r = addItem(e, ' Bread ', 4, 'i1');
  assert.equal(r.ok, true);
  assert.deepEqual(r.event.items, [{ id: 'i1', name: 'Bread', quantity: 4, claims: [] }]);
  assert.equal(missingOf(r.event.items[0]), 4);
  assert.deepEqual(e, before);
});

test('2.2 addItem rejects empty or space-only name', () => {
  const e = evt();
  for (const bad of ['', '   ']) {
    assert.deepEqual(addItem(e, bad, 2, 'i1'), { ok: false, code: 'INVALID_NAME' });
  }
});

test('2.3 addItem rejects invalid quantity', () => {
  for (const bad of [0, 100, 1.5, '3', null]) {
    assert.deepEqual(addItem(evt(), 'Bread', bad, 'i1'), { ok: false, code: 'INVALID_QUANTITY' });
  }
});

test('2.4 addItem rejects name longer than 50', () => {
  assert.deepEqual(addItem(evt(), 'x'.repeat(51), 2, 'i1'), { ok: false, code: 'INVALID_NAME' });
});

test('3.1 removeItem removes an item with no claims, input unchanged', () => {
  const e = evt(item(2), { ...item(3), id: 'j' });
  const before = clone(e);
  const r = removeItem(e, 'j');
  assert.equal(r.ok, true);
  assert.deepEqual(r.event.items.map((i) => i.id), ['i']);
  assert.deepEqual(e, before);
});

test('3.2 removeItem rejects an item with claims', () => {
  assert.deepEqual(removeItem(evt(item(4, 1)), 'i'), { ok: false, code: 'HAS_CLAIMS' });
});

test('3.3 removeItem rejects an unknown item', () => {
  assert.deepEqual(removeItem(evt(), 'zz'), { ok: false, code: 'ITEM_NOT_FOUND' });
});

test('4.1 claimItem saves the claim and reduces Missing, input unchanged', () => {
  const e = evt(item(4));
  const before = clone(e);
  const r = claimItem(e, 'i', ' Dana ', 3, 'c1');
  assert.equal(r.ok, true);
  assert.deepEqual(r.event.items[0].claims, [{ id: 'c1', guest: 'Dana', quantity: 3 }]);
  assert.equal(missingOf(r.event.items[0]), 1);
  assert.deepEqual(e, before);
  assert.equal(claimItem(r.event, 'i', 'Ron', 1, 'c2').ok, true);
});

test('4.2 claimItem rejects an invalid guest name', () => {
  for (const bad of ['', '  ', 'x'.repeat(51), null]) {
    assert.deepEqual(claimItem(evt(item(4)), 'i', bad, 1, 'c1'), { ok: false, code: 'INVALID_NAME' });
  }
});

test('4.3 claimItem rejects an invalid quantity', () => {
  for (const bad of [0, 100, 2.5, '2', undefined]) {
    assert.deepEqual(claimItem(evt(item(4)), 'i', 'Dana', bad, 'c1'), {
      ok: false,
      code: 'INVALID_QUANTITY',
    });
  }
});

test('4.4 claimItem rejects a quantity above Missing and returns missing', () => {
  assert.deepEqual(claimItem(evt(item(4, 3)), 'i', 'Ron', 2, 'c1'), {
    ok: false,
    code: 'EXCEEDS_MISSING',
    missing: 1,
  });
});

test('4.4 quantity 100 is INVALID_QUANTITY, not EXCEEDS_MISSING (format first)', () => {
  assert.equal(claimItem(evt(item(4)), 'i', 'Ron', 100, 'c1').code, 'INVALID_QUANTITY');
});

test('4.5 claimItem rejects an unknown item, checked before guest name', () => {
  assert.deepEqual(claimItem(evt(item(4)), 'zz', '', 0, 'c1'), { ok: false, code: 'ITEM_NOT_FOUND' });
});

test('5.1 cancelClaim deletes the claim and raises Missing, input unchanged', () => {
  const e = evt(item(4, 3, 1));
  const before = clone(e);
  const r = cancelClaim(e, 'i', 'c0');
  assert.equal(r.ok, true);
  assert.equal(missingOf(r.event.items[0]), 3);
  assert.deepEqual(r.event.items[0].claims.map((c) => c.id), ['c1']);
  assert.deepEqual(e, before);
});

test('5.2 cancelClaim result gives the updated Missing for the item', () => {
  const r = cancelClaim(evt(item(5, 5)), 'i', 'c0');
  assert.equal(missingOf(r.event.items[0]), 5);
});

test('5.3 cancelClaim rejects unknown claim and unknown item', () => {
  assert.deepEqual(cancelClaim(evt(item(4, 1)), 'i', 'nope'), { ok: false, code: 'CLAIM_NOT_FOUND' });
  assert.deepEqual(cancelClaim(evt(item(4, 1)), 'zz', 'c0'), { ok: false, code: 'ITEM_NOT_FOUND' });
});

// ---- Properties (plain loops, seeded generator) ----
function rng(seed) {
  let s = seed >>> 0;
  return () => {
    s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
    return s / 4294967296;
  };
}
const randInt = (r, a, b) => a + Math.floor(r() * (b - a + 1));
const pick = (r, arr) => arr[Math.floor(r() * arr.length)];

test('4.1 Property 1 claims never add up to more than the quantity', () => {
  const r = rng(1);
  const quantities = [-1, 0, 1, 2, 5, 50, 99, 100, 1.5, '3'];
  for (let run = 0; run < 300; run++) {
    const qty = randInt(r, 1, 99);
    let e = addItem(evt(), 'Item', qty, 'i').event;
    for (let k = 0; k < 15; k++) {
      const q = r() < 0.7 ? randInt(r, 1, Math.min(99, qty)) : pick(r, quantities);
      const res = claimItem(e, 'i', 'Guest', q, `c${k}`);
      if (res.ok) e = res.event;
      const sum = e.items[0].claims.reduce((s, c) => s + c.quantity, 0);
      assert.ok(sum <= qty);
      assert.ok(missingOf(e.items[0]) >= 0);
    }
  }
});

test('5.1 Property 2 claim then cancel restores Missing', () => {
  const r = rng(2);
  for (let run = 0; run < 300; run++) {
    const qty = randInt(r, 1, 99);
    let e = addItem(evt(), 'Item', qty, 'i').event;
    const pre = randInt(r, 0, qty - 1);
    if (pre > 0) e = claimItem(e, 'i', 'Pre', pre, 'p').event;
    const before = missingOf(e.items[0]);
    const c = claimItem(e, 'i', 'Guest', randInt(r, 1, before), 'new');
    assert.equal(c.ok, true);
    const back = cancelClaim(c.event, 'i', 'new');
    assert.equal(back.ok, true);
    assert.equal(missingOf(back.event.items[0]), before);
    assert.deepEqual(back.event, e);
  }
});

test('4.4 Property 3 a rejected rule call returns an event equal to the input', () => {
  const r = rng(3);
  const names = ['', '  ', 'x'.repeat(51), 7, null, 'Ok'];
  const qtys = [0, 100, -3, 2.5, '4', null, 1, 2, 99];
  for (let run = 0; run < 500; run++) {
    const qty = randInt(r, 1, 99);
    let e = addItem(evt(), 'Item', qty, 'i').event;
    const first = randInt(r, 0, qty);
    if (first > 0) e = claimItem(e, 'i', 'Dana', first, 'c0').event;
    const snapshot = clone(e);
    const ids = ['i', 'zz'];
    const calls = [
      addItem(e, pick(r, names), pick(r, qtys), 'n'),
      removeItem(e, pick(r, ids)),
      claimItem(e, pick(r, ids), pick(r, names), pick(r, qtys), 'cx'),
      cancelClaim(e, pick(r, ids), pick(r, ['c0', 'nope'])),
    ];
    for (const res of calls) {
      assert.deepEqual(e, snapshot); // input never changed
      if (!res.ok) {
        assert.equal(res.event, undefined);
        assert.deepEqual(e, snapshot);
      }
    }
  }
});

test('10.4 addItem accepts item number 100 and rejects number 101', () => {
  let event = createEvent('Picnic', 'e1').event;
  for (let i = 1; i <= 100; i += 1) event = addItem(event, 'Bread', 1, `i${i}`).event;
  assert.equal(event.items.length, 100);
  assert.deepEqual(addItem(event, 'Bread', 1, 'i101'), { ok: false, code: 'LIST_FULL' });
});
