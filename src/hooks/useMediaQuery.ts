import { useSyncExternalStore } from 'react';
import { useMatch } from 'react-router-dom';

export function useMediaQuery(query: string): boolean {
  return useSyncExternalStore(
    (cb) => {
      const mql = window.matchMedia(query);
      mql.addEventListener('change', cb);
      return () => mql.removeEventListener('change', cb);
    },
    () => window.matchMedia(query).matches,
    () => false,
  );
}

export const useIsDesktop = () => useMediaQuery('(min-width: 1024px)');
/** On a class page the main menu stays narrow up to 1280px, so the class contents fit beside it. */
export const useClassPage = () => !!useMatch('/classes/:classId/*');

export const useIsMobile = () => useMediaQuery('(max-width: 767px)');
