// A portable copy of the diary, independent of the on-device storage engine.
import { demoGoals, nutrients, parseGoals, validateDay } from './diary.js';
import { productKey, validateProduct, productsFromDays } from './products.js';
import { validateMeals } from './mealPreferences.js';

function check(valid) {
  if (!valid) throw new Error('Invalid PlateStack backup');
}

// Detect accidental changes to a file. This is not encryption or authentication.
function checksum(data) {
  const text = JSON.stringify(data);
  let hash = 2166136261;
  for (let i = 0; i < text.length; i++) {
    hash = Math.imul(hash ^ text.charCodeAt(i), 16777619);
  }
  return hash >>> 0;
}

export function exportDiary(rows) {
  const data = { days: Object.create(null), favorites: [], goals: null, products: [] };
  for (const [key, value] of rows) {
    if (key.startsWith('day:')) data.days[key.slice(4)] = value;
    else if (key.startsWith('plan:')) {
      data.plans ??= Object.create(null);
      data.plans[key.slice(5)] = value;
    } else if (key === 'meals') data.meals = validateMeals(value);
    else if (key === 'goals') data.goals = value;
    else if (key === 'favorites') data.favorites = value;
    else if (key.startsWith('product:')) {
      check(key === productKey(value));
      data.products.push(value);
    } else check(key === 'productsInitialized' && value === true);
  }
  // Also support exporting devices that have never opened the new product list.
  if (!rows.some(([key]) => key === 'productsInitialized')) {
    // A previous SQLite migration may have stopped midway. Preserve its labels.
    const derived = legacyProducts(data.days);
    for (const product of data.products) derived.set(productKey(product), product);
    data.products = [...derived.values()];
  }
  restoreRows(data);
  // Older apps would silently discard plans and custom meal names on restore.
  const version = data.plans || data.meals ? 2 : 1;
  return JSON.stringify({ app: 'PlateStack', version, data, checksum: checksum(data) });
}

function legacyProducts(days) {
  const sorted = Object.keys(days).sort().map(date => days[date]);
  return productsFromDays(sorted);
}

export function parseBackup(text) {
  const file = JSON.parse(text);
  check(file?.app === 'PlateStack' && file.data && file.checksum === checksum(file.data));
  const data = file.data;
  const version = data.plans !== undefined || data.meals !== undefined ? 2 : 1;
  check(file.version === version);
  if (data.products === undefined) data.products = [...legacyProducts(data.days).values()];
  restoreRows(data);
  return data;
}

export function backupSummary(data) {
  const dates = Object.keys(data.days).filter(date => data.days[date].length > 0).sort();
  return {
    days: dates.length,
    ...(data.plans && { plans: Object.keys(data.plans).length }),
    entries: dates.reduce((total, date) => total + data.days[date].length, 0),
    lastDay: dates[dates.length - 1] ?? null,
    products: data.products.length,
    favorites: data.favorites.length,
  };
}

// Count each matching copy once, even if a meal contains two identical entries.
function missingCount(current, incoming) {
  const copies = new Map();
  for (const item of incoming) {
    const key = JSON.stringify(item);
    copies.set(key, (copies.get(key) ?? 0) + 1);
  }
  let missing = 0;
  for (const item of current) {
    const key = JSON.stringify(item);
    if (copies.get(key)) copies.set(key, copies.get(key) - 1);
    else missing++;
  }
  return missing;
}

export function backupChanges(current, incoming) {
  let entries = 0;
  for (const [date, items] of Object.entries(current.days)) {
    entries += missingCount(items, incoming.days[date] ?? []);
  }
  const before = current.goals ?? demoGoals;
  const after = incoming.goals ?? demoGoals;
  const lostPlans = Object.entries(current.plans ?? {})
    .filter(([date, plan]) => missingCount(plan, incoming.plans?.[date] ?? []) > 0);
  const mealsChanged = JSON.stringify(current.meals ?? {}) !== JSON.stringify(incoming.meals ?? {});
  return {
    entries,
    ...(lostPlans.length > 0 && { plans: lostPlans.length }),
    ...(mealsChanged && { mealsChanged }),
    products: missingCount(current.products, incoming.products),
    favorites: missingCount(current.favorites, incoming.favorites),
    goals: nutrients.filter(key => before[key] !== after[key])
      .map(key => ({ key, before: before[key], after: after[key] })),
  };
}

// Validate the complete file before opening a write transaction.
export function restoreRows({ days, goals, favorites, products, meals, plans = {} }) {
  const rows = [];
  if (meals !== undefined) rows.push(['meals', validateMeals(meals)]);
  for (const [prefix, records] of [['day:', days], ['plan:', plans]]) {
    check(records && typeof records === 'object' && !Array.isArray(records));
    for (const [date, entries] of Object.entries(records)) {
      check(/^\d{4}-\d{2}-\d{2}$/.test(date) && new Date(date).toISOString().slice(0, 10) === date);
      if (prefix === 'plan:') check(entries?.length > 0);
      rows.push([prefix + date, validateDay(entries)]);
    }
  }
  if (goals !== null) {
    check(nutrients.every(key => typeof goals?.[key] === 'number') && parseGoals(goals));
    rows.push(['goals', goals]);
  }
  check(Array.isArray(favorites) && favorites.every(id => Number.isSafeInteger(id) && id > 0));
  rows.push(['favorites', favorites]);
  check(Array.isArray(products));
  const keys = new Set();
  for (const product of products) {
    const key = productKey(validateProduct(product));
    check(!keys.has(key));
    keys.add(key);
    rows.push([key, product]);
  }
  rows.push(['productsInitialized', true]);
  return rows;
}
