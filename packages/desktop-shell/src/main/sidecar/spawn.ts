/**
 * Sidecar spawn + await-ready (ADR-0027 Phase 2, spec 055 / FR-001, FR-007).
 *
 * Spawns the FastAPI sidecar as a supervised child process, injecting the
 * per-launch loopback token via `env` (never argv, never logged, never disk).
 * Resolves once the open liveness probe is green within a bounded startup
 * window; rejects with a diagnosable error otherwise (missing `uv`, deps). All
 * piped child output passes through a token-redaction filter.
 *
 * Scope: macOS / system Python via `uv run` (dev). A bundled runtime is deferred
 * to a follow-up spec.
 */
import { type ChildProcess, spawn } from "node:child_process";
import { existsSync } from "node:fs";
import { join } from "node:path";
import { app } from "electron";
import { getLoopbackToken } from "../token";
import { httpHealth } from "./probe";
import { setOwnedPid, setStatus } from "./state";

/** Homebrew `uv` on Apple Silicon — the documented dev install location. */
const HOMEBREW_UV = "/opt/homebrew/bin/uv";

/** Bounded startup window: spawn → first green liveness. CI runners are slower. */
const STARTUP_TIMEOUT_MS = process.env.CI ? 45_000 : 20_000;

/** How often to re-probe liveness while awaiting ready. */
const READY_POLL_INTERVAL_MS = 300;

/**
 * Resolve the `packages/inference` directory (the spawn cwd) from the app path.
 * Pure — the live wrapper passes `app.getAppPath()`. `PAPIA_INFERENCE_DIR`
 * overrides for non-standard layouts.
 */
export function resolveInferenceDir(appPath: string): string {
  const override = process.env.PAPIA_INFERENCE_DIR?.trim();
  if (override) return override;
  // app path is `packages/desktop-shell`; the sibling is `packages/inference`.
  return join(appPath, "..", "inference");
}

/**
 * Resolve the `uv` binary. Prefer the Homebrew absolute path when present
 * (deterministic on the target dev machine even when a Finder/Dock launch has a
 * stripped PATH), else fall back to `uv` resolved through the `fix-path`-patched
 * PATH.
 */
export function resolveUvBin(): string {
  return existsSync(HOMEBREW_UV) ? HOMEBREW_UV : "uv";
}

/** Replace every occurrence of the token in a log line with a redaction marker. */
export function redactToken(line: string, token: string): string {
  if (!token) return line;
  return line.split(token).join("[REDACTED_TOKEN]");
}

function pipeRedacted(child: ChildProcess, token: string): void {
  const forward = (
    stream: NodeJS.ReadableStream | null,
    sink: (msg: string) => void
  ): void => {
    stream?.on("data", (chunk: Buffer) => {
      const text = redactToken(chunk.toString().trimEnd(), token);
      if (text) sink(`[Sidecar] ${text}`);
    });
  };
  forward(child.stdout, (m) => console.log(m));
  forward(child.stderr, (m) => console.error(m));
}

function delay(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

/**
 * Spawn the sidecar and resolve the live {@link ChildProcess} once it is ready.
 *
 * Sets status `starting`, records the owned PID, and rejects (with the spawned
 * child cleaned up) if the startup window elapses without a green liveness probe
 * or the child errors on spawn (e.g. `uv` not found → `ENOENT`).
 */
export async function spawnSidecar(): Promise<ChildProcess> {
  const token = getLoopbackToken();
  const cwd = resolveInferenceDir(app.getAppPath());
  const uv = resolveUvBin();

  setStatus("starting");

  const child = spawn(uv, ["run", "python", "-m", "src.http_server"], {
    cwd,
    // Token via env only — never argv (argv is world-readable via `ps`).
    env: { ...process.env, PAPIA_SIDECAR_TOKEN: token },
    stdio: ["ignore", "pipe", "pipe"],
  });

  pipeRedacted(child, token);
  if (child.pid !== undefined) setOwnedPid(child.pid);

  // Surface a hard spawn failure (bad `uv`, missing interpreter) as a rejection
  // rather than a silent hang. Held on an object so the closure assignment is
  // visible to control-flow analysis (a bare `let` would narrow to `never`).
  const spawnState: { error: Error | null } = { error: null };
  child.once("error", (err) => {
    spawnState.error = err;
  });

  const deadline = Date.now() + STARTUP_TIMEOUT_MS;
  while (Date.now() < deadline) {
    if (spawnState.error) {
      throw new Error(
        `Failed to spawn sidecar via "${uv}" in ${cwd}: ${spawnState.error.message}`
      );
    }
    if (child.exitCode !== null) {
      throw new Error(
        `Sidecar exited during startup (code ${child.exitCode}) — check uv/deps.`
      );
    }
    if (await httpHealth()) {
      return child;
    }
    await delay(READY_POLL_INTERVAL_MS);
  }

  // Timed out — kill the half-started child so it can't linger.
  try {
    child.kill("SIGKILL");
  } catch {
    // best-effort
  }
  throw new Error(
    `Sidecar did not become healthy within ${STARTUP_TIMEOUT_MS}ms.`
  );
}
