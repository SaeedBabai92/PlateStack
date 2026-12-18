import test from 'node:test';
import assert from 'node:assert/strict';
import { readFineli, pairedFoods } from '../scripts/fineliCsv.mjs';

const fi = 'id;name;energia, laskennallinen kJ (kJ);energia kcal, laskettu (kcal);proteiini (g);hiilihydraatti, imeytyvä (g);rasva (g)';
const en = 'id;name;energy kcal, calculated (kcal);protein, total (g);carbohydrate (g);fat, total (total lipid) (g)';
const fish = '812;Ahven;345;83;18.8;0;0.7';

test('pair by ID, handle quoted newlines, use the kcal column and accept decimal commas', () => {
  const a = readFineli('\ufeff' + fi + '\r\n' + fish + '\r\n153;Kaurahiutale;1610;385;14,7;60;6,8\r\n', 'fi');
  const b = readFineli(en + '\n153;"Oats; rolled\n";385;14.7;60;6.8\n812;Perch;83;18.8;0;0.7', 'en');
  assert.deepEqual(pairedFoods(a, b), [
    [153, 'Kaurahiutale', 'Oats; rolled', 385, 14.7, 60, 6.8],
    [812, 'Ahven', 'Perch', 83, 18.8, 0, 0.7],
  ]);
});

test('reject missing nutrients, partial rows, duplicates, unknown units and inconsistent exports', () => {
  for (const value of ['', 'N/A', '<0.1', '-1', '101']) {
    assert.throws(() => readFineli(fi + '\n' + fish.replace('18.8', value), 'fi'));
  }
  assert.throws(() => readFineli(fi + '\n' + fish + '\n' + fish, 'fi'));
  assert.throws(() => readFineli(fi + '\n812;Ahven;345', 'fi'));
  assert.throws(() => readFineli(fi.replace('proteiini (g)', 'proteiini (mg)') + '\n' + fish, 'fi'));
  const a = readFineli(fi + '\n' + fish, 'fi');
  for (const row of ['813;Perch;83;18.8;0;0.7', '812;Perch;82;18.8;0;0.7']) {
    assert.throws(() => pairedFoods(a, readFineli(en + '\n' + row, 'en')));
  }
});
