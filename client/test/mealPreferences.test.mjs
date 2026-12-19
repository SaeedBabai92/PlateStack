import assert from 'node:assert/strict';
import test from 'node:test';
import { IDBFactory } from 'fake-indexeddb';
import { defaultMeals, extraMeals, parseEntry, validateDay } from '../src/diary.js';
import { diaryMeals, normalizeMeals, validateMeals, withMealNames } from '../src/mealPreferences.js';
import { messages } from '../src/i18n/messages.js';
import { exportDiary, parseBackup, restoreRows } from '../src/backup.js';
import { readMeals, writeMeals } from '../src/storage/diary.web.js';

const settings = {
  breakfast: { name: 'Brunssi' },
  lunch: { hidden: true },
  extra1: { name: 'Iltapala' },
};

test('meal names follow the language until the user renames them', () => {
  const fi = withMealNames(messages.fi, settings, 'fi');
  const en = withMealNames(messages.en, settings, 'en');
  assert.equal(fi.breakfast, 'Brunssi');
  assert.equal(en.breakfast, 'Brunssi');
  assert.equal(fi.dinner, 'Päivällinen');
  assert.equal(en.dinner, 'Dinner');
  assert.equal(fi.extra1, 'Iltapala');
  assert.deepEqual(fi.visibleMeals, ['breakfast', 'dinner', 'snack', 'extra1']);
  assert.deepEqual(withMealNames(messages.fi, undefined, 'fi').visibleMeals, defaultMeals);
  assert.equal(messages.fi.breakfast, 'Aamupala');
});

test('hidden and unconfigured meals still show saved entries with their original keys', () => {
  const t = withMealNames(messages.fi, settings, 'fi');
  assert.deepEqual(diaryMeals(t.visibleMeals, [{ meal: 'lunch' }, { meal: 'extra5' }]),
    [...defaultMeals, 'extra1', 'extra5']);
  assert.equal(t.extra5, 'Oma ateria 5');
  assert.deepEqual(diaryMeals(t.visibleMeals, []), t.visibleMeals);
});

test('invalid preferences cannot overwrite the diary or hide every meal', () => {
  const allHidden = Object.fromEntries(defaultMeals.map(key => [key, { hidden: true }]));
  const invalid = [
    null, [], 'invalid', { other: {} }, { lunch: null }, { extra1: {} },
    { extra9: { name: 'X' } }, { breakfast: { hidden: 1 } }, { dinner: { x: 2 } },
    { lunch: { name: 'Snack' } }, { extra1: { name: 'aamupala' } }, allHidden,
    { extra1: { name: '  ' } }, { snack: { name: 'A\nB' } }, { extra1: { name: 'X'.repeat(33) } },
  ];
  for (const bad of invalid) {
    assert.throws(() => validateMeals(bad), RangeError);
    assert.deepEqual(normalizeMeals(bad), {});
  }
  assert.deepEqual(validateMeals(settings), settings);
  assert.deepEqual(validateMeals({ ...allHidden, extra1: settings.extra1 }).extra1, settings.extra1);
});

test('all custom meals survive normal entry validation and backup round trips', () => {
  const form = { name: 'Test', preparation: 'raw', grams: 85, kcal: 75, protein: 4, carbs: 10, fat: 2 };
  const entries = extraMeals.map(meal => parseEntry({ ...form, meal }));
  assert.deepEqual(validateDay(entries).map(entry => entry.meal), extraMeals);
  assert.equal(parseEntry({ ...form, meal: 'extra0' }), null);
  const meals = Object.fromEntries(extraMeals.map(key => [key, { name: 'Ateria ' + key }]));
  const backup = exportDiary([['meals', meals], ['day:2026-03-29', entries]]);
  const rows = new Map(restoreRows(parseBackup(backup)));
  assert.deepEqual(rows.get('meals'), meals);
  assert.deepEqual(rows.get('day:2026-03-29'), entries);
});

test('a stale browser tab cannot rename another tab’s new custom meal', async () => {
  globalThis.indexedDB = new IDBFactory();
  const first = { extra1: { name: 'Iltapala' } };
  const second = { extra1: { name: 'Brunssi' } };
  await writeMeals(first, {});
  await assert.rejects(() => writeMeals(second, {}), { name: 'MealsChangedError' });
  assert.deepEqual(await readMeals(), first);
  await writeMeals(second, await readMeals());
  assert.deepEqual(await readMeals(), second);
  await assert.rejects(() => writeMeals({}, first), { name: 'MealsChangedError' });
  assert.deepEqual(await readMeals(), second);
});
