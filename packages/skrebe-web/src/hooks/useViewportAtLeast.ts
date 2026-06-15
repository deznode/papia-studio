import { useCallback, useSyncExternalStore } from "react";

/**
 * Reactive min-width breakpoint hook (mirror of useIsMobile). SSR-safe via
 * useSyncExternalStore — defaults to false on the server so the split
 * affordance never renders before hydration. Used to gate Option C dual-pane
 * to ≥1440px viewports.
 */
export function useViewportAtLeast(breakpoint: number): boolean {
  const query = `(min-width: ${breakpoint}px)`;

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
