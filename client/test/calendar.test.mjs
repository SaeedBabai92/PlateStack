import test from 'node:test';
import assert from 'node:assert/strict';
import { dailyCalories, monthGrid, monthStart } from '../src/calendar.js';

test('changing months from the 31st and crossing a year keeps the right month', () => {
  assert.equal(monthStart('2026-01-31', 1), '2026-02-01');
  assert.equal(monthStart('2026-01-01', -1), '2025-12-01');
  assert.equal(monthStart('2026-12-31', 1), '2027-01-01');
  assert.equal(monthStart('2024-02-29', 12), '2025-02-01');
});

test('February spans four full weeks in 2021 and includes leap day in 2024', () => {
  const feb = monthGrid('2021-02-14');
  assert.equal(feb.weeks.length, 4);
  assert.equal(feb.weeks[0][0], '2021-02-01');
  assert.equal(feb.weeks[3][6], '2021-02-28');
  const leap = monthGrid('2024-02-19');
  assert.equal(leap.first, '2024-02-01');
  assert.equal(leap.last, '2024-02-29');
  assert.equal(leap.weeks[4][3], leap.last);
  assert.equal(leap.weeks[4][4], null);
});

test('a month starting on Sunday has six leading blanks and no skipped days', () => {
  const { weeks } = monthGrid('2026-03-29');
  assert.equal(weeks.length, 6);
  assert.deepEqual(weeks[0], [null, null, null, null, null, null, '2026-03-01']);
  const days = weeks.flat().filter(Boolean);
  assert.equal(new Set(days).size, 31);
  assert.equal(days[30], '2026-03-31');
});

test('daily energy comes from logged portions and distinguishes zero from empty', () => {
  const entry = {
    name: 'Sample', meal: 'lunch', preparation: 'cooked', grams: 150,
    per100g: { kcal: 120, protein: 10, carbs: 20, fat: 0 },
  };
  const water = { ...entry, name: 'Water', per100g: { kcal: 0, protein: 0, carbs: 0, fat: 0 } };
  assert.deepEqual(dailyCalories({
    '2026-12-01': [entry, entry], '2026-12-02': [], '2026-12-03': [water],
  }), { '2026-12-01': 360, '2026-12-03': 0 });
  assert.throws(() => dailyCalories({ '2026-12-04': [null] }));
});
