// Keep meals, favorites and daily goals in this browser profile.
import { productKey, productsFromDays, validateProduct } from '../products.js';
import { demoGoals, nutrients } from '../diary.js';
import { checkUnchanged, validateChanges } from '../dayCopy.js';
import { validateMeals } from '../mealPreferences.js';

function open() {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open('platestack-diary', 1);
    let blocked = false;
    request.onupgradeneeded = () => request.result.createObjectStore('diary');
    request.onblocked = () => {
      blocked = true;
      reject(new Error('Diary database upgrade blocked'));
    };
    request.onerror = () => reject(request.error);
    request.onsuccess = () => {
      if (blocked) request.result.close();
      else resolve(request.result);
    };
  });
}

export async function transaction(mode, action) {
  const db = await open();
  try {
    return await new Promise((resolve, reject) => {
      const tx = db.transaction('diary', mode);
      const request = action(tx.objectStore('diary'));
      // A successful put can still be rolled back before the transaction commits.
      tx.oncomplete = () => resolve(request.result);
      tx.onabort = () => reject(tx.error ?? new Error('Diary transaction aborted'));
    });
  } finally {
    db.close();
  }
}

async function readRange(prefix, from, to) {
  // Read keys and values together so a concurrent edit can't shift the dates.
  const range = IDBKeyRange.bound(prefix + from, prefix + to);
  let keys;
  const values = await transaction('readonly', (store) => {
    keys = store.getAllKeys(range);
    return store.getAll(range);
  });
  const days = {};
  values.forEach((entries, index) => {
    if (!Array.isArray(entries)) throw new Error('Invalid saved day');
    if (entries.length) days[keys.result[index].slice(prefix.length)] = entries;
  });
  return days;
}

export const readDays = (from, to) => readRange('day:', from, to);
export const readPlans = (from, to) => readRange('plan:', from, to);

export async function readMeals() {
  const meals = await transaction('readonly', store => store.get('meals'));
  return meals === undefined ? undefined : validateMeals(meals);
}

export async function writeMeals(meals, previous) {
  validateMeals(meals);
  let changed = false;
  await transaction('readwrite', store => {
    const request = store.get('meals');
    request.onsuccess = () => {
      // Another tab might already have named the same custom meal slot.
      const saved = request.result === undefined ? {} : request.result;
      changed = previous !== undefined && JSON.stringify(saved) !== JSON.stringify(previous);
      if (!changed) store.put(meals, 'meals');
    };
    return request;
  });
  if (changed) {
    const error = new Error('Meals changed in another tab');
    error.name = 'MealsChangedError';
    throw error;
  }
}

// Check every source and destination first in the same transaction. A stale
// preview must never leave a partially copied week in the diary.
export async function updateDays(changes) {
  validateChanges(changes);
  await migrateProducts();
  let conflict;
  await transaction('readwrite', store => {
    const reads = changes.map(row => store.get(row.key));
    const last = reads[reads.length - 1];
    last.onsuccess = () => {
      try {
        reads.forEach(({ result }, i) => checkUnchanged(result === undefined ? [] : result, changes[i].before));
      } catch (error) {
        conflict = error;
        return;
      }
      for (const { key, after } of changes) {
        if (after === undefined) continue;
        if (after.length) store.put(after, key);
        else store.delete(key);
      }
    };
    return last;
  });
  if (conflict) throw conflict;
}

export async function readDay(date) {
  const entries = await transaction('readonly', (store) => store.get(`day:${date}`));
  if (entries === undefined) return [];
  if (!Array.isArray(entries)) throw new Error('Invalid saved day');
  return entries;
}

// Migrate before the first edit too: it might remove a product's only entry.
function migrateProducts() {
  return transaction('readwrite', (store) => {
    const ready = store.get('productsInitialized');
    ready.onsuccess = () => {
      if (ready.result === true) return;
      const days = store.getAll(IDBKeyRange.bound('day:', 'day;'));
      days.onsuccess = () => {
        for (const [key, entry] of productsFromDays(days.result)) store.put(entry, key);
        store.put(true, 'productsInitialized');
      };
    };
    return ready;
  });
}

export async function readProducts() {
  await migrateProducts();
  const range = IDBKeyRange.bound('product:', 'product;');
  const entries = await transaction('readonly', (store) => store.getAll(range));
  return entries.map(validateProduct);
}

export async function writeProduct(entry) {
  validateProduct(entry);
  await migrateProducts();
  await transaction('readwrite', (store) => store.put(entry, productKey(entry)));
}

export async function writeDay(date, entries, previous, productToRemember) {
  if (!Array.isArray(entries)) throw new TypeError('Expected diary entries');
  if (productToRemember) validateProduct(productToRemember);
  await migrateProducts();
  const key = `day:${date}`;
  let changed = false;
  await transaction('readwrite', (store) => {
    // Read and write together so another tab can't slip a meal in between.
    const request = store.get(key);
    request.onsuccess = () => {
      const saved = request.result === undefined ? [] : request.result;
      changed = previous !== undefined && JSON.stringify(saved) !== JSON.stringify(previous);
      if (changed) return;
      store.put(entries, key);
      // Repeating a meal must not replace a newer label with an old one.
      if (productToRemember) store.put(productToRemember, productKey(productToRemember));
    };
    return request;
  });
  if (changed) {
    const error = new Error('Diary day changed in another tab');
    error.name = 'DayChangedError';
    throw error;
  }
}

export function readGoals() {
  return transaction('readonly', (store) => store.get('goals'));
}

export async function writeGoals(goals, previous) {
  if (!goals || typeof goals !== 'object' || Array.isArray(goals)) throw new TypeError('Expected goals');
  let changed = false;
  await transaction('readwrite', (store) => {
    const request = store.get('goals');
    request.onsuccess = () => {
      // The form starts with the example goals until the first save.
      const saved = request.result === undefined ? demoGoals : request.result;
      changed = previous !== undefined && nutrients.some(key => saved?.[key] !== previous[key]);
      if (!changed) store.put(goals, 'goals');
    };
    return request;
  });
  if (changed) {
    const error = new Error('Goals changed in another tab');
    error.name = 'GoalsChangedError';
    throw error;
  }
}

function validIds(ids) {
  if (!Array.isArray(ids)) return false;
  for (const id of ids) {
    if (!Number.isSafeInteger(id) || id <= 0) return false;
  }
  return true;
}

export async function readFavorites() {
  const saved = await transaction('readonly', (store) => store.get('favorites'));
  if (saved === undefined) return [];
  if (!validIds(saved)) throw new TypeError('Expected positive food IDs');
  return saved;
}

export async function writeFavorites(ids, previous) {
  if (!validIds(ids) || (previous !== undefined && !validIds(previous))) {
    throw new TypeError('Expected positive food IDs');
  }
  let next = [...ids];
  await transaction('readwrite', (store) => {
    const request = store.get('favorites');
    request.onsuccess = () => {
      const saved = request.result === undefined ? [] : request.result;
      if (!validIds(saved)) return store.transaction.abort();
      // Apply only the stars changed in this tab to the latest list.
      if (previous !== undefined) {
        const added = next.filter(id => !previous.includes(id) && !saved.includes(id));
        const removed = previous.filter(id => !next.includes(id));
        next = [...added, ...saved.filter(id => !removed.includes(id))];
      }
      store.put(next, 'favorites');
    };
    return request;
  });
  return next;
}
