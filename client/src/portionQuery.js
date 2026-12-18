// Extract a measure for the form. Only the selected food can tell us its weight.
import { isCountableFood, readQuery } from './foodSearch.js';
import { voiceQuery } from './voiceQuery.js';

const units = new Map();
function register(unit, names) {
  for (const name of names.split(' ')) units.set(name, unit);
}
register('piece', 'kpl kappale kappaletta viipale viipaletta piece pieces slice slices');
register('pack', 'prk purkki purkkia paketti pakettia pkt pack packs tub tubs');
register('portion', 'annos annosta portion portions serving servings');
register('dl', 'dl desi desiä desilitra desilitraa');
register('ml', 'ml millilitra millilitraa');
register('tbsp', 'rkl ruokalusikka ruokalusikallista ruokalusikkaa tbsp tablespoon tablespoons');
register('tsp', 'tl teelusikka teelusikallista teelusikkaa tsp teaspoon teaspoons');

function sizeOf(word) {
  const name = word.toLowerCase();
  if (['pieni', 'pientä', 'small'].includes(name)) return 'small';
  if (['keskikokoinen', 'keskikokoista', 'medium'].includes(name)) return 'medium';
  if (['iso', 'isoa', 'suuri', 'suurta', 'large'].includes(name)) return 'large';
}

function otherAmount(text) {
  // A product's fat percentage is not another serving size.
  const rest = voiceQuery(text).replace(/\d+(?:[.,]\d+)?\s*%/g, '');
  return /\d|\b(puoli|half)\b/.test(rest) || rest.split(' ').some(word => units.has(word));
}

// Offer two separate reviews only when both sides give a clear amount.
export function twoFoods(query) {
  const parts = query.trim().split(/\s+(?:ja|and)\s+/i);
  if (parts.length !== 2) return null;
  for (const part of parts) {
    const request = portionQuery(part);
    if (!request.text || (!request.grams && !request.quantity)) return null;
  }
  return parts;
}

export function portionQuery(query) {
  const result = readQuery(query);
  if (result.text !== query.trim()) {
    // Keep an ambiguous gram query from becoming a count after removing "100 g".
    if (otherAmount(result.text)) return { text: result.text, grams: '' };
    return result;
  }

  const words = query.trim().replace(/^(?:puoli|half(?: an?)?)\s+/i, '0.5 ').split(/\s+/);
  const sizes = words.map(sizeOf).filter(Boolean);
  if (sizes.length > 1) return result;
  const size = sizes[0];
  if (size) words.splice(words.findIndex(sizeOf), 1);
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
      if (!isCountableFood(words.slice(1).join(' '))) continue;
      unit = 'piece';
    } else if (!suffix) words.splice(i + 1, 1);
    if (['-', '–', '/', 'minus', 'miinus'].includes(words[i - 1]?.toLowerCase())) return result;
    words.splice(i, 1);
    const text = words.join(' ');
    if (otherAmount(text)) return result;
    // A package must use its own label weight, never a typical piece or serving.
    if (unit === 'pack') {
      if (size) return result;
      return { text, grams: '', unit: 'piece', quantity, size: 'packSize' };
    }
    if (size) {
      if (unit !== 'piece' && unit !== 'portion') return result;
      return { text, grams: '', unit, quantity, size };
    }
    return { text, grams: '', unit, quantity };
  }
  const text = words.join(' ');
  if (size && isCountableFood(text)) return { text, grams: '', unit: 'piece', quantity: 1, size };
  return result;
}
