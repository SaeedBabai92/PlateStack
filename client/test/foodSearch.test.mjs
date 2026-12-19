import assert from 'node:assert/strict';
import test from 'node:test';
import { parseEntry, validateDay } from '../src/diary.js';
import { diaryFoods, findFoods, foods, readQuery, searchDiaryFoods, searchFoods, rankPreferences } from '../src/foodSearch.js';
import { nutritionTotal } from '../src/nutrition.js';

test('all 3994 Fineli foods have two names and usable values per 100 g', () => {
  assert.equal(foods.size, 3994);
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
      { kcal: 109, protein: 22.4, carbs: 0, fat: 2 });
    assert.deepEqual(cooked.find((food) => food.id === 7530)?.per100g,
      { kcal: 156, protein: 25.8, carbs: 0, fat: 5.8 });
  }
});

test('plain foods come first, and conflicting preparation filters never guess', () => {
  const top = searchFoods('kana').slice(0, 5).map((food) => food.id);
  assert.ok(top.includes(11565) && top.includes(7530));
  assert.equal(searchFoods('kypsä kana')[0].id, 7549);
  assert.equal(searchFoods('raw chicken breast')[0].id, 11565);
  assert.deepEqual(searchFoods('raakana kana', 'cooked'), []);
  assert.deepEqual(searchFoods('kana raaka kypsä'), []);
  assert.deepEqual(searchFoods('xyzxyz'), []);
});

test('Finnish portion phrases find the intended food and preparation', () => {
  const { text, grams } = readQuery('200 g kypsää kanaa');
  assert.equal(grams, 200);
  assert.equal(searchFoods(text)[0].id, 7549);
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
    ['banaania', 11049], ['keitettyä riisiä', 1376], ['keitettyä makaronia', 1372],
    ['lohta', 871], ['lohi uunissa', 33564], ['lohi ilman rasvaa', 33564], ['perunoita', 204], ['täysjyvämakaroni', 34713],
    ['kanafileetä', 7549], ['proteiinijauhe', 34983], ['oliiviöljyä', 536],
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

test('plain chicken comes first and the requested cut, skin and cooking fat are respected', () => {
  for (const q of ['kana', 'kanafilee uunissa', 'broilerin rintafileetä uunissa',
    'kypsää kanaa ilman öljyä', 'kana ilman lisättyä rasvaa', 'kana ilman rasvaa',
    'chicken breast without added fat', 'baked chicken fillet', 'skinless chicken breast']) {
    assert.equal(searchFoods(q)[0]?.id, 7549, q);
  }
  assert.equal(searchFoods('kanafilee', 'raw')[0]?.id, 11565);
  assert.equal(searchFoods('broilerifilee raakana')[0]?.id, 11565);
  assert.equal(searchFoods('paistettu kana rasvassa')[0]?.id, 7530);
  assert.equal(searchFoods('fried chicken breast with fat')[0]?.id, 7530);
  assert.equal(searchFoods('koipireisi ilman nahkaa', 'raw')[0]?.id, 30792);
  assert.equal(searchFoods('kypsä broilerin koipi-reisi')[0]?.id, 30795);
  assert.equal(searchFoods('koipireisi ilman luita ilman nahkaa', 'cooked')[0]?.id, 30795);
  assert.equal(searchFoods('skinless chicken thigh', 'cooked')[0]?.id, 60244);
  assert.equal(searchFoods('skinless chicken leg and thigh', 'cooked')[0]?.id, 30795);
  assert.equal(searchFoods('kananreisi', 'raw')[0]?.id, 60237);
  assert.equal(searchFoods('broilerin koipi', 'raw')[0]?.id, 34180);
  assert.equal(searchFoods('broilerin koipireisi nahkoineen uunissa')[0]?.id, 30733);
  assert.deepEqual(searchFoods('kanafilee uunissa', 'raw'), []);
  assert.equal(searchFoods('fried chicken breast without oil')[0]?.id, 60157);
  assert.equal(searchFoods('paistettu kana ilman öljyä')[0]?.id, 60157);
  assert.equal(searchFoods('paistettu kana ilman rasvaa nahkoineen')[0]?.id, 60158);
  assert.ok(!searchFoods('kana ilman öljyä').some(food => food.id === 7530));
});

test('dry and boiled weights select separate rice and pasta rows in both languages', () => {
  for (const [q, id] of [
    ['kuivaa riisiä', 11521], ['riisi kuivana', 11521], ['dry rice', 11521],
    ['kypsä riisi', 1376], ['boiled long grain rice', 1376], ['cooked rice', 1376],
    ['makaroni kuivana', 117], ['dry pasta', 117], ['keitetty pasta', 1372],
    ['makaroni kypsänä', 1372], ['boiled macaroni', 1372],
  ]) assert.equal(searchFoods(q)[0]?.id, id, q);
  assert.deepEqual(searchFoods('kuiva keitetty riisi'), []);
  assert.deepEqual(searchFoods('dry pasta', 'cooked'), []);
  assert.deepEqual(searchFoods('boiled macaroni', 'raw'), []);
});

test('plain tofu and quark come before prepared meals and flavoured products', () => {
  for (const query of ['tofu', 'tofua']) {
    assert.deepEqual(searchFoods(query).slice(0, 2).map(food => food.id), [60159, 33501]);
  }
  assert.equal(searchFoods('tofu leivitetty')[0].id, 33893);
  assert.equal(searchFoods('rahkaa')[0].id, 622);
  assert.equal(searchFoods('quark')[0].id, 622);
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
    assert.deepEqual(searchFoods(query + ' 10%').map(f => f.id), [60238, 60239], query);
    assert.equal(searchFoods(query + ' 7% kypsä')[0]?.id, 7190, query);
    assert.ok(searchFoods(query).every(food => food.fi.startsWith('Jauheliha, naudan')), query);
  }
  assert.equal(searchFoods('sika-nauta jauheliha 10 %', 'raw')[0]?.id, 33174);
  assert.equal(searchFoods('broilerin jauheliha', 'raw')[0]?.id, 28930);
  assert.equal(searchFoods('lampaan jauheliha', 'raw')[0]?.id, 28929);
  assert.ok(searchFoods('jauhelihakastike').length);
});

test('exact beef queries use the current 10% pair in both languages', () => {
  for (const q of ['naudan jauheliha 10 %', 'beef mince 10%', 'ground beef 10 %']) {
    assert.deepEqual(searchFoods(q, 'raw').map(food => food.id), [60238]);
    assert.deepEqual(searchFoods(q, 'cooked').map(food => food.id), [60239]);
  }
  assert.equal(searchFoods('nauta 10 %')[0].id, 60238);
  assert.equal(searchFoods('naudan jauheliha 10 % paistettuna ilman rasvaa')[0].id, 60239);
  assert.deepEqual(searchFoods('beef mince 17%'), []);
});

test('specific requests never substitute a blend, a different brand or a fat range', () => {
  for (const query of ['pork mince 10%', 'nauta 11 %',
    'Atria naudan jauheliha 10 %', 'Elovena kaurahiutale', 'kalkkunan jauheliha 6 %',
    'fried chicken breast without oil 1%']) {
    assert.deepEqual(searchFoods(query), [], query);
  }
  assert.equal(searchFoods('ground beef 7%')[0]?.id, 712);
  assert.equal(searchFoods('pork mince')[0]?.id, 28946);
  assert.equal(searchFoods('kalkkunan jauheliha 5–6 %')[0]?.id, 28945);
  assert.equal(searchFoods('kananjauheliha', 'raw')[0]?.id, 28930);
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
  assert.deepEqual(searchFoods('naudan jauheliha 11 %'), []);
  assert.deepEqual(searchFoods('jauheliha 99 %'), []);
  assert.deepEqual(searchFoods('raaka kanamuna', 'cooked'), []);
  assert.deepEqual(searchFoods('kananmuna keitetty', 'raw'), []);
  assert.equal(searchFoods('jauheliha 10 %', 'raw')[0].id, 60238);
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

test('personal mince labels retain the exact species and fat percentage in both languages', () => {
  const labels = ['Ground beef 10%', 'Sika-nauta jauheliha 10 %', 'Pork and beef mince 10%',
    'Naudan jauheliha 10,5 %', 'Naudan ja sian jauheliha 10 %', 'Beef mince 10–12 %'];
  const products = labels.map(name => ({ name, preparation: 'raw' }));
  for (const query of ['naudan jauheliha 10 %', 'beef mince 10%', 'ground beef 10 %']) {
    assert.deepEqual(searchDiaryFoods(products, query, 'all'), [products[0]], query);
  }
  assert.deepEqual(searchDiaryFoods(products, 'pork mince 10 %', 'all'), []);
  assert.deepEqual(searchDiaryFoods(products, 'minced beef 10.5%', 'raw'), [products[3]]);
  assert.deepEqual(searchDiaryFoods(products, 'ground beef 10%', 'cooked'), []);
});

test('manual foods keep their measurement basis and exact barcode when reused', () => {
  const base = { name: 'Kaurajuoma', meal: 'breakfast', preparation: 'asIs', grams: 150,
    per100g: { kcal: 44, protein: 1, carbs: 7, fat: 1 } };
  const drink = { ...base, basis: 'ml' };
  const packaged = { ...drink, barcode: '0036000291452' };
  const { products, recent } = diaryFoods({ '2026-12-18': [base, drink, packaged] });
  assert.equal(products.length, 3);
  assert.equal(recent.length, 3);
  const [found] = searchDiaryFoods(products, ' 0036000291452 ', 'all');
  assert.equal(found.basis, 'ml');
  assert.equal(found.barcode, packaged.barcode);
  assert.equal(found.grams, undefined);
  assert.deepEqual(searchDiaryFoods(products, '00360002', 'all'), []);
  assert.deepEqual(searchDiaryFoods(products, '0036000291452', 'raw'), []);
});

test('a same-name recipe and label remain separate and the ingredients are reusable', () => {
  const label = { name: 'Omenasose', meal: 'snack', preparation: 'cooked', grams: 100,
    per100g: { kcal: 44, protein: 1, carbs: 10, fat: 0 } };
  const recipe = { yieldGrams: 100, ingredients: [{ ...label, name: 'Omena' }] };
  const { products, recent } = diaryFoods({ '2026-12-18': [label, { ...label, recipe }] });
  assert.equal(products.length, 2);
  assert.equal(recent.length, 2);
  assert.deepEqual(products[0].recipe, recipe);
  assert.equal(products[1].recipe, undefined);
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
    { kcal: 312, protein: 51.6, carbs: 0, fat: 11.6 });
  assert.equal(parseEntry({ ...form, grams: '' }), null);
  assert.equal(parseEntry({ ...form, fineliId: 0 }), null);
  assert.throws(() => validateDay([{ ...entry, fineliId: '7530' }]));
});

test('a saved raw mince label still works separately from public catalogs', () => {
  const product = { name: 'Oma naudan jauheliha 10 %', preparation: 'raw', barcode: '6410405290175',
    per100g: { kcal: 170, protein: 20, carbs: 0, fat: 10 } };
  for (const q of ['naudan jauheliha 10%', 'ground beef 10 %', '6410405290175', 'Oma']) {
    assert.equal(searchDiaryFoods([product], q, 'raw')[0], product);
    assert.deepEqual(searchDiaryFoods([product], q, 'cooked'), []);
  }
  for (const q of ['naudan jauheliha 10% kypsä', 'naudan jauheliha 7%', 'sika-nauta 10%', 'Atria naudan jauheliha 10%']) {
    assert.deepEqual(searchDiaryFoods([product], q, 'all'), []);
  }
});

test('preparation and favorite preferences only reorder matching variants of the first ingredient', () => {
  const rank = (query, preference, stars = []) => rankPreferences(searchFoods(query), preference, new Map(), stars);
  for (const query of ['kananmuna', 'kana', 'rice']) {
    const raw = rank(query, 'raw');
    const cooked = rank(query, 'cooked');
    assert.equal(raw[0].preparation, 'raw');
    assert.equal(cooked[0].preparation, 'cooked');
    assert.deepEqual(new Set(raw), new Set(cooked));
    assert.deepEqual(new Set(raw), new Set(searchFoods(query)));
  }
  assert.equal(rank('kananmuna', 'all', [8513])[0].id, 8513);
  assert.equal(rank('kananmuna', 'raw', [8513])[0].id, 858);
  assert.equal(rank('keitetty muna', 'raw', [858])[0].id, 8513);
  assert.equal(rank('raw egg', 'cooked')[0].id, 858);
  assert.equal(rank('kana', 'raw', [858])[0].id, 11565);
  assert.deepEqual(rank('missing-food', 'cooked', [8513]), []);
});
