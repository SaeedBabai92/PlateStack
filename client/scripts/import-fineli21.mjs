// THL, Fineli 21.2 (16 September 2026), CC BY 4.0. Export both languages at 100 g.
import assert from 'node:assert/strict';
import { readFileSync, writeFileSync } from 'node:fs';
import base from './fineli20.json' with { type: 'json' };
import { pairedFoods, readFineli } from './fineliCsv.mjs';

const [fiFile, enFile] = process.argv.slice(2);
assert(fiFile && enFile, 'Usage: node scripts/import-fineli21.mjs <Finnish CSV> <English CSV>');
const fi = readFineli(readFileSync(fiFile, 'utf8'), 'fi');
const en = readFineli(readFileSync(enFile, 'utf8'), 'en');
const rows = pairedFoods(fi, en);
assert.equal(rows.length, 3994, 'Expected the complete Fineli 21.2 export');
// Guard against accidentally downloading a different serving size in both languages.
assert.deepEqual(fi.get(153)?.nutrients, [385, 14.7, 60, 6.8]);
assert.deepEqual(fi.get(8513)?.nutrients, [134, 12.6, 0.3, 9.2]);

// The result export omits the process code. Keep existing states by ID.
// Only mark new items raw or cooked where we know the preparation.
const states = new Map(base.map(([id, , , state]) => [id, state]));
for (const id of [60150, 60233, 60234, 60235, 60236, 60237, 60238, 60240, 60249]) {
  states.set(id, 'raw');
}
for (const id of [29107, 30802, 60155, 60156, 60157, 60158, 60191, 60192,
  60203, 60221, 60239, 60243, 60244, 60245, 60251, 60252]) {
  states.set(id, 'cooked');
}

// These English percentages disagree with the Finnish label for the same ID.
// Correct only text, never change the exported nutrient values.
function englishName(id, name) {
  if (fi.get(id).name.includes('paino ilman luita') && !name.includes('boneless')) {
    return name + ' (boneless weight)';
  }
  if ([29175, 31490, 32016, 32022].includes(id)) return name.replace('17%', '18%');
  if (id === 620) return name.replace('9% fat', '3.9% fat');
  if (id === 645) return name.replace('20-25% fat', '30% fat');
  if (id === 633) return name.replace('1o% fat', '10% fat');
  return name;
}

// The diary stores hundredths. Eight low-energy drinks have three decimal places in kcal.
const current = rows.map(([id, name, translation, kcal, protein, carbs, fat]) =>
  [id, name, englishName(id, translation), states.get(id) ?? 'asIs',
    Math.round(Number(kcal + 'e2')) / 100, protein, carbs, fat]);
const archived = base.filter(([id]) => !fi.has(id));
assert.equal(archived.length, 345, 'Check changed IDs before updating the catalog');

function save(file, foods) {
  const lines = foods.map(food => JSON.stringify(food));
  writeFileSync(new URL('../src/' + file, import.meta.url), '[\n' + lines.join(',\n') + '\n]\n');
}

save('fineli21.json', current);
save('archivedFoods.json', archived);
console.log(current.length, 'searchable foods and', archived.length, 'retired foods for saved favorites.');
