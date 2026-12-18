// Keep meals, favorites and daily goals in this browser profile.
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

async function transaction(mode, action) {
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

export async function readDays(from, to) {
  // Read keys and values together so a concurrent edit can't shift the dates.
  const range = IDBKeyRange.bound(`day:${from}`, `day:${to}`);
  let keys;
  const values = await transaction('readonly', (store) => {
    keys = store.getAllKeys(range);
    return store.getAll(range);
  });
  const days = {};
  values.forEach((entries, index) => {
    if (!Array.isArray(entries)) throw new Error('Invalid saved day');
    if (entries.length) days[keys.result[index].slice(4)] = entries;
  });
  return days;
}

export async function readDay(date) {
  const entries = await transaction('readonly', (store) => store.get(`day:${date}`));
  if (entries === undefined) return [];
  if (!Array.isArray(entries)) throw new Error('Invalid saved day');
  return entries;
}

export async function writeDay(date, entries, previous) {
  if (!Array.isArray(entries)) throw new TypeError('Expected diary entries');
  const key = `day:${date}`;
  let changed = false;
  await transaction('readwrite', (store) => {
    // Read and write together so another tab can't slip a meal in between.
    const request = store.get(key);
    request.onsuccess = () => {
      const saved = request.result === undefined ? [] : request.result;
      changed = previous !== undefined && JSON.stringify(saved) !== JSON.stringify(previous);
      if (!changed) store.put(entries, key);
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

export async function writeGoals(goals) {
  if (!goals || typeof goals !== 'object' || Array.isArray(goals)) throw new TypeError('Expected goals');
  await transaction('readwrite', (store) => store.put(goals, 'goals'));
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

export async function writeFavorites(ids) {
  if (!validIds(ids)) throw new TypeError('Expected positive food IDs');
  const next = [...ids];
  await transaction('readwrite', (store) => {
    // Check and replace in the same transaction so a bad record stays untouched.
    const request = store.get('favorites');
    request.onsuccess = () => {
      if (request.result !== undefined && !validIds(request.result)) store.transaction.abort();
      else store.put(next, 'favorites');
    };
    return request;
  });
}
