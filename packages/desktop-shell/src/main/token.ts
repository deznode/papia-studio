/**
 * Loopback token (ADR-0027 Phase 1, FR-002).
 *
 * A 256-bit CSPRNG token generated once per launch and handed to the renderer
 * over IPC. In Phase 1 it is forward-compat plumbing — no shell-spawned sidecar
 * validates it yet (a user-run server simply ignores the `Authorization` header).
 * The token is never logged, written to disk, or injected into the page DOM.
 */
import { randomBytes } from "node:crypto";
import { ipcMain } from "electron";

/**
 * IPC channel the renderer uses to fetch the loopback token. Must stay in sync
 * with `preload/index.ts` and `skrebe-web/src/lib/desktop/shell.ts`.
 */
export const LOOPBACK_TOKEN_CHANNEL = "papia:getLoopbackToken";

/**
 * Generate a 256-bit loopback token as a 43-char base64url string. Pure (no
 * Electron dependency) so it can be unit-tested in isolation.
 */
export function generateLoopbackToken(): string {
  return randomBytes(32).toString("base64url");
}

let token: string | null = null;

/** The per-launch token, generated lazily on first access and cached thereafter. */
export function getLoopbackToken(): string {
  if (token === null) {
    token = generateLoopbackToken();
  }
  return token;
}

/**
 * Register the IPC handler that returns the token to the renderer. Call once
 * after `app.whenReady()`.
 */
export function registerLoopbackTokenHandler(): void {
  // Idempotent: `ipcMain.handle` throws if the channel is already registered
  // (e.g. an `electron-vite dev` HMR cycle or a future `app.relaunch()`).
  ipcMain.removeHandler(LOOPBACK_TOKEN_CHANNEL);
  ipcMain.handle(LOOPBACK_TOKEN_CHANNEL, () => getLoopbackToken());
}
