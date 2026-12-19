import assert from 'node:assert/strict';
import test from 'node:test';
import { readQuery } from '../src/foodSearch.js';
import { portionQuery, twoFoods } from '../src/portionQuery.js';
import { foodAmount, searchPortion } from '../src/servings.js';

test('review two measured foods separately without guessing a second amount', () => {
  assert.deepEqual(twoFoods('2 kananmunaa ja 1 valkuainen'), ['2 kananmunaa', '1 valkuainen']);
  assert.deepEqual(twoFoods('2 eggs and 60 g oats'), ['2 eggs', '60 g oats']);
  assert.equal(twoFoods('200 g chicken and rice'), null);
  assert.equal(twoFoods('2 eggs and 1 banana and 3 apples'), null);
});

test('gram weights keep the normal search behavior', () => {
  for (const input of ['200 g kanaa', 'Kana 150,5g', 'jauheliha 10 % 200 g', 'rice 120 grams']) {
    assert.deepEqual(portionQuery(input), readQuery(input));
  }
});

test('piece counts work with eggs, fruit and slices in either language', () => {
  for (const [input, text] of [
    ['2 kananmunaa', 'kananmunaa'], ['2 keitettyä kananmunaa', 'keitettyä kananmunaa'],
    ['kanamuna 2kpl', 'kanamuna'], ['2 kpl kananmunaa', 'kananmunaa'],
    ['2 valkuaista', 'valkuaista'], ['kaksi kananmunaa', 'kananmunaa'],
    ['2 kananmunan valkuaista', 'kananmunan valkuaista'], ['2 munanvalkuaista', 'munanvalkuaista'],
    ['2 kananmunaa keitettynä', 'kananmunaa keitettynä'], ['2 omenaa kuorineen', 'omenaa kuorineen'],
    ['2 keitettyä kananmunan valkuaista', 'keitettyä kananmunan valkuaista'],
    ['2 munankeltuaista', 'munankeltuaista'], ['2 egg whites', 'egg whites'],
    ['2 viipaletta ruisleipää', 'ruisleipää'], ['2 eggs', 'eggs'], ['2 boiled eggs', 'boiled eggs'],
  ]) {
    assert.deepEqual(portionQuery(input), { text, grams: '', unit: 'piece', quantity: 2 });
  }
  assert.deepEqual(portionQuery('1,5 banaania'), { text: 'banaania', grams: '', unit: 'piece', quantity: 1.5 });
});

test('a size belongs to a piece or portion and does not change the food name', () => {
  for (const [input, text, size, quantity] of [
    ['2 isoa omenaa', 'omenaa', 'large', 2], ['1 pieni banaani', 'banaani', 'small', 1],
    ['2 pientä omenaa kuorittuna', 'omenaa kuorittuna', 'small', 2],
    ['2 keskikokoista omenaa', 'omenaa', 'medium', 2], ['2 kpl suurta omenaa kuorineen', 'omenaa kuorineen', 'large', 2],
    ['2 pientä keitettyä kananmunaa', 'keitettyä kananmunaa', 'small', 2],
    ['2 large apples', 'apples', 'large', 2], ['iso omena', 'omena', 'large', 1],
  ]) {
    assert.deepEqual(portionQuery(input), { text, grams: '', unit: 'piece', quantity, size }, input);
  }
  assert.deepEqual(portionQuery('1 pieni annos makaronia'),
    { text: 'makaronia', grams: '', unit: 'portion', quantity: 1, size: 'small' });
});

test('half a piece or household measure works without guessing combined portions', () => {
  for (const [phrase, amount] of [
    ['puoli banaania', '0,5 banaania'], ['Puoli dl maitoa', '0.5 dl maitoa'],
    ['half a banana', '0.5 banana'], ['half an apple', '0.5 apple'],
  ]) {
    assert.deepEqual(portionQuery(phrase), portionQuery(amount));
  }
  for (const phrase of ['puoli banaania 100 g', 'puoli banaania ja 2 dl maitoa', '1 prk rahkaa 250 g']) {
    const request = portionQuery(phrase);
    assert.equal(request.grams, '', phrase);
    assert.equal(request.quantity, undefined, phrase);
  }
});

test('a pack uses the selected product label weight or asks for it', () => {
  const request = portionQuery('1 prk rahkaa');
  assert.deepEqual(request, { text: 'rahkaa', grams: '', unit: 'piece', quantity: 1, size: 'packSize' });
  assert.deepEqual(portionQuery('2 purkkia rahkaa'), { ...request, quantity: 2 });
  assert.equal(foodAmount({ id: 34601 }, request).serving.unitGrams, 200);
  // Plain quark has a serving size but no confirmed pack size.
  assert.equal(foodAmount({ id: 622 }, request).serving.unitGrams, '');
  assert.equal(searchPortion({ id: 622 }, request), null);
  assert.equal(foodAmount({ id: 8513 }, portionQuery('1 pack eggs')).serving.unitGrams, '');
});

test('volumes and servings keep the product name and any percentages', () => {
  for (const [input, text, unit, quantity] of [
    ['2 dl maitoa', 'maitoa', 'dl', 2], ['maito 200ml', 'maito', 'ml', 200],
    ['1 rkl oliiviöljyä', 'oliiviöljyä', 'tbsp', 1], ['0.25 tsp Salt', 'Salt', 'tsp', 0.25],
    ['1.5 servings rice', 'rice', 'portion', 1.5], ['Valio Maito 1,5 % 2 DL', 'Valio Maito 1,5 %', 'dl', 2],
  ]) {
    assert.deepEqual(portionQuery(input), { text, grams: '', unit, quantity });
  }
});

test('uncertain, conflicting and invalid amounts never prefill the form', () => {
  for (const input of [
    'kana 200', 'naudan jauheliha 10 %', '2 x 200 g', '2 kananmunaa 100 g', 'kaksi kananmunaa 100 g',
    '2 kpl kananmunaa 100g', '2 dl tai 3 dl maitoa', '2 dl 200 ml', '2 dl ml maitoa',
    '0 kpl munia', '0,00 annosta', '1.234 dl maitoa', '-2 eggs', '1–2 kpl', 'maito - 2 dl',
    '2 kanaa', '2 kg bananas', '2 eggs and 1 apple', '2 kananmunaa ja banaani',
    '2 isoa omenaa ja 1 banaani', '2 isoa pientä omenaa', '2 isoa omenaa 200 g', '2 isoa kanaa',
  ]) {
    const result = portionQuery(input);
    assert.equal(result.grams, '', input);
    assert.equal(result.quantity, undefined, input);
    assert.equal(result.unit, undefined, input);
  }
});
