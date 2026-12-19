// Check weights, meal details and goals before they reach the diary.
import { nutritionTotal } from './nutrition.js';
import { servingGrams } from './servings.js';
import { packageCode, validBarcode } from './barcode.js';

// Diary entries store a stable key, so renaming a meal never rewrites older days.
export const defaultMeals = ['breakfast', 'lunch', 'dinner', 'snack'];
export const extraMeals = Array.from({ length: 8 }, (_, i) => 'extra' + (i + 1));
export const meals = [...defaultMeals, ...extraMeals];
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
  if (form.basis === 'ml') entry.basis = 'ml';
  if (form.barcode) entry.barcode = packageCode(form.barcode);
  if (form.recipe) entry.recipe = form.recipe;
  if (!validLabel(entry) || (entry.basis === 'ml' && form.serving)) return null;
  if (form.serving) {
    const { unit, quantity, unitGrams } = form.serving;
    entry.serving = { unit, quantity: number(quantity), unitGrams: number(unitGrams) };
    entry.grams = servingGrams(entry.serving);
    if (!(entry.grams > 0)) return null;
  }
  if (form.fineliId !== undefined) {
    if (!Number.isSafeInteger(form.fineliId) || form.fineliId <= 0) return null;
    entry.fineliId = form.fineliId;
    if (entry.basis || entry.barcode) return null;
  }
  try {
    validateDay([entry]);
    return entry;
  } catch (error) {
    if (error instanceof RangeError) return null;
    throw error;
  }
}

// The original schema calls the amount grams. On a drink label it is ml,
// multiplied by values per 100 ml. No density or gram weight is inferred.
function validLabel(entry) {
  if (entry?.basis !== undefined && entry.basis !== 'ml' && entry.basis !== 'g') return false;
  if (entry?.basis === 'ml' && (entry.serving || entry.fineliId)) return false;
  return entry?.barcode === undefined || (!entry.fineliId && validBarcode(entry.barcode));
}

// Only the finished weight determines the fraction of a batch in one portion.
// Keep the original ingredient rows so the recipe can be used again.
export function recipeValues(recipe) {
  const { yieldGrams, ingredients } = recipe ?? {};
  if (!(yieldGrams > 0) || !Number.isSafeInteger(Math.round(yieldGrams * 100)) ||
      Math.round(yieldGrams * 100) / 100 !== yieldGrams ||
      !Array.isArray(ingredients) || !ingredients.length || ingredients.some(item => item?.recipe !== undefined)) {
    throw new RangeError('Invalid recipe');
  }
  const totals = nutritionTotal(validateDay(ingredients));
  const per100g = {};
  for (const key of nutrients) per100g[key] = Math.round(totals[key] * 10000 / yieldGrams) / 100;
  if (per100g.protein + per100g.carbs + per100g.fat > 101.5) throw new RangeError('Check finished weight');
  nutritionTotal([{ grams: 100, per100g }]);
  return per100g;
}

// A bad read must never let a new entry overwrite an existing day.
export function validateDay(entries) {
  if (!Array.isArray(entries)) throw new Error('Invalid day');
  for (const entry of entries) {
    if (!validLabel(entry)) throw new RangeError('Invalid food label');
    if (entry?.recipe !== undefined) {
      const expected = recipeValues(entry.recipe);
      if (entry.fineliId || entry.basis === 'ml' || entry.barcode ||
          nutrients.some(key => entry.per100g?.[key] !== expected[key])) {
        throw new RangeError('Inconsistent recipe');
      }
    }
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
