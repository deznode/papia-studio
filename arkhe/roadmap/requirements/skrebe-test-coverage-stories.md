# User Stories: Priority 2 — Strengthen Test Coverage

_Author: product-manager agent | Date: 2026-02-22_
_Updated: 2026-03-03 — refreshed against current codebase, resolved NEEDS VALIDATION items, consolidated E2E approach_

## Context

Skrebe is production-deployed and actively used for English → Kriolu translation workflows. The core
editing loop is complete: translate, lint with ALUPEC rules, review highlighted annotations, accept
or reject suggestions. Test coverage, however, does not yet reflect this maturity.

**Current test state (as of 2026-03-03):**

- `packages/text-core`: 8 test files (Vitest) — well covered
- `packages/skrebe-web`: 13 unit test files + 2 E2E suites (`phase0-acceptance.spec.ts`, `enhanced-prompts.spec.ts`)
- `packages/inference`: 2 pytest files (`test_health.py`, `test_transcribe.py`) — added via spec 018 (P1-003/P1-004)
- LLM regression harness: `llm-regression.spec.ts` + `golden-pairs.json` (5 pairs, tagged `@llm-regression`)

**E2E consolidation (2026-03-03):** The existing `enhanced-prompts.spec.ts` already exercises the
translate flow (Steps 1+4), ALUPEC checks (Step 5), AI suggestions (Step 6), and applying a fix
(Step 7). Rather than creating separate spec files, P2-001 through P2-004 will extend this existing
spec with additional assertions and steps.

The remaining stories cover two areas:

1. E2E coverage gaps in `enhanced-prompts.spec.ts` (lint CSS class assertions, review log verification, dismiss flow)
2. LLM regression detection (golden source→target pairs)

---

## Personas

| Persona           | Description                                                                  | Key Needs                                                                                    |
| ----------------- | ---------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------- |
| Translator        | A Cape Verdean language practitioner translating English documents to Kriolu | Reliable tooling they can trust; clear feedback when translations drift in quality           |
| Developer         | An engineer maintaining or extending the Papia Studio codebase               | Fast feedback loops; confidence that changes don't silently break quality-sensitive features |
| Linguist Reviewer | A Kriolu linguistics expert spot-checking orthography and phrasing           | Assurance that ALUPEC rules fire correctly and suggestions are sensible                      |

---

## Stories

---

### P2-001: E2E — Translation Flow (paste → translate → draft in editor)

**Status: Already covered** by `enhanced-prompts.spec.ts` Steps 1+4 (as of 2026-03-03).

**As a** developer
**I want** an end-to-end Playwright test that exercises the full translate flow — opening a document, pasting English source text, clicking "AI Translate", and verifying a Kriolu draft appears in the target pane —
**So that** any regression in the `/api/translate` route, the Vercel AI SDK integration, or the CodeMirror target pane is caught automatically before it reaches production.

**Priority within group:** High (blocks meaningful E2E coverage of Phase 1)
**Complexity:** M

### Acceptance Criteria

- [x] The test creates a new document and navigates to `/editor/[id]` — `enhanced-prompts.spec.ts` Step 1
- [x] The test types English source text into the source (left) CodeMirror pane — Step 1
- [x] The test clicks the "AI Translate" button (label: `"AI Translate"` idle / `"Translating..."` busy) — Step 4
- [x] The test waits for the Kriolu draft to appear in the target (right) CodeMirror pane (60 s timeout) — Step 4
- [x] The test asserts that the target pane `.cm-content` is non-empty after translation completes — Step 4
- [x] The test asserts that no error toast or error state is displayed — Step 4 asserts `[data-sonner-toast][data-type="error"]` is hidden
- [x] The test runs against a real dev server (`localhost:3001`) with a real `GOOGLE_GENERATIVE_AI_API_KEY` set in the E2E environment
- [x] Screenshots are captured at: source text entered, translate button clicked, draft appeared — Steps 1+4

### Constraints

- **Dependencies:** Dev server must be running; `GOOGLE_GENERATIVE_AI_API_KEY` must be available in the test environment
- **Phase:** Phase 1 (core translation workflow)

### Notes

This story is **fully satisfied** by `enhanced-prompts.spec.ts` Steps 1 and 4, including the error
toast assertion added in the amendment pass (`await expect(page.locator('[data-sonner-toast][data-type="error"]')).toBeHidden()`).

**Key selectors (validated 2026-03-03):**

- New document button: `getByRole('button', { name: 'New Document' })`
- Source editor: `page.locator('.cm-editor').first()`
- Translate button: `getByRole('button', { name: /AI Translate/i })`
- Target content: `page.locator('.cm-content').last()`

---

### P2-002: E2E — ALUPEC Highlighting appears after translation

**Status: Done** — covered by `enhanced-prompts.spec.ts` Step 5 (lint CSS class assertion added).

**As a** linguist reviewer
**I want** an end-to-end test that verifies ALUPEC linting decorations appear in the target pane after translation —
**So that** I can trust that the quality overlay is wired up correctly end-to-end, from the linting pipeline in `text-core` through `useAnnotations` to the CodeMirror decoration layer.

**Priority within group:** High (validates the most visible quality feature)
**Complexity:** S (reduced — only an assertion addition to existing Step 5)

### Acceptance Criteria

- [x] The test builds on P2-001: it starts from a state where a Kriolu draft is already present in the target pane — Step 5 adds a Portuguese calque `" Porque não."` to trigger violations
- [x] The test waits for the linting pipeline to complete (debounce is 300 ms + `requestIdleCallback`; allow 2 s buffer) — Step 5 clicks "Check my Kriolu" and waits for completion
- [x] The test asserts that at least one ALUPEC annotation decoration exists in the target editor DOM — detectable via the project-specific CSS classes defined in `lint-decorations.ts`: **`cm-lint-error`**, **`cm-lint-warning`**, or **`cm-lint-info`** — Step 5 asserts `.cm-lint-warning, .cm-lint-error` visible
- [x] The test asserts that the Issues panel shows issues — Step 5 opens the Issues panel
- [x] If no violations are found in the translated draft, the test types a known-bad Portuguese calque — Step 5 already does this
- [x] Implementation: extend `enhanced-prompts.spec.ts` Step 5 with a CSS class assertion

### Constraints

- **Dependencies:** P2-001 (translate flow); `@papia/text-core` linter must be built
- **Phase:** Phase 1 / Phase 2

### Notes

The linting pipeline runs client-side via `useAnnotations` → `createLinter` → `ALL_ALUPEC_RULES`.
Linting is auto-run (`autoRun: true`, 300 ms debounce + `requestIdleCallback`) and also triggered
manually via the "Check my Kriolu" button. Step 5 uses the manual trigger.

**Lint decoration CSS classes (confirmed 2026-03-03):**

- `cm-lint-error` — error severity
- `cm-lint-warning` — warning severity
- `cm-lint-info` — info severity

These are project-specific classes defined in `lint-decorations.ts`, NOT the built-in CodeMirror
`.cm-lintRange` classes. The assertion should be:

```ts
await expect(
  targetEditor.locator(".cm-lint-warning, .cm-lint-error").first()
).toBeVisible({ timeout: 5_000 });
```

The E2E test does not need to validate which specific rule fired — only that the highlighting layer
is alive. Rule-level correctness is the responsibility of `packages/text-core` unit tests.

---

### P2-003: E2E — Suggestion accept flow (annotation → IssuesPanel → Apply → target text updated)

**Status: Done** — covered by `enhanced-prompts.spec.ts` Steps 7+8 (review log verification and lint count decrease assertion added).

**As a** translator
**I want** an end-to-end test that exercises the full suggestion accept flow — expanding an issue in the IssuesPanel, clicking "Apply" on a candidate, and confirming the target text changed and the review log captured the event —
**So that** regressions in the `applyCandidate` bridge, the review log, or the lint decoration lifecycle are caught automatically.

**Priority within group:** High (the suggest-accept loop is the primary quality action)
**Complexity:** S (reduced — only review log assertion added to existing Step 7)

### Acceptance Criteria

- [x] The test starts from a state where the target pane contains known text with at least one ALUPEC annotation present — Step 5 ensures this
- [x] The test expands an issue row in the IssuesPanel to reveal candidates — Step 7
- [x] The test clicks the **"Apply"** button on the first candidate — Step 7 (`getByRole('button', { name: /Apply/i })`)
- [x] The test asserts that the target pane text has changed — Step 7
- [x] The test opens the Review Log panel (`aria-label="Toggle Review Log"`, keyboard shortcut Cmd+Shift+R) and asserts that an `accepted` event row is visible — Step 8
- [x] The test asserts that the lint decoration for the fixed span is no longer present (wait 2 s for debounce re-run) — Step 8 compares `lintCountAfter < lintCountBefore`
- [x] Implementation: extend `enhanced-prompts.spec.ts` with a new Step 8 after the existing Step 7

### Constraints

- **Dependencies:** P2-002 (ALUPEC highlighting must be visible)
- **Phase:** Phase 2

### Notes

**Two UI paths for applying fixes (confirmed 2026-03-03):**

1. **IssuesPanel** (React, used by Step 7): Expand issue row → click "Apply" per candidate.
   - Button: `getByRole('button', { name: /Apply/i })`
   - After apply: `handleApplyCandidate` → `handleReviewEvent({ type: 'accepted', ... })` → review log updated
2. **Hover tooltip** (CodeMirror DOM): Hover over `cm-lint-*` span → tooltip appears after 300 ms → click "Apply fix" or "Apply".
   - Button classes: `cm-lint-tooltip-fix-btn` (static fix), `cm-lint-tooltip-candidate-apply` (candidates)
   - The tooltip triggers on **hover**, not click.

The existing Step 7 uses the IssuesPanel path. The hover tooltip path is an alternative but harder to test reliably in E2E.

**Review Log (confirmed 2026-03-03):** `ReviewLogPanel` is fully implemented and rendered in `page.tsx`.
Toggle via PanelIconStrip: `aria-label="Toggle Review Log"`. Events are stored in the bundle's
`reviewLog` array with `type: 'accepted'` or `type: 'rejected'`.

Static ALUPEC candidates (from `data.expected`) are available without an LLM call. The test should
use a fixture text that triggers a rule with a known `data.expected` value so it does not depend on
the `/api/suggest` endpoint being live. This keeps the test deterministic.

---

### P2-004: E2E — Suggestion dismiss flow (IssuesPanel → dismiss → text preserved → rejected logged)

**Status: Done** — covered by `enhanced-prompts.spec.ts` Step 9 (dismiss flow + rejected event).

**As a** translator
**I want** an end-to-end test that exercises the dismiss path — clicking the dismiss (X) button on an issue in the IssuesPanel — and confirms the original text is preserved and a `rejected` event is logged —
**So that** I can trust the dismiss action does not accidentally modify the target and that the review log captures the decision.

**Priority within group:** Medium (completes the accept/reject pair; lower risk than accept)
**Complexity:** S (single new step in existing spec)

### Acceptance Criteria

- [x] The test starts from a state where at least one ALUPEC issue is visible in the IssuesPanel (this state exists after Step 5 adds the Portuguese calque; multiple issues are expected) — Step 9
- [x] The test records the current target pane text content before dismissing — Step 9
- [x] The test hovers over an issue row in the IssuesPanel to reveal the dismiss button (`aria-label="Dismiss issue"`, an X icon visible on hover) — Step 9
- [x] The test clicks the dismiss button — Step 9
- [x] The test asserts that the target text has NOT changed — Step 9
- [x] The test opens the Review Log panel (if not already open from Step 8) and asserts that a `rejected` event row is visible — Step 9
- [x] ~~The test asserts that the dismissed issue row is no longer visible in the IssuesPanel~~ — N/A: dismiss is an acknowledgment action (logs `rejected` event); the issue row remains visible by design. No removal assertion needed.
- [x] Implementation: add as Step 9 in `enhanced-prompts.spec.ts` — Step 9 implemented

### Constraints

- **Dependencies:** P2-003 Step 8 (Review Log panel should already be open or togglable)
- **Phase:** Phase 2

### Notes

**Dismiss location (confirmed 2026-03-03):** There is **no dismiss/reject button in the hover tooltip**.
Dismiss is only available in the `IssuesPanel` component via the `IssueRow` dismiss button:

- `aria-label="Dismiss issue"` (X icon, visible on hover over the issue row)
- Click triggers `onDismiss()` → `handleDismissAnnotation(annotation)` → `handleReviewEvent({ type: 'rejected', ... })`

The tooltip (`lint-decorations.ts` `hoverTooltip`) only has "Apply fix" / "Apply" / "Get AI alternatives"
buttons — no dismiss or reject control.

The review log records `type: 'rejected'` whenever a user dismisses an issue, matching the story's intent
even though the UI action is labeled "Dismiss" rather than "Reject".

---

### P2-005: LLM regression test set — golden source→target pairs

**As a** developer
**I want** a curated set of 5–10 English → Kriolu golden test pairs that are version-controlled and run periodically against the live `/api/translate` endpoint —
**So that** prompt changes, model version upgrades (e.g., Gemini model updates), or system prompt drift are detected before they silently degrade translation quality for real users.

**Priority within group:** High (translation quality is the core value proposition)
**Complexity:** M

### Acceptance Criteria

- [x] A golden test file exists at `packages/skrebe-web/e2e/llm-regression/golden-pairs.json` containing 5–10 objects, each with: `id`, `description`, `sourceText` (English), `expectedKeywords` (Kriolu words or phrases that must appear in the output), `forbiddenPatterns` (strings that indicate a known failure mode), and optionally `variant` (dialect, default Sotavento)
- [x] A Playwright or standalone test script exists at `packages/skrebe-web/e2e/llm-regression.spec.ts` that iterates over the golden pairs, calls the `/api/translate` endpoint, and asserts that all `expectedKeywords` appear in `response.translation` (note: the route returns `{ translation, provider, model }`) and none of the `forbiddenPatterns` appear
- [x] The test is tagged or marked so it can be excluded from standard CI runs (it hits a live LLM and incurs cost) but included in a scheduled or manual regression job — e.g., via a `--grep` tag or a separate `pnpm test:llm-regression` script
- [x] The golden pairs cover at minimum: one paragraph with a Markdown heading, one sentence with a number that must be preserved, one sentence with a glossary term, and one sentence with a known ALUPEC-sensitive word
- [x] The test records pass/fail per pair and emits a summary to stdout (or a JSON report) so failures can be traced to specific pairs
- [x] A `docs/skrebe/30-research/llm-regression-guide.md` file explains how to add pairs, how to run the suite, and how to interpret failures

### Constraints

- **Dependencies:** `/api/translate` route must be reachable; `GOOGLE_GENERATIVE_AI_API_KEY` required
- **Phase:** Ongoing / quality infrastructure

### Notes

The `expectedKeywords` approach is intentionally lenient — it does not require an exact string match,
which would be too brittle for LLM output. A sentence like "Translate 'Good morning' to Kriolu" might
expect `["bon dia"]` as a keyword. Forbidden patterns might include `["I cannot translate"]` or
`["As an AI"]` to catch prompt injection or refusal behaviors.

The initial 5–10 pairs should be seeded with input from a Kriolu linguist or validated against
existing approved translations in the project. See `arkhe/roadmap/requirements/llm-regression-backlog.md` for tracked follow-up items.

---

### P2-006: pytest — Inference server health endpoint

**As a** developer
**I want** a pytest test for the `GET /api/health` endpoint in `packages/inference/src/http_server.py` —
**So that** I have a fast, zero-dependency smoke test that confirms the FastAPI app starts and responds correctly, and so that any future refactoring of the health response schema is immediately caught.

**Priority within group:** Medium (foundational; unblocks P2-007)
**Complexity:** S

### Acceptance Criteria

- [x] A test file exists at `packages/inference/tests/test_http_server.py` — implemented via P1-003 (spec 018) as `test_health.py`
- [x] The test uses `httpx.AsyncClient` with FastAPI's `TestClient` or `AsyncClient(app=app)` to call `GET /api/health` without starting a real server process
- [x] The test asserts: HTTP status 200, `response.json()["status"] == "ok"`, `"model"` key is present and non-empty, `"device"` key is present and non-empty, `"version"` key equals `"1.0.0"`
- [x] The test does not require a GPU, a downloaded Whisper model, or any network access
- [x] The test runs via `pytest packages/inference/tests/` and is included in the root `pnpm test` command (via the existing pytest invocation)
- [x] A `packages/inference/tests/__init__.py` file is created if it does not already exist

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

- [x] The test file is `packages/inference/tests/test_transcriber.py` — implemented via P1-004 (spec 018) as `test_transcribe.py`
- [x] `transcribe_bytes` is tested by mocking the underlying `transcribe` function (the platform-specific mlx-whisper or faster-whisper wrapper) using `unittest.mock.patch` or `pytest-mock`
- [x] The mock returns a dict `{"text": "bon dia", "segments": [{"start": 0.0, "end": 1.2, "text": "bon dia"}]}`
- [x] The test asserts: the returned dict has keys `"text"`, `"language"`, and `"duration"`; `text` equals `"bon dia"`; `language` equals `"pt"`; `duration` equals `1.2`
- [x] A separate test asserts that `transcribe_bytes` correctly maps content types to file extensions — specifically that `"audio/webm"` produces a `.webm` temp file and `"audio/wav"` produces a `.wav` temp file (inspect the suffix of the path passed to the mocked `transcribe`)
- [x] A separate test asserts that `transcribe_bytes` correctly handles a response with no `segments` (empty list) by returning `duration: None`
- [x] The tests do not require network access or a GPU
- [x] The test file uses `pytest` style (not `unittest.TestCase`)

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
enhanced-prompts.spec.ts (existing Steps 1-7 cover P2-001)
  └─> Step 5 addition: Assert lint CSS classes in DOM (P2-002)
  └─> Step 8 (new): Verify review log after Apply (P2-003)
  └─> Step 9 (new): Dismiss flow + review log (P2-004)

P2-005  (LLM regression golden pairs)  [independent, separate spec file]

P2-006  (inference health pytest)       [DONE — covered by P1-003]
P2-007  (transcribe_bytes pytest)       [DONE — covered by P1-004]
```

## Prioritization Summary

| ID         | Title                                 | Status               | Priority | Complexity | Depends On |
| ---------- | ------------------------------------- | -------------------- | -------- | ---------- | ---------- |
| P2-001     | E2E translate flow                    | **Done** (Steps 1+4) | —        | —          | —          |
| P2-002     | E2E ALUPEC highlighting CSS assertion | **Done**             | High     | S          | P2-001     |
| P2-003     | E2E suggestion accept + review log    | **Done**             | High     | S          | P2-002     |
| P2-005     | LLM regression golden pairs           | **Done**             | High     | M          | —          |
| P2-004     | E2E suggestion dismiss + review log   | **Done**             | Medium   | S          | P2-003     |
| ~~P2-006~~ | ~~pytest inference health~~           | **Done**             | —        | —          | —          |
| ~~P2-007~~ | ~~pytest transcribe_bytes~~           | **Done**             | —        | —          | —          |

**Recommended build order:** P2-002 → P2-003 → P2-004 (sequential additions to `enhanced-prompts.spec.ts`), P2-005 in parallel.

P2-005 can begin as soon as initial golden translations are available — it does not depend on any
other story in this group.

**Note:** `phase0-acceptance.spec.ts` stale selector (`'New Bundle'` → `'New Document'`) has been fixed.
