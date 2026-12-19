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

// Next week starts on Monday, even when today is a Monday or a Sunday.
export function nextWeek(today) {
  const weekday = new Date(today + 'T12:00:00').getDay() || 7;
  return Array.from({ length: 7 }, (_, index) => shiftDay(today, 8 - weekday + index));
}

export function toggleDates(selected, dates) {
  const picked = new Set(selected);
  const remove = dates.every(day => picked.has(day));
  for (const day of dates) {
    if (remove) picked.delete(day);
    else picked.add(day);
  }
  return [...picked].sort();
}

// A selection can span months. Re-read only the selected months before
// previewing conflicts. The final transaction checks those exact rows again.
export async function readCopyTargets(targets, today, readDays, readPlans) {
  const snapshots = {};
  const months = new Set(targets.map(date => monthStart(date)));
  for (const first of months) {
    const last = shiftDay(monthStart(first, 1), -1);
    const [days, plans] = await Promise.all([readDays(first, last), readPlans(first, last)]);
    for (const date of targets) {
      if (date < first || date > last) continue;
      const day = validateDay(days[date] ?? []);
      const plan = validateDay(plans[date] ?? []);
      if (date > today && day.length) throw new RangeError('Future day has logged meals');
      snapshots[date] = { day, plan };
    }
  }
  return snapshots;
}
