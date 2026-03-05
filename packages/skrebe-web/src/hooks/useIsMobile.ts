import { useSyncExternalStore } from 'react';

/**
 * Reactive breakpoint hook using matchMedia.
 * SSR-safe via useSyncExternalStore (defaults to false on server).
 */
export function useIsMobile(breakpoint = 768): boolean {
  return useSyncExternalStore(
    (callback) => {
      const mql = window.matchMedia(`(max-width: ${breakpoint - 1}px)`);
      mql.addEventListener('change', callback);
      return () => mql.removeEventListener('change', callback);
    },
    () => window.matchMedia(`(max-width: ${breakpoint - 1}px)`).matches,
    () => false, // server snapshot
  );
}
