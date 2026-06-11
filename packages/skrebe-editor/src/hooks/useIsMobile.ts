/**
 * Reactive viewport breakpoint hook — co-moved verbatim from skrebe-web
 * (spec 051, W2/T-09). The package keeps its own copy; the host retains its
 * own (it is used app-wide), so this is a copy, not a move.
 */
import { useCallback, useSyncExternalStore } from "react";

/**
 * Reactive breakpoint hook using matchMedia.
 * SSR-safe via useSyncExternalStore (defaults to false on server).
 */
export function useIsMobile(breakpoint = 768): boolean {
  const query = `(max-width: ${breakpoint - 1}px)`;

  const subscribe = useCallback(
    (callback: () => void) => {
      const mql = window.matchMedia(query);
      mql.addEventListener("change", callback);
      return () => mql.removeEventListener("change", callback);
    },
    [query]
  );

  const getSnapshot = useCallback(
    () => window.matchMedia(query).matches,
    [query]
  );

  return useSyncExternalStore(subscribe, getSnapshot, () => false);
}
