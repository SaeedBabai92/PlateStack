// Fineli uses semicolons. Some quoted names contain a newline, even in the English export.
import assert from 'node:assert/strict';

function readRows(text) {
  const rows = [];
  let row = [];
  let value = '';
  let quoted = false;
  for (let i = 0; i < text.length; i++) {
    const char = text[i];
    if (char === '"') {
      if (quoted && text[i + 1] === '"') {
        value += '"';
        i++;
      } else {
        quoted = !quoted;
      }
    } else if (!quoted && (char === ';' || char === '\n')) {
      row.push(value.trim());
      value = '';
      if (char === '\n') {
        rows.push(row);
        row = [];
      }
    } else {
      value += char;
    }
  }
  assert(!quoted, 'Unclosed quote in CSV');
  return rows;
}

const columns = {
  fi: ['energia kcal, laskettu (kcal)', 'proteiini (g)', 'hiilihydraatti, imeytyvä (g)', 'rasva (g)'],
  en: ['energy kcal, calculated (kcal)', 'protein, total (g)', 'carbohydrate (g)', 'fat, total (total lipid) (g)'],
};

export function readFineli(text, language) {
  const [header, ...rows] = readRows(text.trim() + '\n');
  const indices = ['id', 'name', ...columns[language]].map(key => {
    const index = header.indexOf(key);
    assert(index >= 0 && index === header.lastIndexOf(key), 'Missing or duplicate column ' + key);
    return index;
  });
  const result = new Map();
  for (const row of rows) {
    assert.equal(row.length, header.length, 'Invalid column count');
    const [code, name, ...values] = indices.map(i => row[i]);
    const id = Number(code);
    assert(/^[1-9]\d*$/.test(code) && Number.isSafeInteger(id) && name && !result.has(id), 'Invalid food ' + code);
    // Missing values and reporting limits are not zero. Use kcal directly, not rounded kJ.
    const nutrients = values.map((value, i) => {
      assert(/^\d+([.,]\d{1,3})?$/.test(value), 'Missing or invalid nutrient for ' + code);
      const number = Number(value.replace(',', '.'));
      assert(number <= (i === 0 ? 1000 : 100), 'Nutrient out of range for ' + code);
      return number;
    });
    result.set(id, { name: name.replace(/\s+/g, ' '), nutrients });
  }
  return result;
}

export function pairedFoods(finnish, english) {
  assert.equal(english.size, finnish.size, 'Different number of foods');
  const rows = [];
  for (const [id, fi] of finnish) {
    // The files are sorted by translated name, so row numbers never identify a food.
    const en = english.get(id);
    assert(en, 'Missing English ID ' + id);
    assert.deepEqual(en.nutrients, fi.nutrients, 'Nutrient mismatch for ' + id);
    rows.push([id, fi.name, en.name, ...fi.nutrients]);
  }
  return rows.sort((a, b) => a[0] - b[0]);
}
