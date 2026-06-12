/**
 * Preload bridge (ADR-0027 Phase 1, FR-002).
 *
 * Exposes EXACTLY ONE method to the renderer — `getLoopbackToken` — under
 * `contextIsolation`. No Node globals (fs/process/shell) are leaked; this narrow
 * surface is the entire XSS-on-papia.studio blast-radius mitigation (ADR §3).
 *
 * The channel literal is duplicated from `main/token.ts` rather than imported:
 * importing the main module would pull `ipcMain` (main-process only) into the
 * preload bundle. Keep both in sync with `skrebe-web/src/lib/desktop/shell.ts`.
 */
import { contextBridge, ipcRenderer } from "electron";

const LOOPBACK_TOKEN_CHANNEL = "papia:getLoopbackToken";

const electronAPI = {
  /** Fetch the per-launch loopback token from the main process. */
  getLoopbackToken: (): Promise<string> =>
    ipcRenderer.invoke(LOOPBACK_TOKEN_CHANNEL),
};

contextBridge.exposeInMainWorld("electronAPI", electronAPI);

export type PapiaElectronAPI = typeof electronAPI;
