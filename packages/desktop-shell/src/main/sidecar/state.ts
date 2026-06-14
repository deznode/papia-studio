/**
 * Sidecar lifecycle state machine (ADR-0027 Phase 2, spec 055 / FR-004).
 *
 * The single source of truth for the managed sidecar's status. `spawn`,
 * `supervisor`, and `shutdown` mutate it; the IPC layer subscribes and pushes
 * transitions to the renderer. Pure — no Electron import — so it is unit-testable
 * in isolation (mirrors the `token.ts` module-singleton pattern).
 */
import { EventEmitter } from "node:events";

/**
 * Lifecycle states. `unmanaged` = an externally-started sidecar the shell
 * adopted whose authed probe 401/403/503s (FR-002); `unavailable` = a spawned
 * sidecar whose restart budget is exhausted, an adopted sidecar that died, or a
 * non-Papia listener occupying the port.
 */
export type SidecarStatus =
  | "starting"
  | "healthy"
  | "unmanaged"
  | "unhealthy"
  | "restarting"
  | "unavailable"
  | "stopped";

/** Event name emitted on every actual status transition. */
export const SIDECAR_STATUS_EVENT = "status";

const emitter = new EventEmitter();

let current: SidecarStatus = "stopped";
let ownedPid: number | null = null;
let adopted = false;

/** Current lifecycle status. */
export function getStatus(): SidecarStatus {
  return current;
}

/**
 * Set the status, emitting {@link SIDECAR_STATUS_EVENT} **only on an actual
 * change** (so the renderer is not spammed with no-op pushes on every poll).
 */
export function setStatus(next: SidecarStatus): void {
  if (next === current) return;
  current = next;
  emitter.emit(SIDECAR_STATUS_EVENT, next);
}

/** Subscribe to status transitions. Returns an unsubscribe function. */
export function onStatusChange(
  listener: (status: SidecarStatus) => void
): () => void {
  emitter.on(SIDECAR_STATUS_EVENT, listener);
  return () => emitter.off(SIDECAR_STATUS_EVENT, listener);
}

/** Record the PID of the sidecar this shell spawned (`null` = none owned). */
export function setOwnedPid(pid: number | null): void {
  ownedPid = pid;
}

/** The owned (spawned) sidecar PID, or `null` if none / adopted. */
export function getOwnedPid(): number | null {
  return ownedPid;
}

/** Mark whether the current sidecar was adopted (started outside the shell). */
export function setAdopted(value: boolean): void {
  adopted = value;
}

/** True when the current sidecar was adopted (the shell does not own it). */
export function isAdopted(): boolean {
  return adopted;
}

/** Reset all state + listeners. Test-only — keeps unit tests independent. */
export function __resetSidecarState(): void {
  current = "stopped";
  ownedPid = null;
  adopted = false;
  emitter.removeAllListeners();
}
