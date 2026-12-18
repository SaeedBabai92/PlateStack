// Extract a measure for the form. Only the selected food can tell us its weight.
import { readQuery } from './foodSearch.js';
import { voiceQuery } from './voiceQuery.js';

const units = new Map();
function register(unit, names) {
  for (const name of names.split(' ')) units.set(name, unit);
}
register('piece', 'kpl kappale kappaletta viipale viipaletta piece pieces slice slices');
register('portion', 'annos annosta portion portions serving servings');
register('dl', 'dl desi desiä desilitra desilitraa');
register('ml', 'ml millilitra millilitraa');
register('tbsp', 'rkl ruokalusikka ruokalusikallista ruokalusikkaa tbsp tablespoon tablespoons');
register('tsp', 'tl teelusikka teelusikallista teelusikkaa tsp teaspoon teaspoons');

const countable = new Set([
  'kananmuna', 'kananmunaa', 'kananmunat', 'kanan munaa', 'kanan muna', 'kanamuna', 'kanamunaa',
  'muna', 'munaa', 'munia', 'munat', 'egg', 'eggs',
  'valkuainen', 'valkuaista', 'keltuainen', 'keltuaista', 'egg white', 'egg whites', 'egg yolk', 'egg yolks',
  'omena', 'omenaa', 'apple', 'apples', 'banaani', 'banaania', 'banana', 'bananas',
  'peruna', 'perunaa', 'potato', 'potatoes',
]);

function otherAmount(text) {
  // A product's fat percentage is not another serving size.
  const rest = voiceQuery(text).replace(/\d+(?:[.,]\d+)?\s*%/g, '');
  return /\d/.test(rest) || rest.split(' ').some(word => units.has(word));
}

export function portionQuery(query) {
  const result = readQuery(query);
  if (result.text !== query.trim()) {
    // Keep an ambiguous gram query from becoming a count after removing "100 g".
    if (otherAmount(result.text)) return { text: result.text, grams: '' };
    return result;
  }

  const words = query.trim().split(/\s+/);
  for (let i = 0; i < words.length; i++) {
    const token = voiceQuery(words[i]);
    const match = token.match(/^(\d+(?:[.,]\d{1,2})?)([a-zäö]*)$/);
    if (!match) continue;
    const quantity = Number(match[1].replace(',', '.'));
    if (!(quantity > 0) || !Number.isFinite(quantity)) continue;
    const suffix = match[2];
    let unit = units.get(suffix || words[i + 1]?.toLowerCase());
    if (!unit) {
      if (i !== 0 || suffix) continue;
      const food = words.slice(1).join(' ').toLowerCase().replace(/^(keitettyä|keitetty|paistettua|paistettu|raakaa|boiled|fried|raw) /, '');
      if (!countable.has(food)) continue;
      unit = 'piece';
    } else if (!suffix) words.splice(i + 1, 1);
    if (['-', '–', '/', 'minus', 'miinus'].includes(words[i - 1]?.toLowerCase())) return result;
    words.splice(i, 1);
    const text = words.join(' ');
    if (otherAmount(text)) return result;
    return { text, grams: '', unit, quantity };
  }
  return result;
}
