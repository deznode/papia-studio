/**
 * Global hotkey / summon (ADR-0027 Phase 1, FR-007).
 *
 * A process-wide accelerator that shows + focuses the shell window from any app.
 * Registration failure (the combo is already taken by another app) is logged and
 * non-fatal — the shell still works, just without the summon shortcut.
 */
import { globalShortcut } from "electron";
import { showMainWindow } from "./window";

/** Default summon accelerator (configurable here). */
export const SUMMON_ACCELERATOR = "CommandOrControl+Shift+P";

/** Register the summon hotkey. Logs and continues if the combo is unavailable. */
export function registerShortcuts(): void {
  const registered = globalShortcut.register(SUMMON_ACCELERATOR, () =>
    showMainWindow()
  );
  if (!registered) {
    console.error(
      `[Main] Could not register global shortcut "${SUMMON_ACCELERATOR}" (already in use?) — summon disabled.`
    );
  }
}

/** Release all global shortcuts. Call on `will-quit`. */
export function unregisterShortcuts(): void {
  globalShortcut.unregisterAll();
}
