import assert from 'node:assert/strict';
import test from 'node:test';
import { parseEntry, validateDay } from '../src/diary.js';
import { diaryFoods, findFoods, foods, readQuery, searchDiaryFoods, searchFoods } from '../src/foodSearch.js';
import { nutritionTotal } from '../src/nutrition.js';

test('all 4232 Fineli foods have two names and usable values per 100 g', () => {
  assert.equal(foods.size, 4232);
  for (const food of foods.values()) {
    assert.ok(food.fi.trim() && food.en.trim(), String(food.id));
    assert.deepEqual(nutritionTotal([{ grams: 100, per100g: food.per100g }]), food.per100g);
  }
});

test('Finnish and English searches keep raw and fried chicken separate', () => {
  for (const term of ['kana', 'Chicken breast']) {
    const raw = searchFoods(term, 'raw');
    const cooked = searchFoods(term, 'cooked');
    assert.ok(raw.every((food) => food.preparation === 'raw'));
    assert.ok(cooked.every((food) => food.preparation === 'cooked'));
    assert.deepEqual(raw.find((food) => food.id === 11565)?.per100g,
      { kcal: 108.95, protein: 22.44, carbs: 0, fat: 2.01 });
    assert.deepEqual(cooked.find((food) => food.id === 7530)?.per100g,
      { kcal: 167.16, protein: 26.47, carbs: 0.01, fat: 6.74 });
  }
});

test('plain foods come first, and conflicting preparation filters never guess', () => {
  const top = searchFoods('kana').slice(0, 5).map((food) => food.id);
  assert.ok(top.includes(11565) && top.includes(7530));
  assert.equal(searchFoods('kypsä kana')[0].id, 7530);
  assert.equal(searchFoods('raw chicken breast')[0].id, 11565);
  assert.deepEqual(searchFoods('raakana kana', 'cooked'), []);
  assert.deepEqual(searchFoods('kana raaka kypsä'), []);
  assert.deepEqual(searchFoods('xyzxyz'), []);
});

test('Finnish portion phrases find the intended food and preparation', () => {
  const { text, grams } = readQuery('200 g kypsää kanaa');
  assert.equal(grams, 200);
  assert.equal(searchFoods(text)[0].id, 7530);
  assert.equal(searchFoods('raakaa kanaa')[0].id, 11565);
  assert.equal(searchFoods('riisiä')[0].id, searchFoods('riisi')[0].id);
  assert.equal(searchFoods('perunaa')[0].id, searchFoods('peruna')[0].id);
  assert.equal(searchFoods('makaronia')[0].id, searchFoods('makaroni')[0].id);
  assert.ok(searchFoods('jauhelihaa 10 %').some((food) => food.id === 33174));
});

test('common egg searches show whole eggs before other foods', () => {
  for (const term of ['kanamuna', 'kanan muna', 'kananmuna', 'muna', 'munia', 'kananmunat',
    '2 kananmunaa', '2 kpl kananmunia', 'kaksi kananmunaa', 'eggs', '2 eggs']) {
    const top = searchFoods(term).slice(0, 3).map(food => food.id);
    for (const id of [858, 8513, 8500]) assert.ok(top.includes(id), term);
    assert.equal(readQuery(term).grams, '', term);
  }
  assert.equal(searchFoods('keitetty muna')[0].id, 8513);
  assert.equal(searchFoods('kanamuna paistettu')[0].id, 8500);
  assert.equal(searchFoods('kananmunanvalkuainen keitetty')[0].id, 34691);
  assert.equal(searchFoods('muna', 'raw')[0].id, 858);
  assert.equal(searchFoods('egg white boiled')[0].id, 34691);
  assert.equal(searchFoods('munakoiso')[0].fi.split(',')[0], 'Munakoiso');
});

test('food names and preparation work in everyday Finnish', () => {
  const examples = [
    ['kaurahiutaleet', 153], ['kaurahiutaleita', 153], ['omenaa', 11060],
    ['banaania', 11049], ['keitettyä riisiä', 1379], ['keitettyä makaronia', 1372],
    ['lohta', 817], ['perunoita', 204], ['täysjyvämakaroni', 34713],
    ['kanafileetä', 7530], ['proteiinijauhe', 34983], ['oliiviöljyä', 536],
    ['paistettua broilerin rintafileetä', 7530], ['raakaa kananrintaa', 11565],
    ['heraproteiinia', 34983], ['heraproteiinijauhetta', 34983],
    ['kananmunan valkuaista keitettynä', 34691], ['munanvalkuaista raakana', 852],
    ['keitettyä kananmunanvalkuaista', 34691], ['raakaa munankeltuaista', 851],
    ['keittämätöntä makaronia', 117], ['egg whites boiled', 34691],
    ['omenaa kuorittuna', 11060], ['kuoretonta kananmunaa', 858],
  ];
  for (const [term, id] of examples) assert.equal(searchFoods(term)[0]?.id, id, term);
  assert.ok(searchFoods('maitoa')[0].fi.startsWith('Maito,'));
  assert.equal(searchFoods('maitoa')[0].preparation, 'asIs');
  assert.ok(searchFoods('kevytmaitoa')[0].fi.startsWith('Maito, kevytmaito'));
  assert.ok(searchFoods('apples')[0].fi.startsWith('Omena,'));
  assert.equal(searchFoods('bananas')[0].id, 11049);
  assert.deepEqual(searchFoods('keittämätöntä makaronia', 'cooked'), []);
  assert.deepEqual(searchFoods('keitettyä munanvalkuaista', 'raw'), []);
  assert.deepEqual(searchFoods('paistettua raakaa broilerin rintafileetä'), []);
});

test('Finnish inflections work for bread, milk and egg parts', () => {
  for (const [query, name] of [
    ['ruista', 'ruis'], ['leipää', 'leipä'], ['ruisleipää', 'ruisleipä'], ['rasvatonta maitoa', 'maito rasvaton'],
    ['valkuaista', 'valkuainen'], ['valkuaisten', 'valkuainen'], ['keltuaisia', 'keltuainen'],
  ]) {
    const { results, approximate } = findFoods(query);
    assert.ok(results.length && !approximate, query);
    assert.equal(results[0].id, searchFoods(name)[0].id, query);
  }
});

test('beef mince does not match mixed meats, pizza or gravy', () => {
  for (const query of ['naudan jauheliha', 'nauta jauheliha', 'naudanjauhelihaa', 'jauheliha nauta']) {
    assert.equal(searchFoods(query + ' 7%')[0]?.id, 712, query);
    assert.deepEqual(searchFoods(query + ' 10%'), [], query);
    assert.deepEqual(searchFoods(query + ' 7% kypsä'), [], query);
    assert.ok(searchFoods(query).every(food => food.fi.startsWith('Jauheliha, naudan')), query);
  }
  assert.equal(searchFoods('sika-nauta jauheliha 10 %', 'raw')[0]?.id, 33174);
  assert.equal(searchFoods('broilerin jauheliha', 'raw')[0]?.id, 28930);
  assert.equal(searchFoods('lampaan jauheliha', 'raw')[0]?.id, 28929);
  assert.ok(searchFoods('jauhelihakastike').length);
});

test('one spelling error can be suggested without changing numbers or preparation', () => {
  assert.equal(findFoods('banaani').approximate, false);
  assert.equal(findFoods('banaami').approximate, true);
  assert.equal(findFoods('xyzxyz').approximate, false);
  for (const term of ['banaaani', 'banaai', 'banani', 'bnaaani', 'banaami']) {
    assert.equal(searchFoods(term)[0]?.id, 11049, term);
  }
  assert.equal(searchFoods('peurna keitetty')[0]?.id, 28953);
  assert.equal(searchFoods('kananmnaa', 'cooked')[0]?.id, 8513);
  assert.deepEqual(searchFoods('naudan jauheliha 10 %'), []);
  assert.deepEqual(searchFoods('jauheliha 99 %'), []);
  assert.deepEqual(searchFoods('raaka kanamuna', 'cooked'), []);
  assert.deepEqual(searchFoods('kananmuna keitetty', 'raw'), []);
  assert.equal(searchFoods('jauheliha 10 %', 'raw')[0].id, 33174);
});

test('a saved label can be found again without copying its old serving or meal', () => {
  const raw = { name: 'Naudan jauheliha 10 %', preparation: 'raw', grams: 120, meal: 'lunch',
    per100g: { kcal: 172, protein: 20, carbs: 0, fat: 10 } };
  const cooked = { ...raw, preparation: 'cooked', per100g: { ...raw.per100g, kcal: 205 } };
  const { products } = diaryFoods({
    '2026-12-18': [raw, cooked, { ...raw, fineliId: 712 }],
    '2026-12-17': [{ ...raw, per100g: { ...raw.per100g, kcal: 170 } }],
  });
  assert.equal(products.length, 2);
  for (const query of ['naudan jauhelihaa 10 %', 'naudanjauheliha', 'nauta jauheliha']) {
    const matches = searchDiaryFoods([...products, { name: 'Sika-nauta jauheliha', preparation: 'raw' },
      { name: 'Naudan jauhelihakastike', preparation: 'raw' }], query, 'raw');
    assert.deepEqual(matches.map(food => food.name), [raw.name], query);
  }
  assert.deepEqual(searchDiaryFoods(products, 'naudan 10%', 'raw'), [
    { name: raw.name, preparation: 'raw', per100g: raw.per100g },
  ]);
  assert.equal(searchDiaryFoods(products, 'kypsä jauheliha', 'all')[0].per100g.kcal, 205);
  assert.deepEqual(searchDiaryFoods(products, 'naudan 7 %', 'all'), []);
  assert.deepEqual(searchDiaryFoods(products, 'kypsä jauheliha', 'raw'), []);
  assert.deepEqual(diaryFoods({ '2026-12-18': [] }), { products: [], recent: [] });
  assert.throws(() => diaryFoods({ '2026-12-18': [{ ...raw, grams: 0 }] }));
});

test('only one explicit weight in grams prefills the portion', () => {
  assert.deepEqual(readQuery('kana 200 g'), { text: 'kana', grams: 200 });
  assert.deepEqual(readQuery('150,5g riisi'), { text: 'riisi', grams: 150.5 });
  assert.deepEqual(readQuery('jauheliha 10 %'), { text: 'jauheliha 10 %', grams: '' });
  assert.ok(searchFoods('jauheliha 10 %').some((food) => food.id === 33174));
  for (const text of ['kana', 'kana 0 g', 'kana 100 g 200 g', 'kana 100 - 200 g', 'kana 2 x 200 g', 'kana - 200 g']) {
    assert.equal(readQuery(text).grams, '', text);
  }
});

test('a diary entry keeps its Fineli ID and calculates the selected portion', () => {
  const food = foods.get(7530);
  const form = {
    name: food.fi, fineliId: food.id, meal: 'lunch', preparation: food.preparation,
    grams: readQuery('kana 200 g').grams, ...food.per100g,
  };
  const entry = parseEntry(form);
  assert.equal(entry.fineliId, 7530);
  assert.deepEqual(nutritionTotal(validateDay([entry])),
    { kcal: 334.32, protein: 52.94, carbs: 0.02, fat: 13.48 });
  assert.equal(parseEntry({ ...form, grams: '' }), null);
  assert.equal(parseEntry({ ...form, fineliId: 0 }), null);
  assert.throws(() => validateDay([{ ...entry, fineliId: '7530' }]));
});
