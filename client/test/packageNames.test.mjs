import assert from 'node:assert/strict';
import test from 'node:test';
import { packageSearch, searchDiaryFoods } from '../src/foodSearch.js';

// Synthetic labels exercise name matching without depending on a particular export.
const rows = [
  ['0036000291452', 'RAW Kaakaopatukka', 'g', 420, 10, 50, 20],
  ['96385074', 'Kypsä broilerin filee', 'g', 120, 21, 0, 4],
  ['6410405290175', 'Rahka 10 %', 'g', 130, 6, 4, 10],
  ['20004132', 'Rahka 1 %', 'g', 49, 6, 4, 1],
  ['20039035', 'Maitojuoma 1,5 %', 'ml', 46, 3, 5, 1.5],
  ['4006381333931', 'Sika-nauta-herne jauhis 9 %', 'g', 161, 17, 3, 9],
];
const search = packageSearch(rows);

test('a preparation word must occur on the package and never changes its nutrients', () => {
  const [bar] = search('raw kaakao');
  assert.equal(bar, search('0036000291452')[0]);
  assert.equal(bar.preparation, 'asIs');
  assert.equal(search('kypsa kanafilee')[0], search('96385074')[0]);
  for (const text of ['raw rahka', 'kypsä patukka', 'raw kana', 'kypsä rahka']) {
    assert.deepEqual(search(text), []);
  }
  for (const filter of ['raw', 'cooked']) assert.deepEqual(search('raw', filter), []);
});

test('package percentages are exact even with spaces or decimal commas', () => {
  assert.deepEqual(search('rahkaa 1%'), search('20004132'));
  assert.deepEqual(search('10 % rahka'), search('6410405290175'));
  assert.deepEqual(search('maito 1%'), []);
  assert.equal(search('maito 1.5%')[0].basis, 'ml');
  assert.deepEqual(search('sikanauta 9%'), search('4006381333931'));
  assert.deepEqual(search('naudan 9%'), []);
});

test('corrected labels win in both name and exact code searches', () => {
  const [bar] = search('0036000291452');
  const own = [{ ...bar, name: 'Oma RAW patukka' }];
  for (const query of ['0036000291452', 'raw']) {
    assert.deepEqual(search(query, 'all', own), []);
    assert.deepEqual(searchDiaryFoods(own, query), own);
  }
  assert.deepEqual(search('36000291452'), []);
});
