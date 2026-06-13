/**
 * Managed-sidecar orchestration (ADR-0027 Phase 2, spec 055 / FR-001..004, 007).
 *
 * Wires the lifecycle modules together for the main process: probe the port →
 * adopt-if-healthy or spawn → start the supervisor; and, on quit, stop the
 * supervisor + shut down the owned sidecar. This is the only sidecar surface
 * `index.ts` imports.
 */
import { getLoopbackToken } from "../token";
import { authedHealth, httpHealth, probePort } from "./probe";
import { spawnSidecar } from "./spawn";
import { pidIsAlive, shutdownSidecar } from "./shutdown";
import { startSupervisor, stopSupervisor } from "./supervisor";
import {
  getOwnedPid,
  isAdopted,
  setAdopted,
  setOwnedPid,
  setStatus,
} from "./state";

/**
 * Probe → adopt/spawn → supervise. Resolves once the steady-state supervisor is
 * running (or the port is occupied by a non-Papia listener, in which case the
 * status is `unavailable` and no supervisor starts).
 */
export async function startManagedSidecar(): Promise<void> {
  const token = getLoopbackToken();
  const port = await probePort();

  if (port === "foreign") {
    // A non-Papia listener owns the port — do not spawn over it (FR-002).
    setStatus("unavailable");
    return;
  }

  if (port === "papia") {
    // Adopt an already-running sidecar; classify it as ours vs unmanaged.
    setAdopted(true);
    setOwnedPid(null);
    const auth = await authedHealth(token);
    setStatus(auth === "managed" ? "healthy" : "unmanaged");
  } else {
    // Free port — spawn our own.
    setAdopted(false);
    try {
      await spawnSidecar();
      setStatus("healthy");
    } catch (err) {
      console.error(
        "[Sidecar] spawn failed:",
        err instanceof Error ? err.message : err
      );
      setStatus("unavailable");
      return;
    }
  }

  startSupervisor({
    probe: () => httpHealth(),
    respawn: async () => {
      await spawnSidecar();
      setAdopted(false);
    },
    isAdopted,
    setStatus,
  });
}

/** Stop supervising and shut down the owned (spawned) sidecar. No-op for adopted. */
export function stopManagedSidecar(): void {
  stopSupervisor();
  shutdownSidecar({
    getOwnedPid,
    isAdopted,
    kill: (pid, signal) => process.kill(pid, signal),
    isAlive: pidIsAlive,
    setStatus,
    clearOwnedPid: () => setOwnedPid(null),
  });
}
