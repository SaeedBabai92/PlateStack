import test from 'node:test';
import assert from 'node:assert/strict';
import { decodeLabel } from '../scripts/finland-pack.mjs';
import { packageBasis } from '../scripts/import-packages.mjs';
import data from '../src/packages.json' with { type: 'json' };
import { validBarcode } from '../src/barcode.js';
import { reviewCount, reviewPackage } from '../src/packageReview.js';
import { parseEntry } from '../src/diary.js';
import { labelDifference, productToRemember } from '../src/foodChecks.js';
import { searchPackages } from '../src/foodSearch.js';
import { portionQuery } from '../src/portionQuery.js';

// The array positions match schema 1 in the offline pack. Only the test uses this label.
const code = '0036000291452';
const nu = Array(18).fill(null);
nu[0] = 2;
nu[2] = 10;
nu[5] = 5;
nu[17] = 326.352;
const item = { n: 'Oat drink', n_fi: 'Kaurajuoma', q: '1 l', nu };

test('read kJ and kcal in the correct slots, keeping pack units separate', () => {
  const values = [78, 5, 10, 2];
  assert.deepEqual(decodeLabel(code, item), [code, 'Kaurajuoma', 'ml', ...values]);
  assert.deepEqual(decodeLabel(code, { ...item, eu: 'kcal', nu: [...nu.slice(0, 17), 78], q: '200 g' }),
    [code, 'Kaurajuoma', 'g', ...values]);
  for (const q of [undefined, '500 ml (518 g)', 'one bottle']) {
    assert.deepEqual(decodeLabel(code, { ...item, q }), [code, 'Kaurajuoma', ...values]);
  }
  assert.equal(packageBasis({ quantity: '250 grams' }), 'g');
  assert.equal(packageBasis({ quantity: '1 litre' }), 'ml');
  assert.equal(packageBasis({ quantity: '100 g', serving_size: '1 dl' }), undefined);
});

test('reject invalid codes and never fill missing or implausible nutrients with zeroes', () => {
  for (const invalid of ['0036000291451', '00000000', 'ABC', 36000291452]) {
    assert.equal(decodeLabel(invalid, item), undefined);
  }
  assert.equal(decodeLabel(code, { ...item, n: '', n_fi: '' }), undefined);
  for (const change of [{ eu: 'other' }, { nu: [] }, { nu: Array(18).fill(0) },
    { nu: [...nu.slice(0, 17), 5000] }, { nu: [null, ...nu.slice(1)] }]) {
    assert.deepEqual(decodeLabel(code, { ...item, ...change }), [code, 'Kaurajuoma']);
  }
});

test('every partial barcode needs review, never shadows a correction or enters the diary by itself', () => {
  const seen = new Set(data.products.map(row => row[0]));
  assert.equal(reviewCount, data.review?.length ?? 0);
  for (const [barcode, name, ...numbers] of data.review ?? []) {
    assert.equal(seen.has(barcode), false);
    seen.add(barcode);
    assert.ok(validBarcode(barcode));
    assert.equal(portionQuery(barcode).text, barcode);
    const food = reviewPackage(barcode);
    assert.equal(food.name, name);
    assert.equal(food.requiresReview, true);
    assert.equal(food.basis, undefined);
    assert.deepEqual(searchPackages(barcode), []);
    assert.equal(reviewPackage(barcode, [{ barcode }]), undefined);
    const form = { ...food, grams: '100', meal: 'lunch' };
    assert.equal(parseEntry(form), null);
    if (numbers.length) {
      const { kcal, protein, carbs, fat } = food.per100g;
      assert.deepEqual([kcal, protein, carbs, fat], numbers);
      for (const basis of ['ml', 'g']) {
        const saved = parseEntry({ ...form, ...food.per100g, basis });
        assert.equal(saved.basis ?? 'g', basis);
        assert.equal(productToRemember(saved, food), saved);
      }
    } else {
      assert.equal(food.per100g, undefined);
      const saved = parseEntry({ ...form, kcal: 44, fat: 0, carbs: 10, protein: 1 });
      assert.equal(labelDifference(saved, food), null);
      assert.equal(productToRemember(saved, food), saved);
    }
  }
  assert.equal(reviewPackage(''), undefined);
});

test('every complete code can be searched as typed, including the UPC-A representation', () => {
  for (const [barcode] of data.products) {
    const input = barcode.length === 13 && barcode.startsWith('0') ? barcode.slice(1) : barcode;
    const query = portionQuery(input);
    assert.equal(query.text, barcode);
    assert.equal(searchPackages(query.text)[0].barcode, barcode);
    assert.equal(reviewPackage(barcode), undefined);
  }
});
