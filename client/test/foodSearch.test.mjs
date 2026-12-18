import assert from 'node:assert/strict';
import test from 'node:test';
import { parseEntry, validateDay } from '../src/diary.js';
import { foods, readQuery, searchFoods } from '../src/foodSearch.js';
import { nutritionTotal } from '../src/nutrition.js';

test('all 4232 Fineli foods have two names and usable values per 100 g', () => {
  assert.equal(foods.size, 4232);
  for (const food of foods.values()) {
    assert.ok(food.fi.trim() && food.en.trim(), String(food.id));
    assert.deepEqual(nutritionTotal([{ grams: 100, per100g: food.per100g }]), food.per100g);
  }
});

test('Finnish and English searches keep raw and fried chicken separate', () => {
  for (const term of ['kana', 'Chicken breast']) {
    const raw = searchFoods(term, 'raw');
    const cooked = searchFoods(term, 'cooked');
    assert.ok(raw.every((food) => food.preparation === 'raw'));
    assert.ok(cooked.every((food) => food.preparation === 'cooked'));
    assert.deepEqual(raw.find((food) => food.id === 11565)?.per100g,
      { kcal: 108.95, protein: 22.44, carbs: 0, fat: 2.01 });
    assert.deepEqual(cooked.find((food) => food.id === 7530)?.per100g,
      { kcal: 167.16, protein: 26.47, carbs: 0.01, fat: 6.74 });
  }
});

test('plain foods come first, and conflicting preparation filters never guess', () => {
  const top = searchFoods('kana').slice(0, 5).map((food) => food.id);
  assert.ok(top.includes(11565) && top.includes(7530));
  assert.equal(searchFoods('kypsä kana')[0].id, 7530);
  assert.equal(searchFoods('raw chicken breast')[0].id, 11565);
  assert.deepEqual(searchFoods('raakana kana', 'cooked'), []);
  assert.deepEqual(searchFoods('kana raaka kypsä'), []);
  assert.deepEqual(searchFoods('xyzxyz'), []);
});

test('Finnish portion phrases find the intended food and preparation', () => {
  const { text, grams } = readQuery('200 g kypsää kanaa');
  assert.equal(grams, 200);
  assert.equal(searchFoods(text)[0].id, 7530);
  assert.equal(searchFoods('raakaa kanaa')[0].id, 11565);
  assert.equal(searchFoods('riisiä')[0].id, searchFoods('riisi')[0].id);
  assert.equal(searchFoods('perunaa')[0].id, searchFoods('peruna')[0].id);
  assert.equal(searchFoods('makaronia')[0].id, searchFoods('makaroni')[0].id);
  assert.ok(searchFoods('jauhelihaa 10 %').some((food) => food.id === 33174));
});

test('only one explicit weight in grams prefills the portion', () => {
  assert.deepEqual(readQuery('kana 200 g'), { text: 'kana', grams: 200 });
  assert.deepEqual(readQuery('150,5g riisi'), { text: 'riisi', grams: 150.5 });
  assert.deepEqual(readQuery('jauheliha 10 %'), { text: 'jauheliha 10 %', grams: '' });
  assert.ok(searchFoods('jauheliha 10 %').some((food) => food.id === 33174));
  for (const text of ['kana', 'kana 0 g', 'kana 100 g 200 g', 'kana 100 - 200 g', 'kana 2 x 200 g', 'kana - 200 g']) {
    assert.equal(readQuery(text).grams, '', text);
  }
});

test('a diary entry keeps its Fineli ID and calculates the selected portion', () => {
  const food = foods.get(7530);
  const form = {
    name: food.fi, fineliId: food.id, meal: 'lunch', preparation: food.preparation,
    grams: readQuery('kana 200 g').grams, ...food.per100g,
  };
  const entry = parseEntry(form);
  assert.equal(entry.fineliId, 7530);
  assert.deepEqual(nutritionTotal(validateDay([entry])),
    { kcal: 334.32, protein: 52.94, carbs: 0.02, fat: 13.48 });
  assert.equal(parseEntry({ ...form, grams: '' }), null);
  assert.equal(parseEntry({ ...form, fineliId: 0 }), null);
  assert.throws(() => validateDay([{ ...entry, fineliId: '7530' }]));
});
