import test from 'node:test';
import assert from 'node:assert/strict';
import { dayKey, shiftDay, parseEntry, parseGoals, demoGoals, validateDay, remainingAmount } from '../src/diary.js';
import { nutritionTotal } from '../src/nutrition.js';

test('the progress display handles fractional energy, exact goals and overages', () => {
  assert.equal(remainingAmount(2000, 151.5), 1848.5);
  assert.equal(remainingAmount(2000, 151.55), 1848.4);
  assert.equal(remainingAmount(2000, 2000), 0);
  assert.equal(remainingAmount(150.25, 151.5), -1.2);
});

const form = {
  name: ' Sample ', meal: 'lunch', preparation: 'cooked', grams: '150,5',
  kcal: '120', protein: '20.5', carbs: '0', fat: '3,25',
};

test('a meal keeps the selected preparation and uses per-100 g values', () => {
  const entry = parseEntry(form);
  assert.deepEqual(entry, {
    name: 'Sample', meal: 'lunch', preparation: 'cooked', grams: 150.5,
    per100g: { kcal: 120, protein: 20.5, carbs: 0, fat: 3.25 },
  });
  assert.equal(nutritionTotal([entry]).kcal, 180.6);
  assert.equal(nutritionTotal([entry]).protein, 30.8525);
  assert.equal(validateDay([entry]).length, 1);
});

test('rejects missing labels, unknown meals, bad numbers and incorrect per-100 g units', () => {
  for (const change of [{name: ' '}, {meal: 'other'}, {preparation: ''}, {grams: '0'},
    {kcal: ''}, {protein: '100.1'}, {carbs: '-1'}, {fat: '1,2.3'}, {grams: '1e3'}]) {
    assert.equal(parseEntry({ ...form, ...change }), null);
  }
  assert.equal(parseEntry({...form, preparation: 'raw'}).preparation, 'raw');
});

test('day goals can exceed 100 g and must be positive', () => {
  assert.deepEqual(parseGoals(demoGoals), demoGoals);
  assert.equal(parseGoals({...demoGoals, protein: '125,5'}).protein, 125.5);
  for (const kcal of [' ', '0', -1, null, '1.999']) {
    assert.equal(parseGoals({...demoGoals, kcal}), null);
  }
});

test('damaged saved entries must not look like a new empty day', () => {
  assert.deepEqual(validateDay([]), []);
  for (const value of [undefined, null, {}, [null], [{name: 'x'}]]) {
    assert.throws(() => validateDay(value));
  }
});

test('local dates work across midnight, leap day and the change to summer time', () => {
  assert.equal(dayKey(new Date(2026, 0, 1, 0, 3)), '2026-01-01');
  assert.equal(shiftDay('2026-01-01', -1), '2025-12-31');
  assert.equal(shiftDay('2024-03-01', -1), '2024-02-29');
  assert.equal(shiftDay('2026-03-29', 1), '2026-03-30');
});
