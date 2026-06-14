# Reuse Matrix — ADR-0027 Phase 2 (Managed Sidecar)

**Spec:** 055-adr0027-managed-sidecar
**Created:** 2026-06-12

Phase 1 (spec 054) shipped the shell skeleton + token plumbing **sent-not-validated**.
Phase 2 turns the sidecar into a managed, supervised, authenticated process. The auth +
hardening surface is **already designed** in
[`docs/30-research/adr0027-phase2-managed-agent-design.md`](../../../docs/30-research/adr0027-phase2-managed-agent-design.md)
(threat model, endpoint inventory, §3 auth rule, §4 hardening list) — lift §1–§4 verbatim.

## Classifications

| Area                                          | Existing artifact                                      | Classification         | Justification                                                                                                                                                                                               |
| --------------------------------------------- | ------------------------------------------------------ | ---------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Loopback token generation + IPC               | `desktop-shell/src/main/token.ts`                      | **REUSE**              | 256-bit CSPRNG + `getLoopbackToken()` + IPC handler already correct. Phase 2 only adds passing it to the spawned sidecar as `PAPIA_SIDECAR_TOKEN` env.                                                      |
| Renderer token send (`Authorization: Bearer`) | `skrebe-web/src/lib/desktop/shell.ts`                  | **REUSE**              | Feature-detect + memoized token already implemented. Phase 2 needs the ASR fetch call sites to actually attach it (verify wiring) but the contract is settled.                                              |
| CORS allowlist + 127.0.0.1 bind               | `inference/src/http_server.py:60-75,154-159`           | **REUSE**              | 5-origin allowlist, `allow_credentials`, narrow `allow_headers`, loopback bind already in place.                                                                                                            |
| Shell quit-state flag                         | `desktop-shell/src/main/lifecycle.ts`                  | **ENHANCE**            | Extend the lifecycle module (or a sibling) to own sidecar spawn/supervise/shutdown alongside the existing `isQuitting()` flag.                                                                              |
| App ready/quit orchestration                  | `desktop-shell/src/main/index.ts`                      | **ENHANCE**            | Add `spawnSidecar()` after `app.whenReady()`; `shutdownSidecar()` in `will-quit`/`before-quit`.                                                                                                             |
| Sidecar HTTP server                           | `inference/src/http_server.py`                         | **ENHANCE**            | Add auth middleware (Origin+Host+token, §3), split `/api/health` open/authed (D1), harden `/api/transcribe` (§4 P0: single-flight 429, dual size cap, no `str(e)` leak), disable `reload=True` under shell. |
| Inference tests                               | `inference/tests/test_health.py`, `test_transcribe.py` | **ENHANCE**            | Add auth-middleware tests (missing-Origin→403, bad-Host→403, bad/no-token→401, valid→200), hardening tests (429 single-flight, size cap, generic 500).                                                      |
| Sidecar lifecycle manager                     | —                                                      | **CREATE**             | New `desktop-shell/src/main/sidecar.ts`: spawn `python-build-standalone` runtime, port-collision + adopt-if-healthy, SIGTERM→3s→SIGKILL, `/health` supervision loop + restart. No equivalent exists.        |
| Python runtime bundling                       | `desktop-shell/electron-builder.yml`                   | **ENHANCE/CREATE**     | Add `extraResources` for `python-build-standalone` + an `afterSign` notarization hook for embedded `.dylib`/`.so` (macOS).                                                                                  |
| Model-weights downloader                      | —                                                      | **CREATE** (scope TBD) | Download-on-first-use with checksum verification + resume. Candidate to defer/slice.                                                                                                                        |

## Integration points

- **Token handoff:** `token.getLoopbackToken()` → env var on `child_process.spawn` → FastAPI reads `PAPIA_SIDECAR_TOKEN` at boot (fail-closed if unset, D5).
- **Health contract:** shell supervisor polls open `GET /api/health` (contentless `200`, D1) — no token threading in the watchdog (§3.5 matrix).
- **Renderer ↔ sidecar:** unchanged HTTP-over-loopback; Phase 2 flips the server from accept-all to validate (Origin+Host+token).

## Forbidden (narrow-surface invariant — §2 of design doc)

No host path / command / URL / secret parameter may enter the sidecar request surface. Any
such capability lives in Electron main behind `contextBridge`, never the sidecar. Reviewer
test: _does this endpoint take input naming a host resource, or return something the renderer
couldn't already supply itself?_ If yes → it does not belong in the sidecar.
