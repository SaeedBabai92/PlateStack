import { foods } from './foodSearch.js';
import { preparationChoices, preparationLabel } from './preparations.js';

// Move preparation details to the second line only for known Fineli variants.
// Keep the full label in the editor, and do not rewrite personal or old labels.
function shortName(name, language) {
  if (language === 'en') {
    return name.replace(/, (boiled|fried|baked|oven[- ]baked|grilled|cooked|raw)\b.*/, '')
      .replace(/, \d+% of egg mass$/, '');
  }
  return name.replace(/, (keitetty|paistettu|grillattu|uunissa|raaka)\b[^,]*/, '')
    .replace(/, (ei rasvaa, )?suola(a|ton)$/, '')
    .replace(/, \d+ % kananmunan massasta$/, '')
    .replace(/^Broileri, rintafilee(, nahaton.*)?$/, 'Kanan rintafilee')
    .replace(/^Jauheliha, naudan(, vähärasvainen)?, rasvaa /, 'Naudan jauheliha ')
    .replace(/^Jauheliha, naudanpaisti, rasvaa /, 'Naudan paistijauheliha ')
    .replace(/^Jauheliha, broilerin$/, 'Kanan jauheliha');
}

export function mealRow(entry, t, language) {
  const food = foods.get(entry.fineliId);
  if (!food || !preparationChoices(food.id) || food.preparation !== entry.preparation ||
    Object.keys(food.per100g).some(key => food.per100g[key] !== entry.per100g[key])) {
    return { name: entry.name, preparation: entry.preparation === 'asIs' ? '' : t[entry.preparation] };
  }
  return { name: shortName(food[language], language), preparation: t[preparationLabel(food)] };
}

// The native scroll view keeps vertical gestures. Editing also works by tapping.
export function isEditSwipe(dx, dy) {
  return dx <= -56 && Math.abs(dy) < 32;
}
