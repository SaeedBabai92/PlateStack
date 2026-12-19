import assert from 'node:assert/strict';
import test from 'node:test';
import { DatabaseSync } from 'node:sqlite';
import { IDBFactory, IDBKeyRange, IDBObjectStore } from 'fake-indexeddb';
import { backupChanges, backupSummary, exportDiary, parseBackup, restoreRows } from '../src/backup.js';
import { demoGoals, recipeValues } from '../src/diary.js';
import { copyDay, logPlan, removePlan, undoChanges } from '../src/dayCopy.js';
import { readBackup, restoreBackup } from '../src/storage/backup.web.js';
import { readSqlBackup, restoreSqlBackup } from '../src/storage/backupSql.js';
import * as web from '../src/storage/diary.web.js';
import { createSqlDiary } from '../src/storage/diarySql.js';
import { backupMessages } from '../src/i18n/backupMessages.js';

const day = '2026-03-29';
const old = '2024-02-29';
const food = {
  name: "Äidin 'oma' juoma", meal: 'lunch', preparation: 'asIs', grams: 250, basis: 'ml',
  per100g: { kcal: 47, protein: 4, carbs: 6, fat: 0.8 }, barcode: '4006381333931',
};
const goals = { kcal: 2150, protein: 135, carbs: 245, fat: 70 };

function browser() {
  globalThis.indexedDB = new IDBFactory();
  globalThis.IDBKeyRange = IDBKeyRange;
}

function sqlite(t) {
  const db = new DatabaseSync(':memory:');
  t.after(() => db.close());
  const sql = {
    execAsync: statement => db.exec(statement),
    getFirstAsync: (query, ...values) => db.prepare(query).get(...values),
    getAllAsync: (query, ...values) => db.prepare(query).all(...values),
    runAsync: (query, ...values) => db.prepare(query).run(...values),
    async withExclusiveTransactionAsync(action) {
      db.exec('BEGIN');
      try {
        await action(sql);
        db.exec('COMMIT');
      } catch (error) {
        db.exec('ROLLBACK');
        throw error;
      }
    },
  };
  return { sql, diary: createSqlDiary(() => sql) };
}

test('IndexedDB → SQLite → fresh IndexedDB keeps old days, a deleted entry’s product, favorites and goals', async t => {
  browser();
  const earlier = { ...food, grams: 100, per100g: { ...food.per100g, kcal: 40 } };
  await web.writeDay(old, [earlier], [], earlier);
  await web.writeDay(day, [food], [], food);
  await web.writeDay(day, [], [food]);
  await web.writeGoals(goals);
  await web.writeFavorites([23, 10]);
  const file = await readBackup();
  const { sql, diary } = sqlite(t);
  await diary.writeDay(day, [food]);
  await restoreSqlBackup(sql, parseBackup(file), await readSqlBackup(sql));
  assert.deepEqual(await diary.readDay(old), [earlier]);
  assert.deepEqual(await diary.readDay(day), []);
  assert.deepEqual(await diary.readProducts(), [food]);
  assert.deepEqual(await diary.readGoals(), goals);
  assert.deepEqual(await diary.readFavorites(), [23, 10]);

  browser();
  const copy = await readSqlBackup(sql);
  await restoreBackup(parseBackup(copy), await readBackup());
  assert.deepEqual(await web.readProducts(), [food]);
  assert.deepEqual(await web.readDay(old), [earlier]);
  assert.deepEqual(await web.readFavorites(), [23, 10]);
  assert.deepEqual(await web.readGoals(), goals);
});

test('legacy diary export recovers the latest manual label but excludes Fineli entries', () => {
  const egg = { name: 'Egg', meal: 'snack', preparation: 'raw', grams: 55, fineliId: 858,
    per100g: { kcal: 134, protein: 12, carbs: 1, fat: 10 } };
  const earlier = { ...food, grams: 100 };
  const file = exportDiary([['day:' + day, [food]], ['day:' + old, [earlier, egg]]]);
  assert.deepEqual(parseBackup(file).products, [food]);
});

test('a saved recipe keeps its ingredients even without a diary entry', async () => {
  browser();
  const recipe = { ingredients: [food, food], yieldGrams: 500 };
  const mix = { name: 'Juomasekoitus', recipe, grams: 100, meal: 'snack',
    preparation: 'asIs', per100g: recipeValues(recipe) };
  await web.writeProduct(mix);
  const copy = parseBackup(await readBackup());
  browser();
  await restoreBackup(copy, await readBackup());
  assert.deepEqual(await web.readProducts(), [mix]);
  copy.products[0].recipe.yieldGrams = 25;
  await assert.rejects(restoreBackup(copy, await readBackup()));
  assert.deepEqual(await web.readProducts(), [mix]);
});

test('rejects broken files, changed values, unknown versions and invalid records', () => {
  const file = exportDiary([['day:' + day, [food]]]);
  const data = parseBackup(file);
  for (const invalid of ['{}', file.slice(0, -5), file.replace('250', '350'),
    JSON.stringify({ ...JSON.parse(file), version: 2 })]) {
    assert.throws(() => parseBackup(invalid));
  }
  for (const invalid of [{ days: { '2025-02-29': [food] } }, { days: { [day]: [{ ...food, grams: -2 }] } },
    { goals: {} }, { favorites: [-3] }, { products: [food, food] }, { products: [{ ...food, barcode: '0001' }] }]) {
    assert.throws(() => restoreRows({ ...data, ...invalid }));
  }
});

test('restoring refuses stale previews and rolls back an interrupted browser transaction', async t => {
  browser();
  const empty = await readBackup();
  await web.writeDay(day, [food], [], food);
  await assert.rejects(restoreBackup(parseBackup(empty), empty));
  const before = await readBackup();
  const original = IDBObjectStore.prototype.add;
  t.mock.method(IDBObjectStore.prototype, 'add', function (value, key) {
    if (key === 'productsInitialized') throw new Error('Disk full');
    return original.call(this, value, key);
  });
  await assert.rejects(restoreBackup(parseBackup(empty), before));
  assert.equal(await readBackup(), before);
});

test('SQLite restore rolls back all rows if an insert fails', async t => {
  const { sql, diary } = sqlite(t);
  await diary.writeDay(day, [food], [], food);
  const before = await readSqlBackup(sql);
  sql.execAsync("CREATE TRIGGER stop BEFORE INSERT ON diary BEGIN SELECT RAISE(FAIL, 'Disk full'); END");
  await assert.rejects(restoreSqlBackup(sql, parseBackup(exportDiary([])), before), /Disk full/);
  assert.equal(await readSqlBackup(sql), before);
});

test('restore preview counts entries and uses the latest non-empty day', () => {
  const data = parseBackup(exportDiary([]));
  assert.deepEqual(backupSummary(data), { days: 0, entries: 0, lastDay: null, products: 0, favorites: 0 });
  data.days = { '2026-03-30': [], [day]: [food, food], [old]: [food] };
  data.favorites = [23];
  data.products = [food];
  assert.deepEqual(backupSummary(data), { days: 2, entries: 3, lastDay: day, products: 1, favorites: 1 });
});

test('restore warning finds changes even when both summaries have identical counts', () => {
  const current = { days: { [day]: [food, food] }, products: [food], favorites: [23], goals: null };
  const other = { ...food, grams: 100 };
  const incoming = {
    days: { [day]: [food, other] }, products: [other], favorites: [10], goals: { ...demoGoals, kcal: 2150 },
  };
  assert.deepEqual(backupSummary(current), backupSummary(incoming));
  assert.deepEqual(backupChanges(current, incoming), {
    entries: 1, products: 1, favorites: 1, goals: [{ key: 'kcal', before: demoGoals.kcal, after: 2150 }],
  });
  assert.deepEqual(backupChanges(incoming, current).goals, [{ key: 'kcal', before: 2150, after: demoGoals.kcal }]);
  assert.deepEqual(backupChanges(current, current), { entries: 0, products: 0, favorites: 0, goals: [] });
  assert.equal(backupChanges(current, { ...current, days: { [day]: [food] } }).entries, 1);
  assert.equal(backupChanges(current, { ...current, days: { [old]: [food, food] } }).entries, 2);
});

test('both language choices cover all backup messages', () => {
  assert.deepEqual(Object.keys(backupMessages.fi).sort(), Object.keys(backupMessages.en).sort());
});

const tomorrow = '2026-03-30';
const request = { source: old, entries: [food], targets: [day, tomorrow], selected: ['lunch'], today: day };
const customMeals = { extra1: { name: 'Iltapala' }, dinner: { hidden: true } };

for (const [name, open] of [['IndexedDB', () => { browser(); return web; }], ['SQLite', t => sqlite(t).diary]]) {
  test(name + ' saves names, rejects damaged meals and keeps existing settings', async t => {
    const diary = open(t);
    assert.equal(await diary.readMeals(), undefined);
    await diary.writeMeals(customMeals);
    await assert.rejects(diary.writeMeals({ extra1: { name: '' } }));
    assert.deepEqual(await diary.readMeals(), customMeals);
  });

  test(name + ' copies a day and keeps plans out of daily totals until confirmed', async t => {
    const diary = open(t);
    await diary.writeDay(old, [food]);
    const changes = copyDay(request);
    await diary.updateDays(changes);
    assert.deepEqual(await diary.readDays(old, tomorrow), { [day]: [food], [old]: [food] });
    assert.deepEqual(await diary.readPlans(day, tomorrow), { [tomorrow]: [food] });
    await diary.updateDays(undoChanges(changes));
    assert.deepEqual(await diary.readDays(old, tomorrow), { [old]: [food] });
    assert.deepEqual(await diary.readPlans(day, tomorrow), {});
    await diary.updateDays(changes);
    const confirm = logPlan({ date: tomorrow, plan: [food], entries: [], today: tomorrow, selected: ['lunch'] });
    await diary.updateDays(confirm);
    assert.deepEqual(await diary.readDay(tomorrow), [food]);
    assert.deepEqual(await diary.readPlans(day, tomorrow), {});
    await assert.rejects(diary.updateDays(confirm), { name: 'DayChangedError' });
    await diary.updateDays(undoChanges(confirm));
    await diary.updateDays(removePlan(tomorrow, [food]));
    assert.deepEqual(await diary.readPlans(day, tomorrow), {});
    assert.deepEqual(await diary.readDay(day), [food]);
    assert.deepEqual(await diary.readDay(old), [food]);
  });

  test(name + ' refuses to overwrite a changed source, an occupied date or an edited copy', async t => {
    const diary = open(t);
    const changes = copyDay(request);
    const conflict = { name: 'DayChangedError' };
    const edited = { ...food, grams: 123 };
    await diary.writeDay(old, [edited]);
    await assert.rejects(diary.updateDays(changes), conflict);
    await diary.writeDay(old, [food]);
    await diary.writeDay(tomorrow, [edited]);
    await assert.rejects(diary.updateDays(changes), conflict);
    assert.deepEqual(await diary.readDay(day), []);
    assert.deepEqual(await diary.readDay(tomorrow), [edited]);
    await diary.writeDay(tomorrow, []);
    await diary.updateDays(changes);
    await assert.rejects(diary.updateDays(changes), conflict);
    await diary.writeDay(day, [edited]);
    await assert.rejects(diary.updateDays(undoChanges(changes)), conflict);
    assert.deepEqual(await diary.readDay(day), [edited]);
    assert.deepEqual(await diary.readPlans(day, tomorrow), { [tomorrow]: [food] });
    await diary.writeDay(day, []);
    await assert.rejects(diary.updateDays(changes), conflict);
    assert.deepEqual(await diary.readDay(day), []);
  });
}

test('plans and meal names round-trip in version 2, older backups restore without them', async t => {
  browser();
  await web.writeDay(old, [food]);
  const legacy = await readBackup();
  await web.updateDays(copyDay(request));
  await web.writeMeals(customMeals);
  const snapshot = await readBackup();
  assert.equal(JSON.parse(snapshot).version, 2);
  const data = parseBackup(snapshot);
  assert.equal(backupSummary(data).plans, 1);
  const changes = backupChanges(data, parseBackup(legacy));
  assert.equal(changes.plans, 1);
  assert.equal(changes.mealsChanged, true);
  for (const invalid of [{ meals: { extra1: {} } }, { plans: { [day]: [] } }, { plans: { invalid: [food] } },
    { plans: { [day]: [null] } }, { plans: null }]) {
    assert.throws(() => restoreRows({ ...data, ...invalid }));
  }
  const { sql, diary } = sqlite(t);
  await diary.readDay(day);
  await restoreSqlBackup(sql, data, await readSqlBackup(sql));
  assert.deepEqual(await diary.readPlans(day, tomorrow), { [tomorrow]: [food] });
  assert.deepEqual(await diary.readMeals(), customMeals);
  browser();
  await restoreBackup(parseBackup(await readSqlBackup(sql)), await readBackup());
  assert.deepEqual(await web.readPlans(day, tomorrow), { [tomorrow]: [food] });
  assert.deepEqual(await web.readMeals(), customMeals);
  await restoreBackup(parseBackup(legacy), await readBackup());
  assert.deepEqual(await web.readPlans(day, tomorrow), {});
  assert.equal(await web.readMeals(), undefined);
});

test('a failed second destination rolls back the first in SQLite and IndexedDB', async t => {
  const { sql, diary } = sqlite(t);
  await diary.writeDay(old, [food]);
  sql.execAsync("CREATE TRIGGER stop BEFORE INSERT ON diary WHEN NEW.name LIKE 'plan:%' BEGIN SELECT RAISE(FAIL, 'Disk full'); END");
  await assert.rejects(diary.updateDays(copyDay(request)));
  assert.deepEqual(await diary.readDay(day), []);
  browser();
  await web.writeDay(old, [food]);
  const original = IDBObjectStore.prototype.put;
  t.mock.method(IDBObjectStore.prototype, 'put', function (value, key) {
    const put = original.call(this, value, key);
    if (key.startsWith('plan:')) put.onsuccess = () => this.transaction.abort();
    return put;
  });
  await assert.rejects(web.updateDays(copyDay(request)));
  assert.deepEqual(await web.readDay(day), []);
});
