import { exportDiary, restoreRows } from '../backup.js';

export async function readSqlBackup(db) {
  const rows = await db.getAllAsync('SELECT name, value FROM diary ORDER BY name');
  return exportDiary(rows.map(row => [row.name, JSON.parse(row.value)]));
}

export async function restoreSqlBackup(db, data, previous) {
  const rows = restoreRows(data);
  // A failed write must roll back the entire restore, including the delete.
  await db.withExclusiveTransactionAsync(async tx => {
    if (await readSqlBackup(tx) !== previous) throw new Error('Diary changed');
    await tx.execAsync('DELETE FROM diary');
    for (const [key, value] of rows) {
      await tx.runAsync('INSERT INTO diary (name, value) VALUES (?, ?)', key, JSON.stringify(value));
    }
  });
}
