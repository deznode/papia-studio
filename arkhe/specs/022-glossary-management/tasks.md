# Glossary Management UX Enhancements — Tasks

**Spec:** 022-glossary-management
**Total Tasks:** 13
**Estimated Effort:** ~34-50 hours

---

## Wave 1 (Foundation — No Dependencies)

### T-01: Expose sourceEditorRef in SplitView

**Type**: task
**Priority**: P1 (high)
**Effort**: S (1-2h)
**Status**: COMPLETED
**Dependencies**: none
**Wave**: 1
**Files**: `packages/skrebe-web/src/components/SplitView.tsx`

#### Description

Add `sourceEditorRef` prop to `SplitView`, mirroring the existing `targetEditorRef` pattern. Forward to both source `<Editor>` instances (desktop at line 130, mobile at line 192).

#### Acceptance Criteria

- [ ] `SplitView` accepts `sourceEditorRef?: RefObject<EditorHandle | null>` prop
- [ ] Both source `<Editor>` renders receive the ref
- [ ] `page.tsx` creates `sourceEditorRef = useRef<EditorHandle | null>(null)` and passes it
- [ ] Existing `targetEditorRef` behavior is unchanged

#### Technical Notes

Mirror exact pattern from `targetEditorRef` at SplitView.tsx lines 150/241. The `EditorHandle` interface (Editor.tsx:30-32) exposes `getView(): EditorView | null`.

---

### T-02: Create glossary-decorations.ts Module

**Type**: feature
**Priority**: P1 (high)
**Effort**: L (4-8h)
**Status**: COMPLETED
**Dependencies**: none
**Wave**: 1
**Files**: `packages/skrebe-web/src/lib/editor/glossary-decorations.ts`

#### Description

Create a new CodeMirror extension module for source editor glossary term highlighting. Contains: `setGlossaryTerms` StateEffect, `glossaryDataField` (shared data store), `glossaryDecoField` (decoration StateField), `glossaryTooltip` (hover), and `updateGlossaryTerms()` dispatch helper.

#### Acceptance Criteria

- [ ] `setGlossaryTerms` StateEffect dispatches glossary entry array
- [ ] `glossaryDataField` stores raw `GlossaryEntry[]` (readable by decorations and future autocomplete)
- [ ] `glossaryDecoField` builds decorations using `SearchCursor` for case-insensitive whole-word matching
- [ ] On `setGlossaryTerms` effect → full rebuild via `buildGlossaryDecorations()`
- [ ] On `tr.docChanged` → `decos.map(tr.changes)` (O(log n) position shift, no full rebuild)
- [ ] `glossaryTooltip` shows target terms + policy on hover
- [ ] All `StateEffect.define()` and `StateField.define()` are module-level singletons

#### Technical Notes

Follow `lint-decorations.ts` pattern exactly (StateEffect → StateField → RangeSetBuilder → dispatch helper). Use `SearchCursor` from `@codemirror/search` for matching. Verify `@codemirror/search` availability in deps — may need explicit install. Decoration mark class: `.cm-glossary-term`.

---

### T-03: Enhance GlossaryEntryForm with Pre-fill Props

**Type**: feature
**Priority**: P1 (high)
**Effort**: S (1-2h)
**Status**: COMPLETED
**Dependencies**: none
**Wave**: 1
**Files**: `packages/skrebe-web/src/components/GlossaryEntryForm.tsx`

#### Description

Add `initialSource` and `initialTarget` optional props to `GlossaryEntryForm` so the add-from-selection feature can pre-populate the form without constructing a full `GlossaryEntry`.

#### Acceptance Criteria

- [ ] Form accepts `initialSource?: string` prop — seeds the source field when in add mode (no `entry`)
- [ ] Form accepts `initialTarget?: string` prop — seeds the first target field when in add mode
- [ ] Pre-fill props are ignored when `entry` is provided (edit mode)
- [ ] Existing add/edit behavior is unchanged when no pre-fill props are passed

#### Technical Notes

GlossaryEntryForm.tsx:63 initializes `source: entry?.source ?? ''`. Change to `source: entry?.source ?? initialSource ?? ''`. Same pattern for target. The form already auto-focuses the source field on open (line 102).

---

## Wave 2 (Integration — Depends on Wave 1)

### T-04: Wire Glossary Highlighting into Editor + Extensions

**Type**: feature
**Priority**: P1 (high)
**Effort**: M (2-4h)
**Status**: COMPLETED
**Dependencies**: [T-01, T-02]
**Wave**: 2
**Files**: `packages/skrebe-web/src/lib/editor/extensions.ts`, `packages/skrebe-web/src/components/Editor.tsx`, `packages/skrebe-web/src/components/SplitView.tsx`

#### Description

Wire the new `glossary-decorations.ts` module into the editor extension pipeline. Add `glossaryHighlighting` option to `createEditorExtensions()`. Accept `glossaryEntries` prop in `Editor.tsx` and dispatch `updateGlossaryTerms` in a `useEffect`. Pass `glossaryEntries` from `SplitView` to the source `<Editor>`.

#### Acceptance Criteria

- [ ] `createEditorExtensions({ glossaryHighlighting: true })` includes glossary StateFields and tooltip
- [ ] `Editor` component accepts `glossaryEntries?: GlossaryEntry[]` prop
- [ ] `useEffect` dispatches `updateGlossaryTerms(view, entries)` when `glossaryEntries` changes
- [ ] `SplitView` passes `glossaryEntries={glossary}` to source `<Editor>` only (not target)
- [ ] Source editor displays blue dotted underlines on matching glossary terms

#### Technical Notes

Follow the existing `annotations` prop → `useEffect` → `updateAnnotations(view, annotations)` pattern in Editor.tsx. The `glossaryHighlighting` option should include `glossaryDataField`, `glossaryDecoField`, and `glossaryTooltip` in the extensions array.

---

### T-05: Add Cmd+Shift+K Shortcut for Add-from-Selection

**Type**: feature
**Priority**: P1 (high)
**Effort**: M (2-4h)
**Status**: COMPLETED
**Dependencies**: [T-01, T-03]
**Wave**: 2
**Files**: `packages/skrebe-web/src/app/editor/[id]/page.tsx`

#### Description

Repurpose `Cmd+Shift+K` (currently "run quality checks" which duplicates save-on-edit) to "add to glossary from selection". Read selection from `sourceEditorRef` or `targetEditorRef`, pre-fill `GlossaryEntryForm`, and open it.

#### Acceptance Criteria

- [ ] `Cmd+Shift+K` reads selection from active editor (source or target)
- [ ] Selection from source editor → opens form with `initialSource` pre-filled
- [ ] Selection from target editor → opens form with `initialTarget` pre-filled
- [ ] No selection → opens form empty (same as current "Add" button)
- [ ] Previous `Cmd+Shift+K` behavior (manual QC run) is removed
- [ ] `handleGlossaryAdd` accepts optional `initialSource`/`initialTarget` parameters

#### Technical Notes

Follow the existing `Cmd+K` pattern at page.tsx:661-664: `ref.current?.getView()?.state.selection.main` → `doc.sliceString(from, to)`. Determine active editor by checking which has a non-empty selection (source first, then target). The `GlossaryFormDialog` is controlled by `isGlossaryFormOpen` state.

---

### T-06: Add Glossary CSS Styles

**Type**: task
**Priority**: P2 (medium)
**Effort**: S (1-2h)
**Status**: COMPLETED
**Dependencies**: [T-02]
**Wave**: 2
**Files**: `packages/skrebe-web/src/app/globals.css`

#### Description

Add CSS classes for glossary term decorations in the source editor and glossary tooltip styling.

#### Acceptance Criteria

- [ ] `.cm-glossary-term` renders a blue dotted underline (consistent with design system `--primary` token)
- [ ] `.cm-glossary-term-avoid` renders a red/warning dotted underline (uses `--destructive` token)
- [ ] `.cm-glossary-tooltip` matches existing lint tooltip styling pattern
- [ ] Styles work in both light and dark mode

#### Technical Notes

Reference existing `.cm-lint-error`, `.cm-lint-warning` styles in globals.css. Use `oklch()` color tokens from the design system. Dotted underline: `text-decoration: underline dotted`.

---

## Wave 3 (Autocomplete — Depends on Wave 2)

### T-07: Create glossary-completion.ts and Install Dependencies

**Type**: feature
**Priority**: P2 (medium)
**Effort**: L (4-8h)
**Status**: COMPLETED
**Dependencies**: [T-04]
**Wave**: 3
**Files**: `packages/skrebe-web/src/lib/editor/glossary-completion.ts`, `packages/skrebe-web/package.json`

#### Description

Install `@codemirror/autocomplete` and create `glossary-completion.ts` with `buildGlossarySource()` factory returning a `CompletionSource`. Uses ref-closure pattern (not Compartment) to read current glossary entries.

#### Acceptance Criteria

- [x] `@codemirror/autocomplete` is installed
- [x] `buildGlossarySource(getTerms)` returns a stable `CompletionSource` function
- [x] 2-char minimum match via `context.matchBefore(/[\p{L}\p{N}_]{2,}/u)` (Unicode-aware for Kriolu)
- [x] Completions include `label` (target), `detail` (source), `type: 'glossary'`, `boost: 10`
- [x] `section: { name: 'Glossary', rank: 1 }` for visual grouping
- [x] `validFor: /^[\p{L}\p{N}_]*$/u` for result reuse (Unicode-aware)

#### Technical Notes

The source function has a stable identity (created once) but reads current data via ref closure. Accept key is Enter (default CM6). Tab is NOT bound (semantic in Markdown). Ctrl+Space triggers explicit completion.

---

### T-08: Wire Autocomplete into Editor and Extensions

**Type**: feature
**Priority**: P2 (medium)
**Effort**: M (2-4h)
**Status**: COMPLETED
**Dependencies**: [T-07]
**Wave**: 3
**Files**: `packages/skrebe-web/src/lib/editor/extensions.ts`, `packages/skrebe-web/src/components/Editor.tsx`

#### Description

Wire `glossary-completion.ts` into the editor extension pipeline. Use `markdownLanguage.data.of({ autocomplete: glossarySource })` for extensible registration. Add ref-closure pattern in `Editor.tsx`.

#### Acceptance Criteria

- [x] `createEditorExtensions({ glossarySource })` registers via `markdownLanguage.data.of()`
- [x] Single `autocompletion({ activateOnTyping: true })` call in extension array
- [x] `Editor.tsx` creates `glossaryTermsRef` and `glossarySource` via `useMemo` (ref-closure)
- [x] Source function identity is stable across renders (never recreated)
- [x] Glossary completions appear when typing 2+ chars matching a target term prefix
- [x] `.cm-completionIcon-glossary` CSS class is added for custom icon

#### Technical Notes

Using `markdownLanguage.data.of()` instead of `autocompletion({ override })` allows future TM/knowledge graph sources to register independently. CM6 merges results automatically from all registered sources.

---

## Wave 4 (Global Glossary — Depends on Wave 2)

### T-09: Dexie v3 Schema + useEffectiveGlossary Hook

**Type**: feature
**Priority**: P2 (medium)
**Effort**: L (4-8h)
**Status**: COMPLETED
**Dependencies**: [T-04, T-05]
**Wave**: 4
**Files**: `packages/skrebe-web/src/lib/storage/db.ts`, `packages/skrebe-web/src/hooks/useEffectiveGlossary.ts`

#### Description

Add `globalGlossary` table to Dexie schema (v3 migration) and create `useEffectiveGlossary` hook that merges global + per-bundle entries via single `useLiveQuery`.

#### Acceptance Criteria

- [x] Dexie v3 schema adds `globalGlossary: 'id, source, policy'` table
- [x] v3 schema re-declares ALL existing tables (`bundles`, `userWords`) — omission would delete them
- [x] No `upgrade()` callback needed (table starts empty)
- [x] `useEffectiveGlossary(bundleGlossary)` returns merged `EffectiveGlossaryEntry[]`
- [x] Merge key: `entry.source.toLowerCase()` — per-bundle wins on conflict
- [x] Single `useLiveQuery` reads both tables atomically (no separate hooks + useMemo)

#### Technical Notes

Dexie instruments every IndexedDB read inside the `useLiveQuery` callback — both tables are observed. When either changes, the entire merge re-runs atomically. Follow the `UserWordService` pattern in `user-words.ts` for the global glossary service layer.

---

### T-10: Global Glossary Integration in page.tsx + GlossaryPanel

**Type**: feature
**Priority**: P2 (medium)
**Effort**: M (2-4h)
**Status**: COMPLETED
**Dependencies**: [T-09]
**Wave**: 4
**Files**: `packages/skrebe-web/src/app/editor/[id]/page.tsx`, `packages/skrebe-web/src/components/GlossaryPanel.tsx`

#### Description

Replace direct `bundle.glossary` references in `page.tsx` with `useEffectiveGlossary(bundleId)` for merged glossary data. Add visual distinction (badge/icon) in GlossaryPanel for global vs. per-bundle entries.

#### Acceptance Criteria

- [x] `page.tsx` uses `useEffectiveGlossary` for all glossary consumers (annotations, highlighting, autocomplete)
- [x] `GlossaryPanel` shows visual distinction for global vs. per-bundle entries
- [x] CRUD operations on per-bundle entries still save to `bundle.glossary`
- [x] `.papia.json` export includes only per-bundle entries (global stays device-local)
- [x] Global glossary management UI (add/edit/delete to global table)

#### Technical Notes

The `useEffectiveGlossary` hook returns merged entries but the panel needs to know the source (global vs. bundle) for display. Consider adding an `_origin: 'global' | 'bundle'` transient field to the merged entries, or pass both arrays separately to the panel.

---

## Dependency Diagram

```mermaid
graph LR
    subgraph Wave1[Wave 1 - Foundation]
        T01[T-01: sourceEditorRef]
        T02[T-02: glossary-decorations.ts]
        T03[T-03: GlossaryEntryForm pre-fill]
    end

    subgraph Wave2[Wave 2 - Integration]
        T04[T-04: Wire highlighting]
        T05[T-05: Cmd+Shift+K shortcut]
        T06[T-06: CSS styles]
    end

    subgraph Wave3[Wave 3 - Autocomplete]
        T07[T-07: glossary-completion.ts]
        T08[T-08: Wire autocomplete]
    end

    subgraph Wave4[Wave 4 - Global Glossary]
        T09[T-09: Dexie v3 + useEffectiveGlossary]
        T10[T-10: page.tsx + GlossaryPanel integration]
    end

    subgraph Wave5[Wave 5 - Testing]
        T11[T-11: Test decorations]
        T12[T-12: Test completion]
        T13[T-13: Test merge hook]
    end

    T01 --> T04
    T02 --> T04
    T01 --> T05
    T03 --> T05
    T02 --> T06
    T04 --> T07
    T07 --> T08
    T04 --> T09
    T05 --> T09
    T09 --> T10
    T02 --> T11
    T07 --> T12
    T09 --> T13
```

**Critical path:** T-02 → T-04 → T-07 → T-08

---

## Wave 5 (Testing — Depends on Implementation)

### T-11: Unit Tests for glossary-decorations.ts

**Type**: test
**Priority**: P2 (medium)
**Effort**: M (2-4h)
**Status**: COMPLETED
**Dependencies**: [T-02]
**Wave**: 5
**Files**: `packages/skrebe-web/src/lib/editor/__tests__/glossary-decorations.test.ts`

#### Description

Test `buildGlossaryDecorations(entries, docText)` — a pure function that takes glossary entries and document text, returns `{from, to}[]` ranges.

#### Acceptance Criteria

- [ ] Case-insensitive matching works
- [ ] Whole-word boundary matching (no partial matches)
- [ ] Overlapping terms handled correctly (longer match wins or dedup)
- [ ] Empty glossary returns empty decorations
- [ ] Special characters in glossary terms don't break matching
- [ ] Tests cover public API of `glossary-decorations.ts`

#### Technical Notes

Pure function testing — no CodeMirror EditorView needed. Test `buildGlossaryDecorations` directly with string inputs and verify range outputs. Follow existing test patterns in the project (Vitest).

---

### T-12: Unit Tests for glossary-completion.ts

**Type**: test
**Priority**: P2 (medium)
**Effort**: M (2-4h)
**Status**: COMPLETED
**Dependencies**: [T-07]
**Wave**: 5
**Files**: `packages/skrebe-web/src/lib/editor/__tests__/glossary-completion.test.ts`

#### Description

Test `buildGlossarySource` factory — verify prefix matching, 2-char minimum, `validFor`, and result shape.

#### Acceptance Criteria

- [ ] 2-char minimum: 1-char input returns null
- [ ] Prefix matching works correctly
- [ ] Result includes correct `label`, `detail`, `type`, `boost`, `section` fields
- [ ] `validFor` regex is `/^\w*$/`
- [ ] Empty glossary returns empty completions
- [ ] Tests cover public API of `glossary-completion.ts`

#### Technical Notes

Mock `CompletionContext` with `matchBefore()` returning controlled results. Test the factory function, not CM6 internals.

---

### T-13: Integration Tests for useEffectiveGlossary

**Type**: test
**Priority**: P2 (medium)
**Effort**: M (2-4h)
**Status**: COMPLETED
**Dependencies**: [T-09]
**Wave**: 5
**Files**: `packages/skrebe-web/src/hooks/__tests__/useEffectiveGlossary.test.ts`

#### Description

Test merge override semantics using `fake-indexeddb`: global + per-bundle → per-bundle wins.

#### Acceptance Criteria

- [ ] Per-bundle entry overrides global entry with same source term
- [ ] Global entries appear when no per-bundle override exists
- [ ] Empty global glossary returns only per-bundle entries
- [ ] Empty per-bundle glossary returns only global entries
- [ ] Both empty returns empty array
- [ ] Merge key is case-insensitive (`entry.source.toLowerCase()`)

#### Technical Notes

Use `fake-indexeddb` to set up Dexie tables. Test the hook's merge logic, not React rendering. May need `@testing-library/react` for hook testing, or extract merge logic into a pure function and test that directly.

---

## Summary

| Wave      | Tasks            | Effort  | Dependencies |
| --------- | ---------------- | ------- | ------------ |
| 1         | T-01, T-02, T-03 | S, L, S | none         |
| 2         | T-04, T-05, T-06 | M, M, S | Wave 1       |
| 3         | T-07, T-08       | L, M    | Wave 2       |
| 4         | T-09, T-10       | L, M    | Wave 2       |
| 5         | T-11, T-12, T-13 | M, M, M | Waves 1-4    |
| **Total** | 13 tasks         | ~34-50h |              |
