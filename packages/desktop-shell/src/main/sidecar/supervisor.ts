/**
 * Sidecar health supervision + restart (ADR-0027 Phase 2, spec 055 / FR-004).
 *
 * A non-overlapping recursive-`setTimeout` poll of the open liveness probe. A
 * **spawned** sidecar that fails N consecutive polls is restarted (same token)
 * with bounded retries + exponential backoff; once the budget is exhausted the
 * status goes `unavailable` and the loop stops (rather than looping forever). An
 * **adopted** sidecar is monitored but never restarted — the shell does not own
 * it; if it dies the status reflects that and polling continues so a recovery is
 * still observed.
 *
 * Dependencies are injected so the loop is unit-testable with a mocked probe +
 * respawn and fake timers. Interval/backoff are CI-gated per CLAUDE.md.
 */
import type { SidecarStatus } from "./state";

export interface SupervisorDeps {
  /** Liveness probe (true = healthy). Default wiring passes `httpHealth`. */
  probe: () => Promise<boolean>;
  /** Respawn the sidecar (same token). Default wiring wraps `spawnSidecar`. */
  respawn: () => Promise<void>;
  /** Whether the current sidecar was adopted (never restart if so). */
  isAdopted: () => boolean;
  /** Status setter (default wiring passes `setStatus`). */
  setStatus: (status: SidecarStatus) => void;
  /** Poll interval. Default CI-gated. */
  intervalMs?: number;
  /** Consecutive failures before a restart is triggered. */
  maxFailures?: number;
  /** Maximum restart attempts before giving up → `unavailable`. */
  maxRestarts?: number;
  /** Base backoff; attempt N waits `backoffMs * 2^(N-1)`. */
  backoffMs?: number;
}

const DEFAULT_INTERVAL_MS = process.env.CI ? 3_000 : 5_000;
const DEFAULT_MAX_FAILURES = 3;
const DEFAULT_MAX_RESTARTS = 3;
const DEFAULT_BACKOFF_MS = process.env.CI ? 500 : 1_000;

let timer: ReturnType<typeof setTimeout> | null = null;
let running = false;
let consecutiveFailures = 0;
let restartAttempts = 0;

/** Start the supervision loop. Idempotent — a second call is a no-op. */
export function startSupervisor(deps: SupervisorDeps): void {
  if (running) return;
  running = true;
  consecutiveFailures = 0;
  restartAttempts = 0;
  scheduleNext(deps, deps.intervalMs ?? DEFAULT_INTERVAL_MS);
}

/** Stop the supervision loop and clear any pending timer. */
export function stopSupervisor(): void {
  running = false;
  if (timer !== null) {
    clearTimeout(timer);
    timer = null;
  }
}

function scheduleNext(deps: SupervisorDeps, delayMs: number): void {
  if (!running) return;
  timer = setTimeout(() => {
    void tick(deps);
  }, delayMs);
}

async function tick(deps: SupervisorDeps): Promise<void> {
  if (!running) return;

  const interval = deps.intervalMs ?? DEFAULT_INTERVAL_MS;
  const maxFailures = deps.maxFailures ?? DEFAULT_MAX_FAILURES;
  const maxRestarts = deps.maxRestarts ?? DEFAULT_MAX_RESTARTS;
  const backoff = deps.backoffMs ?? DEFAULT_BACKOFF_MS;

  const alive = await deps.probe();
  if (!running) return; // stopped while the probe was in flight

  if (alive) {
    // Recovery resets both counters. Only assert `healthy` for a sidecar we
    // spawned — an adopted one keeps the status set at adopt time (healthy or
    // unmanaged), which the liveness probe alone cannot distinguish.
    consecutiveFailures = 0;
    restartAttempts = 0;
    if (!deps.isAdopted()) deps.setStatus("healthy");
    scheduleNext(deps, interval);
    return;
  }

  // Adopted sidecar died — reflect it, do not restart.
  if (deps.isAdopted()) {
    deps.setStatus("unavailable");
    scheduleNext(deps, interval);
    return;
  }

  // Spawned sidecar — count failures toward a restart.
  consecutiveFailures += 1;
  if (consecutiveFailures < maxFailures) {
    deps.setStatus("unhealthy");
    scheduleNext(deps, interval);
    return;
  }

  // Threshold reached. Out of restart budget → give up.
  if (restartAttempts >= maxRestarts) {
    deps.setStatus("unavailable");
    stopSupervisor();
    return;
  }

  restartAttempts += 1;
  consecutiveFailures = 0;
  deps.setStatus("restarting");
  const wait = backoff * 2 ** (restartAttempts - 1);
  timer = setTimeout(() => {
    void restart(deps, interval);
  }, wait);
}

async function restart(deps: SupervisorDeps, interval: number): Promise<void> {
  if (!running) return;
  try {
    await deps.respawn();
    if (!running) return;
    deps.setStatus("healthy");
    // `consecutiveFailures` was already reset to 0 in `tick` before this restart
    // was scheduled, and nothing runs between — no reset needed here.
  } catch {
    if (!running) return;
    deps.setStatus("unavailable");
    stopSupervisor();
    return;
  }
  scheduleNext(deps, interval);
}
