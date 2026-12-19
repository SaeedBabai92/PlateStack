// Schema 1 from github.com/psyzz/food-data-packs (encode.mjs and pick.mjs).
import { DatabaseSync } from 'node:sqlite';
import { validBarcode } from '../src/barcode.js';
import { catalogMetadata, labelName, packageBasis, packageValues, writeCatalog } from './import-packages.mjs';

export const packURL = 'https://github.com/psyzz/food-data-packs/releases/download/db/';

export function decodeLabel(code, item) {
  if (!validBarcode(code) || /^0+$/.test(code)) return;
  const row = {
    product_name: item.n || item.n_en || item.n_sv || item.n_de || item.n_fr || item.n_es || item.n_it,
    product_name_fi: item.n_fi,
    brands: item.b,
    quantity: item.q,
    serving_size: item.ss,
  };
  const fullName = labelName(row);
  if (!fullName || !/\p{L}/u.test(fullName)) return;
  // Do not truncate a distinguishing flavour or the fat percentage.
  const name = fullName.length > 70 ? labelName({ ...row, brands: '' }) : fullName;
  if (!name || name.length > 70) return;
  const identity = [code, name];
  const n = item.nu;
  const unit = String(item.eu ?? 'kJ').toLowerCase();
  if (!Array.isArray(n) || ![n[0], n[2], n[5], n[17]].every(Number.isFinite)) return identity;
  if (unit !== 'kj' && unit !== 'kcal') return identity;
  // The final field is declared energy in kJ or kcal. Never estimate missing energy from macros.
  const basis = packageBasis(row);
  const values = packageValues({
    'energy-kcal_100g': unit === 'kj' ? n[17] / 4.184 : n[17],
    proteins_100g: n[5], carbohydrates_100g: n[2], fat_100g: n[0],
  }, basis);
  if (!values || values.every(value => value === 0)) return identity;
  // A conflicting or missing unit needs a decision from the label before logging.
  return basis ? [...identity, basis, ...values] : [...identity, ...values];
}

export function importPack(file, pack, output, date = new Date().toISOString().slice(0, 10)) {
  const db = new DatabaseSync(file, { readOnly: true, allowExtension: false });
  try {
    db.exec('PRAGMA trusted_schema = OFF; PRAGMA query_only = ON;');
    const meta = Object.fromEntries(db.prepare('SELECT key, value FROM meta').all().map(row => [row.key, row.value]));
    if (meta.country !== 'fi' || meta.schema_version !== '1' || meta.built_at !== pack.built_at) {
      throw new Error('Unexpected Open Food Facts source or schema');
    }
    const products = [];
    const review = [];
    let count = 0;
    for (const { code, data } of db.prepare('SELECT code, data FROM products ORDER BY code').iterate()) {
      count++;
      const label = decodeLabel(code, JSON.parse(data));
      if (!label) continue;
      if (label.length === 7) products.push(label);
      else review.push(label);
    }
    if (count !== pack.products || count !== Number(meta.products)) throw new Error('Incomplete Finland pack');
    const metadata = {
      ...catalogMetadata(date), snapshot: packURL + pack.full.file, sha256: pack.full.sha256,
      built: meta.built_at, sourceRows: count,
    };
    writeCatalog(output, metadata, products, review);
    const needsUnit = review.filter(row => row.length === 6).length;
    return { complete: products.length, needsUnit, nameOnly: review.length - needsUnit,
      skipped: count - products.length - review.length };
  } finally {
    db.close();
  }
}
