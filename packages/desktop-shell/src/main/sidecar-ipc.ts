/**
 * Sidecar status IPC (ADR-0027 Phase 2, spec 055 / FR-004).
 *
 * Two channels surface the lifecycle status to the renderer:
 *  - `papia:getSidecarStatus`     — invoke/pull the current status (mount-time).
 *  - `papia:sidecarStatusChanged` — main→renderer push on every state transition.
 *
 * The payload is the **status string only** — never a token, PID, or path
 * (narrow surface: status is a signal, not a capability). Keep the channel
 * literals in sync with `preload/index.ts` and the renderer contract in
 * `skrebe-web/src/lib/desktop/shell.ts`.
 */
import { ipcMain, type WebContents } from "electron";
import { getStatus, onStatusChange } from "./sidecar/state";

export const SIDECAR_STATUS_GET_CHANNEL = "papia:getSidecarStatus";
export const SIDECAR_STATUS_CHANGED_CHANNEL = "papia:sidecarStatusChanged";

let unsubscribe: (() => void) | null = null;

/**
 * Register the pull handler and the transition→push subscription. Idempotent
 * (HMR / `app.relaunch()` safe): re-registers the handler and replaces the
 * previous status subscription.
 *
 * @param getWebContents resolves the content `WebContents` to push to (the hosted
 *   app's renderer), or `null` if no window exists yet.
 */
export function registerSidecarStatusIpc(
  getWebContents: () => WebContents | null
): void {
  ipcMain.removeHandler(SIDECAR_STATUS_GET_CHANNEL);
  ipcMain.handle(SIDECAR_STATUS_GET_CHANNEL, () => getStatus());

  unsubscribe?.();
  unsubscribe = onStatusChange((status) => {
    const wc = getWebContents();
    if (wc && !wc.isDestroyed()) {
      wc.send(SIDECAR_STATUS_CHANGED_CHANNEL, status);
    }
  });
}
