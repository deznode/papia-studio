/**
 * `papia://` deep links + single-instance lock (ADR-0027 Phase 1, FR-008).
 *
 * Deep-link contract (documented in README): the path after the scheme maps to a
 * SAME-ORIGIN route on the loaded web app. `papia://editor/123` navigates the
 * shell to `<target-origin>/editor/123`. Routing is done via in-place navigation
 * (`loadURL`) so the preload surface stays exactly `getLoopbackToken` — no extra
 * IPC channel is exposed to the renderer.
 *
 * A single-instance lock ensures a second launch (or an OS deep-link dispatch)
 * focuses the existing window instead of spawning another shell.
 */
import { app, type BrowserWindow } from "electron";
import { getTargetUrl } from "./config";

const PROTOCOL = "papia";

/** A deep link received before the window existed (cold-start via a link). */
let pendingDeepLink: string | null = null;

/** Register the app as the default handler for `papia://`. */
export function registerProtocolClient(): void {
  if (!app.isDefaultProtocolClient(PROTOCOL)) {
    app.setAsDefaultProtocolClient(PROTOCOL);
  }
}

/**
 * Acquire the single-instance lock. Returns `false` when another instance already
 * holds it — the caller must quit this (second) instance immediately.
 */
export function acquireSingleInstanceLock(): boolean {
  return app.requestSingleInstanceLock();
}

/**
 * Translate a `papia://…` URL into a same-origin route and navigate the window.
 * Buffers the link if the window does not exist yet (cold start).
 */
export function routeDeepLink(rawUrl: string, win: BrowserWindow | null): void {
  if (!win) {
    pendingDeepLink = rawUrl;
    return;
  }
  // Strip `papia://` (and any leading slashes) → relative path; `new URL(path, base)`
  // forces the result onto the target ORIGIN, so a deep link can never navigate
  // the shell to an arbitrary external site.
  const rest = rawUrl.replace(/^papia:\/+/i, "");
  let target: URL;
  try {
    // `new URL` throws on structurally invalid input (e.g. a hand-crafted argv
    // entry on Win/Linux with a null byte). A bad deep link must not crash main.
    target = new URL("/" + rest, getTargetUrl());
  } catch (error) {
    console.error("[Main] Ignoring malformed deep link:", rawUrl, error);
    return;
  }
  void win.loadURL(target.toString());
  if (win.isMinimized()) win.restore();
  win.show();
  win.focus();
}

/** Flush a deep link captured before the window was created. */
export function flushPendingDeepLink(win: BrowserWindow): void {
  if (pendingDeepLink) {
    const url = pendingDeepLink;
    pendingDeepLink = null;
    routeDeepLink(url, win);
  }
}

/**
 * Wire deep-link delivery:
 *  - macOS dispatches links to a running app via `open-url`.
 *  - Windows/Linux pass the link as an argv entry to a `second-instance`.
 * Both focus the existing window and route the link.
 */
export function setupDeepLinkRouting(
  getWindow: () => BrowserWindow | null
): void {
  app.on("open-url", (event, url) => {
    event.preventDefault();
    routeDeepLink(url, getWindow());
  });

  app.on("second-instance", (_event, argv) => {
    const win = getWindow();
    if (win) {
      if (win.isMinimized()) win.restore();
      win.show();
      win.focus();
    }
    const deepLink = argv.find((arg) => arg.startsWith(`${PROTOCOL}://`));
    if (deepLink) routeDeepLink(deepLink, win);
  });
}
