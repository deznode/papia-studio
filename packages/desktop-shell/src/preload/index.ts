/**
 * Preload bridge (ADR-0027 Phase 1 token + Phase 2 sidecar status).
 *
 * Exposes a narrow, audited surface to the renderer under `contextIsolation`:
 *  - `getLoopbackToken()`  — the per-launch loopback token (Phase 1, FR-002).
 *  - `getSidecarStatus()`  — pull the current managed-sidecar status (Phase 2).
 *  - `onSidecarStatus(cb)` — subscribe to status-change pushes; returns unsubscribe.
 *
 * No Node globals (fs/process/shell) are leaked; this narrow surface is the
 * entire XSS-on-papia.studio blast-radius mitigation (ADR §3). The status
 * payload is a plain string — no token/PID/path crosses the bridge.
 *
 * Channel literals come from `shared/channels.ts` (no Electron imports, so it is
 * safe for the preload bundle). Keep the renderer contract in
 * `skrebe-web/src/lib/desktop/shell.ts` in sync.
 */
import { contextBridge, ipcRenderer, type IpcRendererEvent } from "electron";
import {
  LOOPBACK_TOKEN_CHANNEL,
  SIDECAR_STATUS_CHANGED_CHANNEL,
  SIDECAR_STATUS_GET_CHANNEL,
} from "../shared/channels";
import type { SidecarStatus } from "../main/sidecar/state";

const electronAPI = {
  /** Fetch the per-launch loopback token from the main process. */
  getLoopbackToken: (): Promise<string> =>
    ipcRenderer.invoke(LOOPBACK_TOKEN_CHANNEL),

  /** Pull the current managed-sidecar lifecycle status. */
  getSidecarStatus: (): Promise<SidecarStatus> =>
    ipcRenderer.invoke(SIDECAR_STATUS_GET_CHANNEL),

  /**
   * Subscribe to sidecar status-change pushes. Returns an unsubscribe function.
   * The renderer callback receives only the status string.
   */
  onSidecarStatus: (
    callback: (status: SidecarStatus) => void
  ): (() => void) => {
    const listener = (_event: IpcRendererEvent, status: SidecarStatus): void =>
      callback(status);
    ipcRenderer.on(SIDECAR_STATUS_CHANGED_CHANNEL, listener);
    return () =>
      ipcRenderer.removeListener(SIDECAR_STATUS_CHANGED_CHANNEL, listener);
  },
};

contextBridge.exposeInMainWorld("electronAPI", electronAPI);

export type PapiaElectronAPI = typeof electronAPI;
