// Developer-only import of Open Food Facts data. The app reads the generated file offline.
// Input: OFF API search JSON or the tab-separated CSV export (uncompressed).
import { createReadStream, readFileSync, writeFileSync } from 'node:fs';
import { createInterface } from 'node:readline';
import { pathToFileURL } from 'node:url';
import { validBarcode } from '../src/barcode.js';
import { macrosTooHigh, labelDifference } from '../src/foodChecks.js';

function labelValue(value) {
  const text = String(value).trim().replace(',', '.');
  if (!/^\d+(\.\d+)?$/.test(text)) return NaN;
  return Math.round(Number(text + 'e2')) / 100;
}

// OFF uses the suffix "_100g" for drinks too. Require a clear, consistent unit.
// Never convert between volume and weight or use the prepared product's table.
const solidFoods = new Set([
  'en:bars', 'en:biscuits-and-cakes', 'en:chocolates', 'en:crisps', 'en:nuts',
  'en:breakfast-cereals', 'en:corn-chips', 'en:puffed-salty-snacks', 'en:sandwiches',
  'en:steaks', 'en:fish-fillets', 'en:meat-balls', 'en:prepared-salads', 'en:rice-dishes',
  'en:pasta-dishes', 'en:gratins', 'en:frozen-potatoes', 'en:frozen-vegetables',
  'en:frozen-fruits', 'en:frozen-berries', 'en:canned-vegetables', 'en:canned-legumes',
]);

export function packageBasis(row) {
  const units = new Set();
  const description = [row.product_quantity_unit, row.quantity, row.serving_size].join(' ');
  for (const match of description.matchAll(/(?:^|[\s\d(])(ml|cl|dl|l|kg|g|gram|grams|grammaa|litre|litres|litra|litraa)\b/gi)) {
    units.add(/^(?:[mcd]?l|litr)/i.test(match[1]) ? 'ml' : 'g');
  }
  if (row.nutrition_data_per === '100ml') units.add('ml');
  if (units.size === 1) return [...units][0];
  // The public OFF sample omits pack sizes. Use its 100 g field only for
  // clearly solid foods. Skip drinks, sauces, soups and ambiguous products.
  const categories = String(row.categories_tags).split(',');
  if (!units.size && !categories.includes('en:beverages') && categories.some(tag => solidFoods.has(tag))) return 'g';
}

export function labelName(row) {
  const title = [row.product_name_fi, row.product_name, row.product_name_en]
    .find(text => typeof text === 'string' && text.trim())?.trim();
  const brand = String(row.brands || '').split(',')[0].trim();
  if (!title) return '';
  const name = title.toLowerCase().includes(brand.toLowerCase()) ? title : brand + ' ' + title;
  return name.replace(/\s+/g, ' ').trim();
}

export function packageRow(row) {
  if (!String(row.countries_tags).split(',').includes('en:finland')) return;
  if (String(row.data_quality_errors_tags ?? '').trim()) return;
  const code = row.code;
  const name = labelName(row);
  const basis = packageBasis(row);
  if (!validBarcode(code) || /^0+$/.test(code) || !basis || !name || name.length > 70) return;
  const values = packageValues(row, basis);
  if (values) return [code, name, basis, ...values];
}

export function packageValues(row, basis) {
  const nutrients = row.nutriments ?? row;
  const values = ['energy-kcal', 'proteins', 'carbohydrates', 'fat'].map(key =>
    labelValue(nutrients[key + '_100g']));
  const [kcal, protein, carbs, fat] = values;
  if (!values.every(Number.isFinite) || kcal > 1000 || Math.max(protein, carbs, fat) > 100) return;
  const food = { basis, per100g: { kcal, protein, carbs, fat } };
  if (macrosTooHigh(food) || labelDifference(food) !== null) return;
  return values;
}

async function* readRows(file, metadata) {
  if (file.endsWith('.json')) {
    const data = JSON.parse(readFileSync(file, 'utf8'));
    // Preserve the exact source for a snapshot of the public OFF database.
    if (typeof data.source === 'string' && data.source.startsWith('https://github.com/')) {
      metadata.snapshot = data.source;
    }
    yield* data.products;
    return;
  }

  // Read line by line so the whole world export does not need to fit in memory.
  const input = createInterface({ input: createReadStream(file), crlfDelay: Infinity });
  let columns;
  for await (const line of input) {
    if (!columns) {
      columns = line.replace(/^\uFEFF/, '').split('\t');
      if (!columns.includes('countries_tags') || !columns.includes('energy-kcal_100g')) {
        throw new Error('Expected the Open Food Facts tab-separated CSV header');
      }
    } else if (line.includes('en:finland')) {
      const fields = line.split('\t');
      if (fields.length !== columns.length) continue;
      yield Object.fromEntries(columns.map((key, index) => [key, fields[index]]));
    }
  }
}

export async function importPackages(file, output, updated = new Date().toISOString().slice(0, 10)) {
  const metadata = catalogMetadata(updated);
  const byCode = new Map();
  for await (const row of readRows(file, metadata)) {
    const label = packageRow(row);
    if (!label) continue;
    // Ambiguous labels for the same EAN need a manual check, not an arbitrary winner.
    if (byCode.has(row.code) && JSON.stringify(byCode.get(row.code)) !== JSON.stringify(label)) {
      byCode.set(row.code, null);
    } else byCode.set(row.code, label);
  }
  const products = [...byCode.values()].filter(Boolean).sort(([a], [b]) => a.localeCompare(b));
  writeCatalog(output, metadata, products);
  return products.length;
}

export function catalogMetadata(updated) {
  return {
    source: 'Open Food Facts',
    url: 'https://world.openfoodfacts.org/data',
    license: 'ODbL 1.0',
    licenseUrl: 'https://opendatacommons.org/licenses/odbl/1-0/',
    contentLicense: 'https://opendatacommons.org/licenses/dbcl/1-0/',
    updated,
  };
}

export function writeCatalog(output, metadata, products, review = []) {
  if (!products.length) throw new Error('No complete Finnish package labels. Previous catalog kept.');
  const lines = rows => rows.map(row => '    ' + JSON.stringify(row)).join(',\n');
  const extra = review.length ? ',\n  "review": [\n' + lines(review) + '\n  ]' : '';
  const header = JSON.stringify(metadata, null, 2).slice(0, -2);
  writeFileSync(output, header + ',\n  "products": [\n' + lines(products) + '\n  ]' + extra + '\n}\n');
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const file = process.argv[2];
  if (!file) throw new Error('Usage: node scripts/import-packages.mjs <OFF .json or .tsv>');
  const count = await importPackages(file, new URL('../src/packages.json', import.meta.url));
  console.log('Imported', count, 'Open Food Facts package labels for Finland.');
}
