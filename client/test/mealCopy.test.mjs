import test from 'node:test';
import assert from 'node:assert/strict';
import 'fake-indexeddb/auto';
import { mealRows, copyPreview } from '../src/mealCopy.js';
import { shiftDay } from '../src/diary.js';
import { readDay, writeDay } from '../src/storage/diary.web.js';
import { copyMessages } from '../src/i18n/copyMessages.js';

const eggs = {
  meal: 'breakfast', name: 'Kananmuna', fineliId: 858, preparation: 'raw', grams: 275,
  serving: { unit: 'piece', quantity: 5, unitGrams: 55 },
  per100g: { kcal: 134.17, protein: 12.61, carbs: 0.3, fat: 9.24 },
};
const oats = {
  meal: 'breakfast', name: 'Kaurahiutale', fineliId: 153, preparation: 'raw', grams: 60,
  per100g: { kcal: 382.15, protein: 13.6, carbs: 59.99, fat: 7.24 },
};
const snack = { ...oats, meal: 'snack' };

test('one copy appends only the chosen meal and keeps all previous entries', () => {
  const rows = mealRows([eggs, oats, snack], 'breakfast', 'fi');
  const result = copyPreview([snack], rows);
  assert.deepEqual(result.next, [snack, eggs, oats]);
  assert.equal(result.duplicate, false);
  assert.equal(result.addedKcal.toFixed(1), '598.3');
  assert.equal(result.dayKcal.toFixed(1), '827.5');
  assert.equal(copyMessages.fi.add(result.count), 'Lisää 2 ruokaa');
  assert.equal(copyMessages.en.add(1), 'Add 1 food');
  assert.deepEqual(mealRows([snack], 'breakfast', 'fi'), []);
});

test('quantity changes use the saved unit weight, even for custom sizes', () => {
  const custom = { ...eggs, grams: 101, serving: { unit: 'piece', quantity: 2, unitGrams: 50.5 } };
  const rows = mealRows([custom, oats], 'breakfast', 'fi');
  rows[0].amount = '1,5';
  rows[1].selected = false;
  const { next } = copyPreview([], rows);
  assert.equal(next.length, 1);
  assert.equal(next[0].grams, 75.75);
  assert.equal(next[0].serving.quantity, 1.5);
  assert.equal(custom.serving.quantity, 2);
  assert.equal(custom.grams, 101);
  assert.equal(mealRows(next, 'breakfast', 'fi')[0].amount, '1,5');
  assert.equal(mealRows(next, 'breakfast', 'en')[0].amount, '1.5');
});

test('rejects invalid quantities, damaged records and an empty selection', () => {
  const rows = mealRows([eggs, oats], 'breakfast', 'fi');
  for (const bad of ['', '0', '-1', '1.123', '1e3']) {
    rows[0].amount = bad;
    assert.equal(copyPreview([], rows), null);
  }
  rows[0].selected = false;
  assert.deepEqual(copyPreview([], rows).next, [oats]);
  rows[1].selected = false;
  assert.equal(copyPreview([], rows), null);
  assert.throws(() => mealRows([{ ...eggs, grams: 1 }], 'breakfast', 'en'));
});

test('duplicate detection uses Fineli IDs across languages and distinguishes liquids from weights', () => {
  const rows = mealRows([eggs], 'breakfast', 'en');
  assert.equal(copyPreview([{ ...eggs, name: 'Egg' }], rows).duplicate, true);
  rows[0].amount = '3';
  assert.equal(copyPreview([eggs], rows).duplicate, false);
  const milk = {
    name: 'Milk', preparation: 'asIs', meal: 'breakfast', grams: 100, basis: 'ml',
    per100g: { kcal: 42, protein: 3.4, carbs: 5, fat: 1 },
  };
  const drink = mealRows([milk], 'breakfast', 'en');
  assert.equal(copyPreview([{ ...milk, name: 'milk' }], drink).duplicate, true);
  assert.equal(copyPreview([{ ...milk, basis: 'g' }], drink).duplicate, false);
  drink[0].amount = '150';
  assert.equal(copyPreview([], drink).next[0].basis, 'ml');
  assert.equal(copyPreview([], drink).addedKcal, 63);
});

test('a concurrent edit prevents the entire copy from replacing the target day', async () => {
  const day = '2027-01-01';
  const previous = shiftDay(day, -1);
  await writeDay(previous, [eggs, oats]);
  const current = await readDay(day);
  const rows = mealRows(await readDay(previous), 'breakfast', 'fi');
  const copy = copyPreview(current, rows);
  await writeDay(day, [snack]);
  await assert.rejects(writeDay(day, copy.next, current), { name: 'DayChangedError' });
  assert.deepEqual(await readDay(day), [snack]);
  assert.deepEqual(await readDay(previous), [eggs, oats]);
});

test('old invalid labels cannot be copied, and two packages with the same name stay distinct', () => {
  const original = {
    name: 'Bar', meal: 'breakfast', preparation: 'asIs', grams: 40,
    per100g: { kcal: 400, protein: 80, carbs: 60, fat: 20 },
  };
  assert.equal(copyPreview([], mealRows([original], 'breakfast', 'en')), null);
  const corrected = { ...original, barcode: '4006381333931', per100g: { ...original.per100g, protein: 8 } };
  const other = { ...corrected, barcode: '5901234123457' };
  const preview = copyPreview([other], mealRows([corrected], 'breakfast', 'en'));
  assert.equal(preview.duplicate, false);
  assert.deepEqual(preview.next, [other, corrected]);
});
