/**
 * IPC channel names — the single source of truth shared between the main process
 * (`main/token.ts`, `main/sidecar-ipc.ts`) and the preload bridge
 * (`preload/index.ts`).
 *
 * This module imports nothing (no Electron), so both the main and preload Vite
 * bundles can import it without pulling `ipcMain` (main-process only) into the
 * preload bundle. Defining the literals once removes the silent-IPC-mismatch
 * drift risk a typo in one copy would cause (TypeScript cannot catch a mismatch
 * between two duplicated string literals). Keep the renderer contract in
 * `skrebe-web/src/lib/desktop/shell.ts` in sync.
 */
export const LOOPBACK_TOKEN_CHANNEL = "papia:getLoopbackToken";
export const SIDECAR_STATUS_GET_CHANNEL = "papia:getSidecarStatus";
export const SIDECAR_STATUS_CHANGED_CHANNEL = "papia:sidecarStatusChanged";
