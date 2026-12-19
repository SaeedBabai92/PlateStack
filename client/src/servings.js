// Fineli gives each food its own weights. A piece and a serving can differ.
import weights from './portions.json' with { type: 'json' };
import { nutritionTotal } from './nutrition.js';

const units = ['piece', 'portion', 'dl', 'ml', 'tbsp', 'tsp'];
const sizes = ['small', 'medium', 'large'];

function sizeOptions(small, medium, large) {
  const amounts = [small, medium, large];
  const available = amounts.filter(Boolean);
  // Hide inconsistent source rows instead of guessing which size was intended.
  if (available.some((n, i) => i > 0 && n < available[i - 1])) return [];
  return amounts.map((grams, i) => ({ label: sizes[i], grams })).filter(item => item.grams);
}

export function measuresFor(id) {
  // Fineli 28958 now describes corn kernels, not a whole cob. Old pack sizes
  // also cannot be transferred when the named manufacturer has changed.
  const w = id === 28958 ? {} : weights[id] ?? {};
  const piece = sizeOptions(w.KPL_S, w.KPL_M, w.KPL_L);
  if (w.KPL_VALM && ![31525, 31622, 31646].includes(id)) piece.push({ label: 'packSize', grams: w.KPL_VALM });
  const measures = { piece, portion: sizeOptions(w.PORTS, w.PORTM, w.PORTL) };
  if (w.DL) {
    measures.dl = [{ grams: w.DL }];
    measures.ml = [{ grams: w.DL / 100 }];
  }
  if (w.RKL) measures.tbsp = [{ grams: w.RKL }];
  if (w.TL && (!w.RKL || w.TL < w.RKL)) measures.tsp = [{ grams: w.TL }];
  return measures;
}

export function defaultWeight(options = [], size) {
  if (size) return options.find(item => item.label === size)?.grams;
  return options.find(item => item.label === 'medium')?.grams ?? options[0]?.grams;
}

export function foodAmount(food, query, previous = {}) {
  if (query.invalidAmount) return { grams: '' };
  if (food?.basis === 'ml') {
    if (query.unit === 'ml') return { grams: query.quantity };
    if (query.unit === 'dl') return { grams: Math.round(query.quantity * 100) };
    return { grams: '' };
  }
  if (query.grams) return { grams: query.grams };
  const options = measuresFor(food?.id);
  if (query.unit) {
    const { unit, quantity } = query;
    const saved = food?.serving;
    // A previous or average weight cannot stand in for an explicitly requested size.
    const unitGrams = !query.size && saved?.unit === unit
      ? saved.unitGrams : defaultWeight(options[unit], query.size);
    return { grams: '', serving: { unit, quantity, unitGrams: unitGrams ?? '' } };
  }
  // A conflicting amount must not silently reuse the previous food's weight.
  if (/\d/.test(query.text.replace(/\d+([.,]\d+)?\s*%/g, ''))) return { grams: '' };
  if (food?.serving) {
    return { grams: '', serving: { ...food.serving, quantity: 1 } };
  }
  const piece = defaultWeight(options.piece);
  if (previous.serving?.unit === 'piece' && piece) {
    return { grams: '', serving: { unit: 'piece', quantity: previous.serving.quantity, unitGrams: piece } };
  }
  // Avoid suggesting a single grain of rice or a whole roast.
  if (piece >= 1 && piece <= 500) {
    return { grams: '', serving: { unit: 'piece', quantity: 1, unitGrams: piece } };
  }
  return { grams: previous.grams ?? '' };
}

// Only show totals for the amount the user actually asked for.
export function searchPortion(food, query) {
  if (!query.grams && !query.unit) return null;
  const amount = foodAmount(food, query);
  if (amount.serving) amount.grams = servingGrams(amount.serving);
  if (!(amount.grams > 0)) return null;
  try {
    const total = nutritionTotal([{ grams: amount.grams, per100g: food.per100g }]);
    return { ...amount, total, ...(food.basis === 'ml' ? { basis: 'ml' } : {}) };
  } catch (error) {
    if (error instanceof RangeError) return null;
    throw error;
  }
}

// Never silently change the weight just to fit two decimal places.
export function exactQuantity(grams, unitGrams) {
  if (!(grams > 0) || !(unitGrams > 0)) return '';
  const quantity = Math.round(grams / unitGrams * 100) / 100;
  return Math.round(quantity * unitGrams * 100) / 100 === grams ? quantity : '';
}

// Keep the weight used at the time of saving, even after a catalog update.
export function servingGrams(serving) {
  const { unit, quantity, unitGrams } = serving;
  if (!units.includes(unit)) return NaN;
  for (const n of [quantity, unitGrams]) {
    if (!(n > 0) || !Number.isSafeInteger(Math.round(n * 100)) || Math.round(n * 100) / 100 !== n) return NaN;
  }
  const product = Math.round(quantity * 100) * Math.round(unitGrams * 100);
  if (!Number.isSafeInteger(product)) return NaN;
  return Math.round(product / 100) / 100;
}

export function servingLabel(entry, t, language) {
  if (entry.basis === 'ml') return entry.grams.toLocaleString(language) + ' ml';
  const weight = entry.grams.toLocaleString(language) + ' g';
  if (!entry.serving) return weight;
  const { quantity, unit } = entry.serving;
  let label = t[unit].toLowerCase();
  if (unit === 'portion' && quantity !== 1) label = t.portions;
  if (unit === 'piece' && quantity === 1 && language === 'en') label = 'pc';
  return quantity.toLocaleString(language) + ' ' + label + ' · ' + weight;
}
