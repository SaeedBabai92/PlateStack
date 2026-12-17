/** @file Exercises SQLite in memory and simulates browser storage failures. */

import assert from 'node:assert/strict';
import test from 'node:test';
import { DatabaseSync } from 'node:sqlite';
import { IDBFactory, IDBObjectStore } from 'fake-indexeddb';
import { readLanguage, writeLanguage } from '../src/storage/preferences.web.js';
import { createTable, selectLanguage, upsertLanguage } from '../src/storage/sql.js';

test('SQLite creates its table once and keeps one preference after updates', (t) => {
  const db = new DatabaseSync(':memory:');
  t.after(() => db.close());
  db.exec(createTable);
  assert.equal(db.prepare(selectLanguage).get(), undefined);
  const write = db.prepare(upsertLanguage);
  write.run('fi');
  db.exec(createTable);
  assert.equal(db.prepare(selectLanguage).get().value, 'fi');
  write.run('en');
  assert.equal(db.prepare(selectLanguage).get().value, 'en');
  assert.equal(db.prepare('SELECT COUNT(*) AS n FROM preferences').get().n, 1);
});

test('each web read reopens the store and sees the last saved value', async () => {
  globalThis.indexedDB = new IDBFactory();
  assert.equal(await readLanguage(), undefined);
  await writeLanguage('en');
  assert.equal(await readLanguage(), 'en');
  await writeLanguage('fi');
  assert.equal(await readLanguage(), 'fi');
});

test('blocked storage reports a failure and allows a later retry', async () => {
  globalThis.indexedDB = { open() { throw new Error('Storage disabled'); } };
  await assert.rejects(readLanguage(), /Storage disabled/);
  await assert.rejects(writeLanguage('en'), /Storage disabled/);
  globalThis.indexedDB = new IDBFactory();
  await writeLanguage('en');
  assert.equal(await readLanguage(), 'en');
});

test('an aborted transaction never replaces the saved value', async (t) => {
  globalThis.indexedDB = new IDBFactory();
  await writeLanguage('fi');
  const put = IDBObjectStore.prototype.put;
  t.mock.method(IDBObjectStore.prototype, 'put', function (...args) {
    const request = put.apply(this, args);
    request.onsuccess = () => this.transaction.abort();
    return request;
  });
  await assert.rejects(writeLanguage('en'));
  assert.equal(await readLanguage(), 'fi');
});
