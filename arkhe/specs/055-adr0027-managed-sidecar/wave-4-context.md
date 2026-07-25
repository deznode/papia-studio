# Wave 4 Context — End-to-end verification + docs + finalize

**Spec:** 055-adr0027-managed-sidecar · **Architecture:** Option B (plan.md)
**Completed:** 2026-06-13 · **Wave:** 4 of 4 · **Spec status → Complete**

---

## Feature summary

Closed out spec 055: live end-to-end verification of the auth boundary, docs
(CLAUDE.md, ADR-0027 OQ4/OQ5 + Phase-2 resolution note, design-doc → Adopted),
spec → Complete, and the CHANGELOG entry.

## Tasks completed

| Task | Title                                                                 | Status    |
| ---- | --------------------------------------------------------------------- | --------- |
| T-18 | End-to-end verification (auth boundary live; lifecycle → manual gate) | COMPLETED |
| T-19 | Docs — CLAUDE.md, ADR-0027 OQ4/OQ5, design-doc status                 | COMPLETED |
| T-20 | Finalize — spec status, CHANGELOG, final wave context                 | COMPLETED |

## T-18 — End-to-end verification (fresh evidence)

Ran a **live `uv run python -m src.http_server`** (not TestClient) and exercised the
auth boundary with `curl`:

| Case                                                               | Expected                       | Actual                            |
| ------------------------------------------------------------------ | ------------------------------ | --------------------------------- |
| `GET /api/health` (no headers)                                     | 200 `{"status":"ok"}`          | ✅ 200 `{"status":"ok"}`          |
| `GET /api/health?detail=1` (no Origin/token)                       | 403                            | ✅ 403 `{"error":"forbidden"}`    |
| `?detail=1` + valid Origin, no token                               | 401                            | ✅ 401 `{"error":"unauthorized"}` |
| `?detail=1` + valid Origin + token                                 | 200 + `{model,device,version}` | ✅ 200 with detail                |
| `POST /api/transcribe` no token (browser-tab sim)                  | 401                            | ✅ 401                            |
| `POST /api/transcribe` Host `evil.localhost:8000` (CVE-2024-28224) | 403                            | ✅ 403                            |
| Boot guard: server started **without** a token, authed POST        | 503 fail-closed                | ✅ 503 `{"error":"unavailable"}`  |
| `reload=False` (default)                                           | single Python process          | ✅ confirmed                      |
| After kill                                                         | no lingering sidecar           | ✅ 0 lingering                    |

This is the FR-005 (auth enforcement) + FR-006 P0 + FR-007 (in-shell-vs-browser-tab)
boundary, proven against a real server.

**Deferred to a manual gate (requires a windowed Electron build, not runnable
headless in this session):** the shell-driven E2E from spec tasks.md T-18 —
zombie-free quit via the GUI tray/window-close SIGTERM path, adopt-if-healthy of a
pre-running `pnpm dev:inference`, and supervisor restart of a killed spawned
sidecar. The lifecycle **logic** is unit-covered (desktop-shell vitest, 32 tests:
state/probe/supervisor/shutdown). Run `pnpm -C packages/desktop-shell dist`, launch
the app, and walk those four scenarios before a packaged release.

## T-19 — Docs

- **CLAUDE.md**: `packages/desktop-shell` §1b rewritten — managed sidecar module
  map (`sidecar/`), spawn/supervise/shutdown/watchdog, the enforced-auth contract,
  the status preload surface, macOS/system-Python scope, and the vitest command.
- **ADR-0027 Open Questions**: OQ4 (origin hardening) marked **resolved** (strict
  Origin + Host); OQ5 **half-resolved** (shell-lifetime token settled; rotation
  deferred by decision); added a "**Resolved in Phase 2, slice 1 (spec 055)**"
  paragraph scoping what shipped vs. the still-deferred 2b/Phase-3 items.
- **Design doc** (`docs/30-research/adr0027-phase2-managed-agent-design.md`):
  status `Draft → Adopted`; banner updated to "implemented in spec 055".

## T-20 — Finalize

- **spec.md** status `In Progress → Complete` (+ Completed date).
- **CHANGELOG `[Unreleased]`**: desktop-shell Phase-2 "managed sidecar" Added entry
  (no-terminal-step headline, adopt/supervise/shutdown/watchdog, status banner) +
  inference "Sidecar auth is now enforced" Changed entry (Origin+Host+token,
  fail-closed boot, health split, §4 P0 hardening, CVE-2024-28224).

## Full quality gates (fresh evidence — RULE ZERO)

- **inference:** `50 passed` · `ruff … All checks passed!`
- **desktop-shell:** `Test Files 4 passed (4) · Tests 32 passed (32)` · `tsc --noEmit` exit 0 · `eslint src` clean
- **skrebe-web:** `Test Files 141 passed (141) · Tests 1554 passed (1554)` · `tsc --noEmit` exit 0 · `eslint .` clean
- **No placeholder code** in any spec-055 source file.
- All 20 tasks `Status: COMPLETED` in tasks.md.

## Out-of-scope / follow-ups (tracked)

Bundled `python-build-standalone` runtime + notarization · model-weights downloader ·
Windows Job Objects + cross-platform · token rotation (OQ5 scheduling half) ·
auto-update (OQ3) · §4 P1/P2 robustness (duration-bomb guard, magic-byte gating,
per-request timeout). → follow-up spec 2b / Phase 3.

## Git state

- **Branch:** `docs/adr0027-phase2-design`
- **Modified:** `CLAUDE.md`, `CHANGELOG.md`,
  `docs/adr/0027-desktop-shell-managed-localhost-agent.md`,
  `docs/30-research/adr0027-phase2-managed-agent-design.md`, spec.md, tasks.md

## Resume / next steps

Spec 055 is **Complete** on `docs/adr0027-phase2-design`. Suggested next:
`/git:create-pr` to open the PR (the branch carries the design groundwork +
all four waves). Run the manual Electron E2E (T-18 deferred items) before a
packaged release.
