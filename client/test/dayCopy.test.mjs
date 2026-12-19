import test from 'node:test';
import assert from 'node:assert/strict';
import { copyDay, logPlan, removePlan, undoChanges, validateChanges } from '../src/dayCopy.js';
import { dayCopyMessages } from '../src/i18n/dayCopyMessages.js';

const breakfast = {
  name: 'Kananmuna', meal: 'breakfast', preparation: 'cooked', grams: 110,
  serving: { unit: 'piece', quantity: 2, unitGrams: 55 },
  per100g: { kcal: 134, protein: 12, carbs: 1, fat: 10 },
};
const lunch = {
  name: 'Milk', meal: 'lunch', preparation: 'asIs', grams: 200, basis: 'ml',
  per100g: { kcal: 46, protein: 3.5, carbs: 4.8, fat: 1.5 },
};
const source = '2024-02-29';
const today = '2026-12-31';
const future = '2027-01-01';
const entries = [breakfast, lunch];
const selected = ['breakfast', 'lunch'];
const request = { source, entries, targets: [today, future], selected, today };

test('copy keeps portions, units and identical dishes while future dates stay outside the diary', () => {
  const changes = copyDay({ ...request, entries: [breakfast, lunch, lunch] });
  validateChanges(changes);
  assert.deepEqual(changes.filter(row => row.after), [
    { key: 'day:' + today, before: [], after: [breakfast, lunch, lunch] },
    { key: 'plan:' + future, before: [], after: [breakfast, lunch, lunch] },
  ]);
  assert.deepEqual(undoChanges(changes), [
    { key: 'day:' + today, before: [breakfast, lunch, lunch], after: [] },
    { key: 'plan:' + future, before: [breakfast, lunch, lunch], after: [] },
  ]);
  const partial = copyDay({ ...request, selected: ['breakfast'] });
  assert.deepEqual(partial[1].after, [breakfast]);
  assert.deepEqual(entries, [breakfast, lunch]);
});

test('rejects duplicate, invalid and earlier dates, future sources, missing meals and bad changes', () => {
  for (const invalid of [
    { targets: [] }, { targets: [source] }, { targets: ['2023-01-01'] }, { targets: [today, today] },
    { targets: ['2026-02-29'] }, { source: '2026-02-31' }, { selected: [] }, { selected: ['dinner'] },
    { source: future, targets: ['2027-01-02'] }, { today: 'invalid' },
  ]) assert.throws(() => copyDay({ ...request, ...invalid }));
  for (const key of ['goals', 'day:2026-12-31:extra', 'plan:2023-02-29', 'day:2026-1-2']) {
    assert.throws(() => validateChanges([{ key, before: [], after: entries }]));
  }
  assert.throws(() => validateChanges([]));
  assert.throws(() => validateChanges([{ key: 'day:' + today, before: [], after: [null] }]));
  assert.throws(() => validateChanges([...copyDay(request), ...copyDay(request)]));
});

test('log only confirmed meals, keep the rest planned, and never double-log an existing meal', () => {
  const options = { date: today, plan: entries, entries: [], selected: ['lunch'], today };
  const changes = logPlan(options);
  assert.deepEqual(changes, [
    { key: 'day:' + today, before: [], after: [lunch] },
    { key: 'plan:' + today, before: entries, after: [breakfast] },
  ]);
  assert.throws(() => logPlan({ ...options, date: future }));
  assert.throws(() => logPlan({ ...options, selected: [] }));
  assert.throws(() => logPlan({ ...options, entries: [lunch] }));
  assert.deepEqual(logPlan({ ...options, entries: [breakfast] })[0].after, entries);
  assert.deepEqual(removePlan(future, entries), [{ key: 'plan:' + future, before: entries, after: [] }]);
});

test('day copy has matching Finnish and English messages', () => {
  assert.deepEqual(Object.keys(dayCopyMessages.fi).sort(), Object.keys(dayCopyMessages.en).sort());
});
