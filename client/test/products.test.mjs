import assert from 'node:assert/strict';
import test from 'node:test';
import { DatabaseSync } from 'node:sqlite';
import { IDBFactory, IDBKeyRange, IDBObjectStore } from 'fake-indexeddb';
import * as web from '../src/storage/diary.web.js';
import { createSqlDiary } from '../src/storage/diarySql.js';
import { updatedRecipe } from '../src/products.js';
import { nutritionTotal } from '../src/nutrition.js';

const oldDay = '2025-01-05';
const today = '2026-12-18';
const food = {
  name: 'Äidin välipala', meal: 'snack', preparation: 'asIs', grams: 100,
  per100g: { kcal: 126, protein: 10, carbs: 8, fat: 6 },
};
const newer = { ...food, name: 'ÄIDIN VÄLIPALA', per100g: { ...food.per100g, kcal: 128 } };
const fineli = { ...food, name: 'Kaurahiutale', fineliId: 153 };

function browser(t) {
  globalThis.indexedDB = new IDBFactory();
  globalThis.IDBKeyRange = IDBKeyRange;
  return {
    store: web,
    seedDay: (day, rows) => web.transaction('readwrite', store => store.put(rows, 'day:' + day)),
    failProductWrite() {
      const put = IDBObjectStore.prototype.put;
      t.mock.method(IDBObjectStore.prototype, 'put', function (value, key) {
        if (key.startsWith('product:')) this.transaction.abort();
        else return put.call(this, value, key);
      });
    },
  };
}

function sqlite(t) {
  const db = new DatabaseSync(':memory:');
  t.after(() => db.close());
  const store = createSqlDiary(() => ({
    execAsync: sql => db.exec(sql),
    getFirstAsync: (sql, ...args) => db.prepare(sql).get(...args),
    getAllAsync: (sql, ...args) => db.prepare(sql).all(...args),
    runAsync: (sql, ...args) => db.prepare(sql).run(...args),
  }));
  return {
    store,
    async seedDay(day, rows) {
      await store.readDay(day);
      db.prepare('INSERT INTO diary (name, value) VALUES (?, ?)').run('day:' + day, JSON.stringify(rows));
    },
    failProductWrite() {
      db.exec(`CREATE TRIGGER reject_product BEFORE INSERT ON diary WHEN NEW.name LIKE 'product:%'
        BEGIN SELECT RAISE(ABORT, 'no room for product'); END`);
    },
  };
}

for (const [platform, open] of [['IndexedDB', browser], ['SQLite', sqlite]]) {
  test(`${platform} offers both recipe versions at the recorded portion and leaves history untouched`, async t => {
    const { store } = open(t);
    const previous = { ...food, grams: 150, recipe: { yieldGrams: 100, ingredients: [food] } };
    const updated = { ...previous, meal: 'lunch', grams: 100, recipe: { yieldGrams: 200, ingredients: [food] },
      per100g: { kcal: 63, protein: 5, carbs: 4, fat: 3 } };
    await store.writeDay(oldDay, [previous], [], previous);
    assert.equal(updatedRecipe(previous, await store.readProducts()), undefined);
    assert.equal(updatedRecipe(previous, [food, { ...updated, name: 'Toinen resepti' }]), undefined);
    await store.writeProduct(updated);
    const choice = updatedRecipe(previous, await store.readProducts());
    assert.equal(choice.grams, 150);
    assert.equal(choice.meal, 'snack');
    assert.equal(nutritionTotal([choice]).kcal, 94.5);
    assert.equal(nutritionTotal(await store.readDay(oldDay)).kcal, 189);
    await store.writeDay(today, [choice], []);
    assert.deepEqual(await store.readProducts(), [updated]);
  });

  test(`${platform} remembers a manual food even after deleting its only meal`, async t => {
    const { store } = open(t);
    await store.writeDay(today, [food], [], food);
    await store.writeDay(today, [], [food]);
    assert.deepEqual(await store.readProducts(), [food]);
    assert.deepEqual(await store.readDay(today), []);
  });

  test(`${platform} upgrades old meals before deletion and prefers the most recent label`, async t => {
    const { store, seedDay } = open(t);
    await seedDay(today, [newer]);
    const raw = { ...food, preparation: 'raw' };
    await seedDay(oldDay, [food, raw, fineli]);
    await store.writeDay(today, [], [newer]);
    assert.deepEqual(await store.readProducts(), [newer, raw]);
    assert.deepEqual(await store.readDay(oldDay), [food, raw, fineli]);
  });

  test(`${platform} label updates leave past meals intact and repeats keep the new label`, async t => {
    const { store } = open(t);
    await store.writeDay(oldDay, [food], [], food);
    await store.writeDay(today, [newer], [], newer);
    await store.writeDay(today, [newer, food], [newer]);
    assert.deepEqual(await store.readProducts(), [newer]);
    assert.deepEqual(await store.readDay(oldDay), [food]);
    await assert.rejects(store.writeProduct(fineli));
  });

  test(`${platform} stores recipes, package codes and drinks independently of a meal`, async t => {
    const { store } = open(t);
    const drink = { ...food, basis: 'ml' };
    const recipe = { ...food, recipe: { yieldGrams: 100, ingredients: [food] } };
    const packageFood = { ...food, barcode: '4006381333931' };
    const renamed = { ...packageFood, name: 'Korjattu nimi' };
    for (const product of [food, drink, recipe, packageFood, renamed]) await store.writeProduct(product);
    assert.deepEqual(await store.readProducts(), [renamed, food, drink, recipe]);
    assert.deepEqual(await store.readDay(today), []);
  });

  test(`${platform} a failed label write rolls back the meal too`, async t => {
    const { store, failProductWrite } = open(t);
    await store.writeDay(today, [food], [], food);
    failProductWrite();
    await assert.rejects(store.writeDay(today, [newer], [food], newer));
    assert.deepEqual(await store.readDay(today), [food]);
    assert.deepEqual(await store.readProducts(), [food]);
  });
}

test('a recipe update outside the safe range for the old amount cannot break the diary preview', () => {
  const previous = { ...food, grams: 2e9, recipe: { yieldGrams: 100, ingredients: [food] } };
  const concentrated = { ...food, per100g: { kcal: 504, protein: 40, carbs: 32, fat: 24 },
    recipe: { yieldGrams: 25, ingredients: [food] } };
  assert.equal(updatedRecipe(previous, [concentrated]), undefined);
});

test('a stale browser tab cannot change the saved label either', async t => {
  const { store } = browser(t);
  await store.writeDay(today, [food], [], food);
  await assert.rejects(store.writeDay(today, [newer], [], newer), { name: 'DayChangedError' });
  assert.deepEqual(await store.readProducts(), [food]);
});
