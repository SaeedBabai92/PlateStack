import assert from 'node:assert/strict';
import test from 'node:test';
import { IDBFactory, IDBKeyRange, IDBObjectStore } from 'fake-indexeddb';
import * as web from '../src/storage/diary.web.js';
import { sqlite } from '../testSupport/sqlite.mjs';
import { demoGoals } from '../src/diary.js';

const day = '2026-03-29';
const nextDay = '2026-03-30';
const entry = {
  id: '1', meal: 'lunch', preparation: 'asIs', name: "Äidin salaatti 'iso'", grams: 120.5,
  per100g: { kcal: 135, protein: 8.3, carbs: 12, fat: 6 },
};
const goals = { kcal: 2150, protein: 135, carbs: 245, fat: 70 };

function browser() {
  globalThis.indexedDB = new IDBFactory();
  globalThis.IDBKeyRange = IDBKeyRange;
  return web;
}

for (const [name, open] of [['IndexedDB', browser], ['SQLite', (t) => sqlite(t).diary]]) {
  test(`${name} reads both ends of a date range and skips cleared days`, async (t) => {
    const store = open(t);
    await store.writeGoals(goals);
    await store.writeDay('2025-12-30', [entry]);
    await store.writeDay('2025-12-31', [entry]);
    await store.writeDay('2026-01-01', []);
    await store.writeDay('2026-01-02', [entry, entry]);
    await store.writeDay('2026-01-03', [entry]);
    assert.deepEqual(await store.readDays('2025-12-31', '2026-01-02'), {
      '2025-12-31': [entry], '2026-01-02': [entry, entry],
    });
    assert.deepEqual(await store.readDays('2026-01-01', '2026-01-01'), {});
  });

  test(`${name} clear and undo keep plans, products and other days intact`, async t => {
    const store = open(t);
    const rows = [entry, { ...entry, meal: 'dinner', grams: 85 }];
    await store.writeGoals(goals);
    await store.writeFavorites([8513]);
    await store.writeDay(day, rows, [], entry);
    await store.writeDay(nextDay, [entry]);
    await store.updateDays([{ key: 'plan:' + day, before: [], after: [entry] }]);

    await store.writeDay(day, [], rows);
    assert.deepEqual(await store.readDays(day, nextDay), { [nextDay]: [entry] });
    assert.deepEqual(await store.readPlans(day, day), { [day]: [entry] });
    assert.deepEqual(await store.readGoals(), goals);
    assert.deepEqual(await store.readFavorites(), [8513]);
    assert.deepEqual(await store.readProducts(), [entry]);

    await store.writeDay(day, rows, []);
    assert.deepEqual(await store.readDay(day), rows);
  });

  test(`${name} clear and undo both refuse to overwrite a newer edit`, async t => {
    const store = open(t);
    const edited = [{ ...entry, grams: 240 }];
    await store.writeDay(day, [entry]);
    await store.writeDay(day, edited);
    await assert.rejects(store.writeDay(day, [], [entry]), { name: 'DayChangedError' });
    await store.writeDay(day, [], edited);
    await store.writeDay(day, [entry]);
    await assert.rejects(store.writeDay(day, edited, []), { name: 'DayChangedError' });
    assert.deepEqual(await store.readDay(day), [entry]);
  });

  test(`${name} saves favorite food IDs independently of days and goals`, async (t) => {
    const store = open(t);
    assert.deepEqual(await store.readFavorites(), []);
    const ids = [23, 10];
    const pending = store.writeFavorites(ids);
    ids.pop();
    assert.deepEqual(await pending, [23, 10]);
    await store.writeGoals(goals);
    await store.writeDay(day, [entry]);
    assert.deepEqual(await store.readFavorites(), [23, 10]);

    for (const invalid of [null, {}, [0], [-1], [1.5], [12, '8'], [NaN], [Infinity], [2 ** 53]]) {
      await assert.rejects(store.writeFavorites(invalid), TypeError);
    }
    assert.deepEqual(await store.readFavorites(), [23, 10]);
    await store.writeFavorites([]);
    assert.deepEqual(await store.readFavorites(), []);
    assert.deepEqual(await store.readGoals(), goals);
    assert.deepEqual(await store.readDay(day), [entry]);
  });

  test(`${name} saves, updates and clears one local day without changing other data`, async (t) => {
    const store = open(t);
    assert.deepEqual(await store.readDay(day), []);
    assert.equal(await store.readGoals(), undefined);

    await store.writeGoals(goals);
    await store.writeDay(day, [entry]);
    const second = { ...entry, id: '2', grams: 60 };
    await store.writeDay(nextDay, [entry, second]);
    await assert.rejects(store.writeDay(day, undefined));
    await assert.rejects(store.writeGoals(undefined));
    assert.deepEqual(await store.readDay(day), [entry]);
    assert.deepEqual(await store.readGoals(), goals);

    const edited = { ...entry, grams: 87.5 };
    await store.writeDay(day, [edited]);
    assert.deepEqual(await store.readDay(day), [edited]);
    await store.writeDay(day, []);
    await store.writeGoals({ ...goals, protein: 140 });
    assert.deepEqual(await store.readDay(day), []);
    assert.deepEqual(await store.readDay(nextDay), [entry, second]);
    assert.deepEqual(await store.readGoals(), { ...goals, protein: 140 });
  });
}

test('two browser tabs can add favorites without losing or duplicating a star', async () => {
  const store = browser();
  await Promise.all([store.writeFavorites([7549], []), store.writeFavorites([8513], [])]);
  const merged = await store.readFavorites();
  assert.deepEqual([...merged].sort(), [7549, 8513]);
  assert.deepEqual(await store.writeFavorites([8513], []), merged);
  assert.deepEqual(await store.writeFavorites([], [7549]), [8513]);
  // An old list must not bring a removed star back.
  assert.deepEqual(await store.writeFavorites([10, ...merged], merged), [10, 8513]);
  assert.deepEqual(await store.readFavorites(), [10, 8513]);
});

test('browser goals reject stale edits until the user reloads the latest values', async () => {
  const store = browser();
  const first = { ...demoGoals, kcal: 2100 };
  await store.writeGoals(first, demoGoals);
  await assert.rejects(store.writeGoals({ ...demoGoals, protein: 120 }, demoGoals), { name: 'GoalsChangedError' });
  assert.deepEqual(await store.readGoals(), first);
  await store.writeGoals({ ...first, protein: 120 }, first);
  await assert.rejects(store.writeGoals(goals, first), { name: 'GoalsChangedError' });
  assert.deepEqual(await store.readGoals(), { ...first, protein: 120 });
});

test('a stale browser tab cannot replace another tab’s meals', async () => {
  const store = browser();
  const firstView = await store.readDay(day);
  const secondView = await store.readDay(day);
  await store.writeDay(day, [entry], firstView);
  await assert.rejects(store.writeDay(day, [], secondView), /day changed/i);
  assert.deepEqual(await store.readDay(day), [entry]);

  const updated = await store.readDay(day);
  await store.writeDay(day, [], updated);
  assert.deepEqual(await store.readDay(day), []);
});

test('IndexedDB reports aborted writes and preserves the previous day, goals and favorites', async (t) => {
  const store = browser();
  await store.writeDay(day, [entry]);
  await store.writeFavorites([23]);
  await store.writeGoals(goals);
  const put = IDBObjectStore.prototype.put;
  t.mock.method(IDBObjectStore.prototype, 'put', function (...args) {
    const request = put.apply(this, args);
    request.onsuccess = () => this.transaction.abort();
    return request;
  });
  await assert.rejects(store.writeDay(day, []));
  await assert.rejects(store.writeFavorites([]));
  assert.deepEqual(await store.readFavorites(), [23]);
  await assert.rejects(store.writeGoals({ ...goals, kcal: 2300 }));
  assert.deepEqual(await store.readDay(day), [entry]);
  assert.deepEqual(await store.readGoals(), goals);
});

test('SQLite reports failed writes and keeps the previous day, goals and favorites', async (t) => {
  const { db, diary } = sqlite(t);
  await diary.writeDay(day, [entry]);
  await diary.writeFavorites([23]);
  await diary.writeGoals(goals);
  db.exec('PRAGMA query_only = ON');
  await assert.rejects(diary.writeDay(day, []), /readonly/);
  await assert.rejects(diary.writeFavorites([]), /readonly/);
  assert.deepEqual(await diary.readFavorites(), [23]);
  await assert.rejects(diary.writeGoals({ ...goals, kcal: 2300 }), /readonly/);
  assert.deepEqual(await diary.readDay(day), [entry]);
  assert.deepEqual(await diary.readGoals(), goals);
});

test('SQLite never treats unreadable data as an empty day', async (t) => {
  const { db, diary } = sqlite(t);
  await diary.writeDay(day, [entry]);
  db.exec("UPDATE diary SET value = '{'");
  await assert.rejects(diary.readDay(day), SyntaxError);
});

test('IndexedDB refuses to overwrite a damaged favorites list', async (t) => {
  const store = browser();
  const put = IDBObjectStore.prototype.put;
  const stub = t.mock.method(IDBObjectStore.prototype, 'put', function (value, key) {
    return put.call(this, key === 'favorites' ? [null] : value, key);
  });
  await store.writeFavorites([23]);
  stub.mock.restore();
  await assert.rejects(store.readFavorites());
  await assert.rejects(store.writeFavorites([]));
  await assert.rejects(store.readFavorites());
});

test('SQLite refuses to overwrite invalid JSON or damaged favorite IDs', async (t) => {
  const { db, diary } = sqlite(t);
  await diary.writeFavorites([23]);
  for (const value of ['{', 'null', '["23"]']) {
    db.prepare("UPDATE diary SET value = ? WHERE name = 'favorites'").run(value);
    await assert.rejects(diary.readFavorites());
    await assert.rejects(diary.writeFavorites([]));
    assert.equal(db.prepare("SELECT value FROM diary WHERE name = 'favorites'").get().value, value);
  }
});
