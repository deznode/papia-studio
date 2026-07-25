# Verification Report: 055-adr0027-managed-sidecar

**Generated:** 2026-06-13 00:29 EDT
**Mode:** FULL (VERIFY_ARCH + VERIFY_IMPL)
**Spec Path:** arkhe/specs/055-adr0027-managed-sidecar
**Method:** Multi-agent — 7 per-FR verifiers, each adversarially re-checked by an independent refuter; parallel architecture / placeholder / test-execution agents; synthesis. 18 agents.

---

## Summary

| Dimension                   | Score   | Status   |
| --------------------------- | ------- | -------- |
| Architecture Alignment      | 98%     | PASS     |
| Implementation Completeness | 95%     | PASS     |
| **Overall Confidence**      | **96%** | **PASS** |

**Bottom line:** Spec 055 is well-implemented and verified. All 7 functional requirements are COVERED (per-FR confidence 92–96, every adversarial refutation held — no downgrades). The architecture matches `plan.md` (Option B) and `api-contract.md` verbatim, including auth ordering, the status-code table, IPC channel names, and the 7-state `SidecarStatus` union. All four test suites pass clean. No real placeholder code — only in-scope, documented deferrals. Remaining gaps are runtime/manual-only criteria and "correct-by-construction" guarantees that lack dedicated automated regression coverage; they warrant follow-up tests but do not block merge.

---

## Architecture Alignment (98%)

### Key Files — 16/16 found

| File                                                               | Found |
| ------------------------------------------------------------------ | ----- |
| `packages/inference/src/auth.py`                                   | ✅    |
| `packages/inference/src/watchdog.py`                               | ✅    |
| `packages/inference/src/http_server.py` (enhanced)                 | ✅    |
| `packages/desktop-shell/src/main/sidecar/state.ts`                 | ✅    |
| `packages/desktop-shell/src/main/sidecar/spawn.ts`                 | ✅    |
| `packages/desktop-shell/src/main/sidecar/probe.ts`                 | ✅    |
| `packages/desktop-shell/src/main/sidecar/supervisor.ts`            | ✅    |
| `packages/desktop-shell/src/main/sidecar/shutdown.ts`              | ✅    |
| `packages/desktop-shell/src/main/sidecar/manager.ts`               | ✅    |
| `packages/desktop-shell/src/main/sidecar-ipc.ts`                   | ✅    |
| `packages/desktop-shell/src/preload/index.ts`                      | ✅    |
| `packages/skrebe-web/src/lib/desktop/shell.ts`                     | ✅    |
| `packages/skrebe-web/src/lib/desktop/use-sidecar-status.ts`        | ✅    |
| `packages/skrebe-web/src/components/papia/SidecarStatusBanner.tsx` | ✅    |
| `packages/skrebe-web/src/lib/asr/config.ts`                        | ✅    |
| `packages/skrebe-web/src/hooks/useTranscribe.ts`                   | ✅    |

### API Contract Accuracy — 9/9 MATCH

| Endpoint / Contract                                           | Implementation                                                 | Status |
| ------------------------------------------------------------- | -------------------------------------------------------------- | ------ |
| `GET /api/health` (open, contentless `200 {status:ok}`)       | `http_server.py:101-120`; exempted in `auth.py:57-59`          | MATCH  |
| `GET /api/health?detail=1` (authed; 403/401)                  | `http_server.py:113-119`; query defeats exemption `auth.py:59` | MATCH  |
| `POST /api/transcribe` (authed; 200/400/413/429/500)          | `http_server.py:143-240`                                       | MATCH  |
| Auth order Origin(403)→Host(403)→token(401), boot-unset→503   | `auth.py:69-93`                                                | MATCH  |
| Origin allowlist (5 origins, exact-match)                     | `auth.py:38-46`                                                | MATCH  |
| Host allowlist exact-match `{127.0.0.1:8000, localhost:8000}` | `auth.py:50`                                                   | MATCH  |
| IPC `papia:getSidecarStatus` (invoke/pull)                    | `sidecar-ipc.ts:16,32-33`; `preload:22,31-32`                  | MATCH  |
| IPC `papia:sidecarStatusChanged` (push; no token/PID/path)    | `sidecar-ipc.ts:17,36-41`; `preload:23,38-46`                  | MATCH  |
| `SidecarStatus` union of 7 states                             | `state.ts:17-24`; mirrored `shell.ts:22-29`                    | MATCH  |

### Data Flow — 9/9 CORRECT

Launch → probe → free-port spawn(token env)→await health→healthy · adopt(authed 200) / unmanaged(401) · foreign→unavailable(no spawn) · supervise(poll open liveness; spawned restart same token w/ backoff; budget→unavailable; adopted never restarted) · quit(isQuitting → stopSupervisor + SIGTERM→3s→SIGKILL owned-only) · renderer Bearer → middleware Origin→Host→token · watchdog `os.getppid()==1 → os._exit`. All steps traced CORRECT.

### Notes (non-deviations)

- Implementation adds `manager.ts` as the orchestration entry that `plan.md` attributed to `index.ts` — a cleaner factoring, not a deviation; `index.ts` still drives lifecycle via manager.
- `state.ts` docstring broadens `unavailable` to also cover "adopted sidecar that died" — consistent with `supervisor.ts:94-96`; banner copy maps it correctly.

---

## Implementation Completeness (95%)

### Requirements Coverage — 7/7 COVERED (all refutations held)

| ID     | Requirement                         | Code Evidence                                                                   | Test Evidence                                                       | Status (conf.) |
| ------ | ----------------------------------- | ------------------------------------------------------------------------------- | ------------------------------------------------------------------- | -------------- |
| FR-001 | Shell spawns sidecar on launch      | `spawn.ts:83-135`, `manager.ts:27-68`, `index.ts:34-65`                         | `test_health.py:11-52`, `supervisor.test.ts:29-127`                 | COVERED (92)   |
| FR-002 | Port-collision adopt-if-healthy     | `manager.ts:29-57`, `probe.ts:68-106`                                           | `probe.test.ts:43-93`, `SidecarStatusBanner.test.tsx:20-42`         | COVERED (93)   |
| FR-003 | Graceful shutdown + orphan guard    | `shutdown.ts:39-64`, `index.ts:97-107`, `watchdog.py:21-55`                     | `shutdown.test.ts:21-77`, `test_watchdog.py:11-42`                  | COVERED (93)   |
| FR-004 | Health supervision loop + restart   | `supervisor.ts:71-138`, `probe.ts:44-59`                                        | `supervisor.test.ts:28-151`                                         | COVERED (95)   |
| FR-005 | Sidecar auth enforcement (§3)       | `auth.py:38-110`, `http_server.py:83-120`                                       | `test_auth.py:28-118`, `test_health.py:8-51`                        | COVERED (96)   |
| FR-006 | `/api/transcribe` hardening (§4 P0) | `http_server.py:44,123-266`                                                     | `test_transcribe.py:117-214`                                        | COVERED (96)   |
| FR-007 | Token handoff end-to-end            | `token.ts:22-34`, `spawn.ts:53-97`, `config.ts:69-71`, `useTranscribe.ts:74-81` | `config.test.ts:21-33`, `shell.test.ts:50-82`, `test_auth.py:76-99` | COVERED (93)   |

### Placeholder Code — clean

No unfinished-work placeholders. Four matches found, all **DEFERRAL-NOTE** (documented, in-scope-out): `http_server.py:33` (25 MB upload-cap calibration), `watchdog.py:10` (Windows Job Objects deferred), `spawn.ts:10` (bundled runtime deferred), `index.ts:96` (Wave-2 teardown comment).

### Test Results — all green (123 tests after the hardening pass; was 103 at verification)

| Test Suite                     | Command                                     | Total | Passed | Failed |
| ------------------------------ | ------------------------------------------- | ----- | ------ | ------ |
| inference (pytest)             | `uv run pytest -q`                          | 51    | 51     | 0      |
| desktop-shell (vitest)         | `pnpm -C packages/desktop-shell test`       | 51    | 51     | 0      |
| skrebe-web shell slice         | `vitest run src/lib/desktop/shell.test.ts`  | 12    | 12     | 0      |
| skrebe-web SidecarStatusBanner | `vitest run …/SidecarStatusBanner.test.tsx` | 9     | 9      | 0      |

### RULE ZERO Compliance

- [x] Files modified match plan (16/16 key files present, +`manager.ts` cleaner factoring)
- [x] No placeholder code (4 documented deferral-notes only)
- [x] Tests passing: 103/103
- [x] All 20 tasks `Status: COMPLETED` in tasks.md

---

## Items Requiring Manual Review

These were coverage gaps, not defects — every cited code path was confirmed correct on read. **Most were closed in a post-verification hardening pass** (see "Resolved" below); the residual items are genuinely manual / decision-bound.

### Resolved (2026-06-13, post-verification pass)

Added 20 regression tests; full gates re-run green (desktop-shell 51, inference 51, tsc/eslint/ruff clean):

| Was-flagged                                                                             | Now covered by                                                                                                                                                                                             |
| --------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| No `spawn.test.ts`; env-only token injection + reload omission + log redaction + ENOENT | `desktop-shell/src/main/sidecar/spawn.test.ts` — asserts token in `env` (not argv), `PAPIA_SIDECAR_RELOAD` absent, `redactToken` filter, ENOENT→diagnosable reject; + `resolveInferenceDir`/`resolveUvBin` |
| Same-token re-injection on restart (FR-004/007)                                         | `desktop-shell/src/main/token.test.ts` — `getLoopbackToken()` memoization (stable across calls = same token on respawn) + base64url/uniqueness                                                             |
| `manager.ts` orchestration wiring (FR-002)                                              | `desktop-shell/src/main/sidecar/manager.test.ts` — foreign→unavailable, adopt-managed (no spawn), adopt-unmanaged, free→spawn, spawn-fail→unavailable, quit teardown                                       |
| CORS-wraps-auth ordering (FR-005)                                                       | `inference/tests/test_auth.py::TestCorsWrapsAuth` — 401 rejection carries `access-control-allow-origin`                                                                                                    |

### Residual (genuinely manual / decision-bound)

| Item                                          | Reason                                                                                                                                                                                                                                                                 | Conf. | Suggested Action                                                                                                  |
| --------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----- | ----------------------------------------------------------------------------------------------------------------- |
| E2E zombie-free teardown (FR-003)             | Cross-scenario (quit/tray/crash) reaping needs a windowed build; `shutdownSidecar` kills the `uv` parent PID — the python child relies on `uv` signal-forwarding + the in-sidecar watchdog backstop (W4 live test showed 0 lingering). No `setsid`/process-group kill. | 80%   | Manual macOS process-tree QA across all 3 exit paths; consider a `setsid` group-kill before broadening past macOS |
| `MAX_UPLOAD_BYTES` 25 MB placeholder (FR-006) | Documented placeholder pending calibration vs real Kriolu clip lengths — structure settled, number provisional                                                                                                                                                         | 95%   | Calibrate against representative clips in a follow-up (no merge block)                                            |

> **Deferred to a manual gate** (from spec tasks.md T-18, requires a windowed Electron build, not runnable headless): shell-driven GUI E2E — zombie-free quit via tray/window-close, adopt-if-healthy of a pre-running `pnpm dev:inference`, supervisor restart of a killed spawned sidecar. The lifecycle _logic_ is unit-covered (32 desktop-shell tests). Run `pnpm -C packages/desktop-shell dist` and walk these four scenarios before a packaged release.

---

## Evidence Log

### Architecture Evidence

```
Key files:    16/16 present (spawn/probe/supervisor/shutdown/state/manager + auth/watchdog + renderer)
API contract: 9/9 MATCH (health split, transcribe codes, auth order, allowlists, 2 IPC channels, 7-state union)
Data flow:    9/9 CORRECT (launch→probe→adopt|spawn→supervise→quit; renderer Bearer→middleware; watchdog reparent)
Score: 98 — no genuine deviations
```

### Implementation Evidence

```
FR-001  spawn.ts:83-135 (uv run, env token, await-ready) · index.ts:34-43 fix-path · tests: test_health.py, supervisor.test.ts
FR-002  manager.ts:29-57 (foreign→unavailable / papia→adopt / free→spawn) · probe.ts:68-106 · tests: probe.test.ts:43-93
FR-003  shutdown.ts:39-64 (SIGTERM→3s→SIGKILL, adopted no-op) · watchdog.py:21-55 · tests: shutdown.test.ts, test_watchdog.py
FR-004  supervisor.ts:101-122 (backoff restart, budget→unavailable; adopted never restarted) · tests: supervisor.test.ts:28-151
FR-005  auth.py:69-93 (boot-503 → Origin-403 → Host-403 → token-401, hmac.compare_digest) · tests: test_auth.py:28-118
FR-006  http_server.py:44,188 Semaphore(1)→429 · :123-206 dual cap→413 · :228-238 generic 500 · tests: test_transcribe.py:117-214
FR-007  token.ts:22-34 singleton · config.ts:69-71 Bearer attach · tests: config.test.ts:21-33, shell.test.ts:50-82

Tests: inference 50/50 · desktop-shell 32/32 · skrebe-web shell 12/12 · banner 9/9 = 103/103 green
Placeholders: 0 unfinished (4 documented deferral-notes)
```

---

**Artifacts analyzed:** spec.md, plan.md, tasks.md, api-contract.md
**Verdict:** PASS (96%) — implementation is complete, correct, and architecturally faithful. Ship it; address the manual-review follow-up tests opportunistically and run the windowed E2E before a packaged release.
