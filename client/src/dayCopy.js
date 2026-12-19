// Plans stay separate from the food diary until the user confirms each meal.
import { validateDay } from './diary.js';
import { samePortion } from './mealCopy.js';
import { nutritionTotal } from './nutrition.js';

function checkDate(date) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date) || new Date(date).toISOString().slice(0, 10) !== date) {
    throw new RangeError('Invalid copy date');
  }
}

function selectedEntries(entries, selected) {
  const result = validateDay(entries).filter(entry => selected.includes(entry.meal));
  if (!result.length) throw new RangeError('Select a meal');
  return result;
}

// On past dates and today a copy changes the diary. Future dates use only
// the plan. A pending plan on the current day is kept separate.
export function occupiedTargets(targets, snapshots, today, additions) {
  const occupied = [];
  for (const date of targets) {
    const planned = date > today;
    const entries = planned ? snapshots[date].plan : snapshots[date].day;
    if (!entries.length) continue;
    const duplicate = additions.some(food => entries.some(other => samePortion(food, other)));
    occupied.push({ date, planned, count: entries.length, kcal: nutritionTotal(entries).kcal, duplicate });
  }
  return occupied;
}

// Each change records the exact values shown in the preview. An absent "after"
// checks that a row is still unchanged, without ever writing to that row.
export function copyDay({ source, entries, targets, selected, today, snapshots, mode }) {
  checkDate(source);
  checkDate(today);
  if (source > today || !targets.length || new Set(targets).size !== targets.length) {
    throw new RangeError('Invalid copy selection');
  }
  const copied = selectedEntries(entries, selected);
  const changes = [{ key: 'day:' + source, before: entries }];
  for (const date of targets) {
    checkDate(date);
    if (date <= source) throw new RangeError('Select a later day');
    const future = date > today;
    // With no preview, a copy can only be saved to a completely empty date.
    if (snapshots && !snapshots[date]) throw new RangeError('Missing date in preview');
    const { day, plan } = snapshots ? snapshots[date] : { day: [], plan: [] };
    validateDay(day);
    validateDay(plan);
    if (future && day.length) throw new RangeError('Unexpected future diary entries');
    const before = future ? plan : day;
    if (before.length && mode !== 'append' && mode !== 'replace') {
      throw new RangeError('Choose how to handle existing entries');
    }
    const after = mode === 'append' ? validateDay([...before, ...copied]) : copied;
    changes.push({ key: 'day:' + date, before: day, after: future ? undefined : after });
    changes.push({ key: 'plan:' + date, before: plan, after: future ? after : undefined });
  }
  return changes;
}

export function logPlan({ date, plan, entries, selected, today }) {
  checkDate(date);
  checkDate(today);
  const copied = selectedEntries(plan, selected);
  if (date > today || validateDay(entries).some(entry => selected.includes(entry.meal))) {
    throw new RangeError('Cannot log the selected meals');
  }
  return [
    { key: 'day:' + date, before: entries, after: [...entries, ...copied] },
    { key: 'plan:' + date, before: plan, after: plan.filter(entry => !selected.includes(entry.meal)) },
  ];
}

export function removePlan(date, plan) {
  checkDate(date);
  return [{ key: 'plan:' + date, before: validateDay(plan), after: [] }];
}

export function undoChanges(changes) {
  return changes.filter(row => row.after !== undefined)
    .map(row => ({ key: row.key, before: row.after, after: row.before }));
}

export function validateChanges(changes) {
  if (!Array.isArray(changes) || !changes.length) throw new RangeError('No changes to save');
  const keys = new Set();
  for (const { key, before, after } of changes) {
    if (!/^(day|plan):/.test(key) || keys.has(key)) throw new RangeError('Invalid diary key');
    keys.add(key);
    checkDate(key.slice(key.indexOf(':') + 1));
    validateDay(before);
    if (after !== undefined) validateDay(after);
  }
}

export function checkUnchanged(saved, before) {
  if (JSON.stringify(saved) === JSON.stringify(before)) return;
  const error = new Error('Diary day changed during preview');
  error.name = 'DayChangedError';
  throw error;
}
