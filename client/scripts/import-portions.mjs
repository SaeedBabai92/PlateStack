// Fineli v20 food measures, © 2015 THL, CC BY 4.0. MASS is grams per unit.
import assert from 'node:assert/strict';
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import foods from '../src/fineli.json' with { type: 'json' };

const folder = process.argv[2];
assert(folder, 'Usage: node scripts/import-portions.mjs <extracted Fineli folder>');

const units = ['KPL_S', 'KPL_M', 'KPL_L', 'KPL_VALM', 'DL', 'RKL', 'TL', 'PORTS', 'PORTM', 'PORTL'];
const portions = Object.fromEntries(foods.map(([id]) => [id, {}]));
const csv = readFileSync(join(folder, 'foodaddunit.csv'), 'utf8');
const lines = csv.trimEnd().split(/\r?\n/);
assert.equal(lines.shift(), 'FOODID;FOODUNIT;MASS');

for (const line of lines) {
  const [id, code, mass, extra] = line.split(';');
  assert(Object.hasOwn(portions, id), 'Unknown food ID: ' + id);
  assert(units.includes(code), 'Unknown unit: ' + code);
  assert(!Object.hasOwn(portions[id], code), 'Duplicate unit: ' + line);
  assert(extra === undefined && /^\d+(,\d{1,2})?$/.test(mass), 'Invalid row: ' + line);
  const grams = Number(mass.replace(',', '.'));
  assert(grams > 0 && Number.isFinite(grams), 'Invalid mass: ' + line);
  portions[id][code] = grams;
}

// Each v20 food has three portion sizes. Pieces and volume measures are optional.
const rows = [];
for (const [id, measures] of Object.entries(portions)) {
  assert(measures.PORTS && measures.PORTM && measures.PORTL, 'Missing portion for ' + id);
  rows.push('"' + id + '":' + JSON.stringify(measures));
}

writeFileSync(new URL('../src/portions.json', import.meta.url), '{\n' + rows.join(',\n') + '\n}\n');
console.log('Imported', lines.length, 'measures for', rows.length, 'foods.');
