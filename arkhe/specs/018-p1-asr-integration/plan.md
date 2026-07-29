# P1 — Close ASR Integration Gap: Implementation Plan

**Spec:** 018-p1-asr-integration
**Created:** 2026-03-02
**Architecture:** Pragmatic fix-first, test-second (research-validated)

---

## Overview

Fix two confirmed bugs in the inference backend (MIME type mismatch, unguarded imports), establish pytest infrastructure, then validate the full pipeline live. All changes are in `packages/inference/` plus one root script — zero frontend changes needed.

Approach validated against FastAPI testing best practices, Python optional-import patterns, and modern pytest configuration standards.

---

## Technical Architecture

### Change Map

```
packages/inference/
├── src/
│   ├── transcriber.py        ← FR-001: MIME normalization (line 103)
│   │                         ← FR-002: Import guards with boolean flags
│   └── http_server.py        ← FR-002: No change needed (imports transcribe_bytes, not model libs)
├── tests/                    ← CREATE (FR-003, FR-004)
│   ├── __init__.py
│   ├── conftest.py           ← TestClient fixture
│   ├── test_health.py        ← FR-003: Health endpoint tests
│   └── test_transcribe.py    ← FR-004: Transcription tests (mocked)
└── pyproject.toml            ← Restructure deps + add pytest config

package.json (root)           ← Add test:inference script
```

### Key Design Decisions

**1. Import guard: try/except + boolean flag pattern (research-validated)**

The canonical Python pattern for optional deps. Both `mlx_whisper` and `faster_whisper` get try/except blocks with `HAS_MLX_WHISPER` / `HAS_FASTER_WHISPER` boolean flags. The `transcribe()` function raises `RuntimeError("No ASR backend available. Install mlx-whisper (Apple Silicon) or faster-whisper.")` if neither loaded. This means the health endpoint works on any platform and transcription gives a clear error instead of an unhandled `ImportError`.

```python
# Pattern:
try:
    import mlx_whisper
    HAS_MLX_WHISPER = True
except ImportError:
    HAS_MLX_WHISPER = False
```

**2. Dependency restructure in pyproject.toml**

Move `mlx-whisper` from required deps to `[project.optional-dependencies]` (like `faster-whisper` already is). This prevents `uv sync` failures on non-Apple-Silicon. Add `httpx` to a `dev` dependency group for tests.

```toml
[project.optional-dependencies]
apple = ["mlx-whisper>=0.4"]
fallback = ["faster-whisper>=1.0"]

[dependency-groups]
dev = ["httpx>=0.27", "pytest-asyncio>=0.23"]
```

**3. MIME normalization: strip codec qualifier before lookup**

One line: `content_type.split(";")[0].strip()` before the dict lookup. Default fallback changes from `.wav` to `.webm`. This handles `audio/webm;codecs=opus` and any future codec-qualified MIME types.

**4. Test isolation: mock `transcribe_bytes` in http_server module (best practice)**

Tests mock the imported reference in `http_server` (not the function in `transcriber.py`). This runs the full FastAPI validation layer (content-type checks, empty file checks, Pydantic serialization) without loading any model. Health endpoint tests need no mocking at all.

**5. pytest config in pyproject.toml (modern standard)**

```toml
[tool.pytest.ini_options]
testpaths = ["tests"]
markers = ["slow: marks tests requiring model weights (deselect with '-m not slow')"]
```

**6. Root `test:inference` script**

Add `"test:inference": "cd packages/inference && uv run pytest"` to root `package.json`. Mirrors the existing `dev:inference` pattern.

### Key Files

| File                                          | Purpose                      | Changes                             |
| --------------------------------------------- | ---------------------------- | ----------------------------------- |
| `packages/inference/src/transcriber.py`       | Platform-aware transcription | FR-001 (MIME) + FR-002 (imports)    |
| `packages/inference/pyproject.toml`           | Python config                | Restructure deps, add pytest config |
| `packages/inference/tests/__init__.py`        | Test package                 | CREATE                              |
| `packages/inference/tests/conftest.py`        | TestClient fixture           | CREATE                              |
| `packages/inference/tests/test_health.py`     | Health tests                 | CREATE (FR-003)                     |
| `packages/inference/tests/test_transcribe.py` | Transcribe tests             | CREATE (FR-004)                     |
| `package.json` (root)                         | Monorepo scripts             | Add test:inference                  |

---

## Implementation Waves

### Wave 1: Bug Fixes (FR-001 + FR-002)

1. Refactor `transcriber.py` imports to try/except with boolean flags
2. Add `RuntimeError` fallback in `transcribe()` if no backend loaded
3. Fix MIME normalization in `transcribe_bytes()`: strip codec qualifier, change default to `.webm`
4. Restructure `pyproject.toml`: move `mlx-whisper` to optional, add dev deps, add pytest config

### Wave 2: Test Infrastructure (FR-003 + FR-004)

1. Create `tests/` directory with `__init__.py` and `conftest.py`
2. Write `test_health.py` — health endpoint via TestClient (no mocking needed)
3. Write `test_transcribe.py` — transcription endpoint with mocked `transcribe_bytes`
4. Add `test:inference` to root `package.json`
5. Run tests to verify green

### Wave 3: Live E2E Validation (FR-005)

1. Start inference server + web app
2. Execute manual test protocol from P1-001
3. Document any additional bugs found (P1-002 scope)

---

## Dependencies & Risks

### Dependencies

- `httpx>=0.27` — for FastAPI TestClient (add to dev deps)
- `pytest>=8.0` — already in root uv workspace dev group
- Whisper model pre-downloaded for FR-005 live test

### Risks

| Risk                                           | Mitigation                                                     |
| ---------------------------------------------- | -------------------------------------------------------------- |
| Import refactor breaks Apple Silicon path      | Verify `HAS_MLX_WHISPER` is True on dev machine after refactor |
| `uv sync` caching issues after dep restructure | Run `uv sync --refresh` after pyproject.toml changes           |
| Live test reveals bugs beyond MIME/import      | P1-002 scope: fix iteratively, document each                   |

---

## Decision Rationale

**Selected Approach:** Pragmatic fix-first, test-second

**Research Sources:**

- FastAPI testing: TestClient + pytest is the canonical stack (FastAPI docs, multiple 2025-2026 guides)
- Import guards: try/except ImportError with boolean flag is the Python community standard (PEP 8, StackOverflow consensus, Adam Johnson's blog)
- pytest config: `[tool.pytest.ini_options]` in pyproject.toml is the modern approach (Scientific Python Dev Guide, pytest docs)

**Key Factors:**

- Bug fixes first enables tests to import the app cleanly (import guards must land before TestClient can import `http_server`)
- Mock-based tests run fast (<1s) without model weights — suitable for CI
- Boolean flag pattern is mypy-compatible and widely understood
