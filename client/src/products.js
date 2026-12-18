import { validateDay } from './diary.js';
import { searchPortion } from './servings.js';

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

// Offer today's recipe at the same portion without changing the saved meal.
export function updatedRecipe(entry, products) {
  if (!entry.recipe) return;
  const key = productKey(entry);
  const saved = products.find(item => item.recipe && productKey(item) === key);
  if (!saved || JSON.stringify(saved.recipe) === JSON.stringify(entry.recipe)) return;
  // The new concentration can put a very large past portion over the calculation limit.
  if (!searchPortion(saved, { grams: entry.grams })) return;
  return { ...entry, recipe: saved.recipe, per100g: saved.per100g };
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
