/**
 * Electron main process — app lifecycle orchestration (ADR-0027 Phase 1).
 *
 * The shell spawns NO Python sidecar and loads NO local renderer bundle — it
 * loads the hosted web app via `window.ts`. Wave 3 wires the native capability
 * layer: tray, global hotkey, `papia://` deep links + single-instance lock, and
 * window-state persistence.
 */
import { app, BrowserWindow } from "electron";
import { electronApp, optimizer } from "@electron-toolkit/utils";
import { createWindow, getMainWindow, showMainWindow } from "./window";
import { registerLoopbackTokenHandler } from "./token";
import { createTray, destroyTray } from "./tray";
import { registerShortcuts, unregisterShortcuts } from "./shortcuts";
import {
  acquireSingleInstanceLock,
  registerProtocolClient,
  setupDeepLinkRouting,
  flushPendingDeepLink,
} from "./protocol";
import { markQuitting } from "./lifecycle";

/**
 * Fix PATH on macOS when the app is launched from Finder/Dock (those contexts do
 * not inherit the shell PATH). `fix-path` is ESM-only, hence the dynamic import.
 */
async function fixMacOSPath(): Promise<void> {
  if (process.platform === "darwin") {
    try {
      const fixPath = await import("fix-path");
      fixPath.default();
    } catch (error) {
      console.error("[Main] Failed to fix PATH:", error);
    }
  }
}

// Single-instance lock must be acquired before any window/lifecycle setup. A
// second launch (or OS deep-link dispatch) hands its link to the first instance
// via `second-instance` and quits here.
if (!acquireSingleInstanceLock()) {
  app.quit();
} else {
  registerProtocolClient();
  setupDeepLinkRouting(getMainWindow);

  app.whenReady().then(async () => {
    electronApp.setAppUserModelId("studio.papia.desktop");

    app.on("browser-window-created", (_, window) => {
      optimizer.watchWindowShortcuts(window);
    });

    await fixMacOSPath();
    registerLoopbackTokenHandler();

    const window = createWindow();
    createTray();
    registerShortcuts();
    flushPendingDeepLink(window);

    app.on("activate", () => {
      // macOS: re-show (or re-create) the window when the dock icon is clicked.
      if (BrowserWindow.getAllWindows().length === 0) {
        createWindow();
      } else {
        showMainWindow();
      }
    });
  });

  app.on("window-all-closed", () => {
    // With close-to-tray the window is hidden, not destroyed, so this mainly
    // covers non-darwin. macOS apps conventionally stay alive in the menu bar.
    if (process.platform !== "darwin") {
      app.quit();
    }
  });

  // Teardown (deferred from Wave 2 — now there is something to clean up).
  app.on("before-quit", () => {
    markQuitting();
  });
  app.on("will-quit", () => {
    unregisterShortcuts();
    destroyTray();
  });
}
