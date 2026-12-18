import test from 'node:test';
import assert from 'node:assert/strict';
import { nutritionTotal } from '../src/nutrition.js';
import { validateDay } from '../src/diary.js';
import { formMessages } from '../src/i18n/formMessages.js';
import { macrosTooHigh, goalDifference, remainingAfter, productToRemember } from '../src/foodChecks.js';

const label = {
  name: 'Bar', meal: 'breakfast', preparation: 'asIs', grams: 40,
  per100g: { kcal: 400, protein: 20, carbs: 50, fat: 10 },
};
const goals = { kcal: 2000, protein: 180, carbs: 250, fat: 67 };

test('block impossible macro sums in manual input without locking old diary records', () => {
  const high = { ...label, per100g: { kcal: 400, protein: 80, carbs: 60, fat: 20 } };
  assert.equal(macrosTooHigh(high), true);
  assert.deepEqual(validateDay([high]), [high]);
  // Each of the three declared values may have been rounded to whole grams.
  assert.equal(macrosTooHigh({ ...label, per100g: { protein: 20, carbs: 70, fat: 11.5 } }), false);
  assert.equal(macrosTooHigh({ ...label, per100g: { protein: 20, carbs: 70, fat: 11.51 } }), true);
  assert.equal(macrosTooHigh({ ...high, basis: 'ml' }), false);
  assert.equal(macrosTooHigh({ ...high, fineliId: 8513 }), false);
});

test('goals give an estimate when energy differs materially and preserve the original values', () => {
  assert.equal(goalDifference(goals), 2323);
  assert.equal(goalDifference({ ...goals, protein: 100 }), null);
  assert.equal(goalDifference({ ...goals, kcal: 2900 }), 2323);
  assert.equal(goals.kcal, 2000);
});

test('remaining preview counts a new item once and replaces an edited item', () => {
  const items = [label, { ...label, grams: 50 }];
  const item = { ...label, grams: 100 };
  assert.equal(remainingAfter(goals, items, item).kcal, 1240);
  assert.deepEqual(remainingAfter(goals, items, item, 0), { kcal: 1400, protein: 150, carbs: 175, fat: 52 });
  assert.equal(remainingAfter(goals, [], { ...label, grams: 600 }).kcal, -400);
  assert.equal(nutritionTotal(items).kcal, 360);
});

test('excessive totals do not crash the form while a number is being entered', () => {
  const huge = { ...label, grams: 2000000000 };
  assert.equal(remainingAfter(goals, [huge], huge), null);
});

test('only an explicitly created or revised product should change the local library', () => {
  assert.equal(productToRemember(label), label);
  assert.equal(productToRemember({ ...label, grams: 500, meal: 'dinner' }, label), undefined);
  for (const change of [{ basis: 'ml' }, { barcode: '96385074' }, { preparation: 'raw' },
    { name: 'Bar 2' }, { per100g: { ...label.per100g, carbs: 20 } }]) {
    const updated = { ...label, ...change };
    assert.equal(productToRemember(updated, label), updated);
  }
  assert.equal(productToRemember({ ...label, fineliId: 858 }), undefined);
  assert.equal(productToRemember({ ...label, recipe: {} }), undefined);
});

test('both form languages have matching helper labels', () => {
  assert.deepEqual(Object.keys(formMessages.fi).sort(), Object.keys(formMessages.en).sort());
});
