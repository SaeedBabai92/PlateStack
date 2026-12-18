// Search both names in the local Fineli list, even when the app is offline.
import rows from './fineli.json' with { type: 'json' };

function normalize(text) {
  return text.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '')
    .replace(/(\d)[.,](\d)/g, '$1d$2').replace(/(\d)\s+%/g, '$1%')
    .replace(/[^a-z0-9%]+/g, ' ').trim();
}

// Normalize the two names once, not on every keystroke.
export const foods = new Map(rows.map(([id, fi, en, preparation, kcal, protein, carbs, fat]) => {
  const words = normalize(fi + ' ' + en).split(' ');
  const names = [fi, en].map((name) => normalize(name.split(',')[0]));
  return [id, { id, fi, en, preparation, per100g: { kcal, protein, carbs, fat }, words, names }];
}));

export function readQuery(input) {
  // Only prefill an unambiguous weight in grams. A fat percentage is part of the name.
  const weights = [...input.matchAll(/(?:^|\s)(\d+(?:[,.]\d{1,2})?)\s*(?:g|grams?|grammaa?)(?=\s|$)/gi)];
  if (weights.length !== 1) return { text: input.trim(), grams: '' };
  const text = input.replace(weights[0][0], ' ').trim();
  const grams = Number(weights[0][1].replace(',', '.'));
  const otherNumbers = text.replace(/\d+(?:[,.]\d+)?\s*%/g, '');
  const uncertain = /\d/.test(otherNumbers) || /[-–/]\s*$/.test(input.slice(0, weights[0].index));
  return { text, grams: grams > 0 && Number.isFinite(grams) && !uncertain ? grams : '' };
}

// Common forms used after a weight, for example "200 g kypsää kanaa".
const aliases = new Map([
  ['kanaa', 'kana'], ['broilerin', 'broileri'], ['broileria', 'broileri'],
  ['riisia', 'riisi'], ['perunaa', 'peruna'], ['makaronia', 'makaroni'],
  ['jauhelihaa', 'jauheliha'],
]);
const rawTerms = ['raaka', 'raakaa', 'raakana', 'raw'];
const cookedTerms = ['kypsa', 'kypsaa', 'kypsana', 'cooked'];

function matches({ words }, term) {
  if (term === 'kana') {
    return words.includes('chicken') || words.includes('broileri') || words.includes('kana');
  }
  if (['kanafilee', 'kananrinta', 'kanafile'].includes(term)) {
    return words.includes('chicken') && words.includes('breast');
  }
  return words.some((word) => word.startsWith(term));
}

function rank(food, term) {
  // Put the common breast cuts and plain ingredients before mixed dishes.
  if (['kana', 'kanafilee', 'chicken', 'broileri'].includes(term)
      && food.fi.startsWith('Broileri, rintafilee,') && food.fi.includes('nahaton')) return 0;
  if (food.fi.toLowerCase() === term || food.en.toLowerCase() === term) return 1;
  const main = food.names.includes(term) || (term === 'kana' && food.names.includes('broileri'));
  if (main) return food.preparation === 'asIs' ? 3 : 2;
  if (food.words.includes(term)) return 4;
  return 5;
}

export function searchFoods(text, filter = 'all') {
  const words = normalize(text).split(' ').filter(Boolean).map((word) => aliases.get(word) ?? word);
  const raw = words.some((word) => rawTerms.includes(word));
  const cooked = words.some((word) => cookedTerms.includes(word));
  const terms = words.filter((word) => !rawTerms.includes(word) && !cookedTerms.includes(word));
  if (!terms.length || (raw && cooked)) return [];
  const results = [];
  for (const food of foods.values()) {
    if (filter !== 'all' && food.preparation !== filter) continue;
    if (raw && food.preparation !== 'raw') continue;
    if (cooked && food.preparation !== 'cooked') continue;
    if (terms.every((term) => matches(food, term))) {
      results.push({ food, rank: rank(food, terms[0]) });
    }
  }
  results.sort((a, b) => a.rank - b.rank || a.food.fi.length - b.food.fi.length);
  return results.map(({ food }) => food);
}
