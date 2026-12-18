// Fineli® v20, © 2015 Terveyden ja hyvinvoinnin laitos (THL), CC BY 4.0.
// https://fineli.fi/fineli/fi/avoin-data · https://creativecommons.org/licenses/by/4.0/
// Select names, preparation and four values per 100 g. Convert kJ to kcal and round.
import assert from 'node:assert/strict';
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const folder = process.argv[2];
assert(folder, 'Usage: node scripts/import-fineli.mjs <extracted Fineli folder>');

// Fineli v20 uses unquoted, semicolon-separated fields and decimal commas.
function* rows(file, header) {
  const bytes = readFileSync(join(folder, file));
  const lines = new TextDecoder('windows-1252').decode(bytes).trimEnd().split(/\r\n?|\n/);
  assert.equal(lines.shift(), header, 'Unexpected header in ' + file);
  const width = header.split(';').length;
  for (const line of lines) {
    const fields = line.split(';');
    assert.equal(fields.length, width, 'Invalid row in ' + file);
    yield fields;
  }
}

function displayName(name) {
  const text = name.replace(/^\(ARC\)\s*/, '').trim().replace(/\s+/g, ' ').toLowerCase();
  assert(text, 'Missing food name');
  return text[0].toUpperCase() + text.slice(1) + (name.startsWith('(ARC)') ? ' (ARC)' : '');
}

function preparation(processCode, name) {
  if (processCode === 'RAW') return 'raw';
  if (['BAK', 'BOIL', 'BOILDR', 'FRIE', 'GRIL', 'ROAS'].includes(processCode)) return 'cooked';

  // Some marinated meats are marked MIX. Only accept standalone preparation labels.
  const labels = name.split(', ');
  if (labels.includes('RAAKA')) return 'raw';
  if (labels.some((label) => ['KEITETTY', 'PAISTETTU', 'PAAHDETTU'].includes(label))) return 'cooked';
  return 'asIs';
}

const keys = ['ENERC', 'PROT', 'CHOAVL', 'FAT'];
const units = new Map(rows('component.csv', 'EUFDNAME;COMPUNIT;CMPCLASS;CMPCLASSP'));
for (const key of keys) {
  assert.equal(units.get(key), key === 'ENERC' ? 'KJ' : 'G', 'Unexpected unit for ' + key);
}

const english = new Map();
for (const [id, name, lang] of rows('foodname_EN.csv', 'FOODID;FOODNAME;LANG')) {
  assert(lang === 'EN' && !english.has(id), 'Invalid English name for ' + id);
  english.set(id, displayName(name));
}

// FOODNAME in food.csv is the Finnish name.
const foods = new Map();
const foodHeader = 'FOODID;FOODNAME;FOODTYPE;PROCESS;EDPORT;IGCLASS;IGCLASSP;FUCLASS;FUCLASSP';
for (const [id, name, , code] of rows('food.csv', foodHeader)) {
  assert(/^[1-9]\d*$/.test(id) && !foods.has(id) && english.has(id) && code, 'Invalid food ' + id);
  foods.set(id, { fi: displayName(name), en: english.get(id), state: preparation(code, name), values: {} });
}

const valueHeader = 'FOODID;EUFDNAME;BESTLOC;ACQTYPE;METHTYPE;METHIND';
for (const [id, key, value] of rows('component_value.csv', valueHeader)) {
  if (!keys.includes(key)) continue;
  const food = foods.get(id);
  assert(food && !(key in food.values) && /^\d+(,\d+)?$/.test(value), 'Invalid ' + key + ' for ' + id);
  // Shift the decimal point before rounding so that e.g. 1.005 g becomes 1.01 g.
  const hundredths = Number(value.replace(',', '.') + 'e2');
  const amount = Math.round(key === 'ENERC' ? hundredths / 4.184 : hundredths) / 100;
  assert(amount <= (key === 'ENERC' ? 1000 : 100), 'Out of range ' + key + ' for ' + id);
  food.values[key] = amount;
}

const output = [];
const skipped = [];
for (const [id, { fi, en, state, values }] of foods) {
  const nutrients = keys.map((key) => values[key]);
  if (nutrients.some((value) => value === undefined)) {
    skipped.push(id);
    continue;
  }
  output.push(JSON.stringify([Number(id), fi, en, state, ...nutrients]));
}

assert(output.length, 'No complete foods found');
writeFileSync(new URL('../src/fineli.json', import.meta.url), '[\n' + output.join(',\n') + '\n]\n');
console.log('Imported', output.length, 'foods. Missing nutrients for IDs:', skipped.join(', '));
