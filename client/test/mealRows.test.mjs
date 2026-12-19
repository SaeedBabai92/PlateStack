import assert from 'node:assert/strict';
import test from 'node:test';
import { foods } from '../src/foodSearch.js';
import { messages } from '../src/i18n/messages.js';
import { mealRow, isEditSwipe } from '../src/mealRows.js';
import { preparationChoices } from '../src/preparations.js';

function entry(id) {
  const food = foods.get(id);
  return { fineliId: id, name: food.fi, preparation: food.preparation, per100g: food.per100g };
}

test('short names keep ingredient, preparation and fat percentage distinct', () => {
  const chicken = entry(60157);
  assert.deepEqual(mealRow(chicken, messages.fi, 'fi'),
    { name: 'Kanan rintafilee', preparation: messages.fi.friedNoFatUnsalted });
  assert.equal(chicken.name, foods.get(60157).fi);
  assert.equal(mealRow(entry(60158), messages.fi, 'fi').name, 'Broileri, rintaleike, nahkoineen');
  assert.equal(mealRow(entry(60239), messages.fi, 'fi').name, 'Naudan jauheliha 10 %');
  assert.deepEqual(mealRow(entry(8513), messages.en, 'en'), { name: 'Egg', preparation: 'Boiled' });
  assert.equal(mealRow(entry(117), messages.en, 'en').preparation, 'Dry');
});

test('all linked variants have a readable row in both languages', () => {
  for (const id of foods.keys()) {
    if (!preparationChoices(id)) continue;
    for (const language of ['fi', 'en']) {
      const row = mealRow(entry(id), messages[language], language);
      assert.ok(row.name.trim(), id);
      assert.ok(row.preparation.trim(), id);
    }
  }
});

test('personal products and old nutrient values preserve their original labels', () => {
  const original = { name: 'Oma maito', preparation: 'asIs' };
  assert.deepEqual(mealRow(original, messages.fi, 'fi'), { name: 'Oma maito', preparation: '' });
  const old = { ...entry(60157), name: 'Vanha kirjaus', per100g: { ...entry(60157).per100g, kcal: 1234 } };
  assert.equal(mealRow(old, messages.en, 'en').name, 'Vanha kirjaus');
});

test('short, vertical and rightward movements do not trigger swipe editing', () => {
  assert.equal(isEditSwipe(-60, 6), true);
  assert.equal(isEditSwipe(-12, 0), false);
  assert.equal(isEditSwipe(94, 1), false);
  assert.equal(isEditSwipe(-75, -100), false);
});
