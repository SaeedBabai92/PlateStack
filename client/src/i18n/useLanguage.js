import { useEffect, useRef, useState } from 'react';
import { readLanguage, writeLanguage } from '../storage/preferences';

export function useLanguage() {
  const [language, setLanguage] = useState('fi');
  const [error, setError] = useState(null);
  const revision = useRef(0);
  const queue = useRef(Promise.resolve());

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

  function select(next) {
    const current = ++revision.current;
    setLanguage(next);
    setError(null);
    // Persist taps in order. A slow restore or an old failure cannot undo the latest tap.
    queue.current = queue.current.then(() => writeLanguage(next)).catch(() => {
      if (current === revision.current) setError('writeError');
    });
  }

  const retry = error === 'readError' ? restore : () => select(language);
  return { language, select, error, retry };
}
