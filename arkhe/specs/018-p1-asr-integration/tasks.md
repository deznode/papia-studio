# P1 — Close ASR Integration Gap: Tasks

**Spec:** 018-p1-asr-integration
**Total Tasks:** 6
**Estimated Effort:** ~6-8 hours

---

## Wave 1 (Bug Fixes — No Dependencies)

### T-01: Refactor transcriber.py imports with try/except guards

**Type**: bug
**Priority**: P0 (critical)
**Effort**: M (2-4h)
**Status**: COMPLETED
**Dependencies**: none
**Wave**: 1
**Files**: `packages/inference/src/transcriber.py`

#### Description

Refactor the platform-conditional imports in `transcriber.py` to use try/except ImportError with boolean flags. Currently, `import mlx_whisper` (line 8-9) and `from faster_whisper import WhisperModel` (line 33-35) are bare module-level statements that crash on platforms where the library isn't installed.

#### Acceptance Criteria

- [x] `import mlx_whisper` wrapped in try/except with `HAS_MLX_WHISPER = True/False`
- [x] `from faster_whisper import WhisperModel` wrapped in try/except with `HAS_FASTER_WHISPER = True/False`
- [x] `transcribe()` function raises `RuntimeError` with clear install instructions if no backend available
- [x] Health endpoint in `http_server.py` works without any model library installed
- [x] Existing Apple Silicon mlx-whisper path still works (verified by running server)

#### Technical Notes

Use the boolean flag pattern for mypy compatibility:

```python
try:
    import mlx_whisper
    HAS_MLX_WHISPER = True
except ImportError:
    HAS_MLX_WHISPER = False
```

The `transcribe()` function definition must be unconditional — use `if/elif` inside the function body to dispatch to the correct backend based on the boolean flags.

---

### T-02: Fix MIME type normalization in transcribe_bytes

**Type**: bug
**Priority**: P0 (critical)
**Effort**: S (1-2h)
**Status**: COMPLETED
**Dependencies**: none
**Wave**: 1
**Files**: `packages/inference/src/transcriber.py`

#### Description

`transcribe_bytes()` at line 103 does `FORMAT_EXTENSIONS.get(content_type, ".wav")`. When the browser sends `audio/webm;codecs=opus`, the codec qualifier causes a dict miss, falling back to `.wav`. This writes a WebM-encoded file with a `.wav` extension, causing Whisper decode failures.

#### Acceptance Criteria

- [x] `content_type` is normalized by stripping everything after `;` before the dict lookup
- [x] `audio/webm;codecs=opus` resolves to `.webm` extension
- [x] Default fallback extension changed from `.wav` to `.webm`
- [x] All existing MIME mappings (WAV, MP3, OGG, FLAC, M4A) continue to work

#### Technical Notes

One-line fix: `base_type = content_type.split(";")[0].strip()` then use `base_type` in the lookup. Change default from `.wav` to `.webm` since modern browsers predominantly send WebM.

---

### T-03: Restructure pyproject.toml dependencies and add pytest config

**Type**: task
**Priority**: P1 (high)
**Effort**: S (1-2h)
**Status**: COMPLETED
**Dependencies**: none
**Wave**: 1
**Files**: `packages/inference/pyproject.toml`

#### Description

Move `mlx-whisper` from required dependencies to optional (it only works on Apple Silicon). Add `httpx` for test infrastructure. Add `[tool.pytest.ini_options]` section for modern pytest configuration.

#### Acceptance Criteria

- [x] `mlx-whisper` moved to `[project.optional-dependencies]` under an `apple` group
- [x] `httpx>=0.27` added to `[dependency-groups]` dev section
- [x] `[tool.pytest.ini_options]` added with `testpaths = ["tests"]` and slow marker
- [x] `uv sync` succeeds from repo root after changes
- [x] Existing `fallback` optional group for `faster-whisper` preserved

#### Technical Notes

Follow the existing pattern in pyproject.toml where `faster-whisper` is already under `[project.optional-dependencies]`. The root `pyproject.toml` already has `pytest>=8.0` in the workspace dev group, so no need to duplicate it in the inference package.

---

## Wave 2 (Test Infrastructure — Depends on Wave 1)

### T-04: Create health endpoint tests (FR-003)

**Type**: test
**Priority**: P1 (high)
**Effort**: S (1-2h)
**Status**: COMPLETED
**Dependencies**: [T-01, T-03]
**Wave**: 2
**Files**: `packages/inference/tests/__init__.py`, `packages/inference/tests/conftest.py`, `packages/inference/tests/test_health.py`

#### Description

Create the test directory structure and write pytest tests for the `GET /api/health` endpoint using FastAPI's TestClient. These tests require no model weights and no mocking — the health endpoint returns static metadata.

#### Acceptance Criteria

- [x] `tests/__init__.py` exists (empty)
- [x] `tests/conftest.py` with TestClient fixture
- [x] `tests/test_health.py` with tests for: HTTP 200 status, `status == "ok"`, non-empty `model`, non-empty `device`, `version` present
- [x] Tests pass via `cd packages/inference && uv run pytest`
- [x] Tests pass without GPU, model weights, or Apple Silicon

#### Technical Notes

```python
# conftest.py
import pytest
from fastapi.testclient import TestClient
from src.http_server import app

@pytest.fixture
def client():
    return TestClient(app)
```

Follow the class-based grouping pattern from `packages/data-pipeline/tests/test_extract_dictionary.py`.

---

### T-05: Create transcription endpoint tests (FR-004)

**Type**: test
**Priority**: P1 (high)
**Effort**: M (2-4h)
**Status**: COMPLETED
**Dependencies**: [T-01, T-02, T-03]
**Wave**: 2
**Files**: `packages/inference/tests/test_transcribe.py`

#### Description

Write pytest tests for `POST /api/transcribe` using mocked `transcribe_bytes`. Tests exercise the full FastAPI validation layer (content-type checks, empty file checks, Pydantic serialization) without loading any Whisper model.

#### Acceptance Criteria

- [x] Valid WAV upload → 200 with `text`, `language`, `duration` fields
- [x] Valid WebM upload (including `audio/webm;codecs=opus` content type) → 200
- [x] Empty audio → 400 with `error == "empty_file"`
- [x] Non-audio content type (`text/plain`) → 400 with `error == "invalid_format"`
- [x] All tests use `unittest.mock.patch("src.http_server.transcribe_bytes")`
- [x] Tests run without GPU or model weights

#### Technical Notes

Mock target is `src.http_server.transcribe_bytes` (the imported reference, not the source module). Mock return value: `{"text": "bon dia", "language": "pt", "duration": 1.5}`. Use `io.BytesIO` for file uploads in TestClient.

---

### T-06: Wire pytest into monorepo test script

**Type**: task
**Priority**: P2 (medium)
**Effort**: S (1-2h)
**Status**: COMPLETED
**Dependencies**: [T-04]
**Wave**: 2
**Files**: `package.json` (root)

#### Description

Add `test:inference` script to root `package.json` so inference tests are discoverable via the monorepo's script convention.

#### Acceptance Criteria

- [x] `"test:inference": "cd packages/inference && uv run pytest"` added to root `package.json` scripts
- [x] `pnpm test:inference` runs and passes from repo root
- [x] Existing `pnpm test`, `pnpm test:core`, `pnpm test:web` scripts unaffected

#### Technical Notes

Mirrors the existing `dev:inference` pattern at `package.json:11`. The main `pnpm test` (`pnpm -r test`) won't reach inference (no package.json in that dir), so the named script is the pragmatic path.

---

## Dependency Diagram

```mermaid
graph TD
    subgraph Wave1[Wave 1 - Bug Fixes]
        T-01[T-01: Import guards]
        T-02[T-02: MIME normalization]
        T-03[T-03: pyproject.toml restructure]
    end

    subgraph Wave2[Wave 2 - Tests]
        T-04[T-04: Health endpoint tests]
        T-05[T-05: Transcribe endpoint tests]
        T-06[T-06: Root test script]
    end

    T-01 --> T-04
    T-01 --> T-05
    T-02 --> T-05
    T-03 --> T-04
    T-03 --> T-05
    T-04 --> T-06
```

**Legend:**

- Tasks in same subgraph can run in parallel
- Arrows show blocking dependencies
- Critical path: T-01 → T-05 (import guards must land before transcribe tests can import the app)

---

## Summary

| Wave      | Tasks            | Effort     | Dependencies |
| --------- | ---------------- | ---------- | ------------ |
| 1         | T-01, T-02, T-03 | M, S, S    | none         |
| 2         | T-04, T-05, T-06 | S, M, S    | Wave 1       |
| **Total** | 6                | ~6-8 hours |              |
