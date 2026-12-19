import test from 'node:test';
import assert from 'node:assert/strict';
import { validBarcode } from '../src/barcode.js';
import { parseEntry } from '../src/diary.js';
import { productToRemember } from '../src/foodChecks.js';
import { lookupOff, createOffLookup } from '../src/offLookup.js';

const code = '0036000291452';
const product = {
  code, product_name_fi: 'Testimaito', product_name: 'Test milk', brands: 'Demo, Example',
  quantity: '1 l', nutrition_data_per: '100g',
  nutriments: { 'energy-kcal_100g': 46, energy_100g: 192, proteins_100g: '3,2', carbohydrates_100g: 4.8, fat_100g: 1.5 },
};
const reply = (data, status = 200) => ({ status, ok: status === 200, json: async () => data });
const found = (changes = {}) => reply({ status: 1, code, product: { ...product, ...changes } });
const read = changes => createOffLookup({ fetcher: () => found(changes) })(code);

test('one exact code, no diary or credentials, normalized UPC and review before saving', async () => {
  const calls = [];
  const lookup = createOffLookup({ fetcher: (url, options) => {
    calls.push({ url: new URL(url), options });
    return found({ code: code.slice(1) });
  } });
  const [food, other] = await Promise.all([lookup('036000 291452'), lookup(code)]);
  assert.deepEqual(food, other);
  assert.deepEqual(await lookup(code), food);
  assert.equal(calls.length, 1);
  const [{ url, options }] = calls;
  assert.equal(url.origin, 'https://world.openfoodfacts.org');
  assert.equal(url.pathname, '/api/v2/product/' + code + '.json');
  assert.deepEqual([...url.searchParams.keys()], ['fields']);
  assert.equal(options.credentials, 'omit');
  assert.equal(options.body, undefined);
  assert.match(options.headers['User-Agent'], /^PlateStack\/.+github\.com\/SaeedBabai92\/PlateStack/);
  assert.deepEqual(food, {
    barcode: code, name: 'Demo Testimaito', preparation: 'asIs', catalog: 'offOnline', requiresReview: true,
    basis: 'ml', per100g: { kcal: 46, protein: 3.2, carbs: 4.8, fat: 1.5 },
  });
  const saved = parseEntry({ ...food, ...food.per100g, grams: 250, meal: 'breakfast' });
  assert.equal(saved.basis, 'ml');
  assert.equal(productToRemember(saved, food), saved);
});

test('web clients identify themselves without setting a browser-controlled header', async () => {
  globalThis.document = {};
  let call;
  try {
    await createOffLookup({ fetcher: (url, options) => {
      call = { url: new URL(url), options };
      return found();
    } })(code);
  } finally {
    delete globalThis.document;
  }
  assert.equal(call.url.searchParams.get('app_name'), 'PlateStack');
  assert.equal(call.options.headers['User-Agent'], undefined);
});

test('invalid codes stay local and an unrelated response is not a match', async () => {
  let calls = 0;
  const lookup = createOffLookup({ fetcher: () => { calls++; return found({ code: '96385074' }); } });
  for (const invalid of ['milk', '00000000', '96385075', '123456789/%', undefined, 96385074]) {
    assert.equal(await lookup(invalid), null);
  }
  assert.equal(calls, 0);
  await assert.rejects(lookup(code), { code: 'network' });
  assert.equal(await lookupOff('0000000000000'), null);
});

test('missing or conflicting units need confirmation and kJ conversion uses only as-sold energy', async () => {
  const partial = await read({ quantity: '' });
  assert.equal(partial.basis, undefined);
  assert.equal(partial.per100g.kcal, 46);
  assert.equal((await read({ serving_size: '100 g' })).basis, undefined);
  const solid = await read({ quantity: '250 g', nutriments: { ...product.nutriments, 'energy-kcal_100g': undefined } });
  assert.equal(solid.basis, 'g');
  assert.equal(solid.per100g.kcal, 45.89);
  assert.equal((await read({ quantity: '', nutrition_data_per: '100ml' })).basis, 'ml');
});

test('incomplete or implausible nutrients leave only a name and barcode to review', async () => {
  for (const change of [
    { proteins_100g: null, proteins_serving: 3.2, proteins_prepared_100g: 3.2 },
    { fat_100g: '' }, { fat_100g: false }, { fat_100g: 869 }, { fat_100g: -1 },
    { energy_100g: 76, 'energy-kcal_100g': 75 }, { 'energy-kcal_100g': 500, energy_100g: 2092 },
    { energy_100g: undefined, 'energy-kcal_100g': undefined, 'energy-kcal_serving': 46 },
  ]) {
    const food = await read({ nutriments: { ...product.nutriments, ...change } });
    assert.equal(food.name, 'Demo Testimaito');
    assert.equal(food.per100g, undefined);
  }
  assert.equal((await read({ data_quality_errors_tags: ['en:invalid-data'] })).per100g, undefined);
  assert.equal((await read({ no_nutrition_data: 'on' })).per100g, undefined);
  assert.equal(await read({ product_name_fi: '', product_name: null }), null);
});

test('short-lived misses and rate limits are separate from recoverable outages', async () => {
  let now = 0;
  const replies = [reply({}, 404), reply({ status: 0 }), reply({}, 503), reply({}, 429), found()];
  const lookup = createOffLookup({ now: () => now, fetcher: () => replies.shift() });
  assert.equal(await lookup(code), null);
  assert.equal(await lookup(code), null);
  assert.equal(replies.length, 4);
  now += 300_001;
  assert.equal(await lookup(code), null);
  now += 300_001;
  await assert.rejects(lookup(code), { code: 'network' });
  await assert.rejects(lookup(code), { code: 'limit' });
  await assert.rejects(lookup(code), { code: 'limit' });
  now += 60_001;
  assert.equal((await lookup(code)).barcode, code);
});

test('15 per rolling minute even when disconnected, then retry', async () => {
  let time = 0;
  let calls = 0;
  const lookup = createOffLookup({ now: () => time, fetcher: () => { calls++; throw Error('offline'); } });
  const codes = Array.from({ length: 170 }, (_, i) => String(10000000 + i)).filter(validBarcode);
  for (const id of codes.slice(0, 15)) await assert.rejects(lookup(id), { code: 'network' });
  time = 59_999;
  await assert.rejects(lookup(codes[15]), { code: 'limit' });
  assert.equal(calls, 15);
  time++;
  await assert.rejects(lookup(codes[15]), { code: 'network' });
  assert.equal(calls, 16);
});

test('a stalled response body is aborted and never cached as a miss', async () => {
  let signal;
  const lookup = createOffLookup({ timeoutMs: 15, fetcher: (_, options) => {
    if (signal) return found();
    signal = options.signal;
    return { ok: true, status: 200, json: () => new Promise(() => {}) };
  } });
  await assert.rejects(lookup(code), { code: 'network' });
  assert.ok(signal.aborted);
  assert.equal((await lookup(code)).barcode, code);
});
