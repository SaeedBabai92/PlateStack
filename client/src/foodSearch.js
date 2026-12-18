// Search both names in the local Fineli list, even when the app is offline.
import rows from './fineli.json' with { type: 'json' };
import { validateDay } from './diary.js';
import { productKey } from './products.js';

function normalize(text) {
  return text.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '')
    .replace(/(\d)[.,](\d)/g, '$1d$2').replace(/(\d)\s+%/g, '$1%')
    .replace(/(\d)\s*[-–]\s*(\d+(?:d\d+)?%)/g, '$1to$2')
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

// Keep common spoken forms next to the word used in the food catalog.
const aliases = new Map();
function alias(name, forms) {
  for (const word of normalize(forms).split(' ')) aliases.set(word, name);
}
alias('kana', 'kanaa');
alias('kanafilee', 'kanafileetä kanafileitä kananfilee kananfileetä kananrintaa kananrinta');
alias('rintafilee', 'rintafileetä rintafileitä');
alias('broileri', 'broilerin broileria');
alias('riisi', 'riisiä');
alias('peruna', 'perunaa perunat perunoita perunan');
alias('makaroni', 'makaronia makaronit makaroneja');
alias('pasta', 'pastaa');
alias('jauheliha', 'jauhelihaa jauhelihan mince');
alias('tofu', 'tofua tofut');
alias('lohi', 'lohta lohen');
alias('omena', 'omenaa omenat omenoita');
alias('banaani', 'banaania banaanit banaaneja');
alias('kaurahiutale', 'kaurahiutaleet kaurahiutaleita kaurahiutaletta');
alias('proteiinijauhe', 'proteiinijauhetta proteiinijauheet');
alias('heraproteiini', 'heraproteiinia heraproteiinijauhe heraproteiinijauhetta');
alias('kaurapuuro', 'kaurapuuroa');
alias('maito', 'maitoa maidon');
alias('kevytmaito', 'kevytmaitoa');
alias('oliivioljy', 'oliiviöljyä');
alias('apple', 'apples');
alias('banana', 'bananas');
alias('potato', 'potatoes');
alias('rasvaton', 'rasvatonta rasvattoman');
alias('ruis', 'ruista rukiin');
alias('leipa', 'leipää leivän leivät leipiä');
alias('ruisleipa', 'ruisleipää ruisleivän ruisleivät ruisleipiä');
alias('rahka', 'rahkaa');
alias('raejuusto', 'raejuustoa');
alias('kananmuna', 'kanamuna kanamunaa kanamunat kanamunia kananmunaa kananmunat kananmunia');
alias('muna', 'munaa munat munia');
alias('valkuainen', 'valkuaista valkuaisen valkuaiset valkuaisia valkuaisten');
alias('keltuainen', 'keltuaista keltuaisen keltuaiset keltuaisia keltuaisten');
alias('munakas', 'omeletti munakasta');
alias('egg', 'eggs');
alias('white', 'whites');
alias('yolk', 'yolks');
alias('keitetty', 'keitettyä keitettynä keitetyt keitettyjä');
alias('paistettu', 'paistettua paistettuna paistetut paistettuja');
alias('raaka', 'keittämätön keittämätöntä keittämättömänä raakoja uncooked');
alias('kypsa', 'kypsiä kypsät kypsennettynä');
alias('kuorittu', 'kuorittua kuorittuna kuoritut kuorittuja');
alias('kuoreton', 'kuoretonta kuorettomana kuorettomat');
const rawTerms = ['raaka', 'raakaa', 'raakana', 'raw'];
const cookedTerms = ['kypsa', 'kypsaa', 'kypsana', 'cooked'];
const cookingMethods = ['keitetty', 'paistettu', 'boiled', 'fried'];

function foodWords(text) {
  const phrase = normalize(text)
    .replace(/\bkanan? (muna\w*)\b/g, 'kanan$1')
    .replace(/\b(?:kanan?)?munan ?(valku|keltu)/g, '$1')
    .replace(/\b(naudan|nauta)jauheliha(a|n)?\b/g, '$1 jauheliha')
    .replace(/\b(broilerin|kanan)jauheliha(a|n)?\b/g, 'broilerin jauheliha')
    .replace(/\b(?:ground|minced) (beef|pork|chicken)\b/g, '$1 mince')
    .replace(/\bproteiini jauhe/g, 'proteiinijauhe')
    .replace(/\btaysjyvamakaronia?\b/g, 'taysjyva makaroni')
    .replace(/\bkaura hiutale/g, 'kaurahiutale');
  const words = phrase.split(' ').filter(Boolean).map(word => aliases.get(word) ?? word);
  // Fineli also calls some pure beef products "steak mince". Keep blends separate.
  if (words.includes('jauheliha') || words.some(word => word.endsWith('%'))) {
    const beef = ['naudan', 'nauta', 'beef'];
    const pork = ['sian', 'sika', 'pork'];
    if (!words.some(word => pork.includes(word))) {
      return words.map(word => beef.includes(word) ? 'naudan' : word);
    }
    if (!words.some(word => beef.includes(word))) {
      return words.map(word => pork.includes(word) ? 'sian' : word);
    }
  }
  return words;
}

// Ignore preparation words only when checking if a leading number means pieces.
// The search still receives the full phrase to distinguish raw and cooked foods.
export function isCountableFood(text) {
  const modifiers = [...rawTerms, ...cookedTerms, ...cookingMethods, 'kuorineen', 'kuorittu', 'kuoreton'];
  const name = foodWords(text).filter(word => !modifiers.includes(word)).join(' ');
  return ['kananmuna', 'muna', 'valkuainen', 'keltuainen', 'omena', 'banaani', 'peruna',
    'egg', 'egg white', 'egg yolk', 'apple', 'banana', 'potato'].includes(name);
}

function queryWords(text) {
  const words = foodWords(text);
  // A count helps identify the food, but only an explicit gram weight fills the form.
  if (words.some(word => ['kananmuna', 'muna', 'egg', 'omena', 'banaani', 'peruna'].includes(word))) {
    if (/^(\d{1,2}|yksi|kaksi|kolme|nelja|viisi|kuusi|one|two|three|four|five|six)$/.test(words[0])) {
      words.shift();
      if (words[0] === 'kpl') words.shift();
    }
    if (words.at(-1) === 'kpl' && /^\d+$/.test(words.at(-2))) words.splice(-2);
  }
  return words;
}

function matches({ words, names }, term) {
  // A dish containing mince is a different food with different nutrients.
  if (term === 'jauheliha') return names[0] === 'jauheliha';
  if (term === 'muna' || term === 'egg' || term === 'kananmuna') {
    return words.includes('kananmuna') || words.includes('kananmunan') || words.includes(term);
  }
  if (term === 'proteiinijauhe') {
    return words.some(word => word.endsWith('proteiinijauhe') || word === 'heraproteiinikonsentraatti');
  }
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
  if (term === 'tofu' && food.names[0] === 'tofu') return 0;
  if (['rahka', 'quark'].includes(term) && food.words.includes('maitorahka')
    && food.words.includes('maustamaton')) return 0;
  if (['muna', 'egg', 'kananmuna'].includes(term) && food.names.includes('kananmuna')) return 0;
  if (['maito', 'kevytmaito', 'milk'].includes(term) && food.names.includes('maito') && food.preparation === 'asIs'
    && !food.words.includes('vuohenmaito')) return 0;
  if (['kaura', 'oats'].includes(term) && food.names.includes('kaurahiutale')) return 0;
  if (['kana', 'kanafilee', 'chicken', 'broileri'].includes(term)
      && food.fi.startsWith('Broileri, rintafilee,') && food.fi.includes('nahaton')) return 0;
  if (food.fi.toLowerCase() === term || food.en.toLowerCase() === term) return 1;
  const main = food.names.includes(term) || (term === 'kana' && food.names.includes('broileri'));
  if (main) return food.preparation === 'asIs' ? 3 : 2;
  if (food.words.includes(term)) return 4;
  return 5;
}

// Allow one missing, extra, swapped or incorrect letter in a longer word.
function oneTypo(a, b) {
  if (Math.abs(a.length - b.length) > 1) return false;
  if (a.length < b.length) return oneTypo(b, a);
  let i = 0;
  while (i < a.length && a[i] === b[i]) i++;
  if (a.length > b.length) return a.slice(i + 1) === b.slice(i);
  if (a.slice(i + 1) === b.slice(i + 1)) return true;
  return a[i] === b[i + 1] && a[i + 1] === b[i] && a.slice(i + 2) === b.slice(i + 2);
}

const catalog = [...foods.values()];
const vocabulary = new Set([...catalog.flatMap(food => food.words), ...aliases.keys()]);

function suggestions(terms) {
  const unknown = terms.filter(term => /^[a-z]{5,}$/.test(term) && !vocabulary.has(term));
  if (unknown.length !== 1) return [];
  const alternatives = new Set();
  for (const word of vocabulary) {
    if (oneTypo(unknown[0], word)) alternatives.add(aliases.get(word) ?? word);
  }
  return [...alternatives].map(word => terms.map(term => term === unknown[0] ? word : term));
}

export function findFoods(text, filter = 'all') {
  const words = queryWords(text);
  const raw = words.some((word) => rawTerms.includes(word));
  const cooked = words.some(word => cookedTerms.includes(word) || cookingMethods.includes(word));
  const terms = words.filter((word) => !rawTerms.includes(word) && !cookedTerms.includes(word));
  if (!terms.length || (raw && cooked)) return { results: [], approximate: false };
  const candidates = catalog.filter(food =>
    (filter === 'all' || food.preparation === filter) &&
    (!raw || food.preparation === 'raw') && (!cooked || food.preparation === 'cooked'));
  const results = new Map();
  function collect(query) {
    const main = query.find(term => !cookingMethods.includes(term) && term !== 'rasvaton') ?? query[0];
    for (const food of candidates) {
      if (!query.every(term => matches(food, term))) continue;
      const score = rank(food, main);
      if (!results.has(food) || score < results.get(food)) results.set(food, score);
    }
  }

  collect(terms);
  const approximate = !results.size;
  // Only suggest corrections for one unknown word. Keep numbers and known words exact.
  if (approximate) {
    for (const suggestion of suggestions(terms)) collect(suggestion);
  }
  const sorted = [...results.keys()].sort((a, b) => results.get(a) - results.get(b) || a.fi.length - b.fi.length);
  return { results: sorted, approximate: approximate && sorted.length > 0 };
}

export function searchFoods(text, filter) {
  return findFoods(text, filter).results;
}

function foodKey(entry) {
  return entry.fineliId ?? productKey(entry);
}

export function recentFoods(entries, limit) {
  const recent = new Map();
  for (const entry of entries) {
    const key = foodKey(entry);
    recent.delete(key);
    recent.set(key, entry);
  }
  return [...recent.values()].reverse().slice(0, limit);
}

// Search results reuse the label. Only a tap on a recent food repeats its amount.
export function diaryFoods(days) {
  const products = new Map();
  const entries = [];
  for (const date of Object.keys(days).sort()) {
    for (const entry of validateDay(days[date])) {
      entries.push(entry);
      if (entry.fineliId) continue;
      const { name, preparation, per100g } = entry;
      const key = foodKey(entry);
      // When the label changes, prefer the most recent entry for this preparation.
      const product = { name, preparation, per100g };
      if (entry.basis) product.basis = entry.basis;
      if (entry.barcode) product.barcode = entry.barcode;
      if (entry.recipe) product.recipe = entry.recipe;
      if (entry.serving) {
        const { unit, unitGrams } = entry.serving;
        product.serving = { unit, unitGrams };
      }
      products.delete(key);
      products.set(key, product);
    }
  }
  return {
    products: [...products.values()].reverse(),
    recent: recentFoods(entries, 5),
  };
}

export function searchDiaryFoods(products, text, filter) {
  const barcode = /^(?:\d{8}|\d{13})$/.test(text.trim());
  const terms = foodWords(text);
  if (!terms.length) return [];
  return products.filter(food => {
    if (filter !== 'all' && food.preparation !== filter) return false;
    if (barcode) return food.barcode === text.trim();
    const words = foodWords(food.name);
    return terms.every(term => {
      if (rawTerms.includes(term)) return food.preparation === 'raw';
      if (cookedTerms.includes(term)) return food.preparation === 'cooked';
      if (term === 'jauheliha') return words.includes(term);
      return words.some(word => word.startsWith(term));
    });
  });
}
