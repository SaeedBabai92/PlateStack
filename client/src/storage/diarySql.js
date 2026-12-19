// Store meals by date. Favorites and goals are shared across days.
import { productKey, productsFromDays, validateProduct } from '../products.js';
import { checkUnchanged, validateChanges } from '../dayCopy.js';
import { validateMeals } from '../mealPreferences.js';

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

  async function migrateProducts() {
    if (await read('productsInitialized') === true) return;
    const db = await database();
    const days = await db.getAllAsync("SELECT value FROM diary WHERE name LIKE 'day:%' ORDER BY name");
    const products = productsFromDays(days.map(row => JSON.parse(row.value)));
    // A restart midway through the migration can safely retry the same rows.
    for (const [key, entry] of products) {
      await db.runAsync('INSERT OR IGNORE INTO diary (name, value) VALUES (?, ?)', key, JSON.stringify(entry));
    }
    await write('productsInitialized', true);
  }

  async function readRange(prefix, from, to) {
    // ISO date keys sort in calendar order, including across years.
    const db = await database();
    const rows = await db.getAllAsync(
      'SELECT name, value FROM diary WHERE name BETWEEN ? AND ? ORDER BY name',
      prefix + from, prefix + to
    );
    const days = {};
    for (const row of rows) {
      const entries = JSON.parse(row.value);
      if (!Array.isArray(entries)) throw new Error('Invalid saved day');
      if (entries.length) days[row.name.slice(prefix.length)] = entries;
    }
    return days;
  }

  return {
    readFavorites,
    async readProducts() {
      await migrateProducts();
      const db = await database();
      const rows = await db.getAllAsync("SELECT value FROM diary WHERE name LIKE 'product:%' ORDER BY name");
      return rows.map(row => validateProduct(JSON.parse(row.value)));
    },
    async writeProduct(entry) {
      validateProduct(entry);
      await migrateProducts();
      await write(productKey(entry), entry);
    },
    async writeFavorites(ids) {
      if (!validIds(ids)) throw new TypeError('Expected positive food IDs');
      const next = [...ids];
      // Stop before replacing unreadable favorites with a new list.
      await readFavorites();
      await write('favorites', next);
      return next;
    },
    readDays: (from, to) => readRange('day:', from, to),
    readPlans: (from, to) => readRange('plan:', from, to),
    async readMeals() {
      const meals = await read('meals');
      return meals === undefined ? undefined : validateMeals(meals);
    },
    async writeMeals(meals) {
      await write('meals', validateMeals(meals));
    },
    async updateDays(changes) {
      validateChanges(changes);
      await migrateProducts();
      const db = await database();
      // SQLite rolls back the entire batch if any date has changed or a write fails.
      await db.withExclusiveTransactionAsync(async tx => {
        for (const { key, before, after } of changes) {
          const row = await tx.getFirstAsync('SELECT value FROM diary WHERE name = ?', key);
          checkUnchanged(row ? JSON.parse(row.value) : [], before);
          if (after === undefined) continue;
          if (after.length) {
            await tx.runAsync('INSERT OR REPLACE INTO diary (name, value) VALUES (?, ?)', key, JSON.stringify(after));
          } else {
            await tx.runAsync('DELETE FROM diary WHERE name = ?', key);
          }
        }
      });
    },
    async readDay(date) {
      const entries = await read(`day:${date}`);
      if (entries === undefined) return [];
      if (!Array.isArray(entries)) throw new Error('Invalid saved day');
      return entries;
    },
    async writeDay(date, entries, previous, productToRemember) {
      if (!Array.isArray(entries)) throw new TypeError('Expected diary entries');
      if (productToRemember) validateProduct(productToRemember);
      await migrateProducts();
      const key = `day:${date}`;
      const db = await database();
      // Compare and save in one transaction so clear and undo cannot erase a newer edit.
      await db.withExclusiveTransactionAsync(async tx => {
        if (previous !== undefined) {
          const row = await tx.getFirstAsync('SELECT value FROM diary WHERE name = ?', key);
          checkUnchanged(row ? JSON.parse(row.value) : [], previous);
        }
        const save = 'INSERT OR REPLACE INTO diary (name, value) VALUES (?, ?)';
        await tx.runAsync(save, key, JSON.stringify(entries));
        if (productToRemember) {
          await tx.runAsync(save, productKey(productToRemember), JSON.stringify(productToRemember));
        }
      });
    },
    readGoals: () => read('goals'),
    async writeGoals(goals) {
      if (!goals || typeof goals !== 'object' || Array.isArray(goals)) throw new TypeError('Expected goals');
      await write('goals', goals);
    },
  };
}
