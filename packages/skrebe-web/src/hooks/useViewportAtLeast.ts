import { useMediaQuery } from "./useMediaQuery";

/**
 * Reactive min-width breakpoint hook (mirror of useIsMobile). SSR-safe —
 * defaults to false on the server so the split affordance never renders before
 * hydration. Used to gate Option C dual-pane to ≥1440px viewports.
 */
export function useViewportAtLeast(breakpoint: number): boolean {
  return useMediaQuery(`(min-width: ${breakpoint}px)`);
}
