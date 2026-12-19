/** @file Stores the language in the app's SQLite database on Android. */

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

/** Shares one connection even when two callers open the database at once. */
function database() {
  // A failed open must not prevent a later retry.
  connection ??= open().catch((error) => {
    connection = undefined;
    throw error;
  });
  return connection;
}

/** @returns {Promise<string | undefined>} The saved code, or undefined on first use. */
export async function readLanguage() {
  const db = await database();
  return (await db.getFirstAsync(selectLanguage))?.value;
}

/** @param {'fi' | 'en'} language - Code to restore on the next launch. */
export async function writeLanguage(language) {
  const db = await database();
  await db.runAsync(upsertLanguage, language);
}

export async function readDisplay() {
  const db = await database();
  const row = await db.getFirstAsync("SELECT value FROM preferences WHERE name = 'display'");
  return row ? JSON.parse(row.value) : undefined;
}

export async function writeDisplay(value) {
  const db = await database();
  await db.runAsync("INSERT OR REPLACE INTO preferences (name, value) VALUES ('display', ?)", JSON.stringify(value));
}
