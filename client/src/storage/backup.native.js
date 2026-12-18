import { openDatabaseAsync } from 'expo-sqlite';
import { readSqlBackup, restoreSqlBackup } from './backupSql';

// A separate connection lets us close it without interrupting the open diary.
async function withDiary(action) {
  const db = await openDatabaseAsync('platestack.db', { useNewConnection: true });
  try {
    return await action(db);
  } finally {
    await db.closeAsync();
  }
}

export const readBackup = () => withDiary(readSqlBackup);
export const restoreBackup = (data, previous) => withDiary(db => restoreSqlBackup(db, data, previous));

export async function saveFile(name, text) {
  const { Directory } = require('expo-file-system');
  const folder = await Directory.pickDirectoryAsync();
  const file = folder.createFile(name, 'application/json');
  file.write(text);
  if (await file.text() !== text) throw new Error('Backup was not written completely');
}

export async function openFile() {
  const { File } = require('expo-file-system');
  const picked = await File.pickFileAsync({ mimeTypes: ['application/json', 'text/plain'] });
  return picked.canceled ? null : picked.result.text();
}
