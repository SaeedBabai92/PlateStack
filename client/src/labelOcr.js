import { labelDifference, macrosTooHigh } from './foodChecks.js';

// ML Kit often reports the left and right columns as separate blocks.
// Join cells by their vertical centres, never by the block order.
function rowsOf(lines) {
  if (typeof lines === 'string') return lines.split(/\r?\n/);
  if (!Array.isArray(lines) || lines.length > 300) return [];
  const cells = lines.filter(cell => cell && typeof cell.text === 'string' &&
    [cell.top, cell.left, cell.height].every(Number.isFinite) && cell.height > 0);
  const centre = cell => cell.top + cell.height / 2;
  cells.sort((a, b) => centre(a) - centre(b));
  const rows = [];
  for (const cell of cells) {
    const last = rows[rows.length - 1];
    if (last && centre(cell) - centre(last[0]) < Math.min(cell.height, last[0].height) * 0.5) last.push(cell);
    else rows.push([cell]);
  }
  return rows.map(row => row.sort((a, b) => a.left - b.left).map(cell => cell.text).join(' '));
}

// Permit bilingual headings, but never confuse a subcategory such as
// "Fat of which saturates" with the amount of total fat.
const headings = {
  fat: /^(?:rasvaa?|fat|total fat|fett)$/,
  protein: /^(?:proteiinia?|proteins?)$/,
  carbs: /^(?:hiilihydraattia?|hiilihydraatit|(?:total )?carbohydrates?|carbs|kolhydrat(?:er)?)$/,
};
const energyLine = /^(?:energia?|energy)\b|\d\s*(?:kcal|kj)\b/;
const serving = /\b(?:servings?|portion\w*|annos\w*|annokse\w*|prepared|valmistettu\w*|tillagad\w*)\b/;

function macroHeading(row) {
  const words = row.split(/\d/, 1)[0].replace(/[:| ]+$/, '').split(/\s*[/|]\s*/);
  return Object.keys(headings).find(key => words.every(word => headings[key].test(word)));
}

function readEnergy(text) {
  const row = text.replace(/(\d)\s+(\d{3})\s*kj\b/g, '$1$2 kj');
  const kcalMatch = row.match(/^[^\d<>≤≥+-]*(?:(\d{1,4}(?:\.\d{1,2})?)\s*kj\s*[/|(]?\s*)?(\d{1,4}(?:\.\d{1,2})?)\s*kcal\s*\)?$/);
  if (!kcalMatch) return;
  const kcal = Number(kcalMatch[2]);
  const kj = Number(kcalMatch[1]);
  // Both energy units must agree when printed. Do not infer missing kcal.
  if (kcal > 1000 || (kcalMatch[1] && Math.abs(kj / 4.184 - kcal) > Math.max(2, kcal * 0.06))) return;
  return kcal;
}

// Return an editable suggestion only for one unambiguous nutrition table.
// A blank result means the user must retry or enter the values manually.
export function parseLabel(lines) {
  const rows = rowsOf(lines).map(line => line.toLowerCase().trim().replace(/\s+/g, ' ')
    .replace(/(\d)\s*[,.]\s*(\d)/g, '$1.$2')).filter(Boolean);
  const start = rows.findIndex(row => energyLine.test(row));
  if (start < 1) return {};
  const header = rows.slice(Math.max(0, start - 3), start).join(' ');
  const units = [...header.matchAll(/\b(\d+(?:\.\d+)?)\s*(g|ml)\b/g)];
  if (units.length !== 1 || units[0][1] !== '100' || serving.test(header) ||
      /(?:g|ml)\s*\/\s*(?:g|ml)\b/.test(header)) return {};
  const basis = units[0][2];
  const per100g = {};
  for (let i = start; i < rows.length; i++) {
    let row = rows[i];
    const key = macroHeading(row);
    if (!key && !energyLine.test(row)) {
      if (/^\d+(?:\.\d+)?\s*g\b/.test(row)) return {};
      continue;
    }
    if (serving.test(row) || /[<>≤≥]/.test(row)) return {};
    // A numeric cell may land directly below the corresponding label.
    if (!/\d/.test(row) && /^\d/.test(rows[i + 1] ?? '')) row += ' ' + rows[++i];
    if (!key) {
      if (/kj\s*\/?$/.test(row) && /^\d.*kcal/.test(rows[i + 1] ?? '')) row += ' ' + rows[++i];
      if ('kcal' in per100g) return {};
      per100g.kcal = readEnergy(row);
    } else {
      const value = row.match(/^[^\d<>≤≥+-]+(\d{1,3}(?:\.\d{1,2})?)\s*g$/);
      if (!value || key in per100g || Number(value[1]) > 100) return {};
      per100g[key] = Number(value[1]);
    }
  }
  const food = { basis, per100g };
  if (!['kcal', 'protein', 'carbs', 'fat'].every(key => Number.isFinite(per100g[key])) ||
      Object.values(per100g).every(value => value === 0) ||
      macrosTooHigh(food) || labelDifference(food) !== null) return {};
  return food;
}
