import { DatabaseSync } from 'node:sqlite';
import { createSqlDiary } from '../src/storage/diarySql.js';

// Run the Android queries and transactions in a fresh SQLite database for each test.
export function sqlite(t) {
  const db = new DatabaseSync(':memory:');
  t.after(() => db.close());
  const sql = {
    execAsync: statement => db.exec(statement),
    getFirstAsync: (query, ...values) => db.prepare(query).get(...values),
    getAllAsync: (query, ...values) => db.prepare(query).all(...values),
    runAsync: (query, ...values) => db.prepare(query).run(...values),
    async withExclusiveTransactionAsync(action) {
      db.exec('BEGIN');
      try {
        await action(sql);
        db.exec('COMMIT');
      } catch (error) {
        db.exec('ROLLBACK');
        throw error;
      }
    },
  };
  return { db, sql, diary: createSqlDiary(() => sql) };
}
