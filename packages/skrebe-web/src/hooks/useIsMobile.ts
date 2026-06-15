import { useMediaQuery } from "./useMediaQuery";

/**
 * Reactive max-width breakpoint hook. SSR-safe (defaults to false on server).
 */
export function useIsMobile(breakpoint = 768): boolean {
  return useMediaQuery(`(max-width: ${breakpoint - 1}px)`);
}
