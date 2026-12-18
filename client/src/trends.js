// Compare two adjacent periods ending on the date shown in the diary.
import { nutrients, shiftDay, validateDay } from './diary.js';
import { nutritionTotal } from './nutrition.js';

function period(days, end, length) {
  const rows = [];
  const sums = { kcal: 0, protein: 0, carbs: 0, fat: 0 };
  let count = 0;

  for (let offset = 1 - length; offset <= 0; offset++) {
    const date = shiftDay(end, offset);
    const entries = days[date] === undefined ? [] : validateDay(days[date]);
    // Zero is a valid result, for example when none of the foods contain fat.
    const total = entries.length ? nutritionTotal(entries) : null;
    rows.push({ date, total });
    if (total) {
      count++;
      for (const key of nutrients) sums[key] += total[key];
    }
  }

  const average = {};
  for (const key of nutrients) average[key] = count ? sums[key] / count : null;
  return { rows, count, average };
}

export function diaryTrends(days, end, length) {
  return {
    current: period(days, end, length),
    previous: period(days, shiftDay(end, -length), length),
  };
}
