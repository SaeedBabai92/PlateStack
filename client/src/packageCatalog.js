// The OFF and CC0 catalogs remain separate. Build a view in memory by exact EAN.
// Never splice numbers from two labels or replace a personal correction.
import { indexPackages, packageSearch, searchPackages } from './foodSearch.js';
import { reviewPackage } from './packageReview.js';
import { validBarcode } from './barcode.js';
import off from './packages.json' with { type: 'json' };
import pika from './pika.json' with { type: 'json' };

const readyMeals = packageSearch(pika.products, 'pika');
const incomplete = indexPackages(new Map(off.review.map(([code]) => [code, reviewPackage(code)])));
const offCodes = new Set([...off.products, ...off.review].map(([code]) => code));
export const pikaInfo = {
  source: pika.source, license: pika.license, updated: pika.updated, count: pika.products.length,
  added: pika.products.filter(([code]) => !offCodes.has(code)).length,
};

export function needsUnit(food) {
  return !!food?.per100g && !food.basis && (food.requiresReview || food.catalog === 'offOnline');
}

export function needsLookup(code, food, own) {
  return validBarcode(code) && !/^0+$/.test(code) && !own && !food?.alternative &&
    (!food?.per100g || needsUnit(food));
}

export function labelConflict(a, b) {
  if (!a?.per100g || !b?.per100g) return false;
  if (!needsUnit(a) && !needsUnit(b) && (a.basis ?? 'g') !== (b.basis ?? 'g')) return true;
  // Ignore minor differences introduced by rounding or converting kJ to kcal.
  return ['kcal', 'protein', 'carbs', 'fat'].some(key => {
    const x = a.per100g[key], y = b.per100g[key];
    return Math.abs(x - y) > Math.max(key === 'kcal' ? 5 : 0.5, 0.05 * Math.min(x, y));
  });
}

export function resolveLabels(first, other) {
  if (!first) return other;
  if (!other || first.barcode !== other.barcode || first.alternative) return first;
  if (labelConflict(first, other)) return { ...first, alternative: other };
  if (!first.per100g || (needsUnit(first) && other.per100g && !needsUnit(other))) return other;
  return first;
}

function localLabel(code) {
  const local = searchPackages(code)[0] ?? reviewPackage(code);
  const meal = readyMeals(code)[0];
  return resolveLabels(local, meal);
}

export function searchCatalog(input, products = []) {
  const text = input.trim();
  if (text.length < 2) return [];
  const own = new Set(products.map(item => item.barcode));
  if (/^\d+$/.test(text)) {
    if (own.has(text) || !validBarcode(text)) return [];
    const food = localLabel(text);
    return food ? [food] : [];
  }
  // Search all names. For an alias, still compare both original labels by EAN.
  const matches = new Map();
  for (const search of [searchPackages, readyMeals, incomplete]) {
    for (const item of search(text, 'all', products)) {
      if (!matches.has(item.barcode)) {
        const match = localLabel(item.barcode);
        matches.set(item.barcode, match.name === item.name ? match : { ...match, matchedName: item.name });
      }
    }
  }
  return [...matches.values()].sort((a, b) => a.name.length - b.name.length);
}

export function catalogName(food) {
  return food?.catalog === 'pika' ? pika.source : 'Open Food Facts';
}

// 'g' is the diary's implicit default. Keep the explicit unit through review.
export function checkedLabel(food, basis) {
  const { alternative, matchedName, ...label } = food;
  if (needsUnit(food) && !['g','ml'].includes(basis)) throw new Error('Confirm the label unit');
  if (basis && !needsUnit(food) && basis !== (food.basis ?? 'g')) throw new Error('Unit mismatch');
  if ((basis ?? label.basis) === 'ml') label.basis = 'ml';
  else delete label.basis;
  if (alternative || label.catalog === 'offOnline') label.requiresReview = true;
  return label;
}
