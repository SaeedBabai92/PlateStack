import test from 'node:test';
import assert from 'node:assert/strict';
import { IDBFactory, IDBKeyRange } from 'fake-indexeddb';
import * as web from '../src/storage/diary.web.js';
import { sqlite } from '../testSupport/sqlite.mjs';
import { copyConflictMessages } from '../src/i18n/copyConflictMessages.js';
import { copyDay, occupiedTargets, logPlan, removePlan, undoChanges, validateChanges } from '../src/dayCopy.js';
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

const snapshots = {
  [today]: { day: [lunch], plan: [breakfast] },
  [future]: { day: [], plan: [breakfast] },
};

test('preview counts only the affected rows and detects duplicates for selected portions', () => {
  assert.deepEqual(occupiedTargets(request.targets, snapshots, today, [breakfast]), [
    { date: today, planned: false, count: 1, kcal: 92, duplicate: false },
    { date: future, planned: true, count: 1, kcal: 147.4, duplicate: true },
  ]);
  const smaller = { ...lunch, grams: 100 };
  assert.equal(occupiedTargets([today], snapshots, today, [smaller])[0].duplicate, false);
});

test('occupied targets require an explicit choice and future diary entries are never overwritten', () => {
  for (const date of request.targets) {
    for (const mode of [undefined, 'unknown']) {
      assert.throws(() => copyDay({ ...request, snapshots, mode, targets: [date] }), /Choose/);
    }
  }
  const unexpected = { ...snapshots, [future]: { day: [lunch], plan: [] } };
  assert.throws(() => copyDay({ ...request, snapshots: unexpected, mode: 'replace' }), /future/);
  assert.throws(() => copyDay({ ...request, snapshots: {}, mode: 'replace' }));
});

test('adding keeps existing portions and today’s pending plan while filling an empty date', () => {
  const yesterday = '2026-12-30';
  const changes = copyDay({
    ...request, selected: ['breakfast'], targets: [yesterday, today, future], mode: 'append',
    snapshots: { ...snapshots, [yesterday]: { day: [], plan: [] } },
  });
  assert.deepEqual(changes.filter(row => row.after), [
    { key: 'day:' + yesterday, before: [], after: [breakfast] },
    { key: 'day:' + today, before: [lunch], after: [lunch, breakfast] },
    { key: 'plan:' + future, before: [breakfast], after: [breakfast, breakfast] },
  ]);
  assert.equal(changes.find(row => row.key === 'plan:' + today).after, undefined);
  assert.deepEqual(snapshots[today].day, [lunch]);
});

function browser() {
  globalThis.indexedDB = new IDBFactory();
  globalThis.IDBKeyRange = IDBKeyRange;
  return web;
}

for (const [platform, open] of [['IndexedDB', browser], ['SQLite', t => sqlite(t).diary]]) {
  test(`${platform} rejects stale replacement and undo even when only the last plan changed`, async t => {
    const diary = open(t);
    const changes = copyDay({ ...request, snapshots, mode: 'replace' });
    const conflict = { name: 'DayChangedError' };
    const plans = { [today]: [breakfast], [future]: [breakfast] };
    await diary.writeDay(source, entries);
    await diary.writeDay(today, [lunch]);
    await diary.updateDays([{ key: 'plan:' + today, before: [], after: [breakfast] }]);
    await assert.rejects(diary.updateDays(changes), conflict);
    assert.deepEqual(await diary.readDay(today), [lunch]);

    await diary.updateDays([{ key: 'plan:' + future, before: [], after: [breakfast] }]);
    await diary.updateDays(changes);
    assert.deepEqual(await diary.readDay(today), entries);
    assert.deepEqual(await diary.readDay(future), []);
    assert.deepEqual(await diary.readPlans(today, future), { ...plans, [future]: entries });
    await diary.updateDays(undoChanges(changes));
    assert.deepEqual(await diary.readDay(source), entries);
    assert.deepEqual(await diary.readDay(today), [lunch]);
    assert.deepEqual(await diary.readPlans(today, future), plans);

    await diary.updateDays(changes);
    await diary.updateDays(removePlan(future, entries));
    await assert.rejects(diary.updateDays(undoChanges(changes)), conflict);
    assert.deepEqual(await diary.readDay(today), entries);
    assert.deepEqual(await diary.readPlans(today, future), { [today]: [breakfast] });
  });
}

test('day copy has matching Finnish and English messages', () => {
  assert.deepEqual(Object.keys(copyConflictMessages.fi).sort(), Object.keys(copyConflictMessages.en).sort());
  assert.deepEqual(Object.keys(dayCopyMessages.fi).sort(), Object.keys(dayCopyMessages.en).sort());
});
