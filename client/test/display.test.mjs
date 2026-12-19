import test from 'node:test';
import assert from 'node:assert/strict';
import { indexedDB } from 'fake-indexeddb';
import { displayOptions } from '../src/display.js';
import { readDisplay, writeDisplay, readLanguage, writeLanguage } from '../src/storage/preferences.web.js';

test('a first run or unsupported display preference falls back to system and unfiltered foods', () => {
  for (const value of [undefined, null, {}, { theme: 'blue', preparation: 'done' }]) {
    assert.deepEqual(displayOptions(value), { theme: 'system', preparation: 'all' });
  }
});

test('theme and weighing preference survive reopening without replacing language', async () => {
  globalThis.indexedDB = indexedDB;
  await writeLanguage('en');
  assert.equal(await readDisplay(), undefined);
  for (const theme of ['system', 'dark', 'light']) {
    for (const preparation of ['all', 'raw', 'cooked', 'last']) {
      const value = { theme, preparation };
      await writeDisplay(displayOptions(value));
      assert.deepEqual(await readDisplay(), value);
      assert.equal(await readLanguage(), 'en');
    }
  }
});
