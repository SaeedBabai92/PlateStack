import test from 'node:test';
import assert from 'node:assert/strict';
import { parseEntry } from '../src/diary.js';
import { productToRemember } from '../src/foodChecks.js';
import { searchDiaryFoods } from '../src/foodSearch.js';
import {
  catalogName, checkedLabel, labelConflict, needsLookup, needsUnit, pikaInfo, resolveLabels, searchCatalog,
} from '../src/packageCatalog.js';
import off from '../src/packages.json' with { type: 'json' };
import pika from '../src/pika.json' with { type: 'json' };
import { sqlite } from '../testSupport/sqlite.mjs';

test('one offline result per barcode, including new meals and incomplete OFF labels', () => {
  const codes = new Set([...off.products, ...off.review, ...pika.products].map(row => row[0]));
  assert.equal(codes.size, off.products.length + off.review.length + pikaInfo.added);
  for (const code of codes) {
    const matches = searchCatalog(code);
    assert.equal(matches.length, 1, code);
    assert.equal(matches[0].barcode, code);
  }
  for (const code of ['00000000', '64104052', '6410405204364', '64104052043']) {
    assert.deepEqual(searchCatalog(code), []);
    assert.equal(needsLookup(code), false);
  }
});

test('new meals are searchable by name and EAN and complete a name-only record', () => {
  const [meal] = searchCatalog('6410405204363');
  assert.equal(catalogName(meal), pika.source);
  assert.equal(needsLookup(meal.barcode, meal), false);
  assert.deepEqual(searchCatalog('Pirkka kanakolmioleipä').filter(x => x.barcode === meal.barcode), [meal]);
  const [panini] = searchCatalog('6405096000288');
  assert.equal(panini.catalog, 'pika');
  assert.ok(panini.per100g);
  assert.equal(needsUnit(panini), false);
});

test('a name search exposes incomplete labels but a missing unit must be confirmed', () => {
  const [oats] = searchCatalog('6415712000813');
  assert.deepEqual(searchCatalog('Kotimaista kaurahiutale').find(x => x.barcode === oats.barcode), oats);
  assert.equal(needsLookup(oats.barcode, oats), true);
  assert.throws(() => checkedLabel(oats));
  assert.throws(() => checkedLabel(oats, 'dl'));
  assert.equal(checkedLabel(oats, 'g').basis, undefined);
  assert.equal(checkedLabel(oats, 'ml').basis, 'ml');
  const [missing] = searchCatalog('6410400036686');
  assert.ok(searchCatalog('Pirkka pikakaurahiutale').some(x => x.barcode === missing.barcode));
  assert.equal(missing.per100g, undefined);
  assert.equal(parseEntry({ ...missing, meal: 'lunch', grams: 100 }), null);
});

test('conflicting sources remain separate on both name and barcode searches', () => {
  const [food] = searchCatalog('6407850055251');
  const byName = searchCatalog('Atria Artesaani').filter(x => x.barcode === food.barcode);
  assert.deepEqual(byName, [food]);
  assert.equal(food.catalog, 'off');
  assert.equal(food.alternative.catalog, 'pika');
  assert.equal(food.alternative.barcode, food.barcode);
  assert.notDeepEqual(food.per100g, food.alternative.per100g);
  assert.equal(needsLookup(food.barcode, food), false);
  const selected = checkedLabel(food);
  assert.equal(selected.alternative, undefined);
  assert.equal(selected.requiresReview, true);
  assert.throws(() => checkedLabel(food, 'ml'));
  assert.deepEqual(checkedLabel(food.alternative).per100g, food.alternative.per100g);
});

test('a remote label cannot mix codes, hide a unit conflict or trigger lookup for saved foods', () => {
  const [local] = searchCatalog('6414893393004');
  const online = { ...local, catalog: 'offOnline', basis: 'g', requiresReview: true,
    per100g: { ...local.per100g, kcal: local.per100g.kcal + 1 } };
  assert.equal(labelConflict(local, online), false);
  assert.equal(resolveLabels(local, online), local);
  assert.equal(resolveLabels(local, { ...online, barcode: '6410405204363', basis: 'ml' }), local);
  assert.equal(resolveLabels(local, { ...online, basis: 'ml' }).alternative.basis, 'ml');
  const incomplete = { barcode: online.barcode, name: online.name, requiresReview: true };
  assert.equal(resolveLabels(incomplete, online), online);
  assert.equal(needsLookup(local.barcode, undefined), true);
  assert.equal(needsLookup(local.barcode, incomplete, true), false);
});

test('confirmed labels persist in SQLite and take precedence on the next search', async t => {
  const { diary } = sqlite(t);
  const [food] = searchCatalog('6415712000813');
  const source = checkedLabel(food, 'g');
  const saved = parseEntry({ ...source, ...source.per100g, meal: 'breakfast', grams: 60 });
  const product = productToRemember(saved, source);
  assert.equal(product, saved);
  await diary.writeDay('2026-12-19', [saved], [], product);
  const own = await diary.readProducts();
  assert.deepEqual(own, [saved]);
  assert.deepEqual(searchCatalog(food.barcode, own), []);
  assert.equal(searchCatalog('Kotimaista kaurahiutale', own).some(x => x.barcode === food.barcode), false);
  assert.deepEqual(searchDiaryFoods(own, food.barcode), [saved]);
  assert.equal(productToRemember({ ...saved, grams: 70 }, own[0]), undefined);
});
