import test from 'node:test';
import assert from 'node:assert/strict';
import { entryName, favoriteFood, foods, searchFoods } from '../src/foodSearch.js';
import { preparationChoices } from '../src/preparations.js';
import base from '../scripts/fineli20.json' with { type: 'json' };
import { measuresFor } from '../src/servings.js';

test('current search and retired favorites keep every Fineli ID separate', () => {
  const oldIds = new Set(base.map(row => row[0]));
  assert.equal(foods.size, 3994);
  assert.equal([...foods.keys()].filter(id => !oldIds.has(id)).length, 107);
  const retired = base.filter(([id]) => !foods.has(id));
  assert.equal(retired.length, 345);
  for (const [id, fi, en, state, kcal, protein, carbs, fat] of retired) {
    const saved = favoriteFood(id);
    assert.equal(saved.version, '20');
    assert.deepEqual([saved.fi, saved.en, saved.preparation], [fi, en, state]);
    assert.deepEqual(saved.per100g, { kcal, protein, carbs, fat });
    assert.equal(preparationChoices(id), undefined);
  }
  assert.equal(favoriteFood(60238), foods.get(60238));
  assert.ok(!searchFoods('tofu').some(food => food.id === 35619));
  assert.equal(favoriteFood(999999), undefined);
});

test('current values use Fineli kcal and grams per 100 g, including drinks below 1 kcal', () => {
  for (const food of foods.values()) assert.equal(food.version, '21.2');
  assert.equal(foods.get(812).per100g.kcal, 83);
  assert.equal(foods.get(901).per100g.kcal, 0.24);
  assert.equal(foods.get(35198).per100g.kcal, 0.96);
  assert.equal(foods.get(60234).en, 'Reindeer sirloin');
  assert.equal(foods.get(60222).fi.endsWith('kikherneitä'), true);
  assert.deepEqual(foods.get(7549).per100g, { kcal: 144, protein: 30.3, carbs: 0, fat: 1.7 });
  assert.deepEqual(foods.get(30795).per100g, { kcal: 139, protein: 28.9, carbs: 0, fat: 1.7 });
  assert.deepEqual(foods.get(153).per100g, { kcal: 385, protein: 14.7, carbs: 60, fat: 6.8 });
});

test('older entries keep their real labels, even if a newer recipe uses a different percentage', () => {
  const name = 'Jauheliha, naudan, rasvaa 17 %';
  const saved = { fineliId: 11562, name, per100g: { kcal: 220, protein: 18, carbs: 0, fat: 17 } };
  assert.equal(entryName(saved, 'fi'), name);
  assert.equal(entryName(saved, 'en'), name);
  const updated = foods.get(11562);
  assert.match(updated.fi, /18 %/);
  assert.equal(entryName({ ...saved, per100g: updated.per100g }, 'en'), updated.en);
  assert.deepEqual(searchFoods('naudan jauheliha 17%'), []);
});

test('new IDs and changed product descriptions do not inherit an unrelated weight', () => {
  for (const id of [28958, 60238]) {
    assert.deepEqual(measuresFor(id), { piece: [], portion: [] });
  }
  for (const id of [31525, 31622, 31646]) {
    assert.ok(!measuresFor(id).piece.some(choice => choice.label === 'packSize'));
  }
});
