# Wave 1 Context — Sidecar auth + hardening (Python)

**Spec:** 055-adr0027-managed-sidecar · **Architecture:** Option B (plan.md)
**Completed:** 2026-06-13 · **Wave:** 1 of 4

---

## Feature summary

Flip the FastAPI ASR sidecar (`packages/inference`) from Phase-1 _sent-not-validated_
to Phase-2 **enforced** auth (Origin + Host + token, fail-closed boot) and harden
`/api/transcribe` per the design groundwork §3–§4 P0. Independently shippable — no
shell dependency. Establishes the token boot-guard contract W2/W3 build on.

## Architecture overview (this wave)

- **`src/auth.py` (new)** — `@app.middleware("http")` enforcing §3 cheap→expensive:
  open-liveness exemption → boot guard → Origin (403) → Host (403) → token (401).
  Allowlists + token are module globals (tests monkeypatch `auth.PAPIA_SIDECAR_TOKEN`).
  Registered **before** CORS so CORS wraps it (CORS headers decorate 401/403 too).
- **`src/http_server.py`** — health split (open `{status:ok}` / authed `?detail=1`),
  single-flight `Semaphore(1)`→429, dual size cap (Content-Length + bounded read)→413,
  generic `transcription_failed` 500 (no `str(e)`), `reload=False` default.

## Tasks completed

| Task | Title                                                                          | Status    |
| ---- | ------------------------------------------------------------------------------ | --------- |
| T-01 | auth.py middleware (Origin+Host+token, fail-closed boot)                       | COMPLETED |
| T-02 | health endpoint split (open liveness / authed detail)                          | COMPLETED |
| T-03 | /api/transcribe hardening (single-flight, dual cap, generic 500, reload=False) | COMPLETED |
| T-04 | Python auth + hardening tests + conftest fixture                               | COMPLETED |

## Quality gates (fresh evidence)

- **pytest:** `45 passed in 5.96s` (`cd packages/inference && uv run pytest -q`)
- **ruff:** `All checks passed!` (`uv run ruff check src tests`)
- **mypy (src):** new files `auth.py` + `http_server.py` clean. 10 pre-existing
  errors remain in **untouched** `transcriber.py` / `server.py` (legacy, missing
  3rd-party stubs + `dict` type-params) — out of scope for spec 055.
- **No placeholders:** 0 TODO/FIXME/NotImplementedError in changed files.

## Acceptance-criteria evidence (file:line)

- Open liveness bypass: `auth.py:_is_open_liveness` + `http_server.py:health` (no-query → `{"status":"ok"}`).
- Origin allowlist / missing→403: `auth.py` Origin block; test `test_auth.py::TestOriginCheck`.
- Host exact-match (no suffix, CVE-2024-28224): `auth.py` Host block; `test_auth.py::TestHostCheck::test_evil_localhost_suffix_is_403`.
- Bearer parse + `hmac.compare_digest`→401: `auth.py` token block; `test_auth.py::TestTokenCheck`.
- Boot fail-closed (503): `auth.py` boot guard; `test_auth.py::TestBootGuard`.
- Origin/Host before token: order in `auth.py:_reject`; `test_origin_rejected_before_token_compare`.
- Health split: `http_server.py:health(detail)`; `test_health.py::TestAuthedDetail`.
- Single-flight 429: `http_server.py` `_TRANSCRIBE_SLOT.acquire(blocking=False)`; `test_transcribe.py::TestSingleFlight`.
- Dual size cap 413: Content-Length early reject + `_read_capped`; `TestUploadSizeCap` + `TestReadCapped`.
- Generic 500: `http_server.py` except block; `TestGeneric500` (asserts no path/version/`str(e)` leak).
- `reload=False`: `http_server.py:main` (opt-in via `PAPIA_SIDECAR_RELOAD=1`).

## Confessions

### T-01: auth.py middleware

- **Shortcuts**: Bearer scheme matched case-sensitively (`"Bearer"` exact). RFC 6750 says the scheme is case-insensitive, but the only legitimate client (the renderer) always sends `"Bearer"`. Acceptable for the closed client set; tighten if a non-JS client appears.
- **Assumptions**: Middleware ordering — adding auth _before_ CORS makes CORS outermost (Starlette inserts each `add_middleware`/`@middleware` at index 0). Verified by reasoning, **not** by an explicit "CORS header present on a 401" test (TestClient/Node-fetch don't enforce CORS, so a test wouldn't catch a regression here).
- **Uncertainties**: None material.
- **Deviations**: Boot guard returns **503** (plan said "503/refuse") — matches.

### T-02: health split

- **Shortcuts**: `health()` returns a plain `dict` rather than a `response_model` so the liveness body can be genuinely contentless (`{"status":"ok"}`); detail path still builds `HealthDetailResponse`.
- **Assumptions / Uncertainties / Deviations**: None.

### T-03: transcribe hardening

- **Shortcuts**: The early Content-Length check compares the **whole multipart body** length (audio + boundary overhead) against `MAX_UPLOAD_BYTES`, a slight over-estimate of the audio size. Fine for an early cheap reject (the placeholder cap is uncalibrated anyway); the bounded streaming read is the authoritative guard.
- **Assumptions**: `MAX_UPLOAD_BYTES` (~25 MB) is a **placeholder** — must be calibrated against the MFA-spike corpus (noted in code + spec Constraints).
- **Deviations**: `reload` is `False` by default with a `PAPIA_SIDECAR_RELOAD=1` dev opt-in (plan allowed "keep a dev override"). This satisfies T-03's `reload=False` AC while preserving dev hot-reload.

### T-04: tests + conftest

- **Shortcuts**: The streaming-cap 413 is verified by a **direct unit test** of `_read_capped` (FakeUpload), because TestClient always sends an honest `Content-Length` and can't simulate a lying/absent header at the HTTP layer. The HTTP-level 413 covers the Content-Length path. Both caps are covered, but at different layers rather than both end-to-end.
- **Assumptions**: `TestClient(app, base_url="http://localhost:8000")` makes httpx send `Host: localhost:8000` (an allowlisted host) — confirmed by the passing authed suite.
- **Deviations**: None.

## Git state

- **Branch:** `docs/adr0027-phase2-design` (implementation lands here per user choice)
- **Changed:** `src/auth.py` (new), `src/http_server.py`, `tests/test_auth.py` (new),
  `tests/test_health.py`, `tests/test_transcribe.py`, `tests/conftest.py` (+ tasks.md)
- **Diff:** 5 tracked files +332/−53, plus 2 new files (auth.py, test_auth.py)

## Next wave — Wave 2 (Shell lifecycle, Electron main)

T-05 state machine · T-06 probe · T-07 spawn · T-08 supervisor · T-09 shutdown ·
T-10 watchdog.py · T-11 main wiring · T-12 lifecycle tests. All SELECTED.
Depends on this wave's token boot-guard contract (dotted edge T-04 ⇢ T-07).

## Resume

```
/core:develop @arkhe/specs/055-adr0027-managed-sidecar/
```
