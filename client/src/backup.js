// A portable copy of the diary, independent of the on-device storage engine.
import { nutrients, parseGoals, validateDay } from './diary.js';
import { productKey, validateProduct, productsFromDays } from './products.js';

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
  return JSON.stringify({ app: 'PlateStack', version: 1, data, checksum: checksum(data) });
}

function legacyProducts(days) {
  const sorted = Object.keys(days).sort().map(date => days[date]);
  return productsFromDays(sorted);
}

export function parseBackup(text) {
  const file = JSON.parse(text);
  check(file?.app === 'PlateStack' && file.version === 1 && file.data && file.checksum === checksum(file.data));
  const data = file.data;
  if (data.products === undefined) data.products = [...legacyProducts(data.days).values()];
  restoreRows(data);
  return data;
}

// Validate the complete file before opening a write transaction.
export function restoreRows({ days, goals, favorites, products }) {
  check(days && typeof days === 'object' && !Array.isArray(days));
  const rows = [];
  for (const [date, entries] of Object.entries(days)) {
    check(/^\d{4}-\d{2}-\d{2}$/.test(date) && new Date(date).toISOString().slice(0, 10) === date);
    rows.push(['day:' + date, validateDay(entries)]);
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
