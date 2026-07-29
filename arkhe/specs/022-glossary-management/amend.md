# 022-glossary-management — Amendments

**Created:** 2026-03-13
**Purpose:** Document features added to the glossary system after the original spec (Waves 1-5) was verified.

---

## Amendment 1: Inline "Add to Dictionary" + Scope Toggle (Spec 023)

**Spec:** [023-glossary-ux-polish](../023-glossary-ux-polish/spec.md)
**Status:** Complete
**Stories:** UX polish (no GLO story — identified during verification)

### What was added

- **Inline "Add to Dictionary":** ALUPEC lint annotations now show an "Add to dictionary" button in hover tooltips and IssueRow, bypassing the Word List panel.
- **Glossary scope toggle:** `GlossaryEntryForm` gained a segmented control ("All documents" / "This document only") so users choose global vs per-bundle scope at save time. Default: global. Editing pre-selects the correct scope; changing scope migrates the entry.

### Files changed

| File                                   | Change                                                 |
| -------------------------------------- | ------------------------------------------------------ |
| `src/components/AnnotationTooltip.tsx` | "Add to dictionary" button in hover tooltip            |
| `src/components/IssueRow.tsx`          | Book icon button for `onAddToWordList`                 |
| `src/components/IssuesPanel.tsx`       | Thread `onAddToWordList` to IssueRow                   |
| `src/components/GlossaryEntryForm.tsx` | Scope toggle + `onSave(entry, scope)` signature        |
| `src/app/editor/[id]/page.tsx`         | `handleScopedGlossarySave` routing + dictionary wiring |
| `src/app/globals.css`                  | `.cm-lint-tooltip-dict-btn` styles                     |

---

## Amendment 2: Glossary Gap Detection — GLO-007a/b/c (Spec 024)

**Spec:** [024-glossary-gap-detection](../024-glossary-gap-detection/spec.md)
**Status:** Complete (a/b/c); GLO-007d (IssuesPanel navigation) deferred
**Story:** GLO-007 in [glossary-management-stories.md](../../roadmap/requirements/glossary-management-stories.md)

### What was added

- **Visual gap indicator (007a):** Source terms whose approved translation is missing from the target show a yellow dotted underline (`.cm-glossary-term--missing`) instead of blue. Coverage rules: `must` = any target present, `should` = preferred target only, `avoid` = unaffected.
- **Gap-aware tooltip (007b):** Hovering a yellow-highlighted term shows "Missing in target" in amber text below the target list.
- **Dynamic updates (007c):** Source decorations update reactively as target text changes via `setTargetCoverage` StateEffect. Coverage is computed in `glossary-gaps.ts` and dispatched from `Editor.tsx` when `targetText` prop changes.

### Files created

| File                                             | Purpose                                             |
| ------------------------------------------------ | --------------------------------------------------- |
| `src/lib/editor/glossary-gaps.ts`                | `computeCoveredSources()` + `setsEqual()` utilities |
| `src/lib/editor/__tests__/glossary-gaps.test.ts` | 18 tests for coverage computation                   |

### Files changed

| File                                                    | Change                                                                                                                                                                             |
| ------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `src/lib/editor/glossary-decorations.ts`                | `setTargetCoverage` effect, `glossaryRenderField` (replaces `glossaryDataField`), `glossaryMissingMark`, `markForRange()`, coverage-aware tooltip, `updateTargetCoverage()` helper |
| `src/lib/editor/__tests__/glossary-decorations.test.ts` | `isCovered` field in assertions + 4 new coverage-aware tests                                                                                                                       |
| `src/components/Editor.tsx`                             | `targetText` prop, `useEffect` for coverage dispatch with `setsEqual` guard                                                                                                        |
| `src/components/SplitView.tsx`                          | Pass `targetText={bundle.target.text}` to source Editor                                                                                                                            |
| `src/app/globals.css`                                   | `.cm-glossary-term--missing` + `.cm-glossary-tooltip-missing` styles                                                                                                               |

### Architecture note

Gap detection is a **source editor visual layer only**. It does not modify `GlossaryCheck` in text-core or the annotation pipeline. The existing `GlossaryCheck` continues to produce annotations in the IssuesPanel independently.

---

## Amendment 3: Scope-Aware Glossary Import — GLO-008

**Status:** Complete
**Story:** GLO-008 in [glossary-management-stories.md](../../roadmap/requirements/glossary-management-stories.md)

### What was added

- **Import scope dialog:** Clicking "Import" in the GlossaryPanel now shows an `ImportScopeDialog` with the same pill-toggle as `GlossaryEntryForm` ("All documents" / "This document only"). After scope selection, the file picker opens.
- **Global import routing:** Imported entries route to `GlobalGlossaryService.bulkCreate()` when global scope is selected. Deduplication checks against existing global entries only (case-insensitive source match).
- **Toast with scope label:** "Imported 5 entries to global glossary (2 duplicates skipped)".

### Files created

| File                                   | Purpose                                               |
| -------------------------------------- | ----------------------------------------------------- |
| `src/components/ImportScopeDialog.tsx` | Scope picker dialog (follows `ConfirmDialog` pattern) |

### Files changed

| File                                 | Change                                                                           |
| ------------------------------------ | -------------------------------------------------------------------------------- |
| `src/lib/storage/global-glossary.ts` | `bulkCreate(entries)` method using `bulkPut`                                     |
| `src/app/editor/[id]/page.tsx`       | `handleGlossaryImport` opens dialog; new `handleImportWithScope` routes by scope |

---

## Amendment 4: BUG 5 Resolution

**Status:** Resolved (false positive)
**Original report:** Cmd+Shift+K may not pre-fill glossary form from source selection (60% confidence, possible Playwright artifact)

**Verification:** Code at `page.tsx:775-801` correctly reads source/target editor selection via `EditorView.state.sliceDoc()` and passes to `handleGlossaryAdd(sourceSel, undefined)` or `handleGlossaryAdd(undefined, targetSel)`. The form receives `initialSource`/`initialTarget` props and pre-populates fields. No code defect found.

---

## Cumulative Status

| Story        | Original Spec      | Amendment          | Status                    |
| ------------ | ------------------ | ------------------ | ------------------------- |
| GLO-001      | 022 (FR-002)       | —                  | Done                      |
| GLO-002      | 022 (FR-001)       | —                  | Done                      |
| GLO-003      | 022 (FR-003)       | —                  | Done                      |
| GLO-004      | 022 (FR-004)       | —                  | Done                      |
| GLO-007a/b/c | —                  | Amend 2 (Spec 024) | Done                      |
| GLO-007d     | —                  | —                  | Deferred                  |
| GLO-008      | —                  | Amend 3            | Done                      |
| GLO-005      | 022 (Out of Scope) | —                  | Backlog                   |
| GLO-006      | 022 (Out of Scope) | —                  | Backlog                   |
| BUG 5        | —                  | Amend 4            | Resolved (false positive) |
| UX polish    | —                  | Amend 1 (Spec 023) | Done                      |
