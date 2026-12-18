import test from 'node:test';
import assert from 'node:assert/strict';
import { entryName, foods, searchFoods } from '../src/foodSearch.js';
import { preparationChoices } from '../src/preparations.js';
import current from '../src/fineli21.json' with { type: 'json' };

test('all linked preparations have a current Fineli row, with both names if renamed', () => {
  for (const [id, row] of Object.entries(current)) {
    assert.ok(foods.has(Number(id)), id);
    assert.ok(row.length === 4 || row.length === 6);
    assert.ok(row.slice(0, 4).every(n => Number.isFinite(n) && n >= 0));
    if (row.length === 6) assert.ok(row[4].trim() && row[5].trim());
  }
  for (const food of foods.values()) {
    if (preparationChoices(food.id)) assert.equal(food.version, '21.2', food.fi);
  }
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
