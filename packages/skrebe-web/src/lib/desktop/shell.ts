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

/**
 * Managed-sidecar lifecycle status (ADR-0027 Phase 2, spec 055). Mirrors the
 * `SidecarStatus` union in the shell's `main/sidecar/state.ts`; duplicated here
 * because skrebe-web cannot import from the workspace-excluded desktop-shell pkg.
 */
export type SidecarStatus =
  | "starting"
  | "healthy"
  | "unmanaged"
  | "unhealthy"
  | "restarting"
  | "unavailable"
  | "stopped";

/** The narrow renderer surface the shell exposes (see ADR-0027 §3 threat model). */
export interface PapiaElectronAPI {
  /** Returns the per-launch 256-bit loopback token (base64url). */
  getLoopbackToken: () => Promise<string>;
  /** Pull the current managed-sidecar status (Phase 2; absent on a Phase-1 shell). */
  getSidecarStatus?: () => Promise<SidecarStatus>;
  /** Subscribe to status-change pushes; returns an unsubscribe (Phase 2). */
  onSidecarStatus?: (callback: (status: SidecarStatus) => void) => () => void;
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

/**
 * Pull the current managed-sidecar status, or `null` outside the shell / on a
 * Phase-1 shell that does not expose the method. SSR-safe.
 */
export function getSidecarStatus(): Promise<SidecarStatus | null> {
  if (
    !isDesktopShell() ||
    typeof window.electronAPI?.getSidecarStatus !== "function"
  ) {
    return Promise.resolve(null);
  }
  return window.electronAPI.getSidecarStatus();
}

/**
 * Subscribe to sidecar status-change pushes. Returns an unsubscribe function.
 * Outside the shell (or on a Phase-1 shell) this is a no-op that returns a no-op
 * unsubscribe, so callers can wire it unconditionally. SSR-safe.
 */
export function onSidecarStatus(
  callback: (status: SidecarStatus) => void
): () => void {
  if (
    !isDesktopShell() ||
    typeof window.electronAPI?.onSidecarStatus !== "function"
  ) {
    return () => {};
  }
  return window.electronAPI.onSidecarStatus(callback);
}
