import { useEffect, useRef, useState } from 'react';
import { displayOptions } from './display';
import { normalizeMeals } from './mealPreferences';
import { readMeals, writeMeals } from './storage/diary';
import { readDisplay, writeDisplay } from './storage/preferences';

export function usePreferences() {
  const [values, setValues] = useState({ ...displayOptions(), meals: {} });
  const [error, setError] = useState(false);
  const [busy, setBusy] = useState(true);
  const [attempt, setAttempt] = useState(0);
  const saving = useRef(false);

  useEffect(() => {
    let active = true;
    setBusy(true);
    Promise.all([readDisplay(), readMeals()]).then(([display, meals]) => {
      if (!active) return;
      setValues({ ...displayOptions(display), meals: normalizeMeals(meals) });
      setError(false);
    }).catch(() => {
      if (active) setError(true);
    }).finally(() => {
      if (active) setBusy(false);
    });
    return () => { active = false; };
  }, [attempt]);

  async function update(change) {
    if (busy || saving.current || error) return;
    saving.current = true;
    setBusy(true);
    try {
      const next = { ...values, ...change };
      // Meal names travel with a diary backup. Display choices stay on this device.
      if (change.meals) await writeMeals(next.meals, values.meals);
      else await writeDisplay(displayOptions(next));
      setValues(next);
    } catch {
      setError(true);
    } finally {
      saving.current = false;
      setBusy(false);
    }
  }

  return { values, busy, error, update, reload: () => setAttempt(n => n + 1) };
}
