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
      if (blocked) request.result.close();
      else resolve(request.result);
    };
  });
}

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

export function readLanguage() {
  return transaction('readonly', (store) => store.get('language'));
}

export function writeLanguage(language) {
  return transaction('readwrite', (store) => store.put(language, 'language'));
}
