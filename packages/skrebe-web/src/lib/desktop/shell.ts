/**
 * Desktop shell detection + loopback-token access (ADR-0027 Phase 1).
 *
 * When Skrebe runs inside the Papia desktop shell (Electron), the main process
 * exposes a per-launch loopback token via `contextBridge` as
 * `window.electronAPI.getLoopbackToken()`. The web app feature-detects the shell
 * and attaches that token as `Authorization: Bearer <token>` on requests to the
 * managed localhost ASR sidecar.
 *
 * Outside the shell (a normal browser tab) every export here is a no-op:
 * `isDesktopShell()` is `false` and `getLoopbackToken()` resolves to `null`, so
 * sidecar requests are byte-identical to the pre-ADR-0027 behavior.
 *
 * Mirrors the feature-detect pattern in `lib/storage/feature-detect.ts`.
 */

/** The narrow renderer surface the shell exposes (see ADR-0027 §3 threat model). */
export interface PapiaElectronAPI {
  /** Returns the per-launch 256-bit loopback token (base64url). */
  getLoopbackToken: () => Promise<string>;
}

declare global {
  interface Window {
    electronAPI?: PapiaElectronAPI;
  }
}

/**
 * True only when running inside the desktop shell — i.e. `window.electronAPI`
 * exposes a `getLoopbackToken` function. SSR-safe (false when `window` is undefined).
 */
export function isDesktopShell(): boolean {
  return (
    typeof window !== "undefined" &&
    typeof window.electronAPI?.getLoopbackToken === "function"
  );
}

/**
 * Memoized promise for the loopback token. The token is stable for the lifetime
 * of the shell process, so a single IPC `invoke` is reused across calls.
 */
let tokenPromise: Promise<string | null> | null = null;

/**
 * Resolves the desktop loopback token, or `null` when not running in the shell.
 * The first in-shell call performs the IPC `invoke`; subsequent calls reuse it.
 */
export function getLoopbackToken(): Promise<string | null> {
  if (!isDesktopShell()) return Promise.resolve(null);
  if (!tokenPromise) {
    // `isDesktopShell()` guarantees `electronAPI.getLoopbackToken` exists here.
    tokenPromise = window
      .electronAPI!.getLoopbackToken()
      .catch((): string | null => {
        // A failed IPC must not wedge the cache — allow a later retry.
        tokenPromise = null;
        return null;
      });
  }
  return tokenPromise;
}

/** Test-only: reset the memoized token promise between cases. */
export function __resetLoopbackTokenCache(): void {
  tokenPromise = null;
}
