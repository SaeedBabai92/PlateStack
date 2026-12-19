import { defaultMeals, extraMeals, meals } from './diary.js';
import { messages } from './i18n/messages.js';

export const maxMealName = 32;

function check(valid) {
  if (!valid) throw new RangeError('Invalid meal preferences');
}

function object(value) {
  return value !== null && typeof value === 'object' && !Array.isArray(value);
}

export function visibleMeals(settings) {
  return meals.filter(key => (defaultMeals.includes(key) || settings[key]) && !settings[key]?.hidden);
}

// Read a backup strictly. Keys and labels must stay usable in either language.
export function validateMeals(settings) {
  check(object(settings));
  for (const [key, item] of Object.entries(settings)) {
    check(meals.includes(key) && object(item));
    check(Object.keys(item).every(field => field === 'name' || field === 'hidden'));
    if ('hidden' in item) check(typeof item.hidden === 'boolean');
    if ('name' in item || extraMeals.includes(key)) {
      const name = item.name;
      check(typeof name === 'string' && name.trim() === name && name.length > 0 && name.length <= maxMealName);
      check(!/[\u0000-\u001f\u007f]/.test(name));
    }
  }
  check(visibleMeals(settings).length > 0);
  const configured = meals.filter(key => defaultMeals.includes(key) || settings[key]);
  for (const t of [messages.fi, messages.en]) {
    const labels = configured.map(key => (settings[key]?.name ?? t[key]).toLowerCase());
    check(new Set(labels).size === labels.length);
  }
  return settings;
}

// A damaged preference must not hide an otherwise readable diary.
export function normalizeMeals(settings) {
  try {
    return validateMeals(settings);
  } catch {
    return {};
  }
}

export function withMealNames(t, value, language) {
  const settings = normalizeMeals(value);
  const labels = { ...t, visibleMeals: visibleMeals(settings) };
  for (const key of meals) {
    const fallback = (language === 'fi' ? 'Oma ateria ' : 'Custom meal ') + (extraMeals.indexOf(key) + 1);
    labels[key] = settings[key]?.name ?? t[key] ?? fallback;
  }
  return labels;
}

// Hidden meals with older entries stay available for viewing and editing.
export function diaryMeals(visible, entries) {
  return meals.filter(key => visible.includes(key) || entries.some(entry => entry.meal === key));
}
