// Each button selects another Fineli food. Only link recipes with the same base ingredient.
// A baked dish alone does not prove that no fat was added. Check the recipe before labelling it.
import { defaultWeight, measuresFor } from './servings.js';

const groups = [
  { raw: 11565, ovenNoFat: 7549, friedNoFatUnsalted: 60157, friedWithFat: 7530 },
  { raw: 11564, friedNoFatUnsalted: 60158 },
  { raw: 60237, baked: 60244, grilled: 60245 },
  { raw: 34180, baked: 34209, grilled: 34208 },
  { raw: 30792, ovenNoFat: 30795, grilled: 30796 },
  { raw: 11563, baked: 30733, grilled: 7537 },
  { raw: 858, boiled: 8513, friedNoFat: 32937, friedWithFat: 8500 },
  { raw: 852, boiled: 34691, friedNoFat: 32939, friedWithFat: 8502 },
  { raw: 851, friedNoFat: 32938, friedWithFat: 8501 },
  { raw: 32704, friedNoFat: 7086 },
  { raw: 60238, friedNoFat: 60239 },
  { raw: 712, friedNoFat: 7190, friedNoFatUnsalted: 60155 },
  { raw: 711, friedNoFat: 7191, friedNoFatUnsalted: 60156 },
  { raw: 11562, friedNoFat: 29175, friedNoFatUnsalted: 31490 },
  { raw: 28945, friedNoFat: 29147, friedWithFat: 29148 },
  { raw: 28930, friedNoFat: 29126, friedNoFatUnsalted: 31489, friedWithFat: 29125 },
  { raw: 871, ovenNoFat: 33564, friedWithFat: 30184 },
  { dry: 11521, boiled: 1376, boiledUnsalted: 30346 },
  { dry: 156, boiled: 1379, boiledUnsalted: 1370 },
  { dry: 28910, boiled: 28911 },
  { dry: 117, boiled: 1372, boiledUnsalted: 30356 },
  { dry: 119, boiled: 1374, boiledUnsalted: 123 },
  { dry: 34713, boiled: 34714, boiledUnsalted: 34715 },
  { dry: 121, boiled: 1373, boiledUnsalted: 30357 },
  { dry: 31175, boiled: 31180, boiledUnsalted: 31179 },
  { dry: 29055, boiledUnsalted: 29056 },
  { raw: 205, boiled: 2033, boiledUnsalted: 11511 },
  { raw: 204, boiled: 28953, boiledUnsalted: 28954 },
  { raw: 28913, boiledUnsalted: 28955 },
  { raw: 30223, boiled: 30603, boiledUnsalted: 30602 },
  { raw: 324, boiled: 3347, boiledUnsalted: 3343 },
  { raw: 322, boiled: 3346, boiledUnsalted: 3342 },
  { raw: 300, boiled: 3341, boiledUnsalted: 29229 },
];

const choices = new Map();
for (const group of groups) {
  for (const id of Object.values(group)) choices.set(id, group);
}

export function preparationChoices(id) {
  return choices.get(id);
}

export function preparationLabel(food) {
  const group = choices.get(food.id);
  if (!group) return food.preparation;
  return Object.keys(group).find(key => group[key] === food.id);
}

// Rank only matching results for the same food. Never replace a specific search or a saved entry.
export function preferredPreparations(days) {
  const last = new Map();
  for (const date of Object.keys(days).sort()) {
    for (const { fineliId } of days[date]) {
      const group = choices.get(fineliId);
      if (group) last.set(group, fineliId);
    }
  }
  return last;
}

export function preferLastMatch(results, last) {
  const group = choices.get(results[0]?.id);
  if (!group) return results;
  const preferred = last.get(group);
  const index = results.findIndex(food => food.id === preferred);
  if (index <= 0) return results;
  return [results[index], ...results.slice(0, index), ...results.slice(index + 1)];
}

// The same number of grams is a new weighing, not a cooking yield estimate.
// A cup of dry rice and a cup of cooked rice have different weights.
export function changePreparation(values, food, language) {
  const next = {
    ...values, fineliId: food.id, name: food[language], preparation: food.preparation,
  };
  for (const [key, number] of Object.entries(food.per100g)) {
    next[key] = language === 'fi' ? String(number).replace('.', ',') : String(number);
  }
  if (values.serving) {
    const { unit, quantity, unitGrams } = values.serving;
    const grams = Number(String(unitGrams).replace(',', '.'));
    // Keep custom weights on this draft only, separately for each food and unit.
    const weights = values.preparationWeights ?? {};
    next.preparationWeights = {
      ...weights,
      [values.fineliId]: { ...weights[values.fineliId], [unit]: grams > 0 ? grams : '' },
    };
    const size = measuresFor(values.fineliId)[unit]?.find(item => item.grams === grams)?.label;
    const weight = weights[food.id]?.[unit] ?? defaultWeight(measuresFor(food.id)[unit], size);
    next.serving = { unit, quantity, unitGrams: weight ?? '' };
    next.grams = '';
  }
  return next;
}
