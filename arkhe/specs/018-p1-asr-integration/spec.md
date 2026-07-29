# P1 — Close ASR Integration Gap

**ID:** 018-p1-asr-integration
**Created:** 2026-03-02
**Status:** Complete
**Source:** `arkhe/roadmap/requirements/asr-integration-stories.md`

---

## Overview

Fix known integration bugs in the Papia ASR recording-to-transcript pipeline and establish pytest coverage for the inference package, enabling a successful live end-to-end validation.

---

## Requirements

### FR-001: Fix MIME Type Normalization in Transcriber

**Description:** `transcribe_bytes()` must correctly map browser-sent MIME types (including codec qualifiers like `audio/webm;codecs=opus`) to file extensions for temp files.
**Acceptance Criteria:**

- [x] `content_type` is normalized by stripping everything after `;` before extension lookup
- [x] `audio/webm;codecs=opus` resolves to `.webm` extension (not `.wav`)
- [x] Default fallback extension is `.webm` (not `.wav`) since browsers default to WebM
- [x] All existing MIME mappings continue to work (WAV, MP3, OGG, FLAC, M4A)

### FR-002: Guard Platform-Conditional Imports

**Description:** The inference package must import cleanly on any platform, even when `mlx-whisper` or `faster-whisper` are not installed.
**Acceptance Criteria:**

- [x] `import mlx_whisper` is wrapped in try/except ImportError
- [x] `from faster_whisper import WhisperModel` is wrapped in try/except ImportError
- [x] Server starts and health endpoint responds on any platform (even without model libraries)
- [x] Transcription endpoint returns a clear error if no backend is available (not an unhandled ImportError)

### FR-003: Health Endpoint pytest

**Description:** Automated tests for `GET /api/health` confirming the FastAPI server starts and returns the correct response shape.
**Acceptance Criteria:**

- [x] Test file at `packages/inference/tests/test_health.py`
- [x] Tests use `fastapi.testclient.TestClient` (no live server required)
- [x] Asserts: HTTP 200, `status == "ok"`, non-empty `model`, non-empty `device`, `version` present
- [x] Tests pass without GPU, model weights, or Apple Silicon
- [x] pytest configuration exists in `packages/inference/pyproject.toml`
- [x] `pnpm test` at root includes inference tests

### FR-004: Transcription Endpoint pytest with Mocked Backend

**Description:** Automated tests for `POST /api/transcribe` using mocked transcription to verify HTTP contract, validation, and error handling.
**Acceptance Criteria:**

- [x] Test file at `packages/inference/tests/test_transcribe.py`
- [x] Mocks `transcribe_bytes` to avoid model dependency
- [x] Tests valid WAV upload → 200 response with `text`, `language`, `duration`
- [x] Tests valid WebM upload (including `audio/webm;codecs=opus`) → 200
- [x] Tests empty audio → 400 with `error == "empty_file"`
- [x] Tests non-audio content type → 400 with `error == "invalid_format"`
- [x] Tests run without GPU or model weights

### FR-005: Live End-to-End Validation

**Description:** Manual verification that the full recording-to-transcript flow works in a real browser after bug fixes are applied.
**Acceptance Criteria:**

- [x] Navigate to `localhost:3001/papia` with inference server running
- [x] Record audio → RecordButton transitions through all states correctly
- [x] Transcript appears in TranscriptPanel after processing
- [x] No console errors or CORS failures
- [x] Error states display correctly when server is unavailable

---

## Constraints

### Performance

- Health check response: <100ms on localhost
- Transcription: <60s for recordings up to 30s (depends on model/hardware)

### Compatibility

- Bug fixes must not break the existing Apple Silicon mlx-whisper path
- Tests must run on macOS (Apple Silicon) and Linux (CI)
- No changes to the frontend TypeScript code required (bugs are backend-only)

### Dependencies

- `httpx` needed for FastAPI TestClient (add to dev deps)
- Whisper model must be pre-downloaded for FR-005 live test
- `pytest>=8.0` already available in root uv workspace
