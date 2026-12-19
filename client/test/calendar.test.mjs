import test from 'node:test';
import assert from 'node:assert/strict';
import { dailyCalories, monthGrid, monthStart, nextWeek, toggleDates, readCopyTargets } from '../src/calendar.js';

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

test('next week starts on the next Monday, crosses New Year and ends on Sunday', () => {
  const expected = ['2026-12-28', '2026-12-29', '2026-12-30', '2026-12-31', '2027-01-01', '2027-01-02', '2027-01-03'];
  for (const date of ['2026-12-21', '2026-12-23', '2026-12-27']) {
    assert.deepEqual(nextWeek(date), expected);
  }
  assert.equal(nextWeek('2026-03-22').at(-1), '2026-03-29');
});

test('date shortcuts add a partially selected week once and deselect the whole week on a second tap', () => {
  const today = '2026-12-19';
  const week = nextWeek(today);
  const individual = [today, week[3], week[6]];
  const all = toggleDates(individual, week);
  assert.deepEqual(all, [today, ...week]);
  assert.deepEqual(toggleDates(all, week), [today]);
  assert.deepEqual(toggleDates(all, [today]), week);
  assert.deepEqual(individual, [today, week[3], week[6]]);
});

test('preview reads occupied and empty targets in their own months without fetching intervening months', async () => {
  const food = { name: 'Oats', meal: 'breakfast', preparation: 'raw', grams: 60,
    per100g: { kcal: 385, protein: 15, carbs: 60, fat: 9 } };
  const rows = { '2026-12-19': [food] };
  const plans = { '2026-12-19': [food], '2027-02-01': [food] };
  const ranges = [];
  const read = data => async (from, to) => {
    ranges.push([from, to]);
    return Object.fromEntries(Object.entries(data).filter(([date]) => date >= from && date <= to));
  };
  const result = await readCopyTargets(['2026-12-19', '2026-12-21', '2027-02-01'], '2026-12-19', read(rows), read(plans));
  assert.deepEqual(ranges, [
    ['2026-12-01', '2026-12-31'], ['2026-12-01', '2026-12-31'],
    ['2027-02-01', '2027-02-28'], ['2027-02-01', '2027-02-28'],
  ]);
  assert.deepEqual(result, {
    '2026-12-19': { day: [food], plan: [food] },
    '2026-12-21': { day: [], plan: [] },
    '2027-02-01': { day: [], plan: [food] },
  });
  await assert.rejects(readCopyTargets(['2026-12-19'], '2026-12-18', read(rows), read(plans)), /Future/);
});

test('preview aborts when one month cannot be read or contains a broken plan', async () => {
  const empty = async () => ({});
  const dates = ['2026-12-31', '2027-01-01'];
  await assert.rejects(readCopyTargets(dates, dates[0], empty, async first => {
    if (first === '2027-01-01') throw new Error('Read failed');
    return {};
  }), /Read failed/);
  await assert.rejects(readCopyTargets(dates, dates[0], empty, async () => ({ '2027-01-01': [null] })));
});
