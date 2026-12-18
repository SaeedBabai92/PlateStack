import { nutrients, remainingAmount } from './diary.js';
import { nutritionTotal } from './nutrition.js';

// Check the label on input only. Older saved days must still be readable.
export function macrosTooHigh(entry) {
  if (entry.fineliId || entry.recipe || entry.basis === 'ml') return false;
  const { protein, carbs, fat } = entry.per100g;
  // Allow 0.5 g of rounding per macro on a whole-gram label.
  return Math.round((protein + carbs + fat) * 100) > 10150;
}

// This rough comparison never replaces the calories on the label or the goal.
export function goalDifference(goals) {
  const estimate = 4 * (goals.protein + goals.carbs) + 9 * goals.fat;
  return Math.abs(estimate - goals.kcal) > goals.kcal * 0.05 ? Math.round(estimate) : null;
}

export function remainingAfter(goals, entries, nextEntry, index) {
  const next = entries.filter((_, i) => i !== index);
  try {
    const total = nutritionTotal([...next, nextEntry]);
    return Object.fromEntries(nutrients.map(key => [key, remainingAmount(goals[key], total[key])]));
  } catch (error) {
    // Two individually valid portions can exceed the numeric limit together.
    if (error instanceof RangeError) return null;
    throw error;
  }
}

// Reusing yesterday's portion must not overwrite a newer label in the library.
export function productToRemember(entry, source) {
  if (entry.fineliId || entry.recipe) return;
  if (!source || source.name !== entry.name || source.preparation !== entry.preparation ||
      source.barcode !== entry.barcode || source.basis !== entry.basis ||
      nutrients.some(key => source.per100g[key] !== entry.per100g[key])) return entry;
}
