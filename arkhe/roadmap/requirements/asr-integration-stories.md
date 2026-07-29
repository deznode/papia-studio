# User Stories: Priority 1 — Close ASR Integration Gap

_Author: product-manager agent | Date: 2026-02-22_

---

## Context

The Papia ASR feature provides Cape Verdean Kriolu speech-to-text transcription via the `/papia` route in the Skrebe web app. All UI components (RecordButton, TranscriptPanel, BackendToggle, AudioVisualizer, RecordingTimer, ErrorState) are scaffolded and the FastAPI inference server accepts audio uploads. However, live end-to-end transcription has never been tested as a complete system. Individual pieces were built and verified in isolation.

This gap means the primary value proposition of Papia ASR — "Bu ta papia. Nu ta skrebe." — cannot be confirmed as working for the language preservation researcher or community translator who depends on it.

**Target persona: Language Researcher** — a Kriolu speaker or linguist who uses Papia ASR locally to transcribe spoken Kriolu, then brings that transcript into Skrebe for editing and publication.

---

## Stories

---

### P1-001: Live End-to-End Recording and Transcription

**Priority within group:** 1 (must complete first — gates all others)
**Complexity:** M

**As a** language researcher,
**I want to** open the Papia ASR page, record a short Kriolu utterance, and see the transcribed text appear on screen,
**So that** I can confirm the tool works before using it for real preservation work.

#### Acceptance Criteria

- [ ] Given the FastAPI inference server is running (`pnpm dev:inference` on port 8000) and the Next.js app is running (`pnpm dev:web` on port 3001), when I navigate to `http://localhost:3001/papia` in a browser, the page loads without console errors.
- [ ] Given the page is loaded with "Local" backend selected, when I click or press Space to start recording and speak a short phrase, the RecordButton transitions through `initial → starting → recording` states with corresponding visual feedback (mic icon → spinner → stop icon with pulse ring).
- [ ] Given I am in the `recording` state, when I click or press Space to stop, the RecordButton transitions to `processing` state ("Transcribing...") and an HTTP POST request is made to `http://localhost:8000/api/transcribe` with the recorded audio as `multipart/form-data`.
- [ ] Given the FastAPI server receives the audio, when Whisper completes transcription, the server returns a 200 JSON response containing `text`, `language`, and `duration` fields within 60 seconds for recordings up to 30 seconds long.
- [ ] Given a successful transcription response, when the UI receives it, the RecordButton transitions to `complete` state and the TranscriptPanel displays the transcribed text in the "TRASNKRISON" card.
- [ ] Given any failure in the above flow (server not running, network error, Whisper crash), the RecordButton transitions to `error` state and the ErrorState component displays the appropriate error variant.

#### Constraints

- **Dependencies:** FastAPI server (`packages/inference`) must be running. Model `mlx-community/whisper-large-v3-mlx` must be downloaded (Apple Silicon) or `large-v3` for faster-whisper (Linux/Windows). [NEEDS VALIDATION: confirm model is pre-downloaded on dev machine before first test run.]
- **Phase:** Priority 1 — must be validated before any other ASR work proceeds.

#### Notes

The CORS configuration in `http_server.py` allows `http://localhost:3001` and `http://127.0.0.1:3001`. If the browser resolves the app on a different origin (e.g., `0.0.0.0:3001`), CORS will block the request. This is a known risk surface for the live test. The health check in `useTranscribe.ts` fires before the transcription request — if the health check fails silently, the UI will show `server-unavailable` without attempting the upload.

---

### P1-002: Diagnose and Resolve Integration Bugs Found During Live Test

**Priority within group:** 2 (depends on P1-001 being executed)
**Complexity:** M

**As a** language researcher,
**I want to** have any blocking bugs between recording and transcription fixed,
**So that** I can actually use Papia ASR rather than hitting silent failures or broken states.

#### Acceptance Criteria

- [ ] Given P1-001 was executed and bugs were observed, each identified bug has a written description capturing: where in the request pipeline the failure occurred, what the actual vs. expected behavior was, and what the root cause is.
- [ ] Given a bug in the MediaRecorder → HTTP upload path (e.g., wrong MIME type sent, `audio` field name mismatch, empty blob), when the fix is applied, the transcription request reaches the FastAPI server with a valid audio payload.
- [ ] Given a bug in the FastAPI → Whisper path (e.g., temp file not created, wrong file extension mapping for `audio/webm;codecs=opus`, mlx-whisper import error on startup), when the fix is applied, `transcribe_bytes` returns a non-empty `text` field.
- [ ] Given a bug in the response → UI display path (e.g., JSON parse mismatch, TranscriptPanel not re-rendering on state change, `showError` not clearing before showing transcript), when the fix is applied, the transcript text appears in the panel.
- [ ] Given any CORS error blocking requests from `localhost:3001` to `localhost:8000`, when the fix is applied (either to the CORS origin list in `http_server.py` or the dev server origin), browser network tools show no CORS preflight failures.
- [ ] Given all bugs are resolved, when P1-001 is repeated from start to finish with no developer intervention, transcription succeeds without errors.

#### Constraints

- **Dependencies:** P1-001 must be run first to surface actual failures. No bugs can be assumed — this story exists to formalize the fix loop.
- **Phase:** Priority 1 — the project cannot ship ASR until this is confirmed green.

#### Notes

Known risk areas based on code inspection (not confirmed bugs — [NEEDS VALIDATION]):

1. `audio/webm;codecs=opus` is the preferred MIME type selected by `useAudioRecorder.getMimeType()`. The `FORMAT_EXTENSIONS` map in `transcriber.py` only maps `audio/webm` (no codec qualifier). If the content type arrives as `audio/webm;codecs=opus`, the suffix lookup returns `.wav` instead of `.webm`, which may cause Whisper to fail to decode a WebM-encoded file with a `.wav` extension.
2. The `useTranscribe` hook always calls `checkBackendHealth()` before uploading. If the health check takes close to the 3-second timeout, the total perceived latency before Whisper even starts could feel broken to users. [NEEDS VALIDATION: measure health check round-trip in practice.]
3. `BackendToggle` defaults to `'local'` in component state but reads from localStorage on mount via `useEffect`. On first render, `getBackendMode()` defaults to `'local'`, which is correct — but worth confirming the health check URL resolves to `http://localhost:8000/api/health` and not the cloud URL.
4. The cloud backend URL is `https://papia-asr.modal.run` — this endpoint does not exist yet. If a user accidentally selects "Cloud," they will get a `server-unavailable` error. The error message shown (`"start the server using your terminal"`) would be confusing. [NEEDS VALIDATION: confirm cloud error state gives appropriate messaging for an undeployed cloud endpoint.]

---

### P1-003: Inference Package Test Coverage — Health Endpoint

**Priority within group:** 3 (can be developed in parallel with P1-001/P1-002 but should be committed before P1-001 is marked done)
**Complexity:** S

**As a** language researcher (and as the development team),
**I want to** have automated tests that confirm the FastAPI inference server starts and reports healthy,
**So that** future changes to `http_server.py` or `transcriber.py` cannot silently break server startup without someone noticing.

#### Acceptance Criteria

- [ ] Given a test file exists at `packages/inference/tests/test_http_server.py`, when `pnpm test` or `pytest` is run from the repo root, the test file is discovered and executed.
- [ ] Given the FastAPI TestClient is used (no live server required), when `GET /api/health` is called, the response status is 200.
- [ ] Given the health response is parsed, the JSON contains `status == "ok"`, a non-empty `model` string, a non-empty `device` string matching either `"mps"`, `"cuda"`, or `"cpu"`, and a non-empty `version` string.
- [ ] Given the test suite runs in CI (or locally without Apple Silicon), the test passes without requiring `mlx-whisper` to be importable — it should mock or isolate the platform-detection import path if needed. [NEEDS VALIDATION: confirm whether `import mlx_whisper` at module level in `transcriber.py` causes an `ImportError` on non-Apple-Silicon machines, which would crash the test process before any test runs.]
- [ ] Given the tests pass, a `pytest.ini` or equivalent configuration exists in `packages/inference/` so pytest discovers `tests/` automatically.

#### Constraints

- **Dependencies:** None. Can be written against the existing `http_server.py` and `transcriber.py` without any production changes.
- **Phase:** Priority 1 — the inference package currently has zero test coverage. Even one passing test establishes the pattern for future coverage.

#### Notes

The recommended test framework is `pytest` with `httpx` (for `TestClient`) since FastAPI's testing utilities depend on it. `httpx` may need to be added to `packages/inference/pyproject.toml` as a dev dependency. The test should not call `mlx_whisper.transcribe` — only the health endpoint, which returns static data and does not invoke the transcriber.

---

### P1-004: Inference Package Test Coverage — Transcription with Fixture Audio

**Priority within group:** 4 (depends on P1-003 establishing the test scaffolding)
**Complexity:** M

**As a** language researcher (and as the development team),
**I want to** have an automated test that sends a real audio file to the transcription endpoint and receives a non-empty transcript,
**So that** any future regression in the Whisper integration path — file handling, temp file cleanup, MIME mapping, model invocation — is caught before it reaches production.

#### Acceptance Criteria

- [ ] Given a small WAV fixture file (1–3 seconds, containing speech) exists at `packages/inference/tests/fixtures/sample.wav`, when `POST /api/transcribe` is called with that file as `multipart/form-data`, the response status is 200.
- [ ] Given a successful 200 response, the JSON body contains a `text` field that is a non-empty string, a `language` field equal to `"pt"`, and a `duration` field that is either a positive float or `null`.
- [ ] Given the test sends `audio/webm` content type with a `.webm` fixture file, the endpoint returns 200 (verifying the MIME type → file extension mapping works for WebM, not just WAV).
- [ ] Given an empty byte payload is sent to `POST /api/transcribe`, the response status is 400 with `error == "empty_file"`.
- [ ] Given a non-audio content type (e.g., `text/plain`) is sent, the response status is 400 with `error == "invalid_format"`.
- [ ] Given `tmp_path.unlink(missing_ok=True)` runs in the `finally` block of `transcribe_bytes`, when the test completes, no temporary audio files remain in `/tmp` from the test run.
- [ ] Given all tests pass, `pnpm test` exits with code 0.

#### Constraints

- **Dependencies:** P1-003 must exist first (test scaffolding, `pytest.ini`, dev dependencies). A WAV fixture file must be created or sourced. [NEEDS VALIDATION: confirm an appropriate royalty-free or project-owned short Kriolu or Portuguese speech sample is available for use as a fixture. If not, a sine-wave audio file generated programmatically (e.g., via `scipy` or `numpy`) can be used to test the pipeline mechanics without requiring real speech.]
- **Phase:** Priority 1 — this is the "G4" test requirement called out in the brief. Without a transcription test, any breakage in the Whisper path will only be caught manually.

#### Notes

This test will invoke the actual Whisper model locally, which means it is slow (potentially 5–30 seconds on first run due to model loading) and requires the model weights to be downloaded. It should be tagged as an integration test (e.g., `@pytest.mark.integration`) so it can be excluded from fast unit test runs. The test should not mock `transcribe_bytes` — the entire point is to verify the real transcription pipeline works end-to-end within the Python layer.

[NEEDS VALIDATION: confirm whether faster-whisper's response shape includes a top-level `language` key, or only per-segment data. The current `transcribe_bytes` return dict hard-codes `"language": language` from the input argument — this is fine for the test assertion but means the test cannot verify Whisper's detected language matches the input.]

---

## Dependency Map

```
P1-001 (live test)
  └── P1-002 (bug fixes, if needed)

P1-003 (health test)
  └── P1-004 (transcription test)

P1-001 and P1-003 can be started in parallel.
P1-002 is blocked on P1-001 completing (bugs cannot be fixed until found).
P1-004 is blocked on P1-003 completing (test scaffolding must exist).
```

## Validation Checklist

The following assumptions are marked `[NEEDS VALIDATION]` in the stories above and must be confirmed before or during P1-001:

| #   | Assumption                                                              | Where to validate                                                     |
| --- | ----------------------------------------------------------------------- | --------------------------------------------------------------------- |
| 1   | Whisper model is pre-downloaded on the dev machine                      | Run `pnpm dev:inference`; check for model download on startup         |
| 2   | `audio/webm;codecs=opus` MIME type causes wrong file extension lookup   | Print `content_type` in `transcribe_bytes` during live test           |
| 3   | Health check latency is acceptable (<1s)                                | Browser DevTools → Network tab, timing for `/api/health`              |
| 4   | Cloud error state messaging is sensible when Modal endpoint is absent   | Switch to "Cloud" in BackendToggle, attempt a recording               |
| 5   | `import mlx_whisper` at module level crashes non-Apple-Silicon machines | Run `python -c "from src.http_server import app"` on Linux            |
| 6   | A suitable audio fixture exists for P1-004                              | Check `packages/inference/tests/fixtures/` or create programmatically |
| 7   | faster-whisper response shape matches expected `language` key           | Check faster-whisper docs or test on Linux/Windows                    |

---

## Out of Scope for This Group

- Cloud (Modal) backend deployment — that is a separate workstream.
- Transcript handoff from Papia ASR into the Skrebe editor — this is a future integration story.
- ALUPEC linting applied to ASR output — depends on the translation editor workflow being more mature.
- Mobile browser testing of MediaRecorder — follow-on quality work after local desktop flow is confirmed.
