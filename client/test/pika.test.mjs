import assert from 'node:assert/strict';
import test from 'node:test';
import { readyMeal, readyMeals } from '../scripts/import-pika.mjs';
import { parseEntry } from '../src/diary.js';
import { nutritionTotal } from '../src/nutrition.js';
import catalog from '../src/pika.json' with { type: 'json' };

const item = {
  id: '0036000291452', name: 'Testiruoka 250 g', brand: 'Demo', weight: 250,
  kcal: 142, protein: 7, carbs: 15, fat: 6,
};
const sample = {
  updated: '2026-09-29', source: 'https://www.pikaproteiini.fi',
  license: 'CC0 / vapaa käyttö', count: 1, items: [item],
};

test('import only complete per-100-g meals, never restaurant portions or liquid packs', () => {
  const expected = [item.id, 'Demo Testiruoka 250 g', 'g', 142, 7, 15, 6];
  assert.deepEqual(readyMeal(item), expected);
  assert.deepEqual(readyMeal({ ...item, name: expected[1] }), expected);
  for (const change of [
    { id: '0036000291453' }, { id: '00000000' }, { id: 36000291452 }, { id: 'chain-wrap' },
    { name: '' }, { name: 'a'.repeat(71) }, { name: 'Keitto 300ml' }, { name: 'Keitto 1 L' },
    { name: 'Keitto 200 g (180 ml)' }, { aka: 'Soup 2 dl' },
    { kcal: null }, { carbs: '' }, { protein: undefined }, { fat: 869 }, { fat: -1 },
    { kcal: 565, protein: 10.6, carbs: 17, fat: 2 }, { kcal: 0, protein: 0, carbs: 0, fat: 0 },
  ]) assert.equal(readyMeal({ ...item, ...change }), undefined, JSON.stringify(change));
});

test('reject incomplete exports and new licenses, deduplicate identical labels and exclude conflicts', () => {
  for (const change of [
    { license: 'CC BY' }, { source: 'https://example.org' }, { count: 2 }, { items: null },
    { updated: '2026-02-29' }, { count: 0, items: [] }, { items: [{ id: 'bad' }] },
  ]) assert.throws(() => readyMeals({ ...sample, ...change }));
  const other = { ...item, id: '96385074' };
  const items = [other, item, { ...item, kcal: 140 }, other, item];
  const result = readyMeals({ ...sample, count: items.length, items });
  assert.deepEqual(result.products, [readyMeal(other)]);
});

test('each bundled Pikaproteiini meal has a distinct usable barcode and preserves its declared nutrition', () => {
  assert.equal(catalog.source, 'Pikaproteiini');
  assert.equal(catalog.license, 'CC0');
  assert.equal(catalog.url, 'https://pikaproteiini.fi/data-export/valmisruoat.json');
  assert.ok(catalog.products.length > 0);
  const codes = new Set();
  for (const [barcode, name, basis, kcal, protein, carbs, fat] of catalog.products) {
    assert.ok(!codes.has(barcode));
    codes.add(barcode);
    assert.equal(basis, 'g');
    assert.ok(name.length <= 70);
    const form = { barcode, name, basis, kcal, protein, carbs, fat, meal: 'lunch', preparation: 'asIs', grams: 100 };
    const saved = parseEntry(form);
    assert.equal(saved?.barcode, barcode);
    assert.deepEqual(nutritionTotal([saved]), { kcal, protein, carbs, fat });
  }
});
