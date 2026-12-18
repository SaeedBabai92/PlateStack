import { validateDay } from './diary.js';

// A barcode identifies a package even if the user corrects its name later.
export function productKey(entry) {
  if (entry.barcode) return 'product:barcode:' + entry.barcode;
  const kind = entry.recipe ? 'recipe' : 'label';
  return ['product', kind, entry.basis ?? 'g', entry.preparation, entry.name.trim().toLowerCase()].join(':');
}

export function validateProduct(entry) {
  validateDay([entry]);
  if (entry.fineliId !== undefined) throw new Error('Expected a manual food');
  return entry;
}

// Older versions only kept products in the diary. Read days oldest first so
// the latest label wins. Updating a label never changes a previous meal.
export function productsFromDays(days) {
  const products = new Map();
  for (const entries of days) {
    for (const entry of validateDay(entries)) {
      if (!entry.fineliId) products.set(productKey(entry), entry);
    }
  }
  return products;
}
