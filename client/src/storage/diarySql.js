// Store meals by date. Favorites and goals are shared across days.
function validIds(ids) {
  if (!Array.isArray(ids)) return false;
  for (const id of ids) {
    if (!Number.isSafeInteger(id) || id <= 0) return false;
  }
  return true;
}

// Store each local date as one row so an edit replaces the entire day atomically.
export function createSqlDiary(openDatabase) {
  let connection;

  async function open() {
    const db = await openDatabase();
    try {
      await db.execAsync(`
        CREATE TABLE IF NOT EXISTS diary (
          name TEXT PRIMARY KEY NOT NULL,
          value TEXT NOT NULL
        )
      `);
      return db;
    } catch (error) {
      await db.closeAsync();
      throw error;
    }
  }

  function database() {
    connection ??= open().catch((error) => {
      connection = undefined;
      throw error;
    });
    return connection;
  }

  async function read(key) {
    const db = await database();
    const row = await db.getFirstAsync('SELECT value FROM diary WHERE name = ?', key);
    return row ? JSON.parse(row.value) : undefined;
  }

  async function write(key, value) {
    const json = JSON.stringify(value);
    const db = await database();
    await db.runAsync(`
      INSERT INTO diary (name, value) VALUES (?, ?)
      ON CONFLICT(name) DO UPDATE SET value = excluded.value
    `, key, json);
  }

  async function readFavorites() {
    const saved = await read('favorites');
    if (saved === undefined) return [];
    if (!validIds(saved)) throw new TypeError('Expected positive food IDs');
    return saved;
  }

  return {
    readFavorites,
    async writeFavorites(ids) {
      if (!validIds(ids)) throw new TypeError('Expected positive food IDs');
      const next = [...ids];
      // Stop before replacing unreadable favorites with a new list.
      await readFavorites();
      await write('favorites', next);
    },
    async readDays(from, to) {
      // ISO date keys sort in calendar order, including across years.
      const db = await database();
      const rows = await db.getAllAsync(
        'SELECT name, value FROM diary WHERE name BETWEEN ? AND ? ORDER BY name',
        `day:${from}`, `day:${to}`
      );
      const days = {};
      for (const row of rows) {
        const entries = JSON.parse(row.value);
        if (!Array.isArray(entries)) throw new Error('Invalid saved day');
        if (entries.length) days[row.name.slice(4)] = entries;
      }
      return days;
    },
    async readDay(date) {
      const entries = await read(`day:${date}`);
      if (entries === undefined) return [];
      if (!Array.isArray(entries)) throw new Error('Invalid saved day');
      return entries;
    },
    async writeDay(date, entries) {
      if (!Array.isArray(entries)) throw new TypeError('Expected diary entries');
      await write(`day:${date}`, entries);
    },
    readGoals: () => read('goals'),
    async writeGoals(goals) {
      if (!goals || typeof goals !== 'object' || Array.isArray(goals)) throw new TypeError('Expected goals');
      await write('goals', goals);
    },
  };
}
