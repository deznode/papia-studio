# Wave 2 Context — Shell lifecycle (Electron main + watchdog)

**Spec:** 055-adr0027-managed-sidecar · **Architecture:** Option B (plan.md)
**Completed:** 2026-06-13 · **Wave:** 2 of 4

---

## Feature summary

The desktop shell now **spawns, supervises, and shuts down** the FastAPI sidecar,
injecting the per-launch loopback token on spawn (and re-injecting it on restart).
A parent-PID watchdog inside the Python process backstops the shell-crash orphan
case. Builds on Wave 1's token boot-guard contract.

## Architecture overview (this wave)

New `packages/desktop-shell/src/main/sidecar/` module set (all pure except spawn/
manager which touch Electron):

- **`state.ts`** — `SidecarStatus` union + EventEmitter singleton; `setStatus`
  emits only on change; records owned PID + adopted flag.
- **`probe.ts`** — `httpHealth()` (open liveness, supervisor poll), `probePort()`
  (papia / foreign / free — initial adopt/spawn decision), `authedHealth(token)`
  (managed / unmanaged / down). All `AbortSignal.timeout`-bounded.
- **`spawn.ts`** — `spawn("uv",["run","python","-m","src.http_server"])` in the
  inference cwd, token via `env`; await `httpHealth` ready; token-redacted log
  pipe; records owned PID; Homebrew-`uv` fallback. Resolvers (`resolveInferenceDir`,
  `resolveUvBin`, `redactToken`) are pure + exported.
- **`supervisor.ts`** — non-overlapping recursive-`setTimeout` poll; spawned →
  restart (same token) with bounded retries + exponential backoff → `unavailable`;
  adopted → monitored, never restarted. Deps injected (testable); CI-gated timing.
- **`shutdown.ts`** — owned PID only: `SIGTERM` → 3s grace → `SIGKILL` (gated by
  an `isAlive` check); adopted = no-op; idempotent. `process.kill` injected.
- **`manager.ts`** — orchestrator: `startManagedSidecar()` (probe → adopt/spawn →
  supervise) + `stopManagedSidecar()` (stop supervisor + shutdown owned).
- **`index.ts`** — wires `startManagedSidecar()` after the token handler (fire-and-
  forget) and `stopManagedSidecar()` into `will-quit`.
- **`packages/inference/src/watchdog.py`** — daemon thread polling `os.getppid()`;
  `== 1` (reparented = shell died) → `os._exit()`. Gated on `PAPIA_SIDECAR_TOKEN`
  present + POSIX. Started from `http_server.main()` (skipped under reload).

Test harness: added **vitest** to the (workspace-excluded, self-managed)
desktop-shell package + `test`/`typecheck` scripts.

## Tasks completed

| Task | Title                                                    | Status    |
| ---- | -------------------------------------------------------- | --------- |
| T-05 | state.ts lifecycle state machine + emitter               | COMPLETED |
| T-06 | probe.ts liveness + authed health probes                 | COMPLETED |
| T-07 | spawn.ts spawn + token env + await-ready + log redaction | COMPLETED |
| T-08 | supervisor.ts poll loop + restart with backoff           | COMPLETED |
| T-09 | shutdown.ts SIGTERM → 3s → SIGKILL (owned only)          | COMPLETED |
| T-10 | watchdog.py POSIX parent-PID orphan guard                | COMPLETED |
| T-11 | main wiring — probe → adopt/spawn → supervise → teardown | COMPLETED |
| T-12 | shell lifecycle tests (vitest) + harness setup           | COMPLETED |

## Quality gates (fresh evidence)

- **vitest:** `Test Files 4 passed (4) · Tests 32 passed (32)` (`pnpm -C packages/desktop-shell test`)
- **typecheck:** `tsc --noEmit` exit 0
- **lint:** `eslint src` clean
- **inference pytest:** `50 passed in 2.82s` (watchdog tests added) · **ruff:** clean
- **No placeholders:** 0 TODO/FIXME/NotImplementedError in changed source.

## Confessions

### T-06: probe.ts

- **Deviations**: Added `probePort()` (three-way papia/foreign/free) beyond the
  two probes T-06 lists — T-11's "occupied non-Papia → unavailable, no spawn" AC
  needs the free-vs-foreign distinction, which `httpHealth`'s boolean can't carry.
- **Assumptions**: A liveness _timeout_ (AbortError) is classified `foreign`
  (don't spawn over a slow listener), connection-refused is `free`. On localhost,
  refused is effectively instant, so the misclassification window is negligible.
- **Uncertainties**: `authedHealth` treats **any** non-OK (401/403/503) as
  `unmanaged`. With Wave 1's boot guard, a plain `dev:inference` (no token) returns
  503, not the 401 the spec FR-002 prose names — both correctly map to `unmanaged`.

### T-07: spawn.ts

- **Shortcuts**: `resolveInferenceDir` assumes the dev `packages/{desktop-shell,inference}`
  sibling layout (via `app.getAppPath()`), overridable with `PAPIA_INFERENCE_DIR`.
  A packaged build's bundled-runtime path is **out of scope** (deferred spec).
- **Uncertainties**: spawn.ts imports Electron (`app`, and `token.ts`'s `ipcMain`),
  so it is **not** unit-tested in T-12 (per the task's "no real process spawning").
  Its pure helpers are exported for future tests; end-to-end spawn is verified in
  Wave 4 (T-18) against a real shell build. The `app.getAppPath()` value in a dev
  `electron-vite` run is the assumption with the most residual risk.

### T-08: supervisor.ts

- **Shortcuts**: On a successful poll only a **spawned** sidecar is re-asserted
  `healthy`; an adopted one keeps its adopt-time status (healthy/unmanaged) since
  the liveness probe alone can't distinguish managed from unmanaged.
- **Assumptions**: Counters are module-level singletons; `startSupervisor` resets
  them, so the singleton is safe across restarts and (with `stopSupervisor`) across
  tests.

### T-09: shutdown.ts

- **Assumptions**: On a genuine `will-quit` the Electron process may exit before
  the 3s `SIGKILL` timer fires; the SIGTERM is delivered synchronously and the
  in-process watchdog (T-10) backstops a child that ignores SIGTERM. Acceptable
  for the dev-scope macOS target.

### T-10: watchdog.py

- **Shortcuts**: The actual `os._exit` on reparent is **not** unit-tested (it would
  kill the test process); the `parent_is_init()` predicate + start-gating are
  tested instead. Started from `main()` only when `reload` is off (the reloader
  subprocess would confuse the ppid check).

### T-11 / T-12

- **Deviations**: Orchestration lives in a dedicated `sidecar/manager.ts` rather
  than inline in `index.ts` (keeps `index.ts` thin, matching the existing module
  split). `index.ts` calls `startManagedSidecar()`/`stopManagedSidecar()`.
- **Shortcuts**: Added vitest to the self-managed desktop-shell install
  (`pnpm install --ignore-workspace`); the package had no test runner before.

## Git state

- **Branch:** `docs/adr0027-phase2-design`
- **New:** `src/main/sidecar/{state,probe,spawn,supervisor,shutdown,manager}.ts`
  - `{state,probe,supervisor,shutdown}.test.ts`; `inference/src/watchdog.py`;
    `inference/tests/test_watchdog.py`
- **Modified:** `desktop-shell/{package.json,pnpm-lock.yaml}`, `index.ts`,
  `inference/src/http_server.py` (watchdog wiring)

## Next wave — Wave 3 (IPC + renderer status)

T-13 sidecar-ipc channels · T-14 preload surface · T-15 shell.ts wrappers ·
T-16 SidecarStatusBanner + ASR token-send verify · T-17 renderer status tests.
The state machine (`onStatusChange`) is the push source the IPC layer subscribes to.

## Resume

```
/core:develop @arkhe/specs/055-adr0027-managed-sidecar/
```
