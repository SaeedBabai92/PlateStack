import test from 'node:test';
import assert from 'node:assert/strict';
import { parseLabel } from '../src/labelOcr.js';
import { canScanLabel, scanLabel } from '../src/labelScan.web.js';

const oats = [
  'Ravintosisältö / Näringsvärde 100 g',
  'Energia / Energi 1 540 kJ / 370 kcal',
  'Rasva / Fett 6,5 g',
  'josta tyydyttynyttä / varav mättat fett 1,3 g',
  'Hiilihydraattia / Kolhydrat 58 g',
  '- josta sokereita 1 g',
  'Ravintokuitua 11 g',
  'Proteiinia / Protein 14 g',
  'Suola 0 g',
].join('\n');
const expected = { basis: 'g', per100g: { kcal: 370, protein: 14, carbs: 58, fat: 6.5 } };

test('read a Finnish and Swedish label without mistaking sugars or saturates for totals', () => {
  assert.deepEqual(parseLabel(oats), expected);
  assert.deepEqual(parseLabel(oats.replace('6,5 g', '6 , 5g').replace('1 540 kJ / 370 kcal', '1540 kJ\n370 kcal')), expected);
});

test('join aligned ML Kit table cells even when columns arrive separately', () => {
  const labels = ['Nutrition per', 'Energy', 'Fat', 'Carbohydrates', 'Protein'];
  const amounts = ['100 ml', '192 kJ (46 kcal)', '1.5 g', '4.8g', '3.2g'];
  const lines = [
    ...amounts.map((text, i) => ({ text, left: 150, height: 24, top: i * 36 + 2 })),
    ...labels.map((text, i) => ({ text, left: 10, height: 26, top: i * 36 })),
  ];
  assert.deepEqual(parseLabel(lines), { basis: 'ml', per100g: { kcal: 46, fat: 1.5, carbs: 4.8, protein: 3.2 } });
  assert.deepEqual(parseLabel([...lines, { ...lines[2], left: 300, text: '3.0 g' }]), {});
});

test('a single numeric continuation line is usable, a second column is not', () => {
  const rows = '100g\nEnergy\n370 kcal\nTotal fat:\n6.5 g\nTotal carbohydrate 58 g\nProtein 14 g';
  assert.deepEqual(parseLabel(rows), expected);
  assert.deepEqual(parseLabel(rows.replace('Total fat:', 'Fat of which saturated')), {});
  assert.deepEqual(parseLabel(rows.replace('6.5 g', '6.5 g\n3 g')), {});
  assert.deepEqual(parseLabel(rows.replace('100g', '100 g/ml')), {});
});

test('never invent a unit or missing value or guess between competing columns', () => {
  for (const bad of [
    null, [], {}, '', [{ text: oats }], '100 g', oats + '\n' + oats,
    oats.replace('100 g', '100 g / 100 ml'), oats.replace('100 g', 'annos 100 g'),
    oats.replace('100 g', '100 g / 40 g'), oats.replace('100 g', '200 g'),
    oats.replace('100 g', '100 g prepared'), oats.replace('100 g', '100'),
    oats.replace('100 g', '100 g / annos'), oats.replace('100 g', '1.100 g'),
    oats.replace('58 g', '58 g 12 g'), oats.replace('6,5 g', '< 6.5 g'),
    oats.replace('6,5 g', '6.5 mg'), oats.replace('58 g', '5B g'),
    oats.replace('6,5 g', '6.555 g'), oats.replace('58 g', '158 g'),
    oats.replace('14 g', ''), oats.replace('14 g', '-14 g'),
    oats.replace('370 kcal', ''), oats.replace('370 kcal', '70 kcal'),
    oats.replace('1 540 kJ / 370 kcal', '75 kcal'),
    oats.replace('1 540 kJ / 370 kcal', '76 kJ / 75 kcal'),
    oats.replace('Energia / Energi 1 540 kJ / 370 kcal', '76 kJ\n370 kcal'),
  ]) assert.deepEqual(parseLabel(bad), {}, String(bad));
});

test('web does not advertise an unsupported camera operation', async () => {
  assert.equal(await canScanLabel(), false);
  assert.equal(await scanLabel(), null);
});
