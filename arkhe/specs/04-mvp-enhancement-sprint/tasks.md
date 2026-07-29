# MVP Enhancement Sprint Tasks

**Spec:** 04-mvp-enhancement-sprint
**Created:** 2026-02-02
**Total Tasks:** 18
**Total Effort:** ~M-L per task, XL overall
**Status:** COMPLETE (verified 2026-02-02)

---

## Dependency Graph

```mermaid
graph LR
    subgraph Wave1["Wave 1 - Bug Fixes + UI"]
        T01["T-01: Anchor autofix"]
        T02["T-02: Preservation pos"]
        T03["T-03: Glossary pos"]
        T04["T-04: Delete confirm"]
        T05["T-05: Sidebar search"]
        T06["T-06: Import errors"]
        T07["T-07: Unsaved indicator"]
    end

    subgraph Wave2["Wave 2 - Tests + Refinements"]
        T08["T-08: QC tests"]
        T09["T-09: Func word edges"]
        T10["T-10: Digraph FP"]
        T11["T-11: TMA threshold"]
    end

    subgraph Wave3["Wave 3 - Dialect"]
        T12["T-12: Dialect validation"]
    end

    subgraph Wave4["Wave 4 - Glossary UI"]
        T13["T-13: Glossary panel"]
        T14["T-14: Entry form"]
        T15["T-15: Editor wire"]
        T16["T-16: Remove sample"]
        T17["T-17: CSV import/export"]
    end

    subgraph Wave5["Wave 5 - A11y"]
        T18["T-18: Accessibility"]
    end

    T01 --> T08
    T02 --> T08
    T03 --> T08
    T03 --> T13
    T08 --> T09
    T08 --> T10
    T08 --> T11
    T09 --> T12
    T10 --> T12
    T11 --> T12
    T13 --> T14
    T14 --> T15
    T15 --> T16
    T16 --> T17
```

---

## Summary

| ID   | Title                       | Type     | Priority | Effort | Wave | Dependencies     | Status |
| ---- | --------------------------- | -------- | -------- | ------ | ---- | ---------------- | ------ |
| T-01 | Anchor autofix regexes      | bug      | P0       | S      | 1    | none             | ✅     |
| T-02 | Fix preservation position   | bug      | P0       | S      | 1    | none             | ✅     |
| T-03 | Fix glossary positions      | bug      | P0       | S      | 1    | none             | ✅     |
| T-04 | Version delete confirmation | bug      | P1       | S      | 1    | none             | ✅     |
| T-05 | Sidebar search              | task     | P2       | S      | 1    | none             | ✅     |
| T-06 | Import error details        | bug      | P2       | S      | 1    | none             | ✅     |
| T-07 | Unsaved changes indicator   | task     | P1       | M      | 1    | none             | ✅     |
| T-08 | QC test coverage            | test     | P1       | M      | 2    | T-01, T-02, T-03 | ✅     |
| T-09 | Function word edge cases    | bug      | P2       | S      | 2    | T-08             | ✅     |
| T-10 | Digraph false positives     | refactor | P2       | S      | 2    | T-08             | ✅     |
| T-11 | TMA threshold tuning        | refactor | P2       | S      | 2    | T-08             | ✅     |
| T-12 | Dialect-aware validation    | feature  | P1       | L      | 3    | T-09, T-10, T-11 | ✅     |
| T-13 | Glossary panel              | feature  | P1       | M      | 4    | T-03             | ✅     |
| T-14 | Glossary entry form         | feature  | P1       | M      | 4    | T-13             | ✅     |
| T-15 | Editor integration          | feature  | P1       | M      | 4    | T-14             | ✅     |
| T-16 | Remove SAMPLE_GLOSSARY      | task     | P2       | S      | 4    | T-15             | ✅     |
| T-17 | CSV import/export           | feature  | P2       | M      | 4    | T-16             | ✅     |
| T-18 | Accessibility               | task     | P1       | M      | 5    | none             | ✅     |

---

## T-01: Anchor Autofix Regexes

**Type**: bug
**Priority**: P0 (critical)
**Effort**: S
**Dependencies**: none
**Wave**: 1
**Files**: `packages/text-core/src/alupec/rules/function-words.ts`
**Status**: ✅ COMPLETE

### Description

Anchor all function-word autofix `search` patterns with `^...$` to prevent unintended replacements. Currently `/i/gi` is semantically wrong even though applied safely in practice.

### Acceptance Criteria

- [x] I_TO_E: `/i/gi` → `/^i$/i`
- [x] PRA: `/(pra|p')/gi` → `/^(pra|p')$/i`
- [x] N': `/n'/gi` → `/^n'$/i`
- [x] K': `/(k'|co)/gi` → `/^(k'|co)$/i`
- [x] D': `/d'/gi` → `/^d'$/i`
- [x] Regression test: `"mininu i gatu"` → `"mininu e gatu"` after fix

### Technical Notes

The autofix is applied to `matchedWord` only at `linter.ts:122`, so it's currently safe. Anchoring is defensive.

### Verification Evidence

- Code: `function-words.ts:28,49,69,89,122` — all 5 patterns anchored
- Test: `linter.test.ts:176-227` — autofix tested via applyFix()

---

## T-02: Fix Preservation Check Position

**Type**: bug
**Priority**: P0 (critical)
**Effort**: S
**Dependencies**: none
**Wave**: 1
**Files**: `packages/text-core/src/qc/preservation.ts`, `packages/skrebe-web/src/components/IssuesPanel.tsx`
**Status**: ✅ COMPLETE

### Description

Change missing preservation annotations from `start: targetLength, end: targetLength` to `start: 0, end: 0` as a document-level sentinel. Update IssuesPanel to display "Doc" for these.

### Acceptance Criteria

- [x] `createMissingAnnotation` uses `start: 0, end: 0`
- [x] IssuesPanel displays "Doc" for zero-length annotations
- [x] Clicking annotation navigates to document start

### Technical Notes

Change at L118-122 in preservation.ts. IssuesPanel `getLineNumber` function needs to handle `start === end === 0`.

### Verification Evidence

- Code: `preservation.ts:118-123` — sentinel position
- Code: `IssueRow.tsx:70` — displays "Doc" when lineNumber === 0
- Test: `preservation.test.ts:109-121`
- UI Demo: Screenshot `demo-09-issues-severity.png` shows "Doc" label

---

## T-03: Fix Glossary Check Positions

**Type**: bug
**Priority**: P0 (critical)
**Effort**: S
**Dependencies**: none
**Wave**: 1
**Files**: `packages/text-core/src/qc/glossary.ts`
**Status**: ✅ COMPLETE

### Description

For `should` violations, locate the non-preferred term in the target with regex (same approach as `checkAvoidPolicy` at L84-115). For `must` violations, use `start: 0, end: 0`.

### Acceptance Criteria

- [x] `should` violations point at the non-preferred term's position
- [x] `must` violations use `start: 0, end: 0`
- [x] `avoid` violations unchanged

### Technical Notes

For `should`: iterate targets to find which non-preferred term matched, then scan target text with regex to get position. Follow the `checkAvoidPolicy` pattern.

### Verification Evidence

- Code: `glossary.ts:159-162` (must=sentinel), `:189-190` (should=term pos)
- Test: `glossary.test.ts:69-73,99-106,136-141`

---

## T-04: Version Delete Confirmation

**Type**: bug
**Priority**: P1 (high)
**Effort**: S
**Dependencies**: none
**Wave**: 1
**Files**: `packages/skrebe-web/src/components/VersionHistoryPanel.tsx`
**Status**: ✅ COMPLETE

### Description

Add `deleteTarget` state and `DeleteVersionDialog` following `RestoreDialog` pattern. Use destructive button styling.

### Acceptance Criteria

- [x] Delete opens confirmation dialog
- [x] Dialog shows version info and warning
- [x] Confirm uses `bg-destructive` styling
- [x] Escape/Cancel closes without deleting

### Technical Notes

Mirror `restoreTarget` state at L42. Create inline dialog or extract to component.

### Verification Evidence

- Code: `VersionHistoryPanel.tsx:221-287` — DeleteVersionDialog component
- UI Demo: Screenshot `demo-04-delete-dialog.png` shows confirmation dialog with red Delete button

---

## T-05: Sidebar Search

**Type**: task
**Priority**: P2 (medium)
**Effort**: S
**Dependencies**: none
**Wave**: 1
**Files**: `packages/skrebe-web/src/components/Sidebar.tsx`
**Status**: ✅ COMPLETE

### Description

Wire up the search input at L54-58. Add controlled state, filter bundles by title, update count.

### Acceptance Criteria

- [x] Input is controlled with `value` + `onChange`
- [x] Drafts filtered case-insensitively by title
- [x] Count badge updates during search

### Technical Notes

Reference `Home.tsx` L16-21 for working search pattern.

### Verification Evidence

- Code: `Sidebar.tsx:25-33,66-73` — controlled input + case-insensitive filter
- UI Demo: Playwright verified typing "xyz" changed badge from "1" to "0"

---

## T-06: Import Error Details

**Type**: bug
**Priority**: P2 (medium)
**Effort**: S
**Dependencies**: none
**Wave**: 1
**Files**: `packages/skrebe-web/src/app/page.tsx`
**Status**: ✅ COMPLETE

### Description

Replace generic alert at L56 with actual error message.

### Acceptance Criteria

- [x] Shows `"Failed to import file: {actual error}"`

### Technical Notes

`err instanceof Error ? err.message : 'Unknown error'`

### Verification Evidence

- Code: `page.tsx:54-57` — shows actual error message

---

## T-07: Unsaved Changes Indicator

**Type**: task
**Priority**: P1 (high)
**Effort**: M
**Dependencies**: none
**Wave**: 1
**Files**: `packages/skrebe-web/src/app/editor/[id]/page.tsx`, `packages/skrebe-web/src/components/Header.tsx`
**Status**: ✅ COMPLETE

### Description

Track last-saved text, compute `isDirty`, show dot in Header, add `beforeunload`.

### Acceptance Criteria

- [x] Orange dot visible when unsaved changes exist
- [x] Dot disappears after save
- [x] `beforeunload` warns on navigation when dirty
- [x] Autosave clears dirty state

### Technical Notes

Use `useRef` for lastSavedText. Compare source+target text. Pass `isDirty` to Header.

### Verification Evidence

- Code: `editor/[id]/page.tsx:65-67,117-124` — isDirty state + beforeunload
- Code: `Header.tsx:71-73` — bg-warning dot
- UI Demo: Playwright found `bg-warning` element in DOM

---

## T-08: QC Test Coverage

**Type**: test
**Priority**: P1 (high)
**Effort**: M
**Dependencies**: T-01, T-02, T-03
**Wave**: 2
**Files**: `packages/text-core/src/qc/glossary.test.ts` (new), `packages/text-core/src/qc/preservation.test.ts` (new), `packages/text-core/src/qc/pipeline.test.ts` (new)
**Status**: ✅ COMPLETE

### Description

Write tests for GlossaryCheck, PreservationCheck, and CheckPipeline to lock down correct behavior before refinements.

### Acceptance Criteria

- [x] GlossaryCheck: must, should, avoid policies tested
- [x] GlossaryCheck: empty glossary, position accuracy
- [x] PreservationCheck: all pattern types (number, url, email, handle, date, id)
- [x] PreservationCheck: present vs missing items
- [x] CheckPipeline: overlap resolution, aggregation, sorting

### Technical Notes

Use vitest. Follow existing test patterns in `linter.test.ts`.

### Verification Evidence

- `glossary.test.ts` — 18 tests
- `preservation.test.ts` — 19 tests
- `pipeline.test.ts` — 14 tests
- All 138 tests passing

---

## T-09: Function Word Edge Cases

**Type**: bug
**Priority**: P2 (medium)
**Effort**: S
**Dependencies**: T-08
**Wave**: 2
**Files**: `packages/text-core/src/alupec/rules/function-words.ts`
**Status**: ✅ COMPLETE

### Description

Fix i→e at line start and apostrophe rules after punctuation.

### Acceptance Criteria

- [x] i→e pattern: `/(?<=\s|^)i(?=\s)/gim`
- [x] Apostrophe lookbehind: `(?<=^|\s|[.,!?:;])`
- [x] Tests for line-start and post-punctuation cases

### Verification Evidence

- Code: `function-words.ts:119` — `/gim` multiline flag
- Code: `function-words.ts:26,46,67,87` — punctuation lookbehinds
- Test: `linter.test.ts:118-148`

---

## T-10: Digraph False Positive Reduction

**Type**: refactor
**Priority**: P2 (medium)
**Effort**: S
**Dependencies**: T-08
**Wave**: 2
**Files**: `packages/text-core/src/alupec/wordlist.ts`
**Status**: ✅ COMPLETE

### Description

Skip low-confidence suggestions and add exception lists.

### Acceptance Criteria

- [x] Entries with confidence < 0.5 skipped in findDjForm/findLhForm/findNhForm
- [x] `DJ_EXCEPTIONS`, `LH_EXCEPTIONS`, `NH_EXCEPTIONS` sets added
- [x] `findDjForm('ja')` returns null

### Verification Evidence

- Code: `wordlist.ts:231-256` — MIN_SUGGESTION_CONFIDENCE + exception sets
- Test: `wordlist.test.ts:91-112`, `linter.test.ts:90-98`

---

## T-11: TMA Threshold Tuning

**Type**: refactor
**Priority**: P2 (medium)
**Effort**: S
**Dependencies**: T-08
**Wave**: 2
**Files**: `packages/text-core/src/alupec/rules/tma-consistency.ts`
**Status**: ✅ COMPLETE

### Description

Lower MIN_OCCURRENCES from 3 to 2.

### Acceptance Criteria

- [x] 2 `ta` + 1 `sta` flags inconsistency
- [x] Single-marker documents not flagged
- [x] Updated tests

### Verification Evidence

- Code: `tma-consistency.ts:23` — `MIN_OCCURRENCES = 2`
- Test: `tma-consistency.test.ts:72-79`

---

## T-12: Dialect-Aware Validation

**Type**: feature
**Priority**: P1 (high)
**Effort**: L
**Dependencies**: T-09, T-10, T-11
**Wave**: 3
**Files**: `packages/text-core/src/bundle/types.ts`, `packages/text-core/src/alupec/types.ts`, `packages/text-core/src/alupec/linter.ts`, `packages/text-core/src/alupec/rules/tma-consistency.ts`, `packages/text-core/src/alupec/wordlist.ts`, `packages/skrebe-web/src/app/editor/[id]/page.tsx`, `packages/skrebe-web/src/hooks/useAnnotations.ts`
**Status**: ✅ COMPLETE

### Description

Thread dialect preference from UI through to linter. Focus on consistency within a document.

### Acceptance Criteria

- [x] `dialect_preference` field in BundleMeta
- [x] `dialect` field in ALUPECRule
- [x] Linter accepts `{ dialect }` option
- [x] TMA: Sotavento→ta/sta/sa, Barlavento→ta/sata/tita
- [x] Wordlist: `getEntriesByDialect()` function
- [x] UI: dialect persisted in bundle, triggers re-check

### Verification Evidence

- Code: `types.ts:60`, `linter.ts:42-49`, `tma-consistency.ts:17-21`, `useAnnotations.ts:108`
- UI Demo: Screenshot `demo-10-dialect-barlavento.png` shows dialect toggle working (issue count changed from 5 to 4)

---

## T-13: Glossary Panel

**Type**: feature
**Priority**: P1 (high)
**Effort**: M
**Dependencies**: T-03
**Wave**: 4
**Files**: `packages/skrebe-web/src/components/GlossaryPanel.tsx` (new)
**Status**: ✅ COMPLETE

### Description

Collapsible aside panel following IssuesPanel/VersionHistoryPanel structure.

### Acceptance Criteria

- [x] Header with count badge and add/collapse buttons
- [x] Entry list with source, targets, policy badge
- [x] Hover edit/delete actions
- [x] Empty state with CTA

### Verification Evidence

- Code: `GlossaryPanel.tsx:23-256`
- UI Demo: Screenshot `demo-06-glossary-panel.png` shows panel with 3 entries, Must/Should/Avoid badges, Import/Export buttons

---

## T-14: Glossary Entry Form

**Type**: feature
**Priority**: P1 (high)
**Effort**: M
**Dependencies**: T-13
**Wave**: 4
**Files**: `packages/skrebe-web/src/components/GlossaryEntryForm.tsx` (new)
**Status**: ✅ COMPLETE

### Description

Dialog for adding/editing glossary entries. Follows RestoreDialog pattern.

### Acceptance Criteria

- [x] Source, targets, policy radio, notes fields
- [x] Validation (source required, one target minimum)
- [x] nanoid() for new entry IDs
- [x] Edit mode populates existing values

### Verification Evidence

- Code: `GlossaryEntryForm.tsx:20-204`
- UI Demo: Screenshot `demo-07-glossary-form.png` shows form with all fields and policy radio buttons

---

## T-15: Editor Integration

**Type**: feature
**Priority**: P1 (high)
**Effort**: M
**Dependencies**: T-14
**Wave**: 4
**Files**: `packages/skrebe-web/src/app/editor/[id]/page.tsx`
**Status**: ✅ COMPLETE

### Description

Wire glossary panel into editor with shortcuts and Header button.

### Acceptance Criteria

- [x] `RightPanel` type includes `'glossary'`
- [x] Cmd+Shift+G toggles panel
- [x] Cmd+K adds selection to glossary
- [x] CRUD updates bundle and re-runs checks
- [x] "Glossary" button in Header

### Verification Evidence

- Code: `editor/[id]/page.tsx:29,248-275,373-396,507-599`
- UI Demo: Screenshots show Glossary button in header and functional panel

---

## T-16: Remove SAMPLE_GLOSSARY

**Type**: task
**Priority**: P2 (medium)
**Effort**: S
**Dependencies**: T-15
**Wave**: 4
**Files**: `packages/skrebe-web/src/lib/storage/bundles.ts`
**Status**: ✅ COMPLETE

### Description

Remove hardcoded sample. New bundles start with empty glossary.

### Acceptance Criteria

- [x] SAMPLE_GLOSSARY constant removed
- [x] `createBundle()` produces `glossary: []`

### Verification Evidence

- Code: `bundles.ts:31` — `glossary: []`
- Grep: Zero references to SAMPLE_GLOSSARY in codebase

---

## T-17: CSV Import/Export

**Type**: feature
**Priority**: P2 (medium)
**Effort**: M
**Dependencies**: T-16
**Wave**: 4
**Files**: `packages/skrebe-web/src/lib/storage/glossary-io.ts` (new)
**Status**: ✅ COMPLETE

### Description

Export glossary as CSV and JSON. Import with validation.

### Acceptance Criteria

- [x] CSV export: source, targets, policy, notes columns
- [x] JSON export: `.glossary.json` lossless format
- [x] CSV import: parse, validate, assign new IDs
- [x] Buttons in GlossaryPanel footer

### Verification Evidence

- Code: `glossary-io.ts` — 4 functions (exportGlossaryCSV, exportGlossaryJSON, importGlossaryCSV, importGlossaryJSON)
- UI Demo: Import/Export buttons visible in glossary panel footer

---

## T-18: Accessibility

**Type**: task
**Priority**: P1 (high)
**Effort**: M
**Dependencies**: none
**Wave**: 5
**Files**: `Header.tsx`, `Sidebar.tsx`, `VersionRow.tsx`, `VersionHistoryPanel.tsx`, `IssuesPanel.tsx`
**Status**: ✅ COMPLETE

### Description

Add aria-labels, severity shapes, and live regions.

### Acceptance Criteria

- [x] All icon buttons have `aria-label` matching `title`
- [x] Severity: error=circle, warning=triangle, info=square
- [x] Save status in `aria-live="polite"` region

### Verification Evidence

- Code: `Header.tsx:54,170,198,208`, `IssueRow.tsx:52,84-104`, `Sidebar.tsx:52,148`, `VersionRow.tsx:136,147,158`
- UI Demo: Screenshot `demo-09-issues-severity.png` shows circle (error) and triangle (warning) shapes
