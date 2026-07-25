/**
 * Sidecar health probes (ADR-0027 Phase 2, spec 055 / FR-002, FR-004).
 *
 * Three probes against the loopback sidecar:
 *  - {@link httpHealth}  — open contentless liveness, for the supervisor poll
 *    (no token threaded through the watchdog, §3.5).
 *  - {@link probePort}   — three-way initial classification (papia / foreign /
 *    free) so main can decide adopt vs spawn vs "port in use" (FR-002).
 *  - {@link authedHealth} — authed `?detail=1` probe to tell *our* managed
 *    sidecar (200) from an *unmanaged* one (401/403/503) (FR-002).
 *
 * Pure (no Electron) — uses the Node global `fetch` with a bounded timeout.
 */

const SIDECAR_ORIGIN = "http://127.0.0.1:8000";
const LIVENESS_URL = `${SIDECAR_ORIGIN}/api/health`;
const DETAIL_URL = `${SIDECAR_ORIGIN}/api/health?detail=1`;

/**
 * An allowlisted Origin so the authed probe clears the server-side Origin check
 * (auth.py §3.1). The shell's own Node request is not browser-CORS-bound, but
 * the server still validates the Origin header.
 */
const PROBE_ORIGIN = "http://localhost:3001";

/** Default per-probe timeout. CI runners are slow → a more generous bound. */
const DEFAULT_TIMEOUT_MS = process.env.CI ? 3000 : 1500;

/** Result of {@link probePort}: a Papia sidecar, a foreign listener, or nothing. */
export type PortProbe = "papia" | "foreign" | "free";

/** Result of {@link authedHealth}: ours, alive-but-not-ours, or unreachable. */
export type AuthedHealth = "managed" | "unmanaged" | "down";

function isAbortError(err: unknown): boolean {
  return err instanceof Error && err.name === "AbortError";
}

/**
 * Open, contentless liveness. Resolves `true` only on a `200` whose body is the
 * Papia liveness shape (`{"status":"ok"}`); `false` on connection-refused,
 * timeout, non-200, or a non-Papia body. Used by the supervisor's poll loop.
 */
export async function httpHealth(
  timeoutMs: number = DEFAULT_TIMEOUT_MS
): Promise<boolean> {
  try {
    const res = await fetch(LIVENESS_URL, {
      signal: AbortSignal.timeout(timeoutMs),
    });
    if (!res.ok) return false;
    const body = (await res.json().catch(() => null)) as {
      status?: string;
    } | null;
    return body?.status === "ok";
  } catch {
    return false;
  }
}

/**
 * Classify what is on the sidecar port for the initial adopt/spawn decision:
 *  - `papia`   — liveness `200 {"status":"ok"}` → adopt + classify via {@link authedHealth}.
 *  - `foreign` — something is listening but not our liveness shape (incl. a slow
 *    listener that times out) → do **not** spawn over it (FR-002 "port in use").
 *  - `free`    — connection refused / unreachable → safe to spawn.
 */
export async function probePort(
  timeoutMs: number = DEFAULT_TIMEOUT_MS
): Promise<PortProbe> {
  try {
    const res = await fetch(LIVENESS_URL, {
      signal: AbortSignal.timeout(timeoutMs),
    });
    const body = (await res.json().catch(() => null)) as {
      status?: string;
    } | null;
    if (res.ok && body?.status === "ok") return "papia";
    return "foreign";
  } catch (err) {
    // A timeout means *something* is there but unresponsive — don't spawn over it.
    if (isAbortError(err)) return "foreign";
    // Connection refused / DNS / unreachable — nothing is listening.
    return "free";
  }
}

/**
 * Authed detail probe. Distinguishes our managed sidecar (token accepted → 200)
 * from an unmanaged one (any non-OK: 401 wrong/other token, 403 origin/host,
 * 503 boot-guard-no-token). Network failure → `down`.
 */
export async function authedHealth(
  token: string,
  timeoutMs: number = DEFAULT_TIMEOUT_MS
): Promise<AuthedHealth> {
  try {
    const res = await fetch(DETAIL_URL, {
      headers: { Authorization: `Bearer ${token}`, Origin: PROBE_ORIGIN },
      signal: AbortSignal.timeout(timeoutMs),
    });
    return res.ok ? "managed" : "unmanaged";
  } catch {
    return "down";
  }
}
