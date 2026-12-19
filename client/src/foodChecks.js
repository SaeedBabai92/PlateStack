import { nutrients, remainingAmount } from './diary.js';
import { nutritionTotal } from './nutrition.js';
import { packageCode, validBarcode } from './barcode.js';

export function barcodeErrorKey(input) {
  const code = packageCode(input);
  if (!code || validBarcode(code)) return null;
  return /^(?:\d{8}|\d{13})$/.test(code) ? 'barcodeChecksum' : 'barcodeError';
}

// Check the label on input only. Older saved days must still be readable.
export function macrosTooHigh(entry) {
  if (entry.fineliId || entry.recipe || entry.basis === 'ml') return false;
  const { protein, carbs, fat } = entry.per100g;
  // Allow 0.5 g of rounding per macro on a whole-gram label.
  return Math.round((protein + carbs + fat) * 100) > 10150;
}

// This rough comparison never replaces the calories on the label or the goal.
function macroEnergy({ protein, carbs, fat }) {
  return 4 * (protein + carbs) + 9 * fat;
}

export function goalDifference(goals) {
  const estimate = macroEnergy(goals);
  return Math.abs(estimate - goals.kcal) > goals.kcal * 0.05 ? Math.round(estimate) : null;
}

export function labelDifference(entry, source) {
  if (entry.fineliId || entry.recipe) return null;
  // Reusing a checked label with another portion does not need another warning.
  if (source?.per100g && (source.basis ?? 'g') === (entry.basis ?? 'g') &&
      nutrients.every(key => source.per100g[key] === entry.per100g[key])) return null;

  // Fibre and other ingredients can add energy. Only flag large differences.
  const { kcal } = entry.per100g;
  const estimate = macroEnergy(entry.per100g);
  const difference = Math.round(Math.abs(estimate - kcal) * 100) / 100;
  return difference > 20 && difference > kcal * 0.2 ? Math.round(estimate) : null;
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
  // Remember the unit confirmed on an incomplete label for the next scan.
  if (!source || source.requiresReview || source.name !== entry.name || source.preparation !== entry.preparation ||
      source.barcode !== entry.barcode || source.basis !== entry.basis ||
      nutrients.some(key => source.per100g[key] !== entry.per100g[key])) return entry;
}
