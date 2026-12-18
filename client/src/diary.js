// Check weights, meal details and goals before they reach the diary.
import { nutritionTotal } from './nutrition.js';
import { servingGrams } from './servings.js';

export const meals = ['breakfast', 'lunch', 'dinner', 'snack'];
export const preparations = ['asIs', 'raw', 'cooked'];
export const nutrients = ['kcal', 'protein', 'carbs', 'fat'];
export const demoGoals = { kcal: 2000, protein: 100, carbs: 250, fat: 67 };

// Round the displayed values together so eaten + remaining equals the displayed goal.
export function remainingAmount(goal, eaten) {
  return (Math.round(goal * 10) - Math.round(eaten * 10)) / 10;
}

// Keep the day the user sees, including just after local midnight.
export function dayKey(date = new Date()) {
  const pad = (n) => String(n).padStart(2, '0');
  return [date.getFullYear(), pad(date.getMonth() + 1), pad(date.getDate())].join('-');
}

export function shiftDay(day, step) {
  const [year, month, date] = day.split('-').map(Number);
  return dayKey(new Date(year, month - 1, date + step, 12));
}

function number(value) {
  const text = String(value).trim().replace(',', '.');
  return /^\d+(\.\d{1,2})?$/.test(text) ? Number(text) : NaN;
}

function readNutrients(form) {
  return Object.fromEntries(nutrients.map((name) => [name, number(form[name])]));
}

export function parseGoals(form) {
  const goals = readNutrients(form);
  return nutrients.every((key) => goals[key] > 0 && Number.isSafeInteger(Math.round(goals[key] * 100)))
    ? goals : null;
}

export function parseEntry(form) {
  const name = form.name?.trim();
  const { meal, preparation } = form;
  if (!name || !meals.includes(meal) || !preparations.includes(preparation)) return null;
  const entry = { name, meal, preparation, grams: number(form.grams), per100g: readNutrients(form) };
  if (form.serving) {
    const { unit, quantity, unitGrams } = form.serving;
    entry.serving = { unit, quantity: number(quantity), unitGrams: number(unitGrams) };
    entry.grams = servingGrams(entry.serving);
  }
  if (form.fineliId !== undefined) {
    if (!Number.isSafeInteger(form.fineliId) || form.fineliId <= 0) return null;
    entry.fineliId = form.fineliId;
  }
  try {
    nutritionTotal([entry]);
    return entry;
  } catch (error) {
    if (error instanceof RangeError) return null;
    throw error;
  }
}

// A bad read must never let a new entry overwrite an existing day.
export function validateDay(entries) {
  if (!Array.isArray(entries)) throw new Error('Invalid day');
  for (const entry of entries) {
    if (entry?.serving !== undefined && (!entry.serving || servingGrams(entry.serving) !== entry.grams)) {
      throw new Error('Invalid serving');
    }
    if (entry?.fineliId !== undefined && (!Number.isSafeInteger(entry.fineliId) || entry.fineliId <= 0)) {
      throw new Error('Invalid food ID');
    }
    if (typeof entry?.name !== 'string' || !entry.name.trim() ||
        !meals.includes(entry.meal) || !preparations.includes(entry.preparation)) {
      throw new Error('Invalid food entry');
    }
  }
  nutritionTotal(entries);
  return entries;
}
