import { createContext, useContext, useEffect, useState } from 'react';
import { needsLookup, resolveLabels } from './packageCatalog.js';
import { lookupOff } from './offLookup.js';

export const AllowLookup = createContext(false);
export const localBuild = process.env.EXPO_PUBLIC_LOCAL_ONLY === '1';

// A scan is a complete code. For keyboard input, wait for an explicit lookup:
// the first eight digits of a longer code can themselves be a valid EAN-8.
export function useBarcodeLookup(code, local, own, historyLoaded, scanned) {
  const enabled = useContext(AllowLookup);
  const allowed = enabled && !localBuild && historyLoaded && needsLookup(code, local, own);
  const [request, setRequest] = useState(null);
  const [result, setResult] = useState(null);
  const run = allowed && (scanned || request?.code === code);

  useEffect(() => {
    if (!run) {
      setResult(null);
      return;
    }
    let active = true;
    setResult({ code, status: 'loading' });
    lookupOff(code).then(food => {
      if (active) setResult({ code, food, status: food ? 'found' : 'missing' });
    }, error => {
      if (active) setResult({ code, status: error.code === 'limit' ? 'limit' : 'network' });
    });
    return () => { active = false; };
  }, [code, run, request]);

  const current = run && result?.code === code ? result : null;
  return {
    allowed, status: current?.status,
    food: resolveLabels(local, current?.food),
    lookup: () => setRequest({ code }),
    reset: () => setRequest(null),
  };
}
