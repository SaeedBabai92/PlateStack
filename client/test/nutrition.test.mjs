import assert from 'node:assert/strict';
import test from 'node:test';
import { nutritionTotal } from '../src/nutrition.js';

// Synthetic test values per 100 g.
const raw = { kcal: 110, protein: 22.4, carbs: 0, fat: 2 };
const cooked = { kcal: 144, protein: 30.3, carbs: 0, fat: 1.7 };

test('a 150 g portion uses 1.5 times the energy and macros per 100 g', () => {
  const per100g = { kcal: 120, protein: 20, carbs: 3, fat: 3 };
  assert.deepEqual(nutritionTotal([{ grams: 150, per100g }]),
    { kcal: 180, protein: 30, carbs: 4.5, fat: 4.5 });
});

test('the same weight uses the selected raw or cooked values', () => {
  assert.deepEqual(nutritionTotal([{ grams: 200, per100g: raw }]),
    { kcal: 220, protein: 44.8, carbs: 0, fat: 4 });
  assert.deepEqual(nutritionTotal([{ grams: 200, per100g: cooked }]),
    { kcal: 288, protein: 60.6, carbs: 0, fat: 3.4 });
});

test('a meal adds different foods and accepts both decimal separators', () => {
  const side = { kcal: 120, protein: 3, carbs: 24.5, fat: 1 };
  for (const grams of [' 150,5 ', '150.5', 150.5]) {
    assert.deepEqual(nutritionTotal([{ grams, per100g: cooked }, { grams: 50, per100g: side }]),
      { kcal: 276.72, protein: 47.1015, carbs: 12.25, fat: 3.0585 });
  }
});

test('splitting a portion does not introduce rounding errors', () => {
  const portions = Array.from({ length: 10 }, () => ({ grams: 10, per100g: cooked }));
  assert.deepEqual(nutritionTotal(portions), cooked);
});

test('an empty meal has no energy or macros', () => {
  assert.deepEqual(nutritionTotal([]), { kcal: 0, protein: 0, carbs: 0, fat: 0 });
});

test('an invalid weight cannot silently change the total', () => {
  for (const grams of ['', ' ', '12g', '1,2.3', 0, -5, NaN, Infinity, null, true]) {
    assert.throws(() => nutritionTotal([{ grams, per100g: raw }]), RangeError);
  }
});

test('a missing or invalid nutrient is not treated as zero', () => {
  assert.throws(() => nutritionTotal([{ grams: 100 }]), RangeError);
  for (const carbs of [undefined, null, -1, NaN, Infinity, '0']) {
    const per100g = { ...raw, carbs };
    assert.throws(() => nutritionTotal([{ grams: 100, per100g }]), RangeError);
  }
});

test('a macro cannot exceed 100 g per 100 g, but a portion can contain more', () => {
  const oil = { kcal: 900, protein: 0, carbs: 0, fat: 100 };
  assert.equal(nutritionTotal([{ grams: 150, per100g: oil }]).fat, 150);
  for (const name of ['protein', 'carbs', 'fat']) {
    const invalid = { ...raw, [name]: 100.01 };
    const portions = [{ grams: 150, per100g: cooked }, { grams: 10, per100g: invalid }];
    assert.throws(() => nutritionTotal(portions), RangeError);
  }
});

test('hundredths are preserved and extra decimals are rejected', () => {
  const per100g = { ...raw, fat: 0.01 };
  assert.equal(nutritionTotal([{ grams: '0,01', per100g }]).fat, 0.000001);
  assert.throws(() => nutritionTotal([{ grams: '1,001', per100g }]), RangeError);
  assert.throws(() => nutritionTotal([{ grams: 1.001, per100g }]), RangeError);
  assert.throws(() => nutritionTotal([{ grams: 100, per100g: { ...raw, fat: 0.001 } }]), RangeError);
});

test('the total must stay within safe integer precision across all portions', () => {
  const large = { grams: 5e9, per100g: raw };
  assert.equal(nutritionTotal([large]).kcal, 5.5e9);
  assert.throws(() => nutritionTotal([large, large]), RangeError);
  assert.throws(() => nutritionTotal([{ grams: 1e10, per100g: raw }]), RangeError);
});
