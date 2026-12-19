/** @file Stores the language in IndexedDB for the current browser profile and origin. */

function open() {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open('platestack', 1);
    let blocked = false;
    request.onupgradeneeded = () => request.result.createObjectStore('preferences');
    request.onblocked = () => {
      blocked = true;
      reject(new Error('Database upgrade blocked'));
    };
    request.onerror = () => reject(request.error);
    request.onsuccess = () => {
      // A blocked request can still succeed after the caller has given up.
      if (blocked) request.result.close();
      else resolve(request.result);
    };
  });
}

/** Runs one request and closes the connection after the transaction ends. */
async function transaction(mode, action) {
  const db = await open();
  try {
    return await new Promise((resolve, reject) => {
      const tx = db.transaction('preferences', mode);
      const request = action(tx.objectStore('preferences'));
      // A request can succeed even if its transaction is rolled back later.
      tx.oncomplete = () => resolve(request.result);
      tx.onabort = () => reject(tx.error ?? new Error('Transaction aborted'));
    });
  } finally {
    db.close();
  }
}

/** @returns {Promise<string | undefined>} The saved code, or undefined on first use. */
export function readLanguage() {
  return transaction('readonly', (store) => store.get('language'));
}

/** @param {'fi' | 'en'} language - Code to restore on the next launch. */
export function writeLanguage(language) {
  return transaction('readwrite', (store) => store.put(language, 'language'));
}

export function readDisplay() {
  return transaction('readonly', store => store.get('display'));
}

export function writeDisplay(value) {
  return transaction('readwrite', store => store.put(value, 'display'));
}
