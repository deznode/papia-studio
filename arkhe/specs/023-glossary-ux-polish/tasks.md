# Glossary & Terminology UX Polish — Tasks

**Spec:** 023-glossary-ux-polish
**Total Tasks:** 6
**Estimated Effort:** ~8-14 hours

---

## Wave 1: Inline "Add to Dictionary" (FR-001)

### T-01: Add "Add to Dictionary" Button in Hover Tooltip

**Type:** feature
**Priority:** P1
**Effort:** S (1-2h)
**Status:** Done
**Dependencies:** none
**Files:** `packages/skrebe-web/src/components/AnnotationTooltip.tsx`

#### Description

After the "Apply fix" button block (~line 168), add a conditional "Add to dictionary" button when `annotation.type === 'alupec' && data?.found`. On click: `suggestionBridge.addToWordList(data.found)`.

#### Acceptance Criteria

- [ ] Button appears below "Apply fix" for ALUPEC annotations with `data.found`
- [ ] Button uses class `cm-lint-tooltip-dict-btn`
- [ ] Clicking calls `suggestionBridge.addToWordList(data.found)`
- [ ] Both "Apply fix" and "Add to dictionary" can appear on the same annotation

---

### T-02: Style the Dictionary Button

**Type:** task
**Priority:** P2
**Effort:** XS (<1h)
**Status:** Done
**Dependencies:** [T-01]
**Files:** `packages/skrebe-web/src/app/globals.css`

#### Description

Add `.cm-lint-tooltip-dict-btn` CSS class — secondary button style (transparent bg, border, muted text, hover highlight).

#### Acceptance Criteria

- [ ] `.cm-lint-tooltip-dict-btn` styled as secondary action (visually subordinate to "Apply fix")
- [ ] Works in both light and dark mode

---

### T-03: Add "Add to Dictionary" Action in IssueRow

**Type:** feature
**Priority:** P1
**Effort:** S (1-2h)
**Status:** Done
**Dependencies:** none
**Files:** `packages/skrebe-web/src/components/IssueRow.tsx`

#### Description

Add `onAddToWordList?: () => void` prop. Render a hover-visible book icon button before the dismiss button, only when the prop is provided.

#### Acceptance Criteria

- [ ] `onAddToWordList` prop accepted
- [ ] Book icon button appears on hover, before dismiss button
- [ ] Button only renders when prop is provided
- [ ] Clicking calls `onAddToWordList()` (with `e.stopPropagation()`)

---

### T-04: Thread Handler Through IssuesPanel + Wire in page.tsx

**Type:** feature
**Priority:** P1
**Effort:** M (2-4h)
**Status:** Done
**Dependencies:** [T-01, T-03]
**Files:** `packages/skrebe-web/src/components/IssuesPanel.tsx`, `packages/skrebe-web/src/app/editor/[id]/page.tsx`

#### Description

- Add `onAddToWordList?: (annotation: Annotation) => void` prop to IssuesPanel. Pass to IssueRow only for ALUPEC annotations with `data?.found`.
- In `page.tsx`: create `handleAddToWordList` callback (extract word from `annotation.data.found`, call `UserWordService.create()`, `refreshUserWords()`, `toast.success`). Wire `suggestionBridge.addToWordList` in the bridge useEffect. Pass `onAddToWordList` to both IssuesPanel instances.

#### Acceptance Criteria

- [ ] IssuesPanel accepts and forwards `onAddToWordList` to matching IssueRows
- [ ] `handleAddToWordList` adds word via UserWordService, refreshes, shows toast
- [ ] `suggestionBridge.addToWordList` is wired in the bridge useEffect
- [ ] Both desktop and mobile IssuesPanel instances receive the handler

---

## Wave 2: Global Glossary Scope Selection (FR-002)

### T-05: Add Scope Toggle to GlossaryEntryForm

**Type:** feature
**Priority:** P1
**Effort:** S (1-2h)
**Status:** Done
**Dependencies:** none
**Files:** `packages/skrebe-web/src/components/GlossaryEntryForm.tsx`

#### Description

Add segmented control: "All documents" (globe icon, `scope: 'global'`) vs "This document only" (doc icon, `scope: 'bundle'`). Default to `'global'`. Accept `initialScope?: 'global' | 'bundle'` prop. Change `onSave` signature to `onSave(entry: GlossaryEntry, scope: 'global' | 'bundle')`.

#### Acceptance Criteria

- [ ] `initialScope` prop controls default selection (defaults to `'global'`)
- [ ] Segmented control renders with two options and icons
- [ ] `onSave` is called with `(entry, scope)` — scope as second argument
- [ ] Editing an entry uses the correct initial scope from `_origin`

---

### T-06: Route Save by Scope in page.tsx

**Type:** feature
**Priority:** P1
**Effort:** M (2-4h)
**Status:** Done
**Dependencies:** [T-05]
**Files:** `packages/skrebe-web/src/app/editor/[id]/page.tsx`

#### Description

Create `handleScopedGlossarySave(entry, scope)` that routes to `handleGlobalGlossarySave` or `handleGlossarySave` based on scope. Detect scope changes on edit and migrate (delete from old, save to new). Compute `initialScope` from `effectiveGlossary` entry's `_origin`. Replace `onSave={handleGlossarySave}` with the scoped handler.

#### Acceptance Criteria

- [ ] New entries save to correct location based on scope
- [ ] Editing with changed scope migrates entry (delete old, create new)
- [ ] `initialScope` computed from `_origin` field when editing
- [ ] GlossaryEntryForm receives scoped `onSave` and `initialScope` props

---

## Verification

1. **Tooltip "Add to dictionary":** Hover ALUPEC-flagged word → click button → word added, annotation disappears, toast confirms
2. **Panel "Add to dictionary":** IssuesPanel → ALUPEC row → hover → book icon → same behavior
3. **Global scope default:** Add glossary entry → "All documents" selected by default → save → global badge
4. **Per-bundle scope:** Switch to "This document only" → save → no global badge
5. **Scope migration:** Edit global entry → change to bundle → save → entry moves
6. **Tests:** `pnpm test:web` passes
7. **Build:** `pnpm build:web` passes
