/**
 * System tray (ADR-0027 Phase 1, FR-006).
 *
 * A persistent macOS menu-bar icon — the "always one keystroke away" entry point.
 * The window hides to the tray on close (see `window.ts`); Quit sets the real-quit
 * flag so `before-quit`/`will-quit` run their teardown and the app fully exits.
 */
import { join } from "node:path";
import { app, Menu, Tray, nativeImage } from "electron";
import { markQuitting } from "./lifecycle";
import { getMainWindow, showMainWindow } from "./window";

let tray: Tray | null = null;

/** Toggle window visibility from the tray icon / first menu item. */
function toggleWindow(): void {
  const win = getMainWindow();
  if (win && win.isVisible() && !win.isMinimized()) {
    win.hide();
  } else {
    showMainWindow();
  }
}

/** Create the menu-bar tray icon + menu. Call once after `app.whenReady()`. */
export function createTray(): Tray {
  // A `*-Template` image marked as a template lets macOS render it monochrome and
  // adapt to the light/dark menu bar automatically.
  const icon = nativeImage.createFromPath(
    join(__dirname, "../../build/tray-Template.png")
  );
  icon.setTemplateImage(true);

  tray = new Tray(icon);
  tray.setToolTip("Papia Studio");

  const menu = Menu.buildFromTemplate([
    { label: "Show / Hide Window", click: toggleWindow },
    { type: "separator" },
    {
      label: "Quit Papia Studio",
      click: () => {
        markQuitting();
        app.quit();
      },
    },
  ]);
  tray.setContextMenu(menu);
  tray.on("click", toggleWindow);

  return tray;
}

/** Destroy the tray icon. Call on `will-quit`. */
export function destroyTray(): void {
  tray?.destroy();
  tray = null;
}
