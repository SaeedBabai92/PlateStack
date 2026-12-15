export const createTable = `
  CREATE TABLE IF NOT EXISTS preferences (
    name TEXT PRIMARY KEY NOT NULL,
    value TEXT NOT NULL
  )
`;

export const selectLanguage = "SELECT value FROM preferences WHERE name = 'language'";

export const upsertLanguage = `
  INSERT INTO preferences (name, value) VALUES ('language', ?)
  ON CONFLICT(name) DO UPDATE SET value = excluded.value
`;
