import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { begin, check, checkRound, nextIndex, position, total } from '../src/training/model.js';
import {
  canPair, moveBlock, pairNext, roundState, splitGroup, supersetAt, supersetCount, supersetLabel,
} from '../src/training/supersets.js';

function row(tag, n = 3, rest = 90) {
  return { name: 'Movement ' + tag, tag, type: 'bw', n, lo: 6, hi: 8, rest };
}
function workout(items) {
  const plan = { key: 'demo', phases: [{ days: [{ items }] }] };
  return begin(plan, position(plan), [], 0);
}

test('supersets are contiguous, ordered and scoped to one occurrence of the labels', () => {
  const items = ['A1', 'A2', 'A1', 'A2', '3A · Supersarja', '3B', '3C', 'C1', 'C1', 'D', '10 min'].map(t => row(t));
  assert.equal(supersetCount(items), 3);
  assert.deepEqual(supersetAt(items, 1), [0, 1]);
  assert.deepEqual(supersetAt(items, 2), [2, 3]);
  assert.deepEqual(supersetAt(items, 5), [4, 5, 6]);
  for (const index of [7, 8, 9, 10]) assert.deepEqual(supersetAt(items, index), []);
  assert.equal(supersetLabel(items[4]), '3A');
  assert.equal(supersetCount([row('a 1.'), row('A2: tempo')]), 1);
  assert.equal(supersetCount([row('A1'), row('A3')]), 0);
});

test('pairing adjacent exercises creates a free label and preserves independent settings', () => {
  const before = [row('A1'), row('A2'), row('Tempo', 3, 45), row('RP', 2, 75)];
  assert.equal(canPair(before, 1), false);
  assert.equal(canPair(before, 3), false);
  assert.equal(pairNext(before, 1), before);
  const linked = pairNext(before, 2);
  assert.deepEqual(linked.map(x => x.tag), ['A1', 'A2', 'B1', 'B2']);
  assert.deepEqual(linked.map(x => x.rest), [90, 90, 0, 75]);
  assert.deepEqual(splitGroup(JSON.parse(JSON.stringify(linked)), 3), before);
  assert.deepEqual(moveBlock(linked, 0, 1).map(x => x.tag), ['B1', 'B2', 'A1', 'A2']);
  assert.deepEqual(moveBlock(linked, 3, -1), moveBlock(linked, 0, 1));
  assert.deepEqual(splitGroup([row('4A · Supersarja'), row('4B · Pudotus')], 0).map(x => x.tag),
    [undefined, 'Pudotus']);
});

test('one-tap superset follows work sets, survives resume and uses the rest after each pair', () => {
  let a = workout([row('A1', 2, 0), row('A2', 2, 90), row('B')]);
  a.items[0].sets.unshift({ done: false, warm: true, w: '0', r: '5' });
  assert.equal(roundState(a.items, 0).pending, 1);
  a = checkRound(a, 1000);
  assert.equal(a.items[0].sets[0].done, false);
  assert.equal(a.items[0].sets[1].done, true);
  assert.equal(a.end, 0);
  assert.equal(a.focus, 1);
  assert.equal(total(a), 1);
  assert.equal(roundState(a.items, 1).round, 1);
  a = checkRound(JSON.parse(JSON.stringify(a)), 2000);
  assert.equal(a.focus, 0);
  assert.equal(a.end, 92000);
  assert.equal(roundState(a.items, 0).round, 2);
  const undo = check({ ...a, focus: 1 }, 0, 2100);
  assert.equal(undo.end, 0);
  assert.equal(roundState(undo.items, 0).turn, 1);
  assert.equal(checkRound({ ...undo, focus: 0 }), null);
  a = checkRound(checkRound(a, 3000), 4000);
  assert.equal(total(a), 4);
  assert.equal(roundState(a.items, a.focus).complete, true);
  assert.equal(checkRound(a), null);
  assert.equal(nextIndex(a), 2);
});

test('unequal work-set counts end on the remaining partner without skipping to the next group', () => {
  for (const [left, right, order] of [[4, 2, [0, 1, 0, 1, 0, 0]], [1, 3, [0, 1, 1, 1]]]) {
    let a = workout([row('A1', left, 0), row('A2', right, 45), row('B')]);
    for (const focus of order) {
      assert.equal(a.focus, focus);
      a = checkRound(a, 1000);
    }
    assert.equal(a.end, 46000);
    assert.equal(total(a), order.length);
    assert.equal(nextIndex(a), 2);
  }
});

test('three-movement rounds preserve prescribed transitions, invalid inputs and separate mode', () => {
  let a = workout([row('A1', 2, 20), row('A2', 2, 0), row('A3', 2, 60), row('B')]);
  a.items[0].sets[0].r = '';
  assert.equal(checkRound(a), null);
  assert.equal(total(a), 0);
  a.items[0].sets[0].r = '10';
  for (const focus of [0, 1, 2, 0, 1, 2]) {
    assert.equal(a.focus, focus);
    a = checkRound(a, 1000);
    assert.equal(a.end, [21000, 0, 61000][focus]);
  }
  const plain = workout([row('A1'), row('A2'), row('B')]);
  plain.items[0].solo = plain.items[1].solo = true;
  plain.focus = 1;
  assert.equal(roundState(plain.items, plain.focus), null);
  assert.equal(checkRound(plain), null);
  assert.equal(nextIndex(plain), 2);
  assert.equal(total(check(plain, 0)), 1);
});

// Keep personal instructions and exercise lists out of the committed fixtures.
const local = new URL('../src/training/privatePlans.native.js', import.meta.url);
test('local VETERAN first day alternates all A rounds before the next pair', {
  skip: !existsSync(local) && 'No local programs',
}, async t => {
  const { default: plans } = await import(local.href);
  const plan = plans.find(p => p.key === 'veteran');
  if (!plan) return t.skip('No local VETERAN program');
  let a = begin(plan, position(plan), [], 0);
  const first = a.items.findIndex(x => x.tag === 'A1');
  assert.ok(first >= 0);
  assert.deepEqual(supersetAt(a.items, first), [first, first + 1]);
  a.focus = first;
  for (let i = 0; i < 8; i++) {
    assert.equal(a.focus, first + i % 2);
    const active = a.items[a.focus], status = roundState(a.items, a.focus);
    assert.equal(status.round, Math.floor(i / 2) + 1);
    active.sets[status.pending].w = '10';
    a = checkRound(a, 1000);
    assert.equal(a.end, i % 2 ? 91000 : 0);
  }
  assert.equal(total(a), 8);
  assert.equal(a.items[nextIndex(a)].tag, 'B1');
});
