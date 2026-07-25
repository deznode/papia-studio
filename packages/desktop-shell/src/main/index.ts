/**
 * Electron main process — app lifecycle orchestration (ADR-0027 Phase 1).
 *
 * The shell spawns NO Python sidecar and loads NO local renderer bundle — it
 * loads the hosted web app via `window.ts`. Wave 3 wires the native capability
 * layer: tray, global hotkey, `papia://` deep links + single-instance lock, and
 * window-state persistence.
 */
import { app, BaseWindow } from "electron";
import { electronApp } from "@electron-toolkit/utils";
import {
  createWindow,
  getMainWindow,
  getContentWebContents,
  showMainWindow,
} from "./window";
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
import { startManagedSidecar, stopManagedSidecar } from "./sidecar/manager";
import { registerSidecarStatusIpc } from "./sidecar-ipc";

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
  setupDeepLinkRouting(getContentWebContents, getMainWindow);

  app.whenReady().then(async () => {
    electronApp.setAppUserModelId("studio.papia.desktop");

    await fixMacOSPath();
    registerLoopbackTokenHandler();

    // Probe → adopt-if-healthy or spawn → supervise. Fire-and-forget so the
    // window paints immediately; status is pushed to the renderer over IPC
    // (Wave 3). A spawn failure surfaces as an `unavailable` status, not a hang.
    void startManagedSidecar().catch((err) => {
      console.error("[Main] Managed sidecar startup failed:", err);
    });

    const window = createWindow();

    // Push lifecycle-status transitions to the renderer; the renderer also pulls
    // the current status on mount, so transitions that fire before it subscribes
    // are not missed.
    registerSidecarStatusIpc(getContentWebContents);

    createTray();
    registerShortcuts();
    flushPendingDeepLink(getContentWebContents(), window);

    app.on("activate", () => {
      // macOS: re-show (or re-create) the window when the dock icon is clicked.
      if (BaseWindow.getAllWindows().length === 0) {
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
    // Genuine quit only (close-to-tray hides the window, it does not quit). Stop
    // supervising and terminate the owned sidecar (SIGTERM→3s→SIGKILL); adopted
    // sidecars are left running. The in-sidecar watchdog backstops a shell crash.
    stopManagedSidecar();
    unregisterShortcuts();
    destroyTray();
  });
}
