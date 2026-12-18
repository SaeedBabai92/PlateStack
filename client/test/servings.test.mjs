import test from 'node:test';
import assert from 'node:assert/strict';
import { parseEntry, validateDay } from '../src/diary.js';
import { diaryFoods, findFoods, recentFoods } from '../src/foodSearch.js';
import { messages } from '../src/i18n/messages.js';
import { nutritionTotal } from '../src/nutrition.js';
import { portionQuery } from '../src/portionQuery.js';
import { exactQuantity, foodAmount, measuresFor, searchPortion, servingLabel, servingGrams } from '../src/servings.js';

// Follow the same path as the search box and meal form.
function log(text) {
  const query = portionQuery(text);
  const food = findFoods(query.text).results[0];
  return parseEntry({
    meal: 'breakfast', name: food.fi, fineliId: food.id, preparation: food.preparation,
    ...food.per100g, ...foodAmount(food, query),
  });
}

test('two boiled eggs have a different weight from two servings of boiled egg', () => {
  const eggs = log('2 keitettyä kananmunaa');
  assert.equal(eggs.fineliId, 8513);
  assert.equal(eggs.grams, 110);
  assert.equal(log('2 annosta keitettyä kananmunaa').grams, 120);
  assert.equal(servingLabel(log('1 annos keitettyä kananmunaa'), messages.fi, 'fi'), '1 annos · 60 g');
  assert.equal(servingLabel(log('kanamuna'), messages.fi, 'fi'), '1 kpl · 55 g');
  assert.equal(log('2 boiled eggs').grams, 110);
  assert.equal(log('2 valkuaista').grams, 70);
  assert.equal(log('110 g keitettyä kananmunaa').grams, 110);
  const saved = validateDay(JSON.parse(JSON.stringify([eggs])));
  assert.equal(servingLabel(saved[0], messages.fi, 'fi'), '2 kpl · 110 g');
  assert.equal(servingLabel(saved[0], messages.en, 'en'), '2 pcs · 110 g');
  assert.equal(nutritionTotal(saved).kcal, 147.587);
  assert.equal(nutritionTotal(saved).protein, 13.871);
});

test('recent portions preserve the latest quantity while product searches reuse just the unit weight', () => {
  const bar = parseEntry({ name: 'Oma patukka', meal: 'lunch', preparation: 'asIs',
    kcal: 400, protein: 20, carbs: 40, fat: 17, serving: { unit: 'piece', quantity: 3, unitGrams: 44 } });
  const eggs = log('2 keitettyä kananmunaa');
  const { recent, products } = diaryFoods({
    '2026-12-18': [bar, eggs],
    '2026-12-17': [log('1 boiled egg')],
  });
  assert.deepEqual(recent, [eggs, bar]);
  const lunch = { ...eggs, meal: 'lunch' };
  assert.deepEqual(recentFoods([eggs, bar, lunch], 4), [lunch, bar]);
  assert.deepEqual(recentFoods([eggs, bar, lunch], 1), [lunch]);
  assert.equal(products.length, 1);
  assert.equal(products[0].meal, undefined);
  assert.equal(products[0].serving.quantity, undefined);
  assert.equal(foodAmount(products[0], portionQuery('Oma patukka')).serving.quantity, 1);
  assert.equal(servingGrams(foodAmount(products[0], portionQuery('2 kpl oma patukka')).serving), 88);
  assert.equal(foodAmount(products[0], portionQuery('oma patukka 50 g')).grams, 50);
});

test('food-specific volumes, slices and fractions use the edible weight', () => {
  assert.equal(log('2 dl kaurahiutaleita').grams, 80);
  assert.equal(log('2 dl maitoa').grams, 200);
  assert.equal(log('200ml kevytmaitoa').grams, 200);
  assert.equal(log('1 rkl oliiviöljyä').grams, 13.5);
  assert.equal(log('0,5 tl oliiviöljyä').grams, 2.25);
  assert.equal(log('1,5 banaania').grams, 187.5);
  assert.equal(log('2 viipaletta ruisleipää').grams, 60);
});

test('use the requested size or leave its weight blank when the food lacks this measure', () => {
  assert.equal(log('1 pieni banaani').grams, 100);
  assert.equal(log('2 isoa omenaa kuorineen').grams, 560);
  assert.equal(log('2 keskikokoista omenaa kuorineen').grams, 370);
  assert.equal(log('2 kananmunaa keitettynä').grams, 110);
  assert.equal(log('2 kananmunan valkuaista').grams, 70);
  const large = portionQuery('2 isoa kananmunaa');
  assert.equal(foodAmount({ id: 8513 }, large).serving.unitGrams, '');
  assert.equal(log('2 isoa keitettyä kananmunaa'), null);
});

test('search previews match the saved portion and never guess a missing weight', () => {
  const egg = findFoods('keitetty muna').results[0];
  const query = portionQuery('2 kananmunaa keitettynä');
  const preview = searchPortion(egg, query);
  assert.equal(preview.grams, 110);
  assert.deepEqual(preview.total, nutritionTotal([log('2 kananmunaa keitettynä')]));
  assert.equal(searchPortion(egg, portionQuery('100 g kananmunaa')).total.kcal, egg.per100g.kcal);
  assert.equal(searchPortion(egg, portionQuery('2 isoa kananmunaa')), null);
  assert.equal(searchPortion(egg, portionQuery('kananmuna')), null);
  assert.equal(searchPortion(egg, portionQuery('9999999999999999 g kananmunaa')), null);
});

test('switches between household units never turn several units into one', () => {
  const oats = log('1,5 dl kaurahiutaleita');
  const spoon = measuresFor(oats.fineliId).tbsp[0].grams;
  assert.equal(exactQuantity(oats.grams, spoon), 10);
  assert.equal(exactQuantity(110, 60), '');
  assert.equal(exactQuantity(110, 55), 2);
  assert.equal(exactQuantity(60.2, 40), '');
  assert.equal(exactQuantity(60.2, 0.4), 150.5);
});

test('switches keep exact amounts and ask again when precision would be lost', () => {
  assert.equal(exactQuantity(110, 55), 2);
  assert.equal(exactQuantity(101, 50.5), 2);
  assert.equal(exactQuantity(150, 100), 1.5);
  assert.equal(exactQuantity(150.5, 100), '');
  assert.equal(exactQuantity(110, 0), '');
  const previous = log('2 keitettyä kananmunaa').serving;
  assert.equal(foodAmount({ id: 8500 }, portionQuery('paistettu muna'), { serving: previous }).serving.quantity, 2);
});

test('changing products does not apply the old grams to a new count or an ambiguous amount', () => {
  const egg = { id: 8513 };
  const chicken = { grams: '200' };
  assert.equal(foodAmount({ id: 1379 }, portionQuery('riisi'), chicken).grams, '200');
  const next = foodAmount(egg, portionQuery('2 kananmunaa'), chicken);
  assert.equal(foodAmount(egg, portionQuery('kanamuna')).serving.quantity, 1);
  assert.equal(servingGrams(next.serving), 110);
  assert.equal(foodAmount(egg, portionQuery('2 kananmunaa 100 g'), chicken).grams, '');
  assert.equal(foodAmount(egg, portionQuery('muna 125 g')).grams, 125);
  assert.equal(foodAmount({ id: 11060 }, portionQuery('2 omenaa')).serving.unitGrams, '');
});

test('an entry preserves custom unit weight and rejects incomplete or corrupted measurements', () => {
  const base = { name: 'Test', meal: 'lunch', preparation: 'cooked', kcal: 100, protein: 10, carbs: 4, fat: 5 };
  const serving = { unit: 'piece', quantity: '2', unitGrams: '50,5' };
  const saved = parseEntry({ ...base, serving });
  assert.equal(saved.grams, 101);
  assert.equal(saved.serving.unitGrams, 50.5);
  assert.throws(() => validateDay([{ ...saved, grams: 110 }]));
  for (const change of [{ unit: 'other' }, { quantity: '0' }, { quantity: '-1' },
    { unitGrams: '' }, { unitGrams: 0 }, { quantity: '2.345' }]) {
    assert.equal(parseEntry({ ...base, grams: 150, serving: { ...serving, ...change } }), null);
  }
  assert.deepEqual(measuresFor(32532).portion, []);
  assert.deepEqual(measuresFor(1309).piece, []);
  assert.equal(measuresFor(29044).tsp, undefined);
});
