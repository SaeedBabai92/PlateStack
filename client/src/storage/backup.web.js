import { exportDiary, restoreRows } from '../backup.js';
import { transaction } from './diary.web.js';

// Read both lists in the same transaction so keys cannot shift between requests.
function readSnapshot(store, replace) {
  const keys = store.getAllKeys();
  const values = store.getAll();
  const snapshot = {};
  values.onsuccess = () => {
    try {
      const pairs = keys.result.map((key, index) => [key, values.result[index]]);
      snapshot.result = exportDiary(pairs);
      if (replace) replace(snapshot.result);
    } catch {
      store.transaction.abort();
    }
  };
  return snapshot;
}

export function readBackup() {
  return transaction('readonly', store => readSnapshot(store));
}

export async function restoreBackup(data, previous) {
  const rows = restoreRows(data);
  await transaction('readwrite', store => readSnapshot(store, current => {
    // Refuse to overwrite changes made in another tab during the preview.
    if (current !== previous) throw new Error('Diary changed');
    store.clear();
    for (const [key, value] of rows) store.add(value, key);
  }));
}

export async function saveFile(name, text) {
  const url = URL.createObjectURL(new Blob([text], { type: 'application/json' }));
  const link = document.createElement('a');
  link.href = url;
  link.download = name;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 30000);
}

export function openFile() {
  return new Promise((resolve, reject) => {
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = '.json,application/json';
    input.oncancel = () => resolve(null);
    input.onchange = () => {
      const file = input.files[0];
      if (!file) resolve(null);
      else file.text().then(resolve, reject);
    };
    input.click();
  });
}
