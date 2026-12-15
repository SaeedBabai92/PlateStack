import { openDatabaseAsync } from 'expo-sqlite';
import { createTable, selectLanguage, upsertLanguage } from './sql';

let connection;

async function open() {
  const db = await openDatabaseAsync('platestack.db');
  try {
    await db.execAsync(createTable);
    return db;
  } catch (error) {
    await db.closeAsync();
    throw error;
  }
}

function database() {
  // A failed open must not prevent a later retry.
  connection ??= open().catch((error) => {
    connection = undefined;
    throw error;
  });
  return connection;
}

export async function readLanguage() {
  const db = await database();
  return (await db.getFirstAsync(selectLanguage))?.value;
}

export async function writeLanguage(language) {
  const db = await database();
  await db.runAsync(upsertLanguage, language);
}
