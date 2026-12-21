import { openDatabaseAsync } from 'expo-sqlite';

let handle;
function connect() {
  handle ??= (async () => {
    const db = await openDatabaseAsync('plate-training.db');
    await db.execAsync('CREATE TABLE IF NOT EXISTS training (id INTEGER PRIMARY KEY, data TEXT NOT NULL)');
    return db;
  })().catch(error => { handle = null; throw error; });
  return handle;
}
export async function read() {
  const db = await connect();
  return (await db.getFirstAsync('SELECT data FROM training WHERE id=1'))?.data;
}
export async function write(text) {
  const db = await connect();
  await db.runAsync('INSERT OR REPLACE INTO training (id,data) VALUES (1,?)',text);
}
