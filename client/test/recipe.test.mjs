import assert from 'node:assert/strict';
import test from 'node:test';
import { parseEntry, recipeValues, validateDay } from '../src/diary.js';
import { nutritionTotal } from '../src/nutrition.js';

const meal = { name: 'Porridge', preparation: 'cooked', meal: 'breakfast' };
const recipe = {
  yieldGrams: 1200,
  ingredients: [
    { ...meal, name: 'Oats', grams: 200, per100g: { kcal: 360, protein: 12, carbs: 60, fat: 8 } },
    { ...meal, name: 'Milk', basis: 'ml', grams: 1000, per100g: { kcal: 48, protein: 3, carbs: 5, fat: 2 } },
  ],
};

test('a quarter of the finished food contains a quarter of its energy', () => {
  const values = recipeValues(recipe);
  const entry = parseEntry({ ...meal, recipe, grams: '300', ...values });
  assert.equal(nutritionTotal([entry]).kcal, 300);
  assert.deepEqual(entry.recipe, recipe);
  assert.equal(recipeValues({ ...recipe, yieldGrams: 1000 }).kcal, 120);
  assert.equal(entry.per100g.kcal, 100);
});

test('reject invalid yields, nested recipes and conflicting totals', () => {
  for (const yieldGrams of [0, -4, 10, '200', 1.234, NaN]) {
    assert.throws(() => recipeValues({ ...recipe, yieldGrams }));
  }
  assert.throws(() => recipeValues({ ...recipe, ingredients: [] }));
  const entry = { ...meal, recipe, grams: 100, per100g: recipeValues(recipe) };
  assert.throws(() => recipeValues({ ...recipe, ingredients: [entry] }));
  assert.throws(() => validateDay([{ ...entry, basis: 'ml' }]));
  assert.throws(() => validateDay([{ ...entry, per100g: { ...entry.per100g, kcal: 0 } }]));
});
