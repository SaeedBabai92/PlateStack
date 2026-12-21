import test from 'node:test';
import assert from 'node:assert/strict';
import { numberedDay } from '../src/training/numberedPdf.js';

test('requires a workout heading and an explicit first set', () => {
  assert.equal(numberedDay('Instructions\n1. Example\nSet 1: 10'), null);
  assert.equal(numberedDay('Day 1: Practice\n1. Example\n2 x 10'), null);
  assert.equal(numberedDay('Day 2: Pull\n1. Example\nSet 2: 8'), null);
});

test('numbered movements keep set targets and use the printed supersets, not the caption', () => {
  const day = numberedDay([
    'REST 45 Seconds - 1 Minute In-Between Sets', 'Day 7: Balance &', 'Core',
    'Warm up: 2 minutes', '4A. Single-arm', 'Band Row. Superset 5A & 5B.',
    'Set 1: 12Reps per Arm', 'Set 2: 8 – 10 reps (slow)', 'Set 3: Until FAILURE',
    '4B Wall Press', '3 x failure', '5 . Side Plank', '3 sets of 20-40 seconds',
    '5. Step Down', '4x 8-12', '6. Carry', '2 heavy sets of 10 reps'
  ].join('\r\n'));
  assert.equal(day.name, 'Day 7: Balance & Core');
  assert.deepEqual(day.missed, []);
  assert.deepEqual(day.rows.map(row => row.tag), ['4A','4B','','','']);
  const [a,b,timed,repeated,heavy] = day.rows;
  assert.equal(a.name, 'Single-arm Band Row');
  assert.deepEqual(a.targets, ['12','8-10','max']);
  assert.deepEqual([a.lo,a.hi,a.n,a.rest,a.timed], [8,12,3,45,false]);
  assert.match(a.hint, /per arm/);
  assert.deepEqual([b.n,b.lo,b.hi], [3,0,0]);
  assert.deepEqual(b.targets, ['max','max','max']);
  assert.deepEqual([timed.timed,timed.lo,timed.hi], [true,20,40]);
  assert.deepEqual(repeated.targets, Array(4).fill('8-12'));
  assert.deepEqual(heavy.targets, ['10','10']);
  assert.ok(day.rows.every(row => row.review));
});

test('unreadable movements, missing sets and inconsistent units are reported, never guessed', () => {
  const day = numberedDay([
    'Day 3: Core', '1. First', 'Set 1: 12 reps', 'Set 3: 10',
    '2. Unsupported', 'Set 1: unknown', '3. Unknown', '4. Mixed',
    'Set 1: 3 reps', 'Set 2: 45 sec', '5. Backwards', 'Set 1: 15-10 reps',
    '6. Iso hold', 'Set 1: 1 minute', 'Set 2: 45 sec'
  ].join('\n'));
  assert.deepEqual(day.missed, ['1. First','2. Unsupported','3. Unknown','4. Mixed','5. Backwards']);
  assert.equal(day.rows.length, 1);
  assert.deepEqual(day.rows[0].targets, ['60','45']);
  assert.equal(day.rows[0].rest, 0);
});
