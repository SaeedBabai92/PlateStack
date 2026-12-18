import test from 'node:test';
import assert from 'node:assert/strict';
import { barcodeErrorKey, labelDifference, macrosTooHigh } from '../src/foodChecks.js';
import { nutritionTotal } from '../src/nutrition.js';

const label = {
  name: 'Test food', grams: 150,
  per100g: { kcal: 120, protein: 91, carbs: 10, fat: 0 },
};

test('a large energy difference asks for review without changing the label', () => {
  assert.equal(macrosTooHigh(label), false);
  assert.equal(labelDifference(label), 404);
  assert.equal(nutritionTotal([label]).kcal, 180);
  const drink = { ...label, basis: 'ml', per100g: { kcal: 80, protein: 0, carbs: 0, fat: 0 } };
  assert.equal(labelDifference(drink), 0);
});

test('small and borderline differences do not trigger a warning', () => {
  const check = (kcal, protein) => labelDifference({ per100g: { kcal, protein, carbs: 0, fat: 0 } });
  assert.equal(check(0, 0), null);
  assert.equal(check(8, 7), null); // Difference of exactly 20 kcal.
  assert.equal(check(200, 60), null); // Difference of exactly 20 percent.
  assert.equal(check(200, 61), 244);
  assert.equal(check(200, 39), 156);
});

test('review only new or edited labels, never Fineli foods or recipes', () => {
  assert.equal(labelDifference({ ...label, fineliId: 8513 }), null);
  assert.equal(labelDifference({ ...label, recipe: {} }), null);
  assert.equal(labelDifference({ ...label, grams: 300 }, label), null);
  assert.equal(labelDifference({ ...label, basis: 'ml' }, label), 404);
  assert.equal(labelDifference({ ...label, per100g: { ...label.per100g, kcal: 121 } }, label), 404);
});

test('distinguish a wrong EAN check digit from a malformed or optional code', () => {
  for (const code of ['', undefined, '96385074', '6410405290175']) {
    assert.equal(barcodeErrorKey(code), null);
  }
  for (const code of ['96385075', '6410405290176']) {
    assert.equal(barcodeErrorKey(code), 'barcodeChecksum');
  }
  assert.equal(barcodeErrorKey('9638507x'), 'barcodeError');
  assert.equal(barcodeErrorKey('12345'), 'barcodeError');
});
