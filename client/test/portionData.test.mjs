import assert from 'node:assert/strict';
import test from 'node:test';
import base from '../scripts/fineli20.json' with { type: 'json' };
import foods from '../src/fineli21.json' with { type: 'json' };
import portions from '../src/portions.json' with { type: 'json' };
import { measuresFor } from '../src/servings.js';
import { parseEntry } from '../src/diary.js';

test('every selectable Fineli measure produces a valid diary entry', () => {
  for (const [fineliId, name, , preparation, kcal, protein, carbs, fat] of foods) {
    for (const [unit, choices] of Object.entries(measuresFor(fineliId))) {
      for (const choice of choices) {
        const quantity = unit === 'ml' ? 100 : 1;
        const serving = { unit, quantity, unitGrams: choice.grams };
        const entry = parseEntry({ fineliId, name, preparation, kcal, protein, carbs, fat, meal: 'lunch', serving });
        const expected = unit === 'ml' ? portions[fineliId].DL : choice.grams;
        assert.equal(entry?.grams, expected, name + ' ' + unit);
      }
    }
  }
});

test('Fineli v20 measures cover the original v20 catalog', () => {
  const ids = base.map(([id]) => id).sort((a, b) => a - b);
  assert.deepEqual(Object.keys(portions).map(Number), ids);

  const counts = {};
  for (const [id, measures] of Object.entries(portions)) {
    for (const [unit, grams] of Object.entries(measures)) {
      assert.ok(Number.isFinite(grams) && grams > 0, id + ' ' + unit);
      counts[unit] = (counts[unit] ?? 0) + 1;
    }
  }
  assert.deepEqual(counts, {
    PORTS: 4232, PORTM: 4232, PORTL: 4232,
    KPL_S: 592, KPL_M: 1174, KPL_L: 605, KPL_VALM: 420,
    DL: 1987, RKL: 1569, TL: 1000,
  });
});

test('piece weight depends on the food, not the serving size', () => {
  assert.deepEqual(portions[8513], { KPL_M: 55, PORTS: 30, PORTM: 60, PORTL: 180 });
  assert.equal(portions[858].KPL_M, 55); // Shell removed.
  assert.equal(portions[29160].KPL_M, 60); // Weighed with shell.
  assert.equal(portions[34691].KPL_M, 35); // Boiled egg white.
  assert.equal(portions[11049].KPL_M, 125); // Peeled banana.
  assert.equal(portions[28934].KPL_M, 190); // Banana with peel.
  assert.equal(portions[11060].KPL_M, undefined); // No piece weight in the source.
  assert.equal(portions[31848].KPL_VALM, 19); // Manufacturer's bread slice.
});

test('volume conversions keep the source density and decimal comma values', () => {
  assert.equal(portions[684].DL, 100); // Milk.
  assert.equal(portions[153].DL, 40); // Oats.
  assert.equal(portions[32385].RKL, 9.5); // Cottage cheese.
  assert.equal(portions[33520].PORTS, 0.09);
});
