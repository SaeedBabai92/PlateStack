/** @file Maps the two sections to browser history and the Android Back button. */

import { useEffect, useState } from 'react';
import { BackHandler, Platform } from 'react-native';

export const sections = ['nutrition', 'training'];
const isWeb = Platform.OS === 'web';

/** Opens supported deep links and falls back to Home for an unknown URL. */
function currentPage() {
  const page = isWeb ? window.location.hash.slice(1) : '';
  return sections.includes(page) ? page : 'home';
}

/** Returns the active page and keeps Back navigation in sync with it. */
export function useNavigation() {
  const [page, setPage] = useState(currentPage);

  useEffect(() => {
    if (isWeb) {
      const onChange = () => setPage(currentPage());
      window.addEventListener('hashchange', onChange);
      return () => window.removeEventListener('hashchange', onChange);
    }
    if (page === 'home') return;
    const back = BackHandler.addEventListener('hardwareBackPress', () => {
      setPage('home');
      return true;
    });
    return () => back.remove();
  }, [page]);

  /** @param {'home' | 'nutrition' | 'training'} next - Destination screen. */
  function open(next) {
    if (isWeb) {
      // Only go back when this app added the entry. A direct link may have no Home entry.
      if (next === 'home' && window.history.state?.fromPlateStackHome) {
        window.history.back();
        return;
      }
      const hash = next === 'home' ? '#' : '#' + next;
      if (next === 'home') window.history.replaceState(null, '', hash);
      else window.history.pushState({ fromPlateStackHome: true }, '', hash);
    }
    setPage(next);
  }
  return { page, open };
}
