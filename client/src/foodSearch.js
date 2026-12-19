// Search both names in the local Fineli list, even when the app is offline.
import archived from './archivedFoods.json' with { type: 'json' };
import rows from './fineli21.json' with { type: 'json' };
import { validateDay } from './diary.js';
import { productKey } from './products.js';
import { preparationChoices, preferLastMatch } from './preparations.js';
import packages from './packages.json' with { type: 'json' };

function normalize(text) {
  return text.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '')
    .replace(/(\d)[.,](\d)/g, '$1d$2').replace(/(\d)\s+%/g, '$1%')
    .replace(/(\d)\s*[-–]\s*(\d+(?:d\d+)?%)/g, '$1to$2')
    .replace(/[^a-z0-9%]+/g, ' ').trim();
}

// The Fineli recipes for these breast and leg cuts list the skin and added fat
// even when the short food name leaves them out. Other baked dishes can use oil.
const searchTags = {
  7549: 'rintafilee breast nahaton rasvalisatta',
  7530: 'fillet rasvassa',
  11565: 'fillet',
  60157: 'fillet',
  30795: 'rasvalisatta',
  33564: 'rasvalisatta',
};

// Normalize the two names once, not on every keystroke.
function indexFood([id, fi, en, preparation, kcal, protein, carbs, fat], version) {
  const finnish = normalize(fi);
  const words = (finnish + ' ' + normalize(en)).split(' ');
  if (searchTags[id]) words.push(...searchTags[id].split(' '));
  if (/\b(ilman rasva(a|lisaa)|ei rasvaa)\b/.test(finnish)) words.push('rasvalisatta');
  const names = [fi, en].map((name) => normalize(name.split(',')[0]));
  return [id, { id, fi, en, preparation, version, per100g: { kcal, protein, carbs, fat }, words, names }];
}

export const foods = new Map(rows.map(row => indexFood(row, '21.2')));
// Old favorites can still be opened, but never appear in a new search.
const retired = new Map(archived.map(row => indexFood(row, '20')));
export function favoriteFood(id) {
  return foods.get(id) ?? retired.get(id);
}

// A newer label (e.g. a different fat percentage) must not rename an old entry.
export function entryName(entry, language) {
  const food = favoriteFood(entry.fineliId);
  if (!food || Object.keys(food.per100g).some(key => food.per100g[key] !== entry.per100g[key])) return entry.name;
  return food[language];
}

export function readQuery(input) {
  // Only prefill an unambiguous weight in grams. A fat percentage is part of the name.
  const weights = [...input.matchAll(/(?:^|\s)([-–—−]?\d+(?:[,.]\d{1,2})?)\s*(?:g|grams?|grammaa?)(?=\s|$)/gi)];
  if (weights.length !== 1) return { text: input.trim(), grams: '' };
  const text = input.replace(weights[0][0], ' ').trim();
  const grams = Number(weights[0][1].replace(',', '.'));
  const otherNumbers = text.replace(/\d+(?:[,.]\d+)?\s*%/g, '');
  const negative = /(?:[-–—−/]|\bminus|\bmiinus)\s*$/i.test(input.slice(0, weights[0].index));
  if (!(grams > 0) || !Number.isFinite(grams) || negative || /\d/.test(otherNumbers)) {
    return { text, grams: '', invalidAmount: true };
  }
  return { text, grams };
}

// Keep common spoken forms next to the word used in the food catalog.
const aliases = new Map();
function alias(name, forms) {
  for (const word of normalize(forms).split(' ')) aliases.set(word, name);
}
alias('kana', 'kanaa kanan');
alias('kanafilee', 'kanafileetä kanafileitä broilerifilee broilerifileetä');
alias('rintafilee', 'rintafileetä rintafileitä');
alias('broileri', 'broilerin broileria');
alias('reisi', 'reittä reidet reiden');
alias('nahaton', 'nahatonta nahattomana skinless');
alias('riisi', 'riisiä');
alias('peruna', 'perunaa perunat perunoita perunan');
alias('makaroni', 'makaronia makaronit makaroneja');
alias('pasta', 'pastaa');
alias('jauheliha', 'jauhelihaa jauhelihan mince');
alias('tofu', 'tofua tofut');
alias('lohi', 'lohta lohen');
alias('omena', 'omenaa omenat omenoita');
alias('banaani', 'banaania banaanit banaaneja');
alias('kaura', 'kauraa');
alias('kaurahiutale', 'kaurahiutaleet kaurahiutaleita kaurahiutaletta');
alias('proteiinijauhe', 'proteiinijauhetta proteiinijauheet');
alias('heraproteiini', 'heraproteiinia heraproteiinijauhe heraproteiinijauhetta');
alias('kaurapuuro', 'kaurapuuroa');
alias('maito', 'maitoa maidon');
alias('kevytmaito', 'kevytmaitoa');
alias('oliivioljy', 'oliiviöljyä');
alias('suola', 'suolaa');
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
alias('kypsa', 'kypsiä kypsät kypsennettynä kypsennetty kypsennettyä');
alias('kuorittu', 'kuorittua kuorittuna kuoritut kuorittuja');
alias('kuoreton', 'kuoretonta kuorettomana kuorettomat');
const rawTerms = ['raaka', 'raakaa', 'raakana', 'raw'];
const cookedTerms = ['kypsa', 'kypsaa', 'kypsana', 'cooked'];
const cookingMethods = ['keitetty', 'paistettu', 'boiled', 'fried', 'uunissa', 'oven', 'baked', 'grilled', 'grillattu'];

function foodWords(text) {
  const phrase = normalize(text)
    .replace(/\bkanan? (muna\w*)\b/g, 'kanan$1')
    .replace(/\b(?:kanan?)?munan ?(valku|keltu)/g, '$1')
    .replace(/\b(?:kanan?|broilerin) ?(rinta|filee)(?:a|ta)?\b/g, 'kanafilee')
    .replace(/\b(?:kanan?|broilerin)?koipi ?(?:reisi|reitta)\b/g, 'koipi reisi')
    .replace(/\b(?:kanan?|broilerin)reisi\b/g, 'broileri reisi')
    .replace(/\b(?:kanan?|broilerin)koipi\b/g, 'broileri koipi')
    .replace(/\b(?:kanan?|broilerin)rintafilee(?:ta)?\b/g, 'kanafilee')
    .replace(/\b(?:ilman kuorta|without shell)\b/g, 'kuoreton')
    .replace(/\bhard ?boiled\b/g, 'boiled')
    .replace(/\b(?:ilman nahkaa|without skin)\b/g, 'nahaton')
    .replace(/\bwith skin\b/g, 'nahkoineen')
    .replace(/\b(?:ilman (?:lisattya )?(?:rasvaa|oljya|rasvalisaa)|(?:no|without) (?:added )?(?:fat|oil))\b/g, 'rasvalisatta')
    .replace(/\b(?:ilman luita|luuton|boneless)\b/g, 'boneless')
    .replace(/\bwith (?:added )?fat\b/g, 'rasvassa')
    .replace(/\b(naudan|nauta|sian|sika|porsaan)jauheliha(a|n)?\b/g, '$1 jauheliha')
    .replace(/\b(broilerin|kanan)jauheliha(a|n)?\b/g, 'broilerin jauheliha')
    .replace(/\b(?:ground|minced) (beef|pork|chicken)\b/g, '$1 mince')
    .replace(/\bproteiini jauhe/g, 'proteiinijauhe')
    .replace(/\btaysjyva ?(?:makaronia?|pastaa?)\b/g, 'taysjyva makaroni')
    .replace(/\bwhole ?(?:grain|wheat) (?:macaroni|pasta)\b/g, 'taysjyva makaroni')
    .replace(/\bkaura hiutale/g, 'kaurahiutale');
  let words = phrase.split(' ').filter(Boolean).map(word => aliases.get(word) ?? word);
  // Dry refers to the uncooked weight of grains and pasta, but also describes wine.
  const grains = ['riisi', 'rice', 'makaroni', 'macaroni', 'pasta', 'spagetti', 'spaghetti', 'kaurahiutale', 'kaura', 'oats'];
  if (words.some(word => grains.includes(word))) {
    words = words.map(word => ['kuiva', 'kuivaa', 'kuivana', 'dry'].includes(word) ? 'raaka' : word);
  }
  // Fineli also calls some pure beef products "steak mince". Keep blends separate.
  if (words.includes('jauheliha') || words.some(word => word.endsWith('%'))) {
    const beef = ['naudan', 'nauta', 'beef'];
    const pork = ['sian', 'sika', 'porsaan', 'pork'];
    if (words.some(word => beef.includes(word)) && words.some(word => pork.includes(word))) {
      const meatTerms = [...beef, ...pork, 'and', 'ja'];
      return [...words.filter(word => !meatTerms.includes(word)), 'sikanauta'];
    }
    return words.map(word => beef.includes(word) ? 'naudan' : pork.includes(word) ? 'sian' : word);
  }
  return words;
}

// Ignore preparation words only when checking if a leading number means pieces.
// The search still receives the full phrase to distinguish raw and cooked foods.
export function isCountableFood(text) {
  const modifiers = [...rawTerms, ...cookedTerms, ...cookingMethods,
    'kuorineen', 'kuorittu', 'kuoreton', 'rasvalisatta', 'rasvassa', 'suolaton'];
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
  if (term === 'sikanauta') return words.includes('sika') && words.includes('nauta');
  if (['beef', 'nauta', 'naudan'].includes(term) && words.includes('pork')) return false;
  if (['pork', 'sika', 'sian'].includes(term) && words.includes('beef')) return false;
  if (term.endsWith('%')) return words.includes(term);
  if (term === 'pasta' && names[0] === 'makaroni') return true;
  if (term === 'suola' && names[0] === 'ruokasuola') return true;
  if (term === 'kana' && words.includes('kananmuna')) return false;
  if (term === 'muna' || term === 'egg' || term === 'kananmuna') {
    return words.includes('kananmuna') || words.includes('kananmunan') || words.includes(term);
  }
  if (term === 'proteiinijauhe') {
    return words.some(word => word.endsWith('proteiinijauhe') || word === 'heraproteiinikonsentraatti');
  }
  if (term === 'kana') {
    return words.includes('chicken') || words.includes('broileri') || words.includes('kana');
  }
  if (term === 'kanafilee' || term === 'kanafile') {
    return words.includes('chicken') && (words.includes('breast') || names[0] === 'broilerifilee');
  }
  return words.some((word) => word.startsWith(term));
}

function rank(food, term) {
  // Put the common breast cuts and plain ingredients before mixed dishes.
  if (['suola', 'salt'].includes(term) && food.names[0] === 'ruokasuola') return -4;
  if (food.id === 7549) return -3;
  if (food.id === 11565) return -2;
  if (food.id === 60157) return -1;
  if (['thigh', 'reisi'].includes(term) && [60237, 60244, 60245].includes(food.id)) return -2;
  if (term === 'koipi' && [34180, 34208, 34209].includes(food.id)) return -2;
  if (['omena', 'apple'].includes(term) && [11060, 28941].includes(food.id)) return 0;
  if ((term === 'lohi' || term === 'salmon') && food.id === 871) return -2;
  if (food.id === 33564) return -1;
  if ([7530, 30795, 11521, 1376, 117, 1372].includes(food.id)) return -1;
  if (food.names[0] === 'jauheliha' && food.fi.startsWith('Jauheliha, naudan')) return 0;
  if (term === 'tofu' && [33501, 60159].includes(food.id)) return 0;
  if (['rahka', 'quark'].includes(term) && food.words.includes('maitorahka')
    && food.words.includes('maustamaton')) return 0;
  if (['muna', 'egg', 'kananmuna'].includes(term) && food.names.includes('kananmuna')) return 0;
  if (['maito', 'kevytmaito', 'milk'].includes(term) && food.names.includes('maito') && food.preparation === 'asIs'
    && !food.words.includes('vuohenmaito')) return 0;
  if (['kaura', 'oats'].includes(term) && food.names.includes('kaurahiutale')) return 0;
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
    let main = query.find(term => !cookingMethods.includes(term) && term !== 'rasvaton') ?? query[0];
    // A thigh, a drumstick and a whole leg have different food IDs.
    if (query.includes('thigh') && !query.includes('leg')) main = 'thigh';
    if (query.includes('reisi') && !query.includes('koipi')) main = 'reisi';
    if (query.includes('koipi') && !query.includes('reisi')) main = 'koipi';
    const chickenCut = !query.includes('jauheliha') && query.some(term => ['kana', 'chicken', 'broileri'].includes(term));
    const phrase = query.join(' ');
    for (const food of candidates) {
      if (chickenCut && food.names[0].startsWith('jauheliha')) continue;
      if (!query.every(term => matches(food, term))) continue;
      // "Olive oil" is a closer match than olives in oil.
      const exact = query.length > 1 && (normalize(food.en) === phrase || normalize(food.fi) === phrase);
      const score = exact ? -5 : rank(food, main);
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

function recentForMeal(entries, meal) {
  const latest = recentFoods(entries, 5);
  if (!meal) return latest;

  // Keep the five latest foods and add up to five suggestions for this meal.
  // When both lists contain a food, use this meal's last portion, even if older.
  const latestKeys = new Set(latest.map(foodKey));
  const sameMeal = recentFoods(entries.filter(entry => entry.meal === meal))
    .filter((entry, index) => index < 5 || latestKeys.has(foodKey(entry)));
  const shown = new Set(sameMeal.map(foodKey));
  return [...sameMeal, ...latest.filter(entry => !shown.has(foodKey(entry)))];
}

// Search results reuse the label. Only a tap on a recent food repeats its amount.
export function diaryFoods(days, meal) {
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
    recent: recentForMeal(entries, meal),
  };
}

function matchesLabel(food, terms, words) {
  return terms.every(term => {
    // A package can say "RAW" in its name without describing a raw ingredient.
    if (food.barcode && food.preparation === 'asIs' && (rawTerms.includes(term) || cookedTerms.includes(term))) {
      return words.includes(term) && normalize(food.name).split(' ').includes(term);
    }
    if (rawTerms.includes(term)) return food.preparation === 'raw';
    if (cookedTerms.includes(term)) return food.preparation === 'cooked';
    if (term === 'jauheliha' || term.endsWith('%')) return words.includes(term);
    if (term === 'kana') return words.includes('kana') || words.includes('kanafilee') || words.includes('broileri');
    return words.some(word => word.startsWith(term));
  });
}

const barcodePattern = /^(?:\d{8}|\d{13})$/;
export function searchDiaryFoods(products, text, filter = 'all') {
  const barcode = barcodePattern.test(text.trim());
  const terms = foodWords(text);
  if (!terms.length) return [];
  return products.filter(food => {
    if (filter !== 'all' && food.preparation !== filter) return false;
    if (barcode) return food.barcode === text.trim();
    return matchesLabel(food, terms, foodWords(food.name));
  });
}

export const packageInfo = {
  source: packages.source, license: packages.license, licenseUrl: packages.licenseUrl,
  updated: packages.updated, count: packages.products.length,
};

// Most labels need only plain words. Use the full ingredient parser for names
// that can contain compound food names or preparation phrases.
const meatLabels = /jauheliha|kana|broiler|koipi|sika|sian|porsaan|nauta|naudan|pork|beef|ground |minced /;
const packagePhrases = /munan|ilman|taysjyva|whole|kaura |proteiini |without |with |hard |luuton/;
function packageWords(name) {
  const text = normalize(name);
  if (meatLabels.test(text) || packagePhrases.test(text)) return foodWords(name);
  return text.split(' ').map(word => aliases.get(word) ?? word);
}

// EAN lookups never guess. The label is for the product as sold.
// Keep package data separate from Fineli, and never shadow a user's correction.
export function packageSearch(rows, catalog = 'off') {
  const byCode = new Map();
  for (const [barcode, name, basis, kcal, protein, carbs, fat] of rows) {
    const food = { barcode, name, preparation: 'asIs', catalog, per100g: { kcal, protein, carbs, fat } };
    if (basis === 'ml') food.basis = 'ml';
    byCode.set(barcode, food);
  }
  return indexPackages(byCode);
}

export function indexPackages(byCode) {
  let names;
  return (input, filter = 'all', products = []) => {
    const text = input.trim();
    if (filter !== 'all' || text.length < 2) return [];
    const own = new Set(products.map(food => food.barcode));
    if (/^\d+$/.test(text)) return byCode.has(text) && !own.has(text) ? [byCode.get(text)] : [];
    const terms = foodWords(text);
    if (!terms.length) return [];
    // Index names once, only when someone actually searches for a product.
    names ??= [...byCode.values()].map(food => ({ food, words: packageWords(food.name) }));
    return names.filter(({ food, words }) => !own.has(food.barcode) && matchesLabel(food, terms, words))
      .map(item => item.food).sort((a, b) => a.name.length - b.name.length);
  };
}

export const searchPackages = packageSearch(packages.products);

// Promote only variants of the first matching ingredient. The query has already
// filtered out unsuitable products, so 'boiled egg' can never turn into raw egg.
export function rankPreferences(results, mode, last, favorites = []) {
  const group = preparationChoices(results[0]?.id);
  if (!group) return results;
  const variants = results.filter(food => preparationChoices(food.id) === group);
  let preferred;
  if (mode === 'last' && last.has(group)) return preferLastMatch(results, last);
  if (mode === 'raw' || mode === 'cooked') {
    preferred = variants.find(food => food.preparation === mode);
  }
  if (!preferred) preferred = variants.find(food => favorites.includes(food.id));
  if (!preferred || preferred === results[0]) return results;
  return [preferred, ...results.filter(food => food !== preferred)];
}
