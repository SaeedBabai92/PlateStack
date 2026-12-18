import test from 'node:test';
import assert from 'node:assert/strict';
import { validBarcode } from '../src/barcode.js';

test('verify EAN-8 and EAN-13, including leading zeroes', () => {
  for (const code of ['96385074', '4006381333931', '0036000291452']) {
    assert.equal(validBarcode(code), true);
  }
  for (const code of ['4006381333932', '96385075', '40063813339', ' 96385074', '9638507X', 96385074, '']) {
    assert.equal(validBarcode(code), false);
  }
});
