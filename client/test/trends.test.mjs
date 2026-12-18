import assert from 'node:assert/strict';
import test from 'node:test';
import { diaryTrends } from '../src/trends.js';

const meal = {
  name: 'Sample', meal: 'lunch', preparation: 'cooked', grams: 150,
  per100g: { kcal: 120, protein: 20, carbs: 8, fat: 0 },
};

test('compare daily totals, not individual portions, across the year boundary', () => {
  const { current, previous } = diaryTrends({
    '2025-12-24': [meal],
    '2025-12-25': [meal],
    '2025-12-31': [meal],
    '2026-01-01': [meal, meal],
    '2026-01-07': [meal],
    '2026-01-08': [meal],
  }, '2026-01-07', 7);
  assert.equal(current.rows.length, 7);
  assert.equal(current.rows[0].date, '2026-01-01');
  assert.equal(current.rows[6].date, '2026-01-07');
  assert.equal(current.count, 2);
  assert.equal(previous.count, 2);
  assert.equal(previous.average.kcal, 180);
  assert.deepEqual(current.average, { kcal: 270, protein: 45, carbs: 18, fat: 0 });
});

test('30 days include leap day and distinguish a logged zero from no data', () => {
  const { current, previous } = diaryTrends({
    '2024-02-29': [meal],
    '2024-03-01': [],
  }, '2024-03-01', 30);
  assert.equal(previous.rows.length, 30);
  assert.equal(previous.rows[29].date, '2024-01-31');
  assert.equal(previous.count, 0);
  assert.equal(previous.average.fat, null);
  assert.equal(current.rows[0].date, '2024-02-01');
  assert.equal(current.rows[28].total.fat, 0);
  assert.equal(current.rows[29].total, null);
  assert.equal(current.count, 1);
  assert.equal(current.average.fat, 0);
});

test('bad records in either period do not silently change the average', () => {
  for (const date of ['2026-03-23', '2026-03-30']) {
    assert.throws(() => diaryTrends({ [date]: [{ ...meal, name: '' }] }, '2026-03-30', 7));
    assert.throws(() => diaryTrends({ [date]: null }, '2026-03-30', 7));
  }
});
