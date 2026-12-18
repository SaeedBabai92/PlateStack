import assert from 'node:assert/strict';
import test from 'node:test';
import { foods, searchFoods } from '../src/foodSearch.js';
import { parseEntry } from '../src/diary.js';
import { messages } from '../src/i18n/messages.js';
import { nutritionTotal } from '../src/nutrition.js';
import { measuresFor, defaultWeight } from '../src/servings.js';
import {
  changePreparation, preparationChoices, preparationLabel, preferredPreparations, preferLastMatch,
} from '../src/preparations.js';

test('each preparation points to an existing food with a matching state and two labels', () => {
  const groups = new Set();
  for (const food of foods.values()) {
    const group = preparationChoices(food.id);
    if (!group || groups.has(group)) continue;
    groups.add(group);
    assert.ok(group.raw || group.dry);
    for (const [label, id] of Object.entries(group)) {
      const match = foods.get(id);
      assert.ok(match, String(id));
      assert.equal(preparationChoices(id), group, 'duplicate ' + id);
      assert.equal(preparationLabel(match), label);
      assert.ok(messages.fi[label] && messages.en[label]);
      assert.equal(match.preparation, ['raw', 'dry'].includes(label) ? 'raw' : 'cooked', String(id));
    }
  }
  assert.equal(groups.size, 33);
  assert.equal(preparationChoices(11049), undefined);
  assert.equal(preparationChoices(undefined), undefined);
});

test('a change uses the selected food, keeps the weighed grams and leaves the old diary untouched', () => {
  const old = { fineliId: 11565, name: 'Kana', meal: 'dinner', grams: '200', preparation: 'raw',
    kcal: '108,95', protein: '22,44', carbs: '0', fat: '2,01' };
  const entry = parseEntry(old);
  const oven = changePreparation(old, foods.get(7549), 'fi');
  const fried = changePreparation(oven, foods.get(7530), 'en');
  for (const draft of [oven, fried]) {
    const item = parseEntry(draft);
    assert.equal(item.meal, 'dinner');
    assert.equal(item.grams, 200);
    assert.equal(item.preparation, 'cooked');
    assert.deepEqual(item.per100g, foods.get(draft.fineliId).per100g);
    assert.equal(nutritionTotal([item]).protein, item.per100g.protein * 2);
  }
  assert.equal(oven.name, foods.get(7549).fi);
  assert.equal(fried.name, foods.get(7530).en);
  assert.notDeepEqual(parseEntry(oven).per100g, parseEntry(fried).per100g);
  assert.deepEqual(parseEntry(old), entry);
  assert.equal(entry.per100g.protein, 22.44);
});

test('a count survives a switch but the new food supplies the piece or volume weight', () => {
  const eggs = changePreparation({ meal: 'lunch', serving: { unit: 'piece', quantity: '2', unitGrams: 65 } },
    foods.get(8513), 'fi');
  assert.equal(parseEntry(eggs).grams, 110);
  const dry = { meal: 'lunch', serving: { unit: 'dl', quantity: 2, unitGrams: 99 } };
  const rice = changePreparation(dry, foods.get(1376), 'en');
  assert.equal(rice.serving.unitGrams, defaultWeight(measuresFor(1376).dl) ?? '');
  const missing = changePreparation(dry, foods.get(7549), 'fi');
  assert.equal(parseEntry(missing), null);
  assert.equal(missing.serving.unitGrams, '');
});

test('switching back restores a weighed egg even after another preparation used its own weight', () => {
  const boiled = { fineliId: 8513, meal: 'breakfast', serving: { unit: 'piece', quantity: '2', unitGrams: '50,5' } };
  const raw = changePreparation(boiled, foods.get(858), 'fi');
  assert.equal(parseEntry(raw).grams, 110);
  raw.serving.unitGrams = '56';
  const back = changePreparation(raw, foods.get(8513), 'fi');
  assert.equal(parseEntry(back).grams, 101);
  assert.equal(parseEntry(back).preparationWeights, undefined);
  assert.equal(parseEntry(changePreparation(back, foods.get(858), 'fi')).grams, 112);
  assert.equal(boiled.serving.unitGrams, '50,5');
});

test('a large egg white stays large and a missing piece weight still needs a measurement', () => {
  const large = { fineliId: 34691, meal: 'lunch', serving: { unit: 'piece', quantity: 2, unitGrams: 40 } };
  const raw = changePreparation(large, foods.get(852), 'fi');
  assert.equal(parseEntry(raw).grams, 80);
  const fried = changePreparation(raw, foods.get(32939), 'fi');
  assert.equal(parseEntry(fried), null);
  const back = changePreparation(fried, foods.get(34691), 'fi');
  assert.equal(nutritionTotal([parseEntry(back)]).kcal, 44);
});

test('dry and cooked rice keep separate volume weights', () => {
  const dry = { fineliId: 11521, meal: 'lunch', serving: { unit: 'dl', quantity: 2, unitGrams: 90 } };
  const cooked = changePreparation(dry, foods.get(1376), 'fi');
  assert.equal(parseEntry(cooked).grams, 160);
  const back = changePreparation(cooked, foods.get(11521), 'fi');
  assert.equal(parseEntry(back).grams, 180);
});

test('last match only changes ranking inside the same group and never overrides a precise search', () => {
  const last = preferredPreparations({
    '2026-12-18': [{ fineliId: 11565 }, { fineliId: 1372 }, { name: 'Home recipe' }],
    '2026-12-17': [{ fineliId: 7530 }],
  });
  const result = text => preferLastMatch(searchFoods(text), last)[0]?.id;
  assert.equal(result('kana'), 11565);
  assert.equal(result('kana uunissa'), 7549);
  assert.equal(result('chicken breast fried'), 7530);
  assert.equal(result('makaroni'), 1372);
  assert.equal(result('dry pasta'), 117);
  assert.equal(result('xyzxyz'), undefined);
  assert.equal(result('kana koipi-reisi kypsä'), 30795);
});

test('10% beef and skinless chicken use independent Fineli rows at the same weighed amount', () => {
  for (const [id, label, cookedId, rawKcal, cookedKcal, cookedProtein] of [
    [60238, 'friedNoFat', 60239, 334, 472, 53.8],
    [11565, 'friedNoFatUnsalted', 60157, 218, 252, 54.4],
  ]) {
    const group = preparationChoices(id);
    assert.equal(group[label], cookedId);
    const raw = changePreparation({ meal: 'lunch', grams: '200' }, foods.get(id), 'fi');
    const cooked = changePreparation(raw, foods.get(cookedId), 'fi');
    assert.equal(nutritionTotal([parseEntry(raw)]).kcal, rawKcal);
    const total = nutritionTotal([parseEntry(cooked)]);
    assert.equal(total.kcal, cookedKcal);
    assert.equal(total.protein, cookedProtein);
    assert.equal(cooked.grams, raw.grams);
  }
});
