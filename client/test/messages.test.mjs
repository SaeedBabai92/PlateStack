/** @file Checks that both languages define the same non-empty labels. */

import assert from 'node:assert/strict';
import test from 'node:test';
import { messages } from '../src/i18n/messages.js';

test('both languages cover the same labels and empty states', () => {
  const keys = Object.keys(messages.fi).sort();
  assert.deepEqual(Object.keys(messages.en).sort(), keys);
  for (const key of ['choose', 'language', 'home', 'nutrition', 'training', 'nutritionNote', 'trainingNote',
    'diary', 'dayProgress', 'addFood', 'editGoals', 'diaryReadError', 'diaryWriteError',
    'calendar', 'previousMonth', 'nextMonth', 'dayEnergy', 'calendarError',
    'trends', 'weekView', 'monthView', 'previousPeriod', 'history', 'averageHint',
    'voiceSearch', 'stopVoice', 'listening', 'voiceDenied', 'voiceUnavailable', 'voiceRetry',
    'dayChanged', 'searchFood', 'changeFood', 'favorites', 'favoriteError', 'enterManual', 'closestFoods']) {
    assert.ok(keys.includes(key), key);
  }
  for (const key of keys) {
    assert.ok(messages.fi[key].trim(), key);
    assert.ok(messages.en[key].trim(), key);
  }
});

test('the home card and the diary use the same name', () => {
  assert.equal(messages.fi.nutrition, 'Ruokapäiväkirja');
  assert.equal(messages.en.nutrition, 'Food diary');
  for (const t of Object.values(messages)) assert.equal(t.nutrition, t.diary);
});
