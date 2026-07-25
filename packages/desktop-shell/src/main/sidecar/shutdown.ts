/**
 * Graceful sidecar shutdown (ADR-0027 Phase 2, spec 055 / FR-003).
 *
 * Terminates **only the sidecar the shell spawned** with signal escalation:
 * `SIGTERM`, a grace window, then `SIGKILL` if still alive. An adopted sidecar
 * is never signalled (the shell does not own it). Idempotent and safe when no
 * sidecar is owned.
 *
 * Process signalling is injected so the escalation is unit-testable with a mock
 * `kill` + fake timers.
 */
import type { SidecarStatus } from "./state";

/** Grace window between `SIGTERM` and the escalated `SIGKILL`. */
const GRACE_MS = 3_000;

export interface ShutdownDeps {
  /** Owned (spawned) PID, or `null` if none / adopted. */
  getOwnedPid: () => number | null;
  /** Whether the current sidecar was adopted (never signal if so). */
  isAdopted: () => boolean;
  /** Send a signal to a PID. Default wiring passes `process.kill`. */
  kill: (pid: number, signal: NodeJS.Signals) => void;
  /** Whether a PID is still alive (gate the escalated SIGKILL). */
  isAlive: (pid: number) => boolean;
  /** Status setter. */
  setStatus: (status: SidecarStatus) => void;
  /** Clear the recorded owned PID (idempotency). */
  clearOwnedPid: () => void;
  /** Grace window override (tests). */
  graceMs?: number;
}

/**
 * Initiate shutdown of the owned sidecar. Sends `SIGTERM` immediately, marks the
 * status `stopped`, and schedules a `SIGKILL` after the grace window if the
 * process is still alive. No-op for an adopted sidecar or when none is owned.
 */
export function shutdownSidecar(deps: ShutdownDeps): void {
  const pid = deps.getOwnedPid();
  if (pid === null || deps.isAdopted()) return; // adopted / nothing owned → no-op

  try {
    deps.kill(pid, "SIGTERM");
  } catch {
    // Already gone — nothing to escalate.
    deps.clearOwnedPid();
    deps.setStatus("stopped");
    return;
  }

  deps.setStatus("stopped");
  deps.clearOwnedPid();

  const grace = deps.graceMs ?? GRACE_MS;
  setTimeout(() => {
    if (!deps.isAlive(pid)) return; // exited within the grace window
    try {
      deps.kill(pid, "SIGKILL");
    } catch {
      // best-effort — the process may have exited between the check and the kill
    }
  }, grace);
}

/** Default `isAlive` — `process.kill(pid, 0)` throws `ESRCH` when the PID is gone. */
export function pidIsAlive(pid: number): boolean {
  try {
    process.kill(pid, 0);
    return true;
  } catch {
    return false;
  }
}
