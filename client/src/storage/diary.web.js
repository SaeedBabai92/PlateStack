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

export async function readDay(date) {
  const entries = await transaction('readonly', (store) => store.get(`day:${date}`));
  if (entries === undefined) return [];
  if (!Array.isArray(entries)) throw new Error('Invalid saved day');
  return entries;
}

export async function writeDay(date, entries) {
  if (!Array.isArray(entries)) throw new TypeError('Expected diary entries');
  await transaction('readwrite', (store) => store.put(entries, `day:${date}`));
}

export function readGoals() {
  return transaction('readonly', (store) => store.get('goals'));
}

export async function writeGoals(goals) {
  if (!goals || typeof goals !== 'object' || Array.isArray(goals)) throw new TypeError('Expected goals');
  await transaction('readwrite', (store) => store.put(goals, 'goals'));
}
