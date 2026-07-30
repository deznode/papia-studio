# Amendment: 019-p2-test-coverage

**Date:** 2026-03-04
**Trigger:** Post-verification cross-reference of every acceptance criterion in `arkhe/roadmap/requirements/skrebe-test-coverage-stories.md` against the implementation revealed 4 gaps + 2 housekeeping items not covered by the original spec.
**Original verification:** 100% confidence (see `verification-report.md`)

---

## Changes

| #   | Story         | Description                                                                                                                | File(s)                                           |
| --- | ------------- | -------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------- |
| 1   | P2-003 AC #6  | Assert lint decoration count decreases after Apply — cross-step `lintCountBefore` variable in Step 7, comparison in Step 8 | `enhanced-prompts.spec.ts`                        |
| 2   | P2-001 AC #6  | Assert no error toast after translation — `[data-sonner-toast][data-type="error"]` hidden check in Step 4                  | `enhanced-prompts.spec.ts`                        |
| 3   | P2-004 AC #7  | Updated story doc — dismiss is an acknowledgment action, issue row remains visible by design. Marked N/A.                  | `skrebe-test-coverage.md`                         |
| 4   | P2-005 AC #6  | Created LLM regression guide — how to add golden pairs, run the suite, interpret failures                                  | `docs/skrebe/30-research/llm-regression-guide.md` |
| 5   | Housekeeping  | Replaced stale `'New Bundle'` → `'New Document'` selector (4 occurrences + 1 comment)                                      | `phase0-acceptance.spec.ts`                       |
| 6   | Story hygiene | Checked off all implemented ACs for P2-001 through P2-005, updated prioritization table status to **Done**                 | `skrebe-test-coverage.md`                         |

## Bug Caught During Review

**Panel state bug in Step 8:** The initial implementation added a `Toggle Issues` click in Step 8 to "switch back to the editor" before counting lint decorations. This was unnecessary (lint decorations live in `.cm-editor` DOM, visible regardless of active sidebar panel) and would have broken Step 9, which assumes it needs to toggle FROM Review Log TO Issues. The click was removed during `/core:double-check`.

## Files Modified/Created

| File                                                         | Action                                                                                              |
| ------------------------------------------------------------ | --------------------------------------------------------------------------------------------------- |
| `packages/skrebe-web/e2e/enhanced-prompts.spec.ts`           | Edit — lint count comparison (Steps 7+8), error toast assertion (Step 4), cross-step `let` variable |
| `packages/skrebe-web/e2e/phase0-acceptance.spec.ts`          | Edit — `'New Bundle'` → `'New Document'` (4 occurrences + comment)                                  |
| `docs/skrebe/30-research/llm-regression-guide.md`            | Create — how-to guide for LLM regression suite                                                      |
| `arkhe/roadmap/requirements/skrebe-test-coverage-stories.md` | Edit — AC checkboxes, P2-004 AC #7 N/A note, prioritization table, stale note                       |
