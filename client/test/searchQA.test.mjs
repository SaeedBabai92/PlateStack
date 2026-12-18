import assert from 'node:assert/strict';
import test from 'node:test';
import { parseEntry, validateDay } from '../src/diary.js';
import { findFoods, foods } from '../src/foodSearch.js';
import { nutritionTotal } from '../src/nutrition.js';
import { portionQuery } from '../src/portionQuery.js';
import { preferredPreparations, preferLastMatch } from '../src/preparations.js';
import { foodAmount, searchPortion } from '../src/servings.js';

// Check the search result, preview and saved row with the same input.
function checkPortion(input, id, grams) {
  const query = portionQuery(input);
  const food = findFoods(query.text).results[0];
  assert.equal(food?.id, id, input);
  const preview = searchPortion(food, query);
  assert.equal(preview?.grams, grams, input);
  const entry = parseEntry({
    meal: 'lunch', name: food.fi, fineliId: id, preparation: food.preparation,
    ...food.per100g, ...foodAmount(food, query),
  });
  assert.equal(entry?.grams, grams, input);
  const saved = validateDay(JSON.parse(JSON.stringify([entry])));
  assert.deepEqual(nutritionTotal(saved), preview.total, input);
  return preview.total;
}

test('fried eggs keep their count with extra preparation details', () => {
  for (const input of [
    '2 kananmunaa paistettuna ilman öljyä', 'kaksi kananmunaa paistettuna ilman öljyä',
    '2 kpl kananmunaa paistettuna ilman öljyä', 'two fried eggs without fat',
  ]) {
    assert.equal(checkPortion(input, 32937, 110).kcal, 163.9);
  }
  checkPortion('2 hard-boiled eggs', 8513, 110);
  checkPortion('2 hard boiled eggs', 8513, 110);
  checkPortion('2 kananmunaa ilman kuorta', 858, 110);
});

test('fractions and litres use the weight for the selected food', () => {
  checkPortion('½ banaani', 11049, 62.5);
  checkPortion('1/2 banana', 11049, 62.5);
  checkPortion('¼ banaani', 11049, 31.25);
  checkPortion('½dl kaurahiutaleita', 153, 20);
  checkPortion('0,5 l maitoa', 606, 500);
  checkPortion('0.5 litres milk', 606, 500);
  checkPortion('1/2 l olive oil', 536, 450);
  assert.deepEqual(foodAmount({ basis: 'ml' }, portionQuery('0,5 litraa mehua')), { grams: 500 });
});

test('invalid amounts cannot reuse an old weight or default to one piece', () => {
  const previous = { grams: '150', serving: { unit: 'piece', quantity: 3, unitGrams: 55 } };
  for (const input of [
    '0 g kananmuna', '0 g kana', '0 g banaani', '0 g makaronia', '0 kananmunaa',
    '− 200 g kana', '- 200 g kana', '- 200 g kananmuna', '-200g kana', 'miinus 10 g kana',
    '− 2 dl maitoa', '0 dl maitoa', '2 kananmunaa 100 g', 'kaksi kananmunaa 100 g',
    '100 g tai 200 g', '2 dl 200 ml', '½ banaani 100 g', '⅓ banaani',
  ]) {
    const query = portionQuery(input);
    for (const food of [foods.get(858), foods.get(11565), { basis: 'ml' }]) {
      assert.equal(searchPortion(food, query), null, input);
      assert.deepEqual(foodAmount(food, query, previous), { grams: '' }, input);
    }
  }
});

test('plain salt and olive oil come before foods containing them', () => {
  checkPortion('1,5 g suolaa', 30, 1.5);
  checkPortion('1.5 g salt', 30, 1.5);
  assert.equal(checkPortion('10 g olive oil', 536, 10).kcal, 88.5);
  const history = preferredPreparations({ '2026-12-18': [{ fineliId: 1372 }, { fineliId: 28938 }] });
  for (const [input, id] of [['suolaa', 30], ['salt', 30], ['olive oil', 536]]) {
    assert.equal(preferLastMatch(findFoods(input).results, history)[0].id, id);
  }
});

test('dry oats, whole grain pasta and mince keep preparation, species and fat percentage', () => {
  checkPortion('60 g kaurahiutaleita kuivana', 153, 60);
  checkPortion('60g dry oats', 153, 60);
  checkPortion('60g täysjyväpastaa', 34713, 60);
  checkPortion('60 g whole grain pasta', 34713, 60);
  checkPortion('200 g kypsää täysjyväpastaa', 34714, 200);
  checkPortion('200 g porsaan jauheliha', 28946, 200);
  checkPortion('200 g porsaanjauhelihaa 16 %', 28946, 200);
  checkPortion('naudan jauhelihaa 10 prosenttia 200 g', 60238, 200);
  checkPortion('pork mince 16 percent 200 g', 28946, 200);
  for (const input of ['porsaan jauheliha 10 %', 'naudan jauheliha 16 %', 'dry oats cooked']) {
    assert.deepEqual(findFoods(input).results, [], input);
  }
});
