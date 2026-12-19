// Developer-only refresh. The app reads the checked-in JSON without a network request.
import { readFileSync, renameSync, rmSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { validBarcode } from '../src/barcode.js';
import { labelName, packageValues, writeCatalog } from './import-packages.mjs';

const url = 'https://pikaproteiini.fi/data-export/valmisruoat.json';
const output = fileURLToPath(new URL('../src/pika.json', import.meta.url));

// https://pikaproteiini.fi/llms.txt specifies per 100 g for ready meals.
// The separate restaurant export is per portion and has no EAN identifiers.
export function readyMeal(item) {
  if (!validBarcode(item?.id) || /^0+$/.test(item.id)) return;
  if (typeof item.name !== 'string' || !/\p{L}/u.test(item.name)) return;
  // Some soup labels specify ml even though the export has a numeric weight.
  // Never infer a density or convert the values using a package's size.
  const volume = /\d\s*(?:[mcd]?l|litraa?|litres?|liters?)(?![\p{L}\d])/iu;
  if (volume.test(item.name) || volume.test(item.aka)) return;
  if (![item.kcal, item.protein, item.carbs, item.fat].every(Number.isFinite)) return;
  const values = packageValues({
    'energy-kcal_100g': item.kcal, proteins_100g: item.protein,
    carbohydrates_100g: item.carbs, fat_100g: item.fat,
  }, 'g');
  if (!values || !values[0]) return;

  const name = labelName({ product_name: item.name, brands: item.brand });
  const title = name.length <= 70 ? name : labelName({ product_name: item.name });
  if (title.length > 70) return;
  return [item.id, title, 'g', ...values];
}

export function readyMeals(data) {
  const { source, license, updated, count, items } = data;
  if (!/^https:\/\/(?:www\.)?pikaproteiini\.fi\/?$/.test(source) || !/^CC0\b/.test(license) ||
      !/^\d{4}-\d\d-\d\d$/.test(updated) || !Number.isFinite(Date.parse(updated)) ||
      new Date(updated).toISOString().slice(0, 10) !== updated ||
      !Array.isArray(items) || items.length !== count) {
    throw new Error('Unexpected Pikaproteiini source, license, date or count.');
  }
  const byCode = new Map();
  for (const item of items) {
    const row = readyMeal(item);
    if (!row) continue;
    const [code] = row;
    // Conflicting records for a code stay excluded even if one of them repeats.
    if (byCode.has(code) && JSON.stringify(byCode.get(code)) !== JSON.stringify(row)) {
      byCode.set(code, null);
    } else byCode.set(code, row);
  }
  const products = [...byCode.values()].filter(Boolean).sort(([a], [b]) => a.localeCompare(b));
  if (!products.length) throw new Error('No usable ready meals. Previous catalog kept.');
  return { source: 'Pikaproteiini', url, license: 'CC0', updated, products };
}

async function refresh(args) {
  let data;
  if (args.length === 0) {
    const response = await fetch(url, { signal: AbortSignal.timeout(30000) });
    if (!response.ok) throw new Error('Could not download ready meals: HTTP ' + response.status);
    data = await response.json();
  } else if (args.length === 2 && args[0] === '--input') {
    data = JSON.parse(readFileSync(args[1], 'utf8').replace(/^\uFEFF/, ''));
  } else throw new Error('Usage: node scripts/import-pika.mjs [--input valmisruoat.json]');

  const { products, ...metadata } = readyMeals(data);
  const temp = output + '.' + process.pid + '.tmp';
  try {
    writeCatalog(temp, metadata, products);
    renameSync(temp, output);
  } finally {
    rmSync(temp, { force: true });
  }
  console.log('Pikaproteiini', metadata.updated, { imported: products.length, skipped: data.count - products.length });
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  await refresh(process.argv.slice(2));
}
