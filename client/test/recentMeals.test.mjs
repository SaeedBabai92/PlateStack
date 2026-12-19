import assert from 'node:assert/strict';
import test from 'node:test';
import { diaryFoods } from '../src/foodSearch.js';
import { updatedRecipe } from '../src/products.js';

const milk = {
  name: 'Maito', meal: 'breakfast', preparation: 'asIs', basis: 'ml', grams: 200,
  per100g: { kcal: 46, protein: 3.5, carbs: 4.8, fat: 1.5 },
};

test('recent foods start with the latest portion at this meal and keep the latest product label separate', () => {
  const updated = { ...milk, meal: 'lunch', grams: 350, per100g: { ...milk.per100g, kcal: 48 } };
  const tea = { ...milk, name: 'Tee', meal: 'snack' };
  const days = {
    '2026-12-19': [updated, tea],
    '2026-12-18': [{ ...milk, grams: 150 }, milk],
  };
  const before = structuredClone(days);
  const { recent, products } = diaryFoods(days, 'breakfast');
  assert.deepEqual(recent, [milk, tea]);
  assert.deepEqual(products, diaryFoods(days).products);
  assert.deepEqual(products[1].per100g, updated.per100g);
  assert.deepEqual(diaryFoods(days, 'lunch').recent, [updated, tea]);
  assert.deepEqual(diaryFoods(days, 'dinner').recent, [tea, updated]);
  assert.deepEqual(days, before);
});

test('a custom meal keeps its piece count even when the same Fineli food was logged in grams later', () => {
  const egg = {
    name: 'Kananmuna', fineliId: 8513, preparation: 'cooked', meal: 'extra1', grams: 110,
    serving: { unit: 'piece', quantity: 2, unitGrams: 55 },
    per100g: { kcal: 134.17, protein: 12.61, carbs: 0.3, fat: 9.24 },
  };
  const lunch = { ...egg, meal: 'lunch', name: 'Egg', grams: 100, serving: undefined };
  const days = { '2026-12-18': [egg, milk, lunch] };
  assert.deepEqual(diaryFoods(days, 'extra1').recent, [egg, milk]);
  assert.deepEqual(diaryFoods(days).recent, [lunch, milk]);
});

test('five recent foods remain accessible even when all five meal suggestions are older', () => {
  const earlier = Array.from({ length: 6 }, (_, i) => ({ ...milk, name: 'Aamu ' + i }));
  const later = Array.from({ length: 6 }, (_, i) => ({ ...milk, name: 'Ilta ' + i, meal: 'dinner' }));
  const days = { '2026-12-17': earlier, '2026-12-19': later };
  const latest = later.slice(-5).reverse();
  assert.deepEqual(diaryFoods(days).recent, latest);
  assert.deepEqual(diaryFoods(days, 'breakfast').recent, [...earlier.slice(-5).reverse(), ...latest]);
  // The oldest breakfast food reappears at dinner with a different portion.
  const dinner = { ...earlier[0], meal: 'dinner', grams: 400 };
  const next = { ...days, '2026-12-20': [dinner] };
  assert.deepEqual(diaryFoods(next, 'breakfast').recent, [...earlier.slice().reverse(), ...latest.slice(0, 4)]);
  assert.deepEqual(diaryFoods({}, 'breakfast').recent, []);
});

test('meal suggestions keep the previous recipe and can preview the updated recipe at that portion', () => {
  const porridge = {
    name: 'Puuro', meal: 'breakfast', preparation: 'cooked', grams: 150,
    per100g: milk.per100g, recipe: { yieldGrams: 200, ingredients: [milk] },
  };
  const newer = { ...porridge, meal: 'dinner', grams: 300, recipe: { ...porridge.recipe, yieldGrams: 400 },
    per100g: { kcal: 23, protein: 1.75, carbs: 2.4, fat: 0.75 } };
  const { recent, products } = diaryFoods({ '2026-12-18': [porridge, newer] }, 'breakfast');
  assert.deepEqual(recent, [porridge]);
  assert.deepEqual(updatedRecipe(recent[0], products), { ...porridge, recipe: newer.recipe, per100g: newer.per100g });
});
