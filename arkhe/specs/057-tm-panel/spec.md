# Translation Memory Panel (G7) Specification

**ID:** 057-tm-panel
**Created:** 2026-06-18
**Status:** In Progress

---

## Overview

An in-editor Translation Memory panel — a Reference-class right panel that lets the
user see, search, manage, and **reuse** stored TM entries, including a context-aware
"insert from memory" for the current paragraph (CAT-tool pattern). Closes gap **G7**
of the TM feasibility spike; last remaining chunk of backlog **S11**.

---

## Requirements

### FR-001: TM panel registration

**Description:** Register a new `"tm"` Reference-class right panel, reachable from the editor's activity strip with a badge showing the TM entry count, eligible for Feature-C "Open beside" dual-pane.
**Acceptance Criteria:**

- [ ] `"tm"` added to the `RightPanel` union (`types.ts`).
- [ ] Activity-strip item (icon + label + shortcut) appears in `PanelIconStrip`; badge shows live TM count.
- [ ] TM classified as a REFERENCE panel in `panel-companions.ts` (pairs with Issues/Proofread).
- [ ] Selecting it renders the panel via `renderSecondaryPanel()`; closing returns to `"none"`.

### FR-002: Browse list ("All memory" region)

**Description:** List TM entries showing source → target, match band/confidence, and origin (bundle), most-recently-updated first.
**Acceptance Criteria:**

- [ ] Each row shows source text, target text, and a confidence/band indicator.
- [ ] Rows sorted by `updatedAt` descending.
- [ ] List is reactive (Dexie live-query) — reflects new approvals and deletes without reload.
- [ ] Renders in **both** monolingual and bilingual modes.

### FR-003: Scope toggle (global ↔ this document)

**Description:** Default to all TM entries across documents, with a toggle to filter to the current bundle.
**Acceptance Criteria:**

- [ ] Default scope = global (`getAll`).
- [ ] A toggle filters to the current bundle (`getByBundle(bundleId)`).
- [ ] Scope choice is session-local (not persisted); resets per editor open. Empty-bundle filter shows the "none in this document" empty state.

### FR-004: Search / filter

**Description:** A text filter narrows the list by matching source or target text.
**Acceptance Criteria:**

- [ ] Filter input narrows visible rows as the user types (case-insensitive, source + target).
- [ ] Combines with the scope toggle (filters within the active scope).
- [ ] No-results empty state when the query matches nothing.

### FR-005: Manage — delete + clear-all

**Description:** Remove a single entry or clear the entire TM, with confirmation for the destructive clear.
**Acceptance Criteria:**

- [ ] Per-row delete (`TranslationMemoryService.delete`) removes the entry; list updates reactively.
- [ ] Clear-all action behind a `ConfirmDialog` calls `clearAll()`.
- [ ] No inline target editing in v1 (entries remain approval-derived).

### FR-006: Insert from memory (context-aware, bilingual only)

**Description:** Surface TM matches for the paragraph the cursor is in and let the user insert a stored translation into the active target paragraph. CAT-tool "Matches for this paragraph" region.
**Acceptance Criteria:**

- [ ] In **bilingual** mode, a "Matches for this paragraph" region shows top `tmLookup` results for the parallel source paragraph at the cursor, with band/score.
- [ ] Insert (via click and a keyboard shortcut) writes the entry's target into the active target paragraph through a CM6 dispatch.
- [ ] If the active paragraph is non-empty, insertion is confirm-guarded (replace vs cancel).
- [ ] Clicking any "All memory" row also inserts its target at the cursor (same confirm-replace).
- [ ] In **monolingual** mode the context-matches region is hidden (no source to key on); the browse/manage region still works.

### FR-007: Empty states

**Description:** Clear empty states for the distinct "nothing yet" conditions.
**Acceptance Criteria:**

- [ ] No TM entries at all → onboarding empty state explaining TM fills from approved segments.
- [ ] This-document filter with no bundle entries → scoped empty state.
- [ ] No search results → search empty state.
- [ ] No paragraph matches (bilingual) → quiet "no matches for this paragraph".

### FR-008: Mobile parity

**Description:** TM panel reachable on mobile via the overflow tab + bottom sheet, mirroring other panels.
**Acceptance Criteria:**

- [ ] `MobileTabBar` overflow gains a TM tab with badge count.
- [ ] Panel renders `embedded` inside the mobile `BottomSheet` (no docked chrome).
- [ ] Tap targets ≥44px; insert + delete reachable on touch.

### FR-009: Accessibility

**Description:** Keyboard + screen-reader support consistent with existing panels.
**Acceptance Criteria:**

- [ ] Panel is keyboard-navigable; rows/actions focusable with visible focus rings.
- [ ] Destructive actions announce via confirm dialog; list has appropriate aria roles/labels.
- [ ] axe-core scan on the panel passes (no new violations).

---

## Visual Direction

**Route:** Claude Design link (to follow) — implementation MUST follow the existing panel pattern.

**Notes / reference:** Final visuals to be designed via claude-design and provided before/within Phase 4. The panel inherits the established docked-panel chrome and design-system tokens; it is NOT a net-new visual language. Correct grounding for the design step is captured in `reuse-matrix.md` → **Design Context** (GlossaryPanel chrome anchors, design-system tokens, REFERENCE-panel placement, two-region layout). Until the Claude design lands, build against the GlossaryPanel/IssuesPanel pattern.

---

## Constraints

### Performance

- `getAll()` loads the whole `translationMemory` table into memory (spike G8, Low severity) — acceptable at current corpus sizes; no virtualization in v1. Search/filter is in-memory over the loaded set.

### Security

- Local-only feature (IndexedDB). No network, no LLM call, no prompt changes → zero impact on prompt-cache invariance or rate limits.

### Compatibility

- No Dexie schema change; reuses the existing `translationMemory` table (schema v5) and `TranslationMemoryService`.
- Additive only: empty TM and existing flows behave exactly as before.
- Mode-aware: context-matches region bilingual-only; browse/manage region both modes.

### Dependencies

- Reuses `TranslationMemoryService`, `tmLookup` (`@papia/text-core`), `deriveSegments`, CM6 editor dispatch, `ConfirmDialog`, `PanelSplitButton`, `dexie-react-hooks` `useLiveQuery`.
- G5 (threshold slider + count + Export TMX) already shipped — panel complements, does not duplicate.
