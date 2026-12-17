/** @file SQLite statements shared by the Android client and the in-memory tests. */

export const createTable = `
  CREATE TABLE IF NOT EXISTS preferences (
    name TEXT PRIMARY KEY NOT NULL,
    value TEXT NOT NULL
  )
`;

export const selectLanguage = "SELECT value FROM preferences WHERE name = 'language'";

// The unique name keeps repeated language changes in a single row.
export const upsertLanguage = `
  INSERT INTO preferences (name, value) VALUES ('language', ?)
  ON CONFLICT(name) DO UPDATE SET value = excluded.value
`;
