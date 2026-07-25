# ADR-0027 Phase 2 — Managed Sidecar Implementation Plan

**Spec:** 055-adr0027-managed-sidecar
**Status:** In Progress
**Created:** 2026-06-12
**Architecture:** Option B — split lifecycle modules + full renderer status push

---

## Research references

The architecture is **prescribed**, not invented. Source-of-truth artifacts:

- [`docs/30-research/adr0027-phase2-managed-agent-design.md`](../../../docs/30-research/adr0027-phase2-managed-agent-design.md) — §1 endpoint inventory, §2 narrow-surface invariant, §3 auth rule (token+Origin+Host), §4 hardening list. **Lift §3–§4 verbatim into code.**
- [`docs/30-research/electron-localhost-sidecar-hardening.md`](../../../docs/30-research/electron-localhost-sidecar-hardening.md) — CVE precedents, single-flight, Starlette #2155, Job Objects (deferred).
- [ADR-0027](../../../docs/adr/0027-desktop-shell-managed-localhost-agent.md) §3 (auth) + Phase 2 row.

This spec **resolves** ADR-0027 Open Question 4 (origin hardening: yes, strict + Host) and the threat-model half of OQ5; the scheduling half of OQ5 (rotation) is **deferred by Phase-0 decision** (token lives for shell-process lifetime).

---

## Overview

Two coordinated codebases:

1. **`packages/inference` (Python / FastAPI)** — flip auth ON + harden the request surface. Pure server-side; the design is settled.
2. **`packages/desktop-shell` (Electron / TS)** — spawn, supervise, and shut down the sidecar; inject the token; push lifecycle status to the renderer.
3. **`packages/skrebe-web` (renderer)** — consume the new status channel + render a banner; verify the ASR fetch attaches the Bearer token.

```
                          ┌─────────────────────── Electron main ───────────────────────┐
  app.whenReady() ───────▶│ sidecar/spawn.ts   ──spawn(env PAPIA_SIDECAR_TOKEN)──┐        │
                          │ sidecar/supervisor.ts ─poll GET /api/health (open)──▶│        │
                          │ sidecar/shutdown.ts ──SIGTERM→3s→SIGKILL (spawned)   │        │
                          │ sidecar/state.ts  ── single state machine + emitter ─┘        │
                          │        │ status push (IPC)                                    │
                          └────────┼──────────────────────────────────────────────────────┘
                                   ▼ contextBridge: onSidecarStatus / getSidecarStatus
   ┌──────────── renderer (skrebe-web, hosted) ────────────┐         ┌──────── sidecar (127.0.0.1:8000) ───────┐
   │ shell.ts getLoopbackToken() ─Authorization: Bearer──▶ │ ──HTTP─▶│ auth middleware: Origin→Host→token       │
   │ SidecarStatusBanner (unmanaged / unhealthy / down)    │         │ /api/health (open) · /api/transcribe (hard)│
   └────────────────────────────────────────────────────────┘         └──────────────────────────────────────────┘
```

---

## Technical architecture

### A. Python sidecar — `packages/inference/src/`

**`auth.py` (new)** — a Starlette `BaseHTTPMiddleware` (or a plain `@app.middleware("http")`) enforcing §3, checks ordered cheap→expensive:

- **Exempt:** `GET /api/health` with **no** query string → pass through (open contentless liveness, D1).
- **Origin (D3):** request must carry `Origin` ∈ exact-match allowlist (same 5 CORS origins). Missing/`null` Origin → **403**. (Inverts the `!origin→allow` footgun.)
- **Host (D4):** exact-match ∈ `{"127.0.0.1:8000","localhost:8000"}`. Never suffix-match. Fail → **403**.
- **Token (D5):** parse `Authorization: Bearer <tok>` (reject malformed scheme pre-compare); `hmac.compare_digest(tok, PAPIA_SIDECAR_TOKEN)`. Fail → **401** generic `{"error":"unauthorized"}`.
- **Boot guard:** read `PAPIA_SIDECAR_TOKEN` once at import/startup; if unset, authed endpoints fail closed (503/refuse) rather than serve open. Configurable bypass for the existing pytest suite via an explicit test fixture that sets the env (not a prod code path).
- 403/401 bodies are minimal + generic (no "missing vs wrong" distinction).

**`http_server.py` (enhance):**

- **Health split:** `GET /api/health` → contentless `200 {"status":"ok"}` (open). Detail (`{model,device,version}`) moves to `GET /api/health?detail=1` (authed) — keeps liveness threadable by the supervisor without a token.
- **Single-flight (§4.1, D2):** module-level `threading.Semaphore(1)`; `acquire(blocking=False)` around the Whisper call (it runs via `anyio.to_thread.run_sync`, so `threading`, not asyncio). Held → **429** immediately, never block. `finally: release()`.
- **Dual size cap (§4.2):** reject early on `Content-Length` > `MAX_UPLOAD_BYTES` (~25 MB placeholder), **and** read the upload in bounded chunks, aborting + 413 at the cap (don't trust `Content-Length`). Replaces the unbounded `await audio.read()`.
- **No `str(e)` leak (§4.3):** 500 body → generic `transcription_failed`; log the real exception server-side via `logging`.
- **`reload=False`** in `main()` for the managed launch (keep a dev override via env/flag if desired).
- Constants (`MAX_UPLOAD_BYTES`, allowlists, semaphore) centralized for test access + future calibration.

**`tests/` (enhance):** `test_auth.py` (missing-Origin→403, bad-Host→403 incl. `evil.localhost`, bad/no-token→401, valid trio→200, boot-with-unset-token fails closed, open-liveness passes); extend `test_transcribe.py` (429 single-flight, Content-Length cap 413, streamed-bytes cap 413, generic 500 — no path/lib leak in body).

### B. Electron shell — `packages/desktop-shell/src/main/sidecar/`

- **`state.ts`** — the lifecycle state machine + an `EventEmitter`. States: `starting | healthy | unmanaged | unhealthy | restarting | unavailable | stopped`. `unmanaged` = adopted external sidecar whose authed probe 401s (FR-002). Single source of truth; spawn/supervisor/shutdown mutate it; the IPC layer subscribes.
- **`spawn.ts`** — `child_process.spawn("uv", ["run","python","-m","src.http_server"], { cwd: inferencePkg, env: { ...process.env, PAPIA_SIDECAR_TOKEN: getLoopbackToken() } })`. stdout/stderr → logger with a token-redaction filter. Resolves `uv` via the `fix-path`-patched PATH. Emits `starting`. Records the owned PID.
- **`probe.ts`** — `httpHealth()` helper: open liveness `GET http://127.0.0.1:8000/api/health` (Node `fetch`); `authedHealth()` = `?detail=1` with the Bearer token to distinguish _ours_ (200) from _unmanaged_ (401). Used by both spawn (await-ready) and supervisor.
- **`supervisor.ts`** — `setTimeout`-recursive poll loop (not `setInterval`, to avoid overlap). On consecutive open-liveness failures of a **spawned** sidecar → restart via spawn.ts with the **same** token, bounded retries + backoff; budget exhausted → `unavailable`. Adopted sidecars are polled but never restarted. Interval/timeout values gated on `process.env.CI` per CLAUDE.md.
- **`shutdown.ts`** — only for the owned PID: `kill("SIGTERM")`, 3 s grace timer, then `kill("SIGKILL")`. No-op for adopted. Called from `will-quit`/`before-quit` (gated by existing `isQuitting()` in `lifecycle.ts`).
- **`index.ts` (main, enhance)** — after `registerLoopbackTokenHandler()`: probe → adopt-if-healthy else spawn; start supervisor; register the status IPC. `will-quit` → `stopSupervisor()` + `shutdownSidecar()`.
- **Orphan prevention (POSIX):** a watchdog thread inside the **Python** sidecar polling `os.getppid()`; if it becomes `1` (reparented = shell died), `os._exit()`. Lives in `inference` (`watchdog.py`), enabled only when `PAPIA_SIDECAR_TOKEN` is present (i.e. shell-managed launch), so a plain `uv run` dev server is unaffected. Windows Job Objects deferred.

### C. IPC + renderer

- **`token.ts`/new `sidecar-ipc.ts`** — add channels `papia:getSidecarStatus` (handle, pull) + `papia:sidecarStatusChanged` (main→renderer push via `webContents.send`, fired on state-machine transitions). Payload is the **state string only** — no token, no PID, no paths (narrow-surface: status is a signal, not a capability).
- **`preload/index.ts`** — extend `electronAPI` with `getSidecarStatus(): Promise<SidecarStatus>` and `onSidecarStatus(cb): () => void` (returns an unsubscribe). Keep `contextIsolation`/`sandbox` posture.
- **`skrebe-web/src/lib/desktop/shell.ts`** — extend `PapiaElectronAPI` type + add `getSidecarStatus()` / `onSidecarStatus()` wrappers (SSR-safe, no-op outside shell).
- **`skrebe-web` `SidecarStatusBanner`** — a small client component on the `/papia` route subscribing to status; renders nothing when `healthy`/no-shell, a banner for `unmanaged` ("a server is running outside the app — restart it from Papia for managed transcription"), `unhealthy`/`restarting`, and `unavailable`.
- **Token-send verification:** confirm the `/papia` ASR fetch path attaches `Authorization: Bearer` via `getLoopbackToken()` (Phase-1 contract); add it if a call site is missing it.

---

## Data flow (happy path + collision)

1. **Launch:** main ready → `getLoopbackToken()` → `probe.httpHealth()`.
   - **Free port:** `spawn()` with token env → await `httpHealth() 200` → state `healthy`.
   - **Occupied + healthy + authed 200:** adopt, state `healthy` (but supervisor won't restart it).
   - **Occupied + healthy + authed 401:** adopt, state `unmanaged` → banner.
   - **Occupied + non-Papia:** state `unavailable` ("port in use") → banner; no spawn.
2. **Steady state:** supervisor polls open liveness; renderer ASR calls carry the Bearer token; sidecar middleware validates Origin+Host+token.
3. **Sidecar dies (spawned):** supervisor detects → `restarting` → respawn same token → `healthy`, or budget exhausted → `unavailable`.
4. **Quit:** `isQuitting()` → `stopSupervisor()` + `shutdownSidecar()` (SIGTERM→3s→SIGKILL, owned only). Watchdog covers shell-crash orphan case.

---

## Implementation phases (waves — detailed in tasks.md)

- **W1 — Sidecar auth + hardening (Python, §3–§4 P0).** `auth.py`, health split, single-flight, dual size cap, generic 500, `reload=False` + tests. _Independently shippable + testable without the shell._
- **W2 — Shell lifecycle (spawn/probe/supervise/shutdown/state) + watchdog.** The `sidecar/` module set + `watchdog.py` + main wiring. Depends on W1's token boot-guard contract.
- **W3 — IPC + renderer status + banner + token-send verification.** Channels, preload, `shell.ts`, `SidecarStatusBanner`, `/papia` fetch check.
- **W4 — End-to-end verification + docs.** Manual in-shell transcribe (200) vs browser-tab (401); zombie-free quit check; CLAUDE.md + ADR-0027 OQ updates; spec → Complete.

**Ordering:** W1 → W2 → W3 → W4 (W1 unblocks the token contract W2/W3 depend on; W3 needs W2's state machine).

---

## Dependencies & risks

- **`uv` resolution from a Finder/Dock launch** — relies on the existing `fix-path`; a missing `uv` must surface as a diagnosable `unavailable`, not a hang. (Risk: PATH still wrong → mitigated by explicit error + Homebrew `/opt/homebrew/bin/uv` fallback probe.)
- **Adopt-if-healthy ↔ token tension** — resolved as `unmanaged` state + banner (FR-002); not a take-over of a foreign process.
- **Boot-guard vs existing pytest** — the fail-closed boot guard must not break `test_health`/`test_transcribe`; gate via a fixture that injects a known test token + Origin/Host headers.
- **Numeric thresholds are placeholders** — `MAX_UPLOAD_BYTES` ~25 MB; calibrate against MFA-spike corpus before relying on it (noted, not blocking).
- **Renderer banner on hosted app** — the banner ships in `skrebe-web` and only renders inside the shell; must be byte-inert (no-op) in a normal browser tab.

## Security note (Tier-1 trigger)

This spec implements a new **auth boundary** (token + Origin + Host validation, fail-closed boot). The design groundwork doc is the de-facto security design record (threat model §0, invariant §2, auth rule §3). No separate RFC is created — the doc already serves that role; ADR-0027 OQ4/OQ5 are updated in W4.

## Out of scope

Bundled `python-build-standalone` + notarization · weights downloader · Windows Job Objects / cross-platform · token rotation · auto-update. → follow-up spec 2b / Phase 3.
