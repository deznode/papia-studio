# Tasks — ADR-0027 Phase 2 (Managed Sidecar)

**Spec:** 055-adr0027-managed-sidecar
**Architecture:** Option B (split lifecycle modules + renderer status push) — see [plan.md](plan.md)
**Status legend:** SELECTED (in scope this run) · DEFERRED · COMPLETED

Waves run W1 → W2 → W3 → W4. Tests are baked into each wave (no separate testing wave):
`auth.py`, the lifecycle state machine + supervisor, and the `shell.ts` wrappers are the
high-value test targets and are tested alongside the code they cover.

---

## Wave 1 — Sidecar auth + hardening (Python, §3–§4 P0)

### T-01: Auth middleware — Origin + Host + token, fail-closed boot

**Type**: feature · **Priority**: P0 · **Effort**: M · **Dependencies**: none · **Wave**: 1 · **Status**: COMPLETED
**Files**: `packages/inference/src/auth.py` (new), `packages/inference/src/http_server.py`

### Description

Add a FastAPI HTTP middleware enforcing the §3 auth rule on every authed endpoint, ordered cheap→expensive. Lift design doc §3 verbatim.

### Acceptance Criteria

- [ ] Open liveness (`GET /api/health` with no query string) bypasses auth.
- [ ] Origin ∈ exact-match 5-origin allowlist; missing/`null` → 403.
- [ ] Host ∈ exact-match `{127.0.0.1:8000, localhost:8000}`, never suffix-match; fail → 403.
- [ ] `Authorization: Bearer <tok>` parsed (malformed scheme rejected pre-compare); `hmac.compare_digest` vs `PAPIA_SIDECAR_TOKEN`; fail → 401 generic body.
- [ ] `PAPIA_SIDECAR_TOKEN` unset at boot → authed endpoints fail closed (refuse, not serve open).
- [ ] Origin/Host (403) rejected before the token compare.

### Technical Notes

Allowlists + the token read centralized as module constants for test access. Generic bodies (no missing-vs-wrong distinction). Boot guard reads env once at startup.

### Verification

```bash
cd packages/inference && uv run pytest tests/test_auth.py -q
```

**Expected:** all auth cases pass (exit 0).

---

### T-02: Health endpoint split (open liveness / authed detail, D1)

**Type**: feature · **Priority**: P0 · **Effort**: S · **Dependencies**: T-01 · **Wave**: 1 · **Status**: COMPLETED
**Files**: `packages/inference/src/http_server.py`

### Description

Split `/api/health` into a contentless open liveness response and a token-gated detail response.

### Acceptance Criteria

- [ ] `GET /api/health` → `200 {"status":"ok"}` only (no model/device/version), open.
- [ ] `GET /api/health?detail=1` → `{status,model,device,version}`, behind Origin+Host+token.
- [ ] Supervisor liveness path needs no token.

---

### T-03: `/api/transcribe` hardening (§4 P0)

**Type**: feature · **Priority**: P0 · **Effort**: M · **Dependencies**: T-01 · **Wave**: 1 · **Status**: COMPLETED
**Files**: `packages/inference/src/http_server.py`

### Description

Single-flight concurrency, dual upload-size cap, generic 500, disable reload under management.

### Acceptance Criteria

- [ ] `threading.Semaphore(1)` non-blocking acquire; held → 429 immediately (never block); released in `finally`.
- [ ] `Content-Length > MAX_UPLOAD_BYTES` (~25 MB const) → 413; **and** bounded streaming read aborts at cap → 413 (header not trusted).
- [ ] 500 body → generic `transcription_failed`; real exception logged server-side only (no `str(e)`).
- [ ] `main()` runs uvicorn with `reload=False`.

### Verification

```bash
cd packages/inference && uv run pytest tests/test_transcribe.py -q
```

**Expected:** single-flight 429, size-cap 413, generic-500 cases pass.

---

### T-04: Python auth + hardening tests

**Type**: test · **Priority**: P1 · **Effort**: M · **Dependencies**: T-01, T-02, T-03 · **Wave**: 1 · **Status**: COMPLETED
**Files**: `packages/inference/tests/test_auth.py` (new), `packages/inference/tests/test_transcribe.py`, `packages/inference/tests/conftest.py`

### Description

Cover the auth matrix + hardening. Add a fixture injecting a known token + valid Origin/Host so existing transcribe/health tests still pass under fail-closed boot.

### Acceptance Criteria

- [ ] missing-Origin→403, `null`-Origin→403, bad-Host (`evil.localhost`)→403, no-token→401, bad-token→401, valid trio→200.
- [ ] boot-with-unset-token → authed endpoints refuse.
- [ ] open liveness passes without any headers.
- [ ] hardening: 429 single-flight, 413 (both caps), generic 500 with no host path / lib version in body.

### Verification

```bash
cd packages/inference && uv run pytest -q && uv run ruff check src tests
```

**Expected:** all green, ruff clean.

---

## Wave 2 — Shell lifecycle (Electron main + watchdog)

### T-05: `sidecar/state.ts` — lifecycle state machine + emitter

**Type**: feature · **Priority**: P0 · **Effort**: S · **Dependencies**: none · **Wave**: 2 · **Status**: COMPLETED
**Files**: `packages/desktop-shell/src/main/sidecar/state.ts` (new)

### Description

Single source of truth: `SidecarStatus` union + an EventEmitter; getter + setter that emits on transition. Records owned PID + adopted flag.

### Acceptance Criteria

- [ ] States: `starting | healthy | unmanaged | unhealthy | restarting | unavailable | stopped`.
- [ ] `setStatus()` emits only on actual change; `getStatus()` returns current.
- [ ] Pure (no Electron import) so it is unit-testable.

---

### T-06: `sidecar/probe.ts` — liveness + authed health probes

**Type**: feature · **Priority**: P0 · **Effort**: S · **Dependencies**: none · **Wave**: 2 · **Status**: COMPLETED
**Files**: `packages/desktop-shell/src/main/sidecar/probe.ts` (new)

### Description

`httpHealth()` (open liveness) + `authedHealth(token)` (`?detail=1` with Bearer) to distinguish ours (200) from unmanaged (401).

### Acceptance Criteria

- [ ] `httpHealth()` resolves true on contentless 200, false on connection-refused/timeout/non-200.
- [ ] `authedHealth(token)` returns `managed | unmanaged | down`.
- [ ] Bounded timeout per probe.

---

### T-07: `sidecar/spawn.ts` — spawn + token env + await-ready + log redaction

**Type**: feature · **Priority**: P0 · **Effort**: M · **Dependencies**: T-05, T-06 · **Wave**: 2 · **Status**: COMPLETED
**Files**: `packages/desktop-shell/src/main/sidecar/spawn.ts` (new)

### Description

`child_process.spawn("uv", ["run","python","-m","src.http_server"])` in the inference pkg cwd, injecting `PAPIA_SIDECAR_TOKEN`. Await `httpHealth()` ready. Pipe stdout/stderr to logger through a token-redaction filter.

### Acceptance Criteria

- [ ] Token passed via `env`, never argv; redaction filter strips it from any logged line.
- [ ] Resolves once `httpHealth()` true within a bounded startup window; rejects with a diagnosable error on failure (missing `uv`, deps).
- [ ] `uv` resolved through the `fix-path`-patched PATH (Homebrew `/opt/homebrew/bin/uv` fallback probe).
- [ ] Records owned PID in state.

---

### T-08: `sidecar/supervisor.ts` — poll loop + restart with backoff

**Type**: feature · **Priority**: P0 · **Effort**: M · **Dependencies**: T-05, T-06, T-07 · **Wave**: 2 · **Status**: COMPLETED
**Files**: `packages/desktop-shell/src/main/sidecar/supervisor.ts` (new)

### Description

Recursive `setTimeout` poll of open liveness (no overlap). On N consecutive failures of a **spawned** sidecar → `restarting` → respawn same token, bounded retries + backoff; budget exhausted → `unavailable`. Adopted sidecars monitored, never restarted.

### Acceptance Criteria

- [ ] `startSupervisor()` / `stopSupervisor()`; no overlapping polls.
- [ ] Spawned: failure → restart same token; exhausted → `unavailable`.
- [ ] Adopted: failure → status reflects it, no restart.
- [ ] Intervals/timeouts gated on `process.env.CI` (CLAUDE.md).

---

### T-09: `sidecar/shutdown.ts` — SIGTERM → 3s → SIGKILL (owned only)

**Type**: feature · **Priority**: P0 · **Effort**: S · **Dependencies**: T-05, T-07 · **Wave**: 2 · **Status**: COMPLETED
**Files**: `packages/desktop-shell/src/main/sidecar/shutdown.ts` (new)

### Description

Terminate the owned PID with grace escalation; no-op for adopted.

### Acceptance Criteria

- [ ] Owned PID: `SIGTERM`, 3 s grace, then `SIGKILL`; sets `stopped`.
- [ ] Adopted sidecar never signalled.
- [ ] Idempotent / safe when no sidecar is owned.

---

### T-10: `watchdog.py` — POSIX parent-PID orphan guard

**Type**: feature · **Priority**: P1 · **Effort**: S · **Dependencies**: none · **Wave**: 2 · **Status**: COMPLETED
**Files**: `packages/inference/src/watchdog.py` (new), `packages/inference/src/http_server.py`

### Description

A daemon thread polling `os.getppid()`; if it becomes `1` (shell died → reparented to init) → `os._exit()`. Enabled only when `PAPIA_SIDECAR_TOKEN` is present (shell-managed launch), so a plain `uv run` dev server is unaffected.

### Acceptance Criteria

- [ ] Watchdog starts only when launched under the shell (token present).
- [ ] Plain `pnpm dev:inference` (no token) does not start the watchdog.
- [ ] Self-exits on reparent.

---

### T-11: Main wiring — probe → adopt/spawn → supervise → teardown

**Type**: feature · **Priority**: P0 · **Effort**: M · **Dependencies**: T-07, T-08, T-09 · **Wave**: 2 · **Status**: COMPLETED
**Files**: `packages/desktop-shell/src/main/index.ts`

### Description

After `registerLoopbackTokenHandler()`: probe; adopt-if-healthy (managed→`healthy`, unmanaged→`unmanaged`, non-Papia→`unavailable`) else spawn; `startSupervisor()`. `will-quit` → `stopSupervisor()` + `shutdownSidecar()` (gated by `isQuitting()`).

### Acceptance Criteria

- [ ] Free port → spawn → `healthy`.
- [ ] Occupied healthy authed-200 → adopt `healthy` (no second process).
- [ ] Occupied healthy authed-401 → `unmanaged`.
- [ ] Occupied non-Papia → `unavailable`, no spawn.
- [ ] Quit path stops supervisor + shuts down owned sidecar.

---

### T-12: Shell lifecycle tests

**Type**: test · **Priority**: P1 · **Effort**: M · **Dependencies**: T-05, T-06, T-08, T-09 · **Wave**: 2 · **Status**: COMPLETED
**Files**: `packages/desktop-shell/src/main/sidecar/*.test.ts`

### Description

Unit-test the state machine transitions, supervisor restart/backoff (mocked probe), shutdown escalation (mocked process). No real process spawning in unit tests.

### Acceptance Criteria

- [ ] state.ts: emits only on change; full transition coverage.
- [ ] supervisor: spawned-restart vs adopted-no-restart; budget-exhausted → unavailable.
- [ ] shutdown: SIGTERM-then-SIGKILL escalation; adopted no-op.
- [ ] Timing gated on `process.env.CI`.

### Verification

```bash
pnpm -C packages/desktop-shell test 2>/dev/null || (cd packages/desktop-shell && npx vitest run)
```

**Expected:** lifecycle suite green.

---

## Wave 3 — IPC + renderer status

### T-13: Sidecar status IPC channels + main registration

**Type**: feature · **Priority**: P0 · **Effort**: S · **Dependencies**: T-05 · **Wave**: 3 · **Status**: COMPLETED
**Files**: `packages/desktop-shell/src/main/sidecar-ipc.ts` (new), `packages/desktop-shell/src/main/index.ts`

### Description

`papia:getSidecarStatus` (handle/pull) + `papia:sidecarStatusChanged` (main→renderer send on state transition). Payload = state string only — no token/PID/path.

### Acceptance Criteria

- [ ] Pull handler returns current `getStatus()`.
- [ ] State-machine transition → `webContents.send(...)` to the main window.
- [ ] Idempotent registration (HMR-safe, like `token.ts`).

---

### T-14: Preload surface — getSidecarStatus / onSidecarStatus

**Type**: feature · **Priority**: P0 · **Effort**: S · **Dependencies**: T-13 · **Wave**: 3 · **Status**: COMPLETED
**Files**: `packages/desktop-shell/src/preload/index.ts`

### Acceptance Criteria

- [ ] `electronAPI.getSidecarStatus(): Promise<SidecarStatus>` exposed via contextBridge.
- [ ] `electronAPI.onSidecarStatus(cb): () => void` (returns unsubscribe).
- [ ] `getLoopbackToken` unchanged; `contextIsolation`/`sandbox` posture preserved.

---

### T-15: Renderer contract — shell.ts wrappers + types

**Type**: feature · **Priority**: P0 · **Effort**: S · **Dependencies**: T-14 · **Wave**: 3 · **Status**: COMPLETED
**Files**: `packages/skrebe-web/src/lib/desktop/shell.ts`, `shell.test.ts`

### Acceptance Criteria

- [ ] `PapiaElectronAPI` extended with the two methods; `SidecarStatus` type exported.
- [ ] `getSidecarStatus()` / `onSidecarStatus()` SSR-safe, no-op outside shell.
- [ ] `shell.test.ts` covers the no-shell no-op path.

### Verification

```bash
pnpm -C packages/skrebe-web test -- shell.test
```

**Expected:** wrapper tests green.

---

### T-16: SidecarStatusBanner + ASR token-send verification

**Type**: feature · **Priority**: P1 · **Effort**: M · **Dependencies**: T-15 · **Wave**: 3 · **Status**: COMPLETED
**Files**: `packages/skrebe-web/src/app/papia/**` (banner + ASR fetch call site)

### Description

Client banner on `/papia` subscribing to status: nothing when `healthy`/no-shell; messages for `unmanaged`, `unhealthy`/`restarting`, `unavailable`. Verify the ASR fetch attaches `Authorization: Bearer` via `getLoopbackToken()`; add it if missing.

### Acceptance Criteria

- [ ] Banner renders per state; byte-inert in a normal browser tab.
- [ ] Confirmed ASR `POST /api/transcribe` from the shell carries the Bearer token.

---

### T-17: Renderer status tests

**Type**: test · **Priority**: P2 · **Effort**: S · **Dependencies**: T-15, T-16 · **Wave**: 3 · **Status**: COMPLETED
**Files**: `packages/skrebe-web/src/app/papia/*.test.tsx`

### Acceptance Criteria

- [ ] Banner shows the right copy per status; renders null when healthy / outside shell.

---

## Wave 4 — End-to-end verification + docs

### T-18: End-to-end verification

**Type**: task · **Priority**: P0 · **Effort**: M · **Dependencies**: T-11, T-16 · **Wave**: 4 · **Status**: COMPLETED
**Files**: — (manual + scripted checks)

### Description

Exercise the full loop in a real shell build.

### Acceptance Criteria

- [ ] In-shell `POST /api/transcribe` → 200; same request from a plain browser tab → 401.
- [ ] Quit (window close, tray Quit, and a simulated shell crash) leaves **no** orphan Python process.
- [ ] Adopt-if-healthy: pre-running `pnpm dev:inference` → shell adopts, shows `unmanaged` banner, does not spawn a duplicate.
- [ ] Supervisor restarts a killed spawned sidecar.

### Verification

```bash
ps aux | grep -E "http_server|uvicorn" | grep -v grep   # after quit: expect empty
```

**Expected:** no lingering sidecar process after quit.

---

### T-19: Docs — CLAUDE.md, ADR-0027 OQ4/OQ5, design-doc status

**Type**: task · **Priority**: P1 · **Effort**: S · **Dependencies**: T-18 · **Wave**: 4 · **Status**: COMPLETED
**Files**: `CLAUDE.md`, `docs/adr/0027-desktop-shell-managed-localhost-agent.md`, `docs/30-research/adr0027-phase2-managed-agent-design.md`

### Acceptance Criteria

- [ ] CLAUDE.md `desktop-shell` section documents the managed sidecar (spawn/supervise/auth, macOS/system-Python scope).
- [ ] ADR-0027: OQ4 marked resolved (strict Origin + Host); OQ5 threat-model half resolved + rotation explicitly deferred; Phase 2 row notes spec 055 (this slice) + remaining 2b/3.
- [ ] Design doc status Draft → Adopted (implemented in spec 055).

---

### T-20: Finalize — spec status, CHANGELOG, wave context

**Type**: task · **Priority**: P1 · **Effort**: S · **Dependencies**: T-19 · **Wave**: 4 · **Status**: COMPLETED
**Files**: `arkhe/specs/055-adr0027-managed-sidecar/spec.md`, `CHANGELOG.md`

### Acceptance Criteria

- [ ] spec.md → Complete; CHANGELOG entry added; final wave context written.
- [ ] Full quality gates green (`pnpm lint`, `pnpm test`, `uv run pytest`).

---

## Dependency diagram

```mermaid
graph LR
  subgraph W1[Wave 1 — Sidecar auth + hardening]
    T01[T-01 auth middleware]
    T02[T-02 health split]
    T03[T-03 transcribe hardening]
    T04[T-04 python tests]
  end
  subgraph W2[Wave 2 — Shell lifecycle]
    T05[T-05 state machine]
    T06[T-06 probe]
    T07[T-07 spawn]
    T08[T-08 supervisor]
    T09[T-09 shutdown]
    T10[T-10 watchdog]
    T11[T-11 main wiring]
    T12[T-12 lifecycle tests]
  end
  subgraph W3[Wave 3 — IPC + renderer]
    T13[T-13 IPC channels]
    T14[T-14 preload]
    T15[T-15 shell.ts wrappers]
    T16[T-16 banner + token-send]
    T17[T-17 renderer tests]
  end
  subgraph W4[Wave 4 — E2E + docs]
    T18[T-18 e2e verify]
    T19[T-19 docs]
    T20[T-20 finalize]
  end
  T01 --> T02
  T01 --> T03
  T01 --> T04
  T02 --> T04
  T03 --> T04
  T05 --> T07
  T06 --> T07
  T07 --> T08
  T07 --> T09
  T07 --> T11
  T08 --> T11
  T09 --> T11
  T05 --> T12
  T05 --> T13
  T13 --> T14
  T14 --> T15
  T15 --> T16
  T16 --> T17
  T11 --> T18
  T16 --> T18
  T18 --> T19
  T19 --> T20
  T04 -.token contract.-> T07
```

## Summary

| Wave | Tasks     | Focus                                                          | Est. effort |
| ---- | --------- | -------------------------------------------------------------- | ----------- |
| W1   | T-01…T-04 | Python auth + §4 P0 hardening + tests                          | ~1 M-day    |
| W2   | T-05…T-12 | Shell spawn/probe/supervise/shutdown/watchdog + wiring + tests | ~2–3 M-days |
| W3   | T-13…T-17 | IPC + preload + renderer status + token-send verify            | ~1 M-day    |
| W4   | T-18…T-20 | End-to-end verification + docs + finalize                      | ~0.5 M-day  |

**Total:** 20 tasks, 4 waves. W1 is independently shippable/testable; it also establishes the token boot-guard contract W2/W3 depend on (dotted edge T-04⇢T-07).
