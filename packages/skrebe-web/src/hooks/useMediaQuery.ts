import { useCallback, useSyncExternalStore } from "react";

/**
 * Reactive matchMedia hook. SSR-safe via useSyncExternalStore — defaults to
 * false on the server, so anything gated on a query never renders before
 * hydration. Backs the `useIsMobile` (max-width) and `useViewportAtLeast`
 * (min-width) breakpoint helpers.
 */
export function useMediaQuery(query: string): boolean {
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
