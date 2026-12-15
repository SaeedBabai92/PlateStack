import { useEffect, useState } from 'react';
import { BackHandler, Platform } from 'react-native';

export const sections = ['nutrition', 'training'];
const isWeb = Platform.OS === 'web';

function currentPage() {
  const page = isWeb ? window.location.hash.slice(1) : '';
  return sections.includes(page) ? page : 'home';
}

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

  function open(next) {
    if (isWeb) {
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
