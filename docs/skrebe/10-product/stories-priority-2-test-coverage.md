# User Stories: Priority 2 — Strengthen Test Coverage
_Author: product-manager agent | Date: 2026-02-22_

## Context

Skrebe is production-deployed and actively used for English → Kriolu translation workflows. The core
editing loop is complete: translate, lint with ALUPEC rules, review highlighted annotations, accept
or reject suggestions. Test coverage, however, does not yet reflect this maturity.

**Current test state (as of 2026-02-22):**
- `packages/text-core`: 8 test files (Vitest) — well covered
- `packages/skrebe-web`: 4 unit test files + 1 E2E suite (Phase 0 bundle CRUD only)
- `packages/inference`: zero tests
- No LLM regression harness

The stories below cover three areas where gaps create the greatest risk:
1. E2E coverage for Phase 1-2 features (translate flow, ALUPEC highlighting, suggestion accept/reject)
2. LLM regression detection (golden source→target pairs)
3. Inference server pytest coverage (health endpoint, transcribe_bytes with mock audio)

---

## Personas

| Persona | Description | Key Needs |
|---------|-------------|-----------|
| Translator | A Cape Verdean language practitioner translating English documents to Kriolu | Reliable tooling they can trust; clear feedback when translations drift in quality |
| Developer | An engineer maintaining or extending the Papia Studio codebase | Fast feedback loops; confidence that changes don't silently break quality-sensitive features |
| Linguist Reviewer | A Kriolu linguistics expert spot-checking orthography and phrasing | Assurance that ALUPEC rules fire correctly and suggestions are sensible |

---

## Stories

---

### P2-001: E2E — Translation Flow (paste → translate → draft in editor)

**As a** developer
**I want** an end-to-end Playwright test that exercises the full translate flow — opening a bundle, pasting English source text, clicking Translate, and verifying a Kriolu draft appears in the target pane —
**So that** any regression in the `/api/translate` route, the Vercel AI SDK integration, or the CodeMirror target pane is caught automatically before it reaches production.

**Priority within group:** High (blocks meaningful E2E coverage of Phase 1)
**Complexity:** M

### Acceptance Criteria

- [ ] The test creates a new bundle and navigates to `/editor/[id]`
- [ ] The test types or pastes English source text into the source (left) pane
- [ ] The test clicks the "Translate" button (or equivalent trigger)
- [ ] The test waits for the Kriolu draft to appear in the target (right) CodeMirror pane within a configurable timeout (default 15 s)
- [ ] The test asserts that the target pane is non-empty after translation completes
- [ ] The test asserts that no error toast or error state is displayed
- [ ] The test runs against a real dev server (`localhost:3001`) with a real `GOOGLE_GENERATIVE_AI_API_KEY` set in the E2E environment [NEEDS VALIDATION: confirm key is available in CI]
- [ ] The spec file lives at `packages/skrebe-web/e2e/phase1-translate-flow.spec.ts`
- [ ] Screenshots are captured at: source text entered, translate button clicked, draft appeared

### Constraints

- **Dependencies:** Dev server must be running; `GOOGLE_GENERATIVE_AI_API_KEY` must be available in the test environment
- **Phase:** Phase 1 (core translation workflow)

### Notes

The existing `playwright.config.ts` assumes the dev server is already running (`webServer: undefined`).
This test should follow the same pattern. If running in CI without a live API key, the test should
be skipped or a mock server should intercept `/api/translate`. The skip strategy should be documented
in a comment inside the spec file.

---

### P2-002: E2E — ALUPEC Highlighting appears after translation

**As a** linguist reviewer
**I want** an end-to-end test that verifies ALUPEC linting decorations appear in the target pane after translation —
**So that** I can trust that the quality overlay is wired up correctly end-to-end, from the linting pipeline in `text-core` through `useAnnotations` to the CodeMirror decoration layer.

**Priority within group:** High (validates the most visible quality feature)
**Complexity:** M

### Acceptance Criteria

- [ ] The test builds on P2-001: it starts from a state where a Kriolu draft is already present in the target pane
- [ ] The test waits for the linting pipeline to complete (debounce is 300 ms; allow 2 s buffer)
- [ ] The test asserts that at least one ALUPEC annotation decoration exists in the DOM — detectable via a CSS class applied by the CodeMirror lint extension (e.g., `.cm-lintRange`, `.cm-lintRange-warning`, or a project-specific class [NEEDS VALIDATION: confirm exact class name used by the lint-decorations module])
- [ ] The test asserts that the annotation panel or summary badge shows a non-zero annotation count
- [ ] If no violations are found in the translated draft, the test uses a known-bad target text fixture containing an ALUPEC violation (e.g., "tchu" instead of "txu") typed directly into the target pane
- [ ] The spec file lives at `packages/skrebe-web/e2e/phase1-alupec-highlighting.spec.ts`

### Constraints

- **Dependencies:** P2-001 pattern (translate flow); `@papia/text-core` linter must be built
- **Phase:** Phase 1 / Phase 2

### Notes

The linting pipeline runs client-side via `useAnnotations` → `createLinter` → `ALL_ALUPEC_RULES`.
The E2E test does not need to validate which specific rule fired — only that the highlighting layer
is alive. Rule-level correctness is the responsibility of `packages/text-core` unit tests.

---

### P2-003: E2E — Suggestion accept flow (annotation → tooltip → accept → target text updated)

**As a** translator
**I want** an end-to-end test that exercises the full suggestion accept flow — clicking an ALUPEC annotation highlight, seeing the suggestion tooltip, clicking Accept, and confirming the target text changed —
**So that** regressions in the `useSuggestions` hook, the CodeMirror tooltip, or the `applyCandidate` bridge are caught automatically.

**Priority within group:** High (the suggest-accept loop is the primary quality action)
**Complexity:** L

### Acceptance Criteria

- [ ] The test starts from a state where the target pane contains known text with at least one ALUPEC annotation present
- [ ] The test clicks on the annotated (highlighted) span in the target pane
- [ ] The test asserts that a suggestion tooltip appears containing at least one candidate option
- [ ] The test clicks the "Accept" button on the first candidate
- [ ] The test asserts that the target pane text has changed to reflect the accepted candidate
- [ ] The test asserts that an `accepted` event appears in the review log (if the review log panel is accessible in the UI) [NEEDS VALIDATION: confirm review log is surfaced in the editor UI]
- [ ] The test asserts that the annotation decoration for the accepted span is no longer present
- [ ] The spec file lives at `packages/skrebe-web/e2e/phase2-suggestion-accept.spec.ts`

### Constraints

- **Dependencies:** P2-002 (ALUPEC highlighting must be visible); suggestion tooltip must be reachable via keyboard or click
- **Phase:** Phase 2

### Notes

Static ALUPEC candidates (from `data.expected`) are available without an LLM call. The test should
use a fixture text that triggers a rule with a known `data.expected` value so it does not depend on
the `/api/suggest` endpoint being live. This keeps the test deterministic.

---

### P2-004: E2E — Suggestion reject flow (annotation → tooltip → reject → annotation remains)

**As a** translator
**I want** an end-to-end test that exercises the reject path — clicking reject on a suggestion — and confirms the original text is preserved and a `rejected` event is logged —
**So that** I can trust the reject action does not accidentally modify the target and that the review log captures the decision.

**Priority within group:** Medium (completes the accept/reject pair; lower risk than accept)
**Complexity:** M

### Acceptance Criteria

- [ ] The test starts from the same fixture state as P2-003 (known ALUPEC violation in target pane, tooltip visible)
- [ ] The test clicks the "Reject" or "Dismiss" button on the suggestion tooltip
- [ ] The test asserts that the target text has NOT changed
- [ ] The test asserts that a `rejected` event appears in the review log [NEEDS VALIDATION: same caveat as P2-003]
- [ ] The test asserts that the tooltip is dismissed
- [ ] The spec file lives at `packages/skrebe-web/e2e/phase2-suggestion-reject.spec.ts`, or alternatively as an additional `test.describe` block inside `phase2-suggestion-accept.spec.ts` for suite cohesion

### Constraints

- **Dependencies:** P2-003 (same fixture and tooltip mechanism)
- **Phase:** Phase 2

### Notes

If the UI does not yet expose a distinct Reject action (only Accept and Dismiss), this story should
surface that gap to engineering. The review log should record `rejected` whenever a user explicitly
dismisses a suggestion rather than accepting it.

---

### P2-005: LLM regression test set — golden source→target pairs

**As a** developer
**I want** a curated set of 5–10 English → Kriolu golden test pairs that are version-controlled and run periodically against the live `/api/translate` endpoint —
**So that** prompt changes, model version upgrades (e.g., Gemini model updates), or system prompt drift are detected before they silently degrade translation quality for real users.

**Priority within group:** High (translation quality is the core value proposition)
**Complexity:** M

### Acceptance Criteria

- [ ] A golden test file exists at `packages/skrebe-web/e2e/llm-regression/golden-pairs.json` containing 5–10 objects, each with: `id`, `description`, `sourceText` (English), `expectedKeywords` (Kriolu words or phrases that must appear in the output), `forbiddenPatterns` (strings that indicate a known failure mode), and optionally `variant` (dialect, default Sotavento)
- [ ] A Playwright or standalone test script exists at `packages/skrebe-web/e2e/llm-regression.spec.ts` that iterates over the golden pairs, calls the `/api/translate` endpoint, and asserts that all `expectedKeywords` appear in the response and none of the `forbiddenPatterns` appear
- [ ] The test is tagged or marked so it can be excluded from standard CI runs (it hits a live LLM and incurs cost) but included in a scheduled or manual regression job — e.g., via a `--grep` tag or a separate `pnpm test:llm-regression` script
- [ ] The golden pairs cover at minimum: one paragraph with a Markdown heading, one sentence with a number that must be preserved, one sentence with a glossary term, and one sentence with a known ALUPEC-sensitive word
- [ ] The test records pass/fail per pair and emits a summary to stdout (or a JSON report) so failures can be traced to specific pairs
- [ ] A `docs/skrebe/30-research/llm-regression-guide.md` file explains how to add pairs, how to run the suite, and how to interpret failures [NEEDS VALIDATION: confirm research folder is appropriate location for this guide]

### Constraints

- **Dependencies:** `/api/translate` route must be reachable; `GOOGLE_GENERATIVE_AI_API_KEY` required
- **Phase:** Ongoing / quality infrastructure

### Notes

The `expectedKeywords` approach is intentionally lenient — it does not require an exact string match,
which would be too brittle for LLM output. A sentence like "Translate 'Good morning' to Kriolu" might
expect `["bon dia"]` as a keyword. Forbidden patterns might include `["I cannot translate"]` or
`["As an AI"]` to catch prompt injection or refusal behaviors.

The initial 5–10 pairs should be seeded with input from a Kriolu linguist or validated against
existing approved translations in the project. [NEEDS VALIDATION: identify who provides initial golden translations]

---

### P2-006: pytest — Inference server health endpoint

**As a** developer
**I want** a pytest test for the `GET /api/health` endpoint in `packages/inference/src/http_server.py` —
**So that** I have a fast, zero-dependency smoke test that confirms the FastAPI app starts and responds correctly, and so that any future refactoring of the health response schema is immediately caught.

**Priority within group:** Medium (foundational; unblocks P2-007)
**Complexity:** S

### Acceptance Criteria

- [ ] A test file exists at `packages/inference/tests/test_http_server.py`
- [ ] The test uses `httpx.AsyncClient` with FastAPI's `TestClient` or `AsyncClient(app=app)` to call `GET /api/health` without starting a real server process
- [ ] The test asserts: HTTP status 200, `response.json()["status"] == "ok"`, `"model"` key is present and non-empty, `"device"` key is present and non-empty, `"version"` key equals `"1.0.0"`
- [ ] The test does not require a GPU, a downloaded Whisper model, or any network access
- [ ] The test runs via `pytest packages/inference/tests/` and is included in the root `pnpm test` command (via the existing pytest invocation)
- [ ] A `packages/inference/tests/__init__.py` file is created if it does not already exist

### Constraints

- **Dependencies:** `fastapi`, `httpx` available as test dependencies in `packages/inference/pyproject.toml`
- **Phase:** Infrastructure

### Notes

The health endpoint is stateless and returns hard-coded platform metadata. The test should not need
to mock the transcriber. This is intentionally the smallest possible test to establish the pytest
pattern for the inference package.

---

### P2-007: pytest — `transcribe_bytes` with mock audio input

**As a** developer
**I want** a pytest test for `transcribe_bytes` in `packages/inference/src/transcriber.py` that uses a mock or minimal audio fixture —
**So that** the temp-file write/read cycle, content-type extension mapping, and error handling paths are covered without requiring a real Whisper model download or GPU.

**Priority within group:** Medium (covers the most complex logic in the inference package)
**Complexity:** M

### Acceptance Criteria

- [ ] The test file is `packages/inference/tests/test_transcriber.py`
- [ ] `transcribe_bytes` is tested by mocking the underlying `transcribe` function (the platform-specific mlx-whisper or faster-whisper wrapper) using `unittest.mock.patch` or `pytest-mock`
- [ ] The mock returns a dict `{"text": "bon dia", "segments": [{"start": 0.0, "end": 1.2, "text": "bon dia"}]}`
- [ ] The test asserts: the returned dict has keys `"text"`, `"language"`, and `"duration"`; `text` equals `"bon dia"`; `language` equals `"pt"`; `duration` equals `1.2`
- [ ] A separate test asserts that `transcribe_bytes` correctly maps content types to file extensions — specifically that `"audio/webm"` produces a `.webm` temp file and `"audio/wav"` produces a `.wav` temp file (inspect the suffix of the path passed to the mocked `transcribe`)
- [ ] A separate test asserts that `transcribe_bytes` correctly handles a response with no `segments` (empty list) by returning `duration: None`
- [ ] The tests do not require network access or a GPU
- [ ] The test file uses `pytest` style (not `unittest.TestCase`)

### Constraints

- **Dependencies:** P2-006 (establishes `tests/` directory structure); `pytest`, `pytest-mock` as test dependencies
- **Phase:** Infrastructure

### Notes

The platform-conditional import in `transcriber.py` (the `if platform.system() == "Darwin" and
platform.machine() == "arm64"` branch) means the actual `transcribe` function definition varies at
import time. The mock must patch the function at the point of use inside `transcribe_bytes`, not at
the import location. The recommended patch target is `packages.inference.src.transcriber.transcribe`
(adjust to match the actual Python module path).

---

## Story Map and Dependencies

```
P2-001  (translate flow E2E)
  └─> P2-002  (ALUPEC highlighting E2E)
        └─> P2-003  (suggestion accept E2E)
              └─> P2-004  (suggestion reject E2E)

P2-005  (LLM regression set)       [independent; benefits from P2-001 patterns]

P2-006  (inference health pytest)
  └─> P2-007  (transcribe_bytes pytest)
```

## Prioritization Summary

| ID | Title | Priority | Complexity | Depends On |
|----|-------|----------|------------|------------|
| P2-001 | E2E translate flow | High | M | — |
| P2-002 | E2E ALUPEC highlighting | High | M | P2-001 |
| P2-003 | E2E suggestion accept | High | L | P2-002 |
| P2-005 | LLM regression set | High | M | — |
| P2-006 | pytest inference health | Medium | S | — |
| P2-004 | E2E suggestion reject | Medium | M | P2-003 |
| P2-007 | pytest transcribe_bytes | Medium | M | P2-006 |

**Recommended build order:** P2-001 → P2-002 → P2-006 → P2-005 → P2-003 → P2-007 → P2-004

Start P2-001 and P2-006 in parallel (no shared dependencies). P2-005 can begin as soon as a
linguist provides initial golden translations — it does not depend on any other story in this group.
