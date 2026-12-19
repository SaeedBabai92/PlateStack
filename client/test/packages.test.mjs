import assert from 'node:assert/strict';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';
import { packageRow, importPackages } from '../scripts/import-packages.mjs';
import { validBarcode } from '../src/barcode.js';
import { parseEntry } from '../src/diary.js';
import { packageInfo, packageSearch, searchDiaryFoods, searchPackages } from '../src/foodSearch.js';
import { nutritionTotal } from '../src/nutrition.js';
import data from '../src/packages.json' with { type: 'json' };

// Synthetic label only for testing the importer, never shipped as a product.
const label = {
  code: '0036000291452', countries_tags: ['en:finland'], brands: 'Demo',
  product_name_fi: 'Testijuoma', product_name: 'Example drink', quantity: '0,5 l',
  nutriments: { 'energy-kcal_100g': 46, proteins_100g: 1.5, carbohydrates_100g: 10, fat_100g: 0 },
};

test('import requires a complete, plausible label and a valid code sold in Finland', () => {
  for (const change of [
    { code: 36000291452 }, { code: '0036000291453' }, { code: '00000000' },
    { countries_tags: ['en:sweden'] }, { product_name_fi: '', product_name: '' },
    { quantity: '' }, { serving_size: '100 g' }, { data_quality_errors_tags: ['en:nutrition-data-error'] },
  ]) assert.equal(packageRow({ ...label, ...change }), undefined);
  for (const change of [
    { proteins_100g: '' }, { proteins_100g: null }, { proteins_100g: -1 }, { fat_100g: 101 },
    { 'energy-kcal_100g': undefined, 'energy-kj_100g': 194 }, { 'energy-kcal_100g': 450 },
    { carbohydrates_100g: undefined, carbohydrates_prepared_100g: 10 },
  ]) assert.equal(packageRow({ ...label, nutriments: { ...label.nutriments, ...change } }), undefined);
});

test('missing pack sizes require a solid food category, never an assumed drink density', () => {
  const unknown = { ...label, quantity: '', product_name_fi: 'Keksi' };
  assert.equal(packageRow({ ...unknown, categories_tags: ['en:beverages'] }), undefined);
  assert.equal(packageRow({ ...unknown, categories_tags: ['en:biscuits-and-cakes'] })[2], 'g');
  assert.equal(packageRow({ ...unknown, categories_tags: ['en:biscuits-and-cakes', 'en:beverages'] }), undefined);
  assert.equal(packageRow({ ...unknown, nutrition_data_per: '100ml' })[2], 'ml');
});

test('package search keeps exact codes, brand, volume, and saved corrections', () => {
  const drink = packageRow(label);
  const snack = packageRow({ ...label, code: '96385074', quantity: '1 kg', product_name_fi: 'Mysli 10 %' });
  assert.deepEqual(drink, ['0036000291452', 'Demo Testijuoma', 'ml', 46, 1.5, 10, 0]);
  const search = packageSearch([drink, snack]);
  const [product] = search('0036000291452');
  assert.equal(search('testijuoma demo')[0], product);
  assert.equal(product.basis, 'ml');
  assert.equal(product.id, undefined);
  assert.equal(product.catalog, 'off');
  assert.equal(product.preparation, 'asIs');
  assert.equal(search('96385074')[0].name, 'Demo Mysli 10 %');
  assert.equal(search('mysli 10%')[0].barcode, '96385074');
  for (const text of ['mysli 1%', 'mysli kypsä', 'testijuoma raw', '', '00360002', '96385075']) {
    assert.deepEqual(search(text), [], text);
  }
  assert.deepEqual(search('Demo', 'raw'), []);
  assert.deepEqual(search('Demo', 'cooked'), []);
  const own = [{ ...product, name: 'Oma juoma' }];
  assert.deepEqual(search('0036000291452', 'all', own), []);
  assert.deepEqual(search('testijuoma', 'all', own), []);
  assert.equal(searchDiaryFoods(own, '0036000291452')[0].name, 'Oma juoma');
  const logged = parseEntry({ ...product, meal: 'breakfast', grams: 250, ...product.per100g });
  assert.equal(logged.basis, 'ml');
  assert.equal(nutritionTotal([logged]).kcal, 115);
});

test('JSON and tab-separated imports match and failed updates keep the previous catalog', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'ps-labels-'));
  try {
    const input = join(dir, 'input.json');
    const tsv = join(dir, 'input.tsv');
    const output = join(dir, 'packages.json');
    const flat = { ...label, ...label.nutriments };
    delete flat.nutriments;
    writeFileSync(tsv, Object.keys(flat).join('\t') + '\n' + Object.values(flat).join('\t') + '\n');
    writeFileSync(input, JSON.stringify({ products: [label, label] }));
    const date = '2026-12-19';
    assert.equal(await importPackages(input, output, date), 1);
    const expected = readFileSync(output, 'utf8');
    assert.equal(JSON.parse(expected).updated, date);
    assert.equal(await importPackages(tsv, output, date), 1);
    assert.equal(readFileSync(output, 'utf8'), expected);
    writeFileSync(input, JSON.stringify({ products: [label, { ...label, brands: 'Conflicting label' }] }));
    await assert.rejects(importPackages(input, output), /No complete Finnish/);
    assert.equal(readFileSync(output, 'utf8'), expected);
  } finally {
    rmSync(dir, { recursive: true });
  }
});

test('every shipped package resolves locally to its exact label and is usable in the diary', () => {
  assert.equal(packageInfo.source, 'Open Food Facts');
  assert.equal(packageInfo.license, 'ODbL 1.0');
  assert.ok(packageInfo.count > 0);
  assert.equal(new Set(data.products.map(row => row[0])).size, packageInfo.count);
  for (const [barcode, name, basis, kcal, protein, carbs, fat] of data.products) {
    assert.ok(validBarcode(barcode));
    const [food] = searchPackages(barcode);
    assert.equal(food.name, name);
    assert.equal(food.basis ?? 'g', basis);
    assert.deepEqual(food.per100g, { kcal, protein, carbs, fat });
    const parsed = parseEntry({ ...food, grams: 100, meal: 'lunch', ...food.per100g });
    assert.equal(parsed.barcode, barcode);
    assert.deepEqual(nutritionTotal([parsed]), food.per100g);
  }
});
