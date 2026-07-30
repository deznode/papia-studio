import { useEffect, type RefObject } from "react";

/**
 * Calls `handler` when a press starts outside the given ref element.
 * No-ops when `enabled` is false (default: true).
 *
 * `event` defaults to `mousedown`. Touch-first surfaces should pass
 * `pointerdown`, which also covers pen and touch directly rather than waiting
 * for the browser's synthesized mouse event.
 */
export function useOnClickOutside(
  ref: RefObject<HTMLElement | null>,
  handler: () => void,
  enabled = true,
  event: "mousedown" | "pointerdown" = "mousedown"
): void {
  useEffect(() => {
    if (!enabled) return;
    const handleClick = (e: Event) => {
      if (ref.current && !ref.current.contains(e.target as Node)) {
        handler();
      }
    };
    document.addEventListener(event, handleClick);
    return () => document.removeEventListener(event, handleClick);
  }, [ref, handler, enabled, event]);
}
