import test from 'node:test';
import assert from 'node:assert/strict';
import { parseEntry } from '../src/diary.js';
import { portionQuery } from '../src/portionQuery.js';
import { barcodeErrorKey } from '../src/foodChecks.js';
import { packageCode, validBarcode } from '../src/barcode.js';

test('verify EAN-8 and EAN-13, including leading zeroes', () => {
  for (const code of ['96385074', '4006381333931', '0036000291452']) {
    assert.equal(validBarcode(code), true);
  }
  for (const code of ['4006381333932', '96385075', '40063813339', ' 96385074', '9638507X', 96385074, '']) {
    assert.equal(validBarcode(code), false);
  }
});

test('UPC-A, spaced codes and scans use one EAN without guessing a portion', () => {
  const expected = '0036000291452';
  for (const input of ['036000291452', '0 36000 29145 2', '0 036000 291452', expected]) {
    assert.equal(packageCode(input), expected);
    assert.equal(barcodeErrorKey(input), null);
    assert.equal(portionQuery(input).text, expected);
    assert.equal(portionQuery(input).grams, '');
    const food = parseEntry({ name: 'Test', preparation: 'asIs', meal: 'lunch', grams: 100,
      kcal: 44, fat: 0, carbs: 10, protein: 1, barcode: input });
    assert.equal(food.barcode, expected);
  }
  assert.equal(packageCode('9638 5074'), '96385074');
  assert.equal(barcodeErrorKey('036000291453'), 'barcodeChecksum');
  assert.equal(packageCode('400 g kana'), '400 g kana');
  assert.equal(packageCode(null), null);
  assert.equal(packageCode('10036000291452'), '10036000291452');
});
