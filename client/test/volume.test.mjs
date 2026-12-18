import test from 'node:test';
import assert from 'node:assert/strict';
import { parseEntry, validateDay } from '../src/diary.js';
import { foodAmount, searchPortion, servingLabel } from '../src/servings.js';

const label = {
  name: 'Test drink', meal: 'breakfast', preparation: 'asIs', basis: 'ml',
  grams: '250', kcal: 40, protein: 3, fat: 0, carbs: 7, barcode: '96385074',
};

test('a volume stays in millilitres from search to saved display', () => {
  const drink = parseEntry(label);
  assert.equal(drink.barcode, label.barcode);
  assert.equal(servingLabel(validateDay([drink])[0], {}, 'fi'), '250 ml');
  const portion = searchPortion(drink, { unit: 'dl', quantity: 2.5 });
  assert.equal(portion.total.kcal, 100);
  assert.equal(servingLabel(portion, {}, 'en'), '250 ml');
  assert.equal(foodAmount(drink, { unit: 'ml', quantity: 70 }).grams, 70);
  assert.equal(searchPortion(drink, { grams: 100 }), null);
  assert.equal(searchPortion(drink, { unit: 'piece', quantity: 1 }), null);
});

test('reject invalid EAN, grams-only conversions and invalid stored units', () => {
  const drink = parseEntry(label);
  assert.equal(parseEntry({ ...label, barcode: '96385075' }), null);
  assert.equal(parseEntry({ ...label, fineliId: 858 }), null);
  assert.equal(parseEntry({ ...label, serving: { unit: 'piece', quantity: 1, unitGrams: 250 } }), null);
  assert.throws(() => validateDay([{ ...drink, basis: 'cup' }]));
  assert.throws(() => validateDay([{ ...drink, barcode: '123' }]));
});
