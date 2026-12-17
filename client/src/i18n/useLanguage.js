/** @file Restores the saved language and handles changes while the app is open. */

import { useEffect, useRef, useState } from 'react';

// Expo selects the SQLite or IndexedDB implementation for this platform.
import { readLanguage, writeLanguage } from '../storage/preferences';

/** Applies changes immediately and offers a retry if reading or saving fails. */
export function useLanguage() {
  const [language, setLanguage] = useState('fi');
  const [error, setError] = useState(null);
  const revision = useRef(0);
  const queue = useRef(Promise.resolve());

  // Ignore a late read if the user has already picked another language.
  function restore() {
    const current = ++revision.current;
    readLanguage().then((value) => {
      if (current !== revision.current) return;
      setLanguage(value === 'en' ? 'en' : 'fi');
      setError(null);
    }).catch(() => {
      if (current === revision.current) setError('readError');
    });
  }

  useEffect(() => {
    restore();
    return () => { revision.current += 1; };
  }, []);

  /** @param {'fi' | 'en'} next - Language selected in the header. */
  function select(next) {
    const current = ++revision.current;
    setLanguage(next);
    setError(null);
    // Queue writes so rapid taps cannot save an older choice last.
    queue.current = queue.current.then(() => writeLanguage(next)).catch(() => {
      if (current === revision.current) setError('writeError');
    });
  }

  const retry = error === 'readError' ? restore : () => select(language);
  return { language, select, error, retry };
}
