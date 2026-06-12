/**
 * Main window (ADR-0027 Phase 1, FR-001 / FR-002 / FR-006 / FR-009).
 *
 * A hardened, chromeless `BrowserWindow` that loads the hosted web app. The
 * `webPreferences` here are load-bearing security (ADR §3 threat model): the
 * renderer is sandboxed and gets ONLY the `getLoopbackToken` preload bridge — no
 * filesystem / process / credential surface. Do not widen them.
 *
 * Wave 3 adds: close-to-tray (hide instead of destroy unless really quitting) and
 * best-effort window size/position persistence.
 */
import { join } from "node:path";
import { readFileSync, writeFileSync } from "node:fs";
import { app, BrowserWindow, screen } from "electron";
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

let mainWindow: BrowserWindow | null = null;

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
function saveWindowState(win: BrowserWindow): void {
  try {
    const { width, height, x, y } = win.getBounds();
    writeFileSync(stateFilePath(), JSON.stringify({ width, height, x, y }));
  } catch (error) {
    console.error("[Main] Failed to persist window state:", error);
  }
}

/** Create (or recreate) the shell window and load the target URL. */
export function createWindow(): BrowserWindow {
  const state = loadWindowState();

  mainWindow = new BrowserWindow({
    width: state.width,
    height: state.height,
    x: state.x,
    y: state.y,
    minWidth: MIN_WIDTH,
    minHeight: MIN_HEIGHT,
    show: false,
    // FR-009: minimal chrome — native traffic lights retained, no full title bar.
    titleBarStyle: "hiddenInset",
    webPreferences: {
      preload: join(__dirname, "../preload/index.js"),
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
    },
  });

  mainWindow.on("ready-to-show", () => mainWindow?.show());
  mainWindow.on("resized", () => mainWindow && saveWindowState(mainWindow));
  mainWindow.on("moved", () => mainWindow && saveWindowState(mainWindow));

  // FR-009: the chromeless (hiddenInset) window has no title bar, and the hosted
  // web app provides no `-webkit-app-region: drag` region — so the window can't be
  // moved. Inject a thin draggable strip across the top from the shell side (no
  // web-app change, no preload surface). Buttons in the page stay clickable: the
  // strip is only 30px tall and the macOS traffic lights are OS-drawn above it.
  // Re-injected on every load (deep-link navigations reload the page).
  mainWindow.webContents.on("did-finish-load", () => {
    void mainWindow?.webContents.insertCSS(
      `.__papia-shell-drag{position:fixed;top:0;left:0;right:0;height:30px;` +
        `-webkit-app-region:drag;z-index:2147483647;pointer-events:auto}` +
        `.__papia-shell-drag>*{-webkit-app-region:no-drag}`
    );
    void mainWindow?.webContents.executeJavaScript(
      `(()=>{if(!document.querySelector('.__papia-shell-drag')){` +
        `const d=document.createElement('div');d.className='__papia-shell-drag';` +
        `document.body.appendChild(d);}})()`
    );
  });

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
  });

  void mainWindow.loadURL(getTargetUrl());
  return mainWindow;
}

/** The current shell window, or `null` when none is open. */
export function getMainWindow(): BrowserWindow | null {
  return mainWindow;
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
