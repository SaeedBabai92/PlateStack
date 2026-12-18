// Use local dates throughout, just like the diary.
import { dayKey, shiftDay, validateDay } from './diary.js';
import { nutritionTotal } from './nutrition.js';

export function monthStart(day, offset = 0) {
  const [year, month] = day.split('-').map(Number);
  // Starting on the first keeps a jump from January 31 inside February.
  return dayKey(new Date(year, month - 1 + offset, 1, 12));
}

export function monthGrid(day) {
  const first = monthStart(day);
  const last = shiftDay(monthStart(first, 1), -1);
  const start = new Date(first + 'T12:00:00');
  const offset = (start.getDay() + 6) % 7; // Monday is column zero.
  const cells = Array(offset).fill(null);
  for (let date = first; date <= last; date = shiftDay(date, 1)) {
    cells.push(date);
  }
  while (cells.length % 7) cells.push(null);

  const weeks = [];
  for (let i = 0; i < cells.length; i += 7) weeks.push(cells.slice(i, i + 7));
  return { first, last, weeks };
}

export function dailyCalories(days) {
  const totals = {};
  for (const [date, entries] of Object.entries(days)) {
    validateDay(entries);
    if (entries.length) totals[date] = nutritionTotal(entries).kcal;
  }
  return totals;
}
