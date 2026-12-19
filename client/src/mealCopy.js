// Copy saved portions, including their original weights and nutrients.
import { parseEntry, validateDay } from './diary.js';
import { macrosTooHigh } from './foodChecks.js';
import { nutritionTotal } from './nutrition.js';
import { productKey } from './products.js';

export function mealRows(entries, meal, language) {
  return validateDay(entries).filter(entry => entry.meal === meal).map(entry => {
    const quantity = String(entry.serving?.quantity ?? entry.grams);
    return { entry, selected: true, amount: language === 'fi' ? quantity.replace('.', ',') : quantity };
  });
}

export function copyPortion({ entry, amount }) {
  if (macrosTooHigh(entry)) return null;
  const form = { ...entry, ...entry.per100g, grams: amount };
  if (entry.serving) form.serving = { ...entry.serving, quantity: amount };
  const parsed = parseEntry(form);
  return parsed && { ...entry, ...parsed };
}

export function samePortion(a, b) {
  if (a.meal !== b.meal || a.preparation !== b.preparation || a.grams !== b.grams) return false;
  if (a.fineliId || b.fineliId) return a.fineliId === b.fineliId;
  return productKey(a) === productKey(b);
}

export function copyPreview(current, rows) {
  const additions = rows.filter(row => row.selected).map(copyPortion);
  if (!additions.length || additions.includes(null)) return null;
  const next = [...current, ...additions];
  try {
    return {
      next, count: additions.length,
      duplicate: additions.some(copy => current.some(entry => samePortion(copy, entry))),
      addedKcal: nutritionTotal(additions).kcal,
      dayKcal: nutritionTotal(next).kcal,
    };
  } catch (error) {
    // Several otherwise valid large amounts can exceed the calculation limit together.
    if (error instanceof RangeError) return null;
    throw error;
  }
}
