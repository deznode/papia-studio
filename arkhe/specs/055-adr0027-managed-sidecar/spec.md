# ADR-0027 Phase 2 — Managed Sidecar Specification

**Spec ID:** 055-adr0027-managed-sidecar
**Status:** Complete
**Created:** 2026-06-12
**Completed:** 2026-06-13
**Source:** [ADR-0027](../../../docs/adr/0027-desktop-shell-managed-localhost-agent.md) §3, Phase 2 row
**Design groundwork (lift verbatim):** [`docs/30-research/adr0027-phase2-managed-agent-design.md`](../../../docs/30-research/adr0027-phase2-managed-agent-design.md) §1–§4

---

## Summary

Turn the FastAPI ASR sidecar (`packages/inference`) into a process the desktop shell
(`packages/desktop-shell`, ADR-0027 Phase 1) **spawns, supervises, and authenticates** —
flipping the Phase-1 loopback token from _sent-not-validated_ to **enforced**, and hardening
the sidecar's request surface per the Phase-2 design groundwork. This removes the manual
"run the server in a terminal" step (the ADR's headline ergonomic win) and ships the entire
designed security boundary.

---

## Scope (locked at Phase 0)

**In scope** — _Lifecycle + auth, macOS, system Python:_

- Shell spawns / supervises / shuts down the sidecar.
- Server-side auth enforcement (Origin + Host + token, §3) + §4 **P0** hardening.
- Token handoff end-to-end; token lives for the **shell-process lifetime**, re-injected on restart.
- Sidecar launched against the **dev/system Python** (`uv run`) on **macOS (Apple Silicon)**.

**Out of scope** — deferred to a follow-up (2b) / Phase 3:

- `python-build-standalone` bundling in `extraResources` + macOS notarization of embedded `.dylib`/`.so`.
- Model-weights download-on-first-use (checksum / resume).
- Windows Job Objects + cross-platform.
- Token rotation on idle / sleep / restart (ADR OQ5 scheduling half — **deferred by decision**).
- Auto-update channel.

---

## Functional Requirements

### FR-001: Shell spawns the sidecar on launch

**Description:** After `app.whenReady()`, the main process spawns the FastAPI sidecar as a
supervised child process bound to `127.0.0.1:8000`, launched via `uv run` against the system
Python (dev scope; bundled runtime deferred).
**Acceptance Criteria:**

- [ ] On launch (when no healthy sidecar is already running — see FR-002), a child process is spawned and reaches `GET /api/health → 200` within a bounded startup window.
- [ ] The per-launch loopback token (`token.getLoopbackToken()`) is injected as the `PAPIA_SIDECAR_TOKEN` env var on spawn — never as an argv, never logged, never written to disk.
- [ ] Sidecar `stdout`/`stderr` are piped to the shell's logger (token-redacted); a spawn failure (missing `uv`, missing deps) surfaces a diagnosable error, not a silent hang.
- [ ] `uv`/Python is resolved through the `fix-path`-corrected PATH so a Finder/Dock launch works.

### FR-002: Port-collision — adopt-if-healthy

**Description:** Before spawning, probe the target port; reuse an already-healthy sidecar
rather than starting a duplicate.
**Acceptance Criteria:**

- [ ] If `GET /api/health` on the port returns the contentless `200 {"status":"ok"}`, the shell **adopts** it (does not spawn a second process) and does not own its lifecycle (will not SIGTERM it on quit — FR-003).
- [ ] An adopted sidecar started **outside** the shell has no injected token; the shell detects this (an authed probe `GET /api/health?detail=1` with the token returns `401`) and surfaces an "unmanaged sidecar — auth unavailable" state to the renderer rather than failing opaquely.
- [ ] If the port is occupied by a **non-Papia** listener (health probe fails / wrong shape), the shell does not spawn over it and surfaces a clear "port in use" error.

### FR-003: Graceful shutdown (SIGTERM → 3s grace → SIGKILL)

**Description:** On genuine quit, the shell terminates only the sidecar **it spawned**, escalating from a polite signal to a hard kill.
**Acceptance Criteria:**

- [ ] On `before-quit`/`will-quit` (gated by `isQuitting()`), a spawned sidecar receives `SIGTERM`; if still alive after a 3s grace it receives `SIGKILL`.
- [ ] An **adopted** (FR-002) sidecar is never signalled by the shell.
- [ ] **Orphan prevention (POSIX):** the spawned sidecar self-terminates if its parent (the shell) dies — a parent-PID watchdog inside the sidecar process. (Windows Job Objects deferred.)
- [ ] No zombie Python process remains after a normal quit, a tray-Quit, or a shell crash.

### FR-004: Health supervision loop + restart

**Description:** The shell polls sidecar liveness and restarts a spawned sidecar that goes unhealthy.
**Acceptance Criteria:**

- [ ] The supervisor polls the **open, contentless** `GET /api/health` on an interval (no token threaded through the watchdog — §3.5 matrix).
- [ ] After N consecutive failed polls, a **spawned** sidecar is restarted with bounded retries + backoff; restart re-injects the **same** token (FR-007).
- [ ] After the retry budget is exhausted, the shell surfaces a persistent "sidecar unavailable" state to the renderer rather than looping forever.
- [ ] Adopted sidecars are monitored but not restarted (the shell does not own them).

### FR-005: Sidecar auth enforcement (server-side, §3 verbatim)

**Description:** Implement the §3 auth rule on every authed endpoint, checks ordered cheap→expensive.
**Acceptance Criteria:**

- [ ] **Origin:** request must carry a valid `Origin` **and** token; missing or `null` Origin → **403** (closed; explicitly inverts the `!origin → allow` footgun). Allowlist = exact-match against the 5 CORS origins.
- [ ] **Host:** validated independently, **exact-match** against `{"127.0.0.1:8000","localhost:8000"}` — never suffix-match (CVE-2024-28224).
- [ ] **Token:** `Authorization: Bearer <tok>` parsed (malformed/missing scheme rejected pre-compare), compared with `hmac.compare_digest` against `PAPIA_SIDECAR_TOKEN`. Bad/no token → **401** generic body.
- [ ] **Fail closed at boot:** if `PAPIA_SIDECAR_TOKEN` is unset, the server refuses to serve authed endpoints. (Phase 1 sent-not-validated; Phase 2 flips this on.)
- [ ] **Health split (D1):** `GET /api/health` liveness stays open + contentless; `{model,device,version}` detail moves behind Origin+Host+token (`?detail=1` or `/ready`).
- [ ] Order: Origin/Host (403) rejected **before** the constant-time token compare.

### FR-006: `/api/transcribe` hardening (§4 P0 — ship with Phase 2)

**Description:** Reduce the only real blast radius of transcribe (resource exhaustion + info-disclosure).
**Acceptance Criteria:**

- [ ] **Single-flight (D2):** a `threading.Semaphore(1)` guards the Whisper call; when held, return **HTTP 429 immediately** (never block).
- [ ] **Dual upload-size cap:** reject early on declared `Content-Length` > limit **and** bound bytes during a streaming read (abort at cap) so a lying/absent `Content-Length` can't bypass it. (`await audio.read()` is unbounded today.)
- [ ] **No `str(e)` leak:** the 500 body returns a generic `transcription_failed`; the real exception is logged server-side only.
- [ ] **No dev reload under management:** the managed launch runs `uvicorn` with `reload=False`.

### FR-007: Token handoff end-to-end

**Description:** The Phase-1 token plumbing is closed into a working loop.
**Acceptance Criteria:**

- [ ] Spawn (FR-001) and restart (FR-004) both inject the **same** per-launch token (shell-process lifetime, per Phase-0 decision).
- [ ] The renderer (`skrebe-web`) attaches `Authorization: Bearer <token>` on its ASR sidecar fetch call(s); verified end-to-end that a real `POST /api/transcribe` from inside the shell succeeds and the same call from a plain browser tab (no token) is rejected `401`.
- [ ] The token never appears in argv, logs, the page DOM, or disk.

---

## Constraints

- **Platform:** macOS (Apple Silicon) only, matching Phase 1's locked scope.
- **Runtime:** system Python via `uv run`; no bundled `python-build-standalone` in this spec.
- **Transport:** HTTP/REST over `127.0.0.1` only — ZeroMQ (ADR-0003) is **not** revived.
- **CORS ↔ Origin check are complementary, not redundant** (§3.5 note): keep the 5-origin CORS allowlist; add the server-side Origin/Host check on top.
- **Numeric thresholds are placeholders:** the ~25 MB size cap (and any duration bound, if pulled forward) must be calibrated against real Kriolu narration clip lengths (the MFA-spike corpus in `packages/asr-data-pipeline`). Structure is settled; exact numbers are not.
- **No hard wall-clock budgets in unit tests** (per CLAUDE.md); supervision-loop tests gate timing on `process.env.CI` or use ≥500 ms `waitFor`.
- **Python style:** Ruff E/F/I/UP/B/SIM, line length 100, strict mypy, Python 3.11+.

## Assumptions

- The renderer feature-detect + memoized-token contract (`skrebe-web/src/lib/desktop/shell.ts`) and the CORS allowlist (`http_server.py`) are correct as shipped in Phase 1 — Phase 2 builds on them, not over them.
- §4 **P1** (decoded-duration bomb guard, magic-byte content gating) and **P2** (per-request timeout, per-connection cooldown) are **robustness follow-ups**, not gating for this spec — but the size cap + single-flight + generic-500 (P0) are mandatory. P1/P2 may be pulled in opportunistically if cheap.
- "Adopt-if-healthy" collisions in dev are overwhelmingly the user's own `pnpm dev:inference`; the unmanaged-auth banner (FR-002) is the pragmatic handling, not a full take-over of a foreign process.

## Out of Scope (explicit)

Bundled Python runtime + notarization · model-weights downloader · Windows Job Objects / cross-platform · token rotation · auto-update. These are tracked for a follow-up spec (2b) / Phase 3.
