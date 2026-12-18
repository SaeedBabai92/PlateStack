import assert from 'node:assert/strict';
import test from 'node:test';
import { readQuery, searchFoods } from '../src/foodSearch.js';
import { voiceQuery } from '../src/voiceQuery.js';

const hear = (speech) => readQuery(voiceQuery(speech));

test('Finnish and English speech use the existing food search', () => {
  const cooked = hear('Lisää kaksisataa grammaa kypsää kanaa.');
  const raw = hear('Add two hundred grams of raw chicken!');
  assert.deepEqual(cooked, { text: 'kypsää kanaa', grams: 200 });
  assert.deepEqual(raw, { text: 'raw chicken', grams: 200 });
  assert.equal(searchFoods(cooked.text)[0].id, 7549);
  assert.equal(searchFoods(raw.text)[0].id, 11565);
});

test('portions handle numeric decimals, short units and common spoken numbers', () => {
  assert.deepEqual(hear('  Riisiä, 150,5 grammaa. '), { text: 'riisiä', grams: 150.5 });
  assert.deepEqual(hear('add 150.5g of rice'), { text: 'rice', grams: 150.5 });
  assert.equal(hear('viisi grammaa voita').grams, 5);
  assert.equal(hear('fifteen grams of butter').grams, 15);
  assert.equal(hear('sataviisikymmentä grammaa riisiä').grams, 150);
  assert.equal(hear('one hundred and fifty grams of rice').grams, 150);
  assert.equal(hear('twenty-five grams of protein powder').grams, 25);
});

test('a fat percentage stays part of the food name', () => {
  const query = hear('Lisää 200 g jauhelihaa 10 prosenttia');
  assert.equal(query.grams, 200);
  assert.ok(searchFoods(query.text).some((food) => food.id === 33174));
  assert.equal(hear('ten percent fat beef').grams, '');
});

test('unclear portions never prefill a single weight', () => {
  for (const speech of [
    '', 'kana', 'kaksi kananmunaa', 'kaksi kiloa kanaa', 'zero grams of rice',
    'sata tai kaksisataa grammaa kanaa', '200 g kanaa ja sata grammaa riisiä',
    'two hundred grams of rice and 50 g of chicken', '100–200 grammaa kalaa',
    'kaksi kertaa 150 g kanaa', 'kana 150,123 grammaa',
  ]) {
    assert.equal(hear(speech).grams, '', speech);
  }
});
