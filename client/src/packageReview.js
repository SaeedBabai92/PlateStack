import catalog from './packages.json' with { type: 'json' };

// Only an exact code can open a partial label. A saved correction takes priority.
const byCode = new Map((catalog.review ?? []).map(row => [row[0], row]));
export const reviewCount = byCode.size;

export function reviewPackage(code, ownFoods = []) {
  const row = byCode.get(code);
  if (!row || ownFoods.some(food => food.barcode === code)) return;
  const [barcode, name, kcal, protein, carbs, fat] = row;
  const food = { barcode, name, preparation: 'asIs', catalog: 'off', requiresReview: true };
  if (row.length === 6) food.per100g = { kcal, protein, carbs, fat };
  return food;
}
