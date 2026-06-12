/**
 * `papia://` deep links + single-instance lock (ADR-0027 Phase 1, FR-008).
 *
 * Deep-link contract (documented in README): the path after the scheme maps to a
 * SAME-ORIGIN route on the loaded web app. `papia://editor/123` navigates the
 * shell to `<target-origin>/editor/123`. Routing is done via in-place navigation
 * (`webContents.loadURL`) so the preload surface stays exactly `getLoopbackToken`
 * — no extra IPC channel is exposed to the renderer. The navigation target is the
 * hosted web app's `WebContents` (the child `WebContentsView`, not the window).
 *
 * A single-instance lock ensures a second launch (or an OS deep-link dispatch)
 * focuses the existing window instead of spawning another shell.
 */
import { app, type BaseWindow, type WebContents } from "electron";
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
 * Translate a `papia://…` URL into a same-origin route and navigate the web app.
 * Buffers the link if the content view does not exist yet (cold start). `contents`
 * is the navigation target; `win` is shown/focused so the link surfaces the app.
 */
export function routeDeepLink(
  rawUrl: string,
  contents: WebContents | null,
  win: BaseWindow | null
): void {
  if (!contents) {
    pendingDeepLink = rawUrl;
    return;
  }
  // Strip `papia://` (and any leading slashes) → relative path resolved against the
  // target origin. Deep links are attacker-triggerable (any web page can open a
  // `papia://` URL) and the privileged shell window carries the preload bridge on
  // EVERY origin, so origin confinement is a security boundary, not a nicety.
  //
  // `new URL(path, base)` alone is NOT sufficient: for special schemes the WHATWG
  // parser folds backslashes into slashes, so `papia://\evil.com` → `/\evil.com`
  // → `//evil.com` → a protocol-relative authority pointing at `evil.com`. We
  // therefore (1) normalize backslashes before resolution and (2) hard-reject any
  // result that does not land on the configured target origin.
  const baseUrl = getTargetUrl();
  const rest = rawUrl.replace(/^papia:\/+/i, "").replace(/\\/g, "/");
  let target: URL;
  try {
    // `new URL` throws on structurally invalid input (e.g. a hand-crafted argv
    // entry on Win/Linux with a null byte). A bad deep link must not crash main.
    target = new URL("/" + rest, baseUrl);
  } catch (error) {
    console.error("[Main] Ignoring malformed deep link:", rawUrl, error);
    return;
  }
  if (target.origin !== new URL(baseUrl).origin) {
    console.error("[Main] Refusing cross-origin deep link:", rawUrl);
    return;
  }
  void contents.loadURL(target.toString());
  if (win) {
    if (win.isMinimized()) win.restore();
    win.show();
    win.focus();
  }
}

/** Flush a deep link captured before the content view was created. */
export function flushPendingDeepLink(
  contents: WebContents | null,
  win: BaseWindow | null
): void {
  if (pendingDeepLink) {
    const url = pendingDeepLink;
    pendingDeepLink = null;
    routeDeepLink(url, contents, win);
  }
}

/**
 * Wire deep-link delivery:
 *  - macOS dispatches links to a running app via `open-url`.
 *  - Windows/Linux pass the link as an argv entry to a `second-instance`.
 * Both focus the existing window and route the link.
 */
export function setupDeepLinkRouting(
  getContents: () => WebContents | null,
  getWindow: () => BaseWindow | null
): void {
  app.on("open-url", (event, url) => {
    event.preventDefault();
    routeDeepLink(url, getContents(), getWindow());
  });

  app.on("second-instance", (_event, argv) => {
    const win = getWindow();
    if (win) {
      if (win.isMinimized()) win.restore();
      win.show();
      win.focus();
    }
    const deepLink = argv.find((arg) => arg.startsWith(`${PROTOCOL}://`));
    if (deepLink) routeDeepLink(deepLink, getContents(), win);
  });
}
