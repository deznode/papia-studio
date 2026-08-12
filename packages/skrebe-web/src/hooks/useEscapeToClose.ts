import { useEffect, type RefObject } from "react";

/**
 * Escape closes a disclosure and returns focus to its trigger.
 *
 * The sibling half of this behaviour was already extracted as
 * `useOnClickOutside`, for the reason its adopters state: one dismissal
 * behaviour in the codebase rather than one per menu. This is the keyboard
 * half, which had been copied verbatim into every menu that needed it.
 *
 * Returning focus is the load-bearing part. Without it the trigger unmounts
 * its own focus target and the tab order restarts at the top of the document —
 * a keyboard user loses their place every time they dismiss a menu.
 *
 * `defaultPrevented` is honoured so a nested control (a combobox, a dialog)
 * that already handled Escape does not also close its parent.
 *
 * `triggerRef` is optional for shared primitives (`Drawer`) whose callers do
 * not all have a single trigger to return to; pass one wherever it exists.
 */
export function useEscapeToClose(
  open: boolean,
  close: () => void,
  triggerRef?: RefObject<HTMLElement | null>
) {
  useEffect(() => {
    if (!open) return;

    function onKey(e: KeyboardEvent) {
      if (e.key !== "Escape" || e.defaultPrevented) return;
      close();
      triggerRef?.current?.focus();
    }

    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
    // `close` is a stable setter in both call sites; listing it would re-subscribe
    // on every render for no behavioural gain.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, triggerRef]);
}
