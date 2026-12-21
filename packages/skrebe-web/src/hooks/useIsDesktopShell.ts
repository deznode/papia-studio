import { useSyncExternalStore } from "react";
import { isDesktopShell } from "@/lib/desktop/shell";

const subscribe = (): (() => void) => () => {};

/**
 * `isDesktopShell()` as a hydration-safe hook. The server snapshot is `false`
 * (there is no `window`), so the first client render matches the server HTML
 * and React re-renders with the real value straight after hydration.
 * The shell's preload bridge is fixed for the page's lifetime, so there is
 * nothing to subscribe to.
 */
export function useIsDesktopShell(): boolean {
  return useSyncExternalStore(subscribe, isDesktopShell, () => false);
}
