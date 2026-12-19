// The phone sends only the exact retail code and app identification to Open Food Facts.
import config from '../app.json' with { type: 'json' };
import { packageCode, validBarcode } from './barcode.js';
import { labelDifference, macrosTooHigh } from './foodChecks.js';

const fields = [
  'code', 'product_name_fi', 'product_name', 'product_name_en', 'product_name_sv', 'brands',
  'product_quantity_unit', 'quantity', 'serving_size', 'nutrition_data_per', 'nutriments',
  'no_nutrition_data', 'data_quality_errors_tags',
].join(',');
const minute = 60_000;

function nameOf(product) {
  const title = [product.product_name_fi, product.product_name, product.product_name_en, product.product_name_sv]
    .find(text => typeof text === 'string' && /\p{L}/u.test(text))?.trim().replace(/\s+/g, ' ');
  if (!title || title.length > 70) return;
  const brand = typeof product.brands === 'string' ? product.brands.split(',')[0].trim() : '';
  const full = brand + ' ' + title;
  return full.length > 70 || title.toLowerCase().includes(brand.toLowerCase()) ? title : full;
}

// OFF uses "_100g" and "100g" for drinks too. Let the user resolve missing or conflicting units.
function labelUnit(product) {
  const units = new Set();
  if (product.nutrition_data_per === '100ml') units.add('ml');
  for (const text of [product.product_quantity_unit, product.quantity, product.serving_size]) {
    if (typeof text !== 'string') continue;
    for (const match of text.matchAll(/(?:^|[\d\s(])(ml|cl|dl|l|litres?|liters?|litraa?|kg|g|grams?|grammaa)\b/gi)) {
      units.add(/^(?:[mcd]?l|litr|liter)/i.test(match[1]) ? 'ml' : 'g');
    }
  }
  if (units.size === 1) return [...units][0];
}

function number(value) {
  if (typeof value === 'string' && /^\d+(?:[.,]\d+)?$/.test(value.trim())) {
    value = Number(value.trim().replace(',', '.'));
  }
  return Number.isFinite(value) && value >= 0 ? value : NaN;
}

function labelValues(product, basis) {
  const n = product.nutriments;
  if (!n || product.no_nutrition_data === 'on' || product.data_quality_errors_tags?.length) return;
  // Only as-sold values. Never combine a portion or prepared table with a per-100 label.
  const kj = number(n['energy-kj_100g'] ?? n.energy_100g);
  const kcal = n['energy-kcal_100g'] == null ? kj / 4.184 : number(n['energy-kcal_100g']);
  if (Number.isFinite(kj) && Math.abs(kcal - kj / 4.184) > Math.max(5, kcal * 0.1)) return;
  const values = [kcal, number(n.proteins_100g), number(n.carbohydrates_100g), number(n.fat_100g)];
  if (!values.every(Number.isFinite) || kcal > 1000 || values.slice(1).some(value => value > 100)) return;
  const [energy, protein, carbs, fat] = values.map(value => Math.round(value * 100) / 100);
  if (energy + protein + carbs + fat === 0) return;
  const per100g = { kcal: energy, protein, carbs, fat };
  const food = { basis, per100g };
  if (!macrosTooHigh(food) && labelDifference(food) === null) return per100g;
}

function lookupError(code = 'network') {
  return Object.assign(new Error('Open Food Facts: ' + code), { code });
}

async function request(code, fetcher, signal) {
  const version = config.expo.version;
  let url = 'https://world.openfoodfacts.org/api/v2/product/' + code + '.json?fields=' + fields;
  const headers = { Accept: 'application/json' };
  if (typeof document === 'undefined' || globalThis.navigator?.product === 'ReactNative') {
    headers['User-Agent'] = 'PlateStack/' + version + ' (https://github.com/SaeedBabai92/PlateStack)';
  } else {
    // Browsers control their own User-Agent. Identify the web client in the query.
    url += '&app_name=PlateStack&app_version=' + encodeURIComponent(version);
  }
  const response = await fetcher(url, { signal, headers, credentials: 'omit', referrerPolicy: 'no-referrer' });
  if (response.status === 429) throw lookupError('limit');
  if (response.status === 404) return null;
  if (!response.ok) throw lookupError();
  const result = await response.json();
  if (result?.status === 0) return null;
  const product = result?.product;
  if (result?.status !== 1 || !product || packageCode(product.code ?? result.code) !== code ||
      (result.code != null && packageCode(result.code) !== code)) throw lookupError();
  const name = nameOf(product);
  if (!name) return null;
  const food = { barcode: code, name, preparation: 'asIs', catalog: 'offOnline', requiresReview: true };
  const basis = labelUnit(product);
  const per100g = labelValues(product, basis);
  if (per100g) {
    food.per100g = per100g;
    if (basis) food.basis = basis;
  }
  return food;
}

// One instance per app. Share in-flight requests and throttle across picker remounts.
export function createOffLookup({ fetcher = (...args) => fetch(...args), now = Date.now, timeoutMs = 6500 } = {}) {
  const pending = new Map();
  const cache = new Map();
  const times = [];
  let blockedUntil = 0;

  async function load(code) {
    const controller = new AbortController();
    let timer;
    try {
      const timeout = new Promise((_, reject) => {
        timer = setTimeout(() => {
          controller.abort();
          reject(lookupError());
        }, timeoutMs);
      });
      const food = await Promise.race([request(code, fetcher, controller.signal), timeout]);
      if (cache.size >= 100) cache.delete(cache.keys().next().value);
      cache.set(code, { food, until: now() + minute * (food ? 30 : 5) });
      return food;
    } catch (error) {
      if (error?.code === 'limit') {
        blockedUntil = now() + minute;
        throw error;
      }
      throw lookupError();
    } finally {
      clearTimeout(timer);
      pending.delete(code);
    }
  }

  return async function lookupOff(input) {
    const code = packageCode(input);
    if (!validBarcode(code) || /^0+$/.test(code)) return null;
    if (pending.has(code)) return pending.get(code);
    const time = now();
    const saved = cache.get(code);
    if (saved && time < saved.until) return saved.food;
    cache.delete(code);
    while (times.length && times[0] <= time - minute) times.shift();
    if (time < blockedUntil || times.length >= 15) throw lookupError('limit');
    times.push(time);
    pending.set(code, load(code));
    return pending.get(code);
  };
}

export const lookupOff = createOffLookup();
