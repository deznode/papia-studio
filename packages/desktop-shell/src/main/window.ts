/**
 * Main window (ADR-0027 Phase 1, FR-001 / FR-002 / FR-006 / FR-009).
 *
 * A chromeless macOS window that hosts the hosted web app inside a child
 * `WebContentsView`, inset below a native title-bar strip. The window itself is a
 * `BaseWindow` with NO renderer of its own — so the top `TITLEBAR_INSET` band is
 * genuine native title-bar surface (draggable for free under `hiddenInset`, no
 * injected `-webkit-app-region` overlay) and the web content's viewport starts at
 * `y = TITLEBAR_INSET`. That inset makes `100vh` / `h-screen` resolve to the
 * available height (no spurious scroll on full-viewport app pages) and keeps
 * `position: sticky; top: 0` headers clear of the macOS traffic lights — without
 * any change to the hosted web app (see docs/research synthesis, ADR §3).
 *
 * The `webPreferences` on the VIEW are load-bearing security (ADR §3 threat
 * model): the renderer is sandboxed and gets ONLY the `getLoopbackToken` preload
 * bridge — no filesystem / process / credential surface. Do not widen them.
 */
import { join } from "node:path";
import { readFileSync, writeFileSync } from "node:fs";
import {
  app,
  BaseWindow,
  WebContentsView,
  screen,
  shell,
  type WebContents,
} from "electron";
import { getTargetUrl } from "./config";
import { isQuitting } from "./lifecycle";

interface WindowState {
  width: number;
  height: number;
  x?: number;
  y?: number;
}

const DEFAULT_STATE: WindowState = { width: 1200, height: 800 };
const MIN_WIDTH = 640;
const MIN_HEIGHT = 480;

/**
 * Height (px) of the native title-bar strip reserved above the web content. The
 * web app's viewport starts below this, so the macOS traffic lights never overlap
 * page chrome and `100vh` excludes the strip. Kept compact to honour FR-009
 * (minimal chrome).
 */
const TITLEBAR_INSET = 36;

/**
 * Background painted on both the window strip and the view until first paint.
 * Matches the app's default (Obsidian Light) surface to avoid a flash. NOTE:
 * dark-mode users see a light strip — theme-aware tinting is a follow-up.
 */
const STRIP_BACKGROUND = "#ffffff";

let mainWindow: BaseWindow | null = null;
let contentView: WebContentsView | null = null;

/** Path to the persisted window-state JSON under the per-user data dir. */
function stateFilePath(): string {
  return join(app.getPath("userData"), "window-state.json");
}

/** Load persisted bounds, falling back to defaults on first launch / bad data. */
function loadWindowState(): WindowState {
  try {
    const parsed = JSON.parse(
      readFileSync(stateFilePath(), "utf-8")
    ) as Partial<WindowState>;
    if (typeof parsed.width === "number" && typeof parsed.height === "number") {
      // Clamp to the minimum: the constructor's width/height bypass minWidth/
      // minHeight, so a corrupt 1×1 would otherwise open an invisible window.
      const state: WindowState = {
        width: Math.max(parsed.width, MIN_WIDTH),
        height: Math.max(parsed.height, MIN_HEIGHT),
        x: parsed.x,
        y: parsed.y,
      };
      return clampOnScreen(state);
    }
  } catch {
    // No saved state (first launch) or unreadable/corrupt — use defaults.
  }
  return DEFAULT_STATE;
}

/**
 * Drop a saved position that lands entirely off every connected display (e.g. a
 * monitor that was unplugged since the last launch) so the window can't open
 * out of reach. The OS then centers it on the primary display.
 */
function clampOnScreen(state: WindowState): WindowState {
  if (state.x === undefined || state.y === undefined) return state;
  const { bounds } = screen.getDisplayMatching({
    x: state.x,
    y: state.y,
    width: state.width,
    height: state.height,
  });
  const offScreen =
    state.x + state.width < bounds.x ||
    state.x > bounds.x + bounds.width ||
    state.y + state.height < bounds.y ||
    state.y > bounds.y + bounds.height;
  return offScreen ? { width: state.width, height: state.height } : state;
}

/** Persist the window's current bounds (best-effort; never throws). */
function saveWindowState(win: BaseWindow): void {
  try {
    const { width, height, x, y } = win.getBounds();
    writeFileSync(stateFilePath(), JSON.stringify({ width, height, x, y }));
  } catch (error) {
    console.error("[Main] Failed to persist window state:", error);
  }
}

/**
 * Size the content view to fill the window below the title-bar strip. There is no
 * `setAutoResize` on `WebContentsView`, so this is wired to the window `resize`
 * event. Uses `getContentBounds()` (inner size) — `getBounds()` would include OS
 * chrome and over-size the view.
 */
function layoutContentView(): void {
  if (!mainWindow || !contentView) return;
  const { width, height } = mainWindow.getContentBounds();
  contentView.setBounds({
    x: 0,
    y: TITLEBAR_INSET,
    width,
    height: Math.max(0, height - TITLEBAR_INSET),
  });
}

/** Open http(s)/mailto links in the system browser; ignore any other scheme. */
function openExternalSafely(url: string): void {
  try {
    const { protocol } = new URL(url);
    if (
      protocol === "http:" ||
      protocol === "https:" ||
      protocol === "mailto:"
    ) {
      void shell.openExternal(url);
    }
  } catch {
    // Malformed URL — ignore rather than crash main.
  }
}

/**
 * Route `target="_blank"` / `window.open` to the system browser instead of
 * letting Electron spawn a bare in-app `BrowserWindow` (wrong UX, and an extra
 * surface). External links — npm, GitHub, the Clerk dashboard — belong in the
 * user's real browser.
 *
 * NOTE: we deliberately do NOT add a `will-navigate` cross-origin block here.
 * Top-frame redirects to a different origin are how OAuth / hosted sign-in flows
 * work; cancelling them would break auth. The preload bridge riding on every
 * origin is acceptable in Phase 1 (the loopback token is inert — no sidecar
 * validates it yet); revisit origin confinement alongside the Phase 2 sidecar.
 */
function hardenViewNavigation(contents: WebContents): void {
  contents.setWindowOpenHandler(({ url }) => {
    openExternalSafely(url);
    return { action: "deny" };
  });
}

/** Create (or recreate) the shell window and load the target URL. */
export function createWindow(): BaseWindow {
  const state = loadWindowState();

  mainWindow = new BaseWindow({
    width: state.width,
    height: state.height,
    x: state.x,
    y: state.y,
    minWidth: MIN_WIDTH,
    minHeight: MIN_HEIGHT,
    show: false,
    // FR-009: minimal chrome — native traffic lights retained, no full title bar.
    titleBarStyle: "hiddenInset",
    // Vertically centre the traffic lights within the inset strip (constructor-
    // time option only; the runtime setWindowButtonPosition API miscalculates on
    // recent macOS — see research gotchas).
    trafficLightPosition: { x: 12, y: Math.round(TITLEBAR_INSET / 2 - 8) },
    backgroundColor: STRIP_BACKGROUND,
  });

  contentView = new WebContentsView({
    webPreferences: {
      preload: join(__dirname, "../preload/index.js"),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
    },
  });
  // WebContentsView defaults to a white background; match the strip so neither the
  // band nor a pre-paint view flashes.
  contentView.setBackgroundColor(STRIP_BACKGROUND);
  hardenViewNavigation(contentView.webContents);
  mainWindow.contentView.addChildView(contentView);
  layoutContentView();

  // BaseWindow has no `webContents`, so `ready-to-show` never fires. Reveal on the
  // view's first paint instead — and on a failed load, so a network error still
  // shows the window rather than leaving it invisible.
  contentView.webContents.once("did-finish-load", () => mainWindow?.show());
  contentView.webContents.once("did-fail-load", () => mainWindow?.show());

  mainWindow.on("resize", layoutContentView);
  mainWindow.on("resized", () => mainWindow && saveWindowState(mainWindow));
  mainWindow.on("moved", () => mainWindow && saveWindowState(mainWindow));

  // FR-006: close hides to the tray (macOS convention) unless the user truly quits.
  mainWindow.on("close", (event) => {
    if (!isQuitting() && mainWindow) {
      event.preventDefault();
      saveWindowState(mainWindow);
      mainWindow.hide();
    }
  });
  mainWindow.on("closed", () => {
    mainWindow = null;
    contentView = null;
  });

  void contentView.webContents.loadURL(getTargetUrl());
  return mainWindow;
}

/** The current shell window, or `null` when none is open. */
export function getMainWindow(): BaseWindow | null {
  return mainWindow;
}

/**
 * The hosted web app's `WebContents` — the navigation target for `papia://` deep
 * links. `null` when no window is open. Lives on the child view, not the window.
 */
export function getContentWebContents(): WebContents | null {
  return contentView?.webContents ?? null;
}

/** Show + focus the window (recreating it if it was destroyed). */
export function showMainWindow(): void {
  if (!mainWindow) {
    createWindow();
    return;
  }
  if (mainWindow.isMinimized()) mainWindow.restore();
  mainWindow.show();
  mainWindow.focus();
}
