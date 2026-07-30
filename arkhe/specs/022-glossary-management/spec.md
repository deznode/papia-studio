# Glossary Management UX Enhancements — Specification

**ID:** 022-glossary-management
**Created:** 2026-03-12
**Status:** Complete (Waves 1-5); Bug fixes applied; Verified
**Source Stories:** [GLO-001 through GLO-006](../../roadmap/requirements/glossary-management-stories.md)
**Architecture:** [Glossary Management Architecture](../../roadmap/glossary-management-architecture.md)

---

## Overview

Enhance Skrebe's existing glossary system with inline term highlighting, add-from-selection, autocomplete suggestions, and global glossary support. Core glossary infrastructure (storage, QC pipeline, panel UI, import/export) is already built — this work is UX enhancement.

---

## Requirements

### FR-001: Add to Glossary from Text Selection (GLO-002)

**Description:** Allow translators to select text in either editor and add it to the glossary via keyboard shortcut, pre-filling the glossary entry form.
**Acceptance Criteria:**

- [ ] Selecting text in the source editor and pressing the shortcut opens `GlossaryEntryForm` with `source` field pre-filled
- [ ] Selecting text in the target editor and pressing the shortcut opens `GlossaryEntryForm` with `targets[0]` field pre-filled
- [ ] With no text selected, the shortcut opens the form empty (same as current "Add" behavior)
- [ ] Source editor's `EditorView` is accessible from `page.tsx` via a new `sourceEditorRef`

### FR-002: Inline Term Highlighting in Source Editor (GLO-001)

**Description:** Underline glossary terms in the source (English) editor so translators can see at a glance which terms have glossary coverage.
**Acceptance Criteria:**

- [ ] Glossary `source` terms are underlined (blue, dotted) in the source editor via CodeMirror decorations
- [ ] `avoid`-policy terms in the target editor are highlighted with a distinct red/warning underline
- [ ] Hovering a highlighted term shows a tooltip with target terms and policy
- [ ] Highlighting updates within the existing 300ms debounce cycle (no additional lag)
- [ ] Works with 100+ glossary entries without perceptible performance impact

### FR-003: Autocomplete in Target Editor (GLO-003)

**Description:** Show glossary term suggestions as the translator types in the target (Kriolu) editor.
**Acceptance Criteria:**

- [ ] Typing 2+ characters matching a glossary `targets[]` prefix shows a dropdown
- [ ] Dropdown shows matching terms with source term and policy info
- [ ] Enter accepts the selected suggestion; Escape dismisses
- [ ] Glossary suggestions appear first, visually distinguished from any other completions
- [ ] Registration via `languageData` so future sources (TM, knowledge graph) can slot in

### FR-004: Global Glossary (GLO-004)

**Description:** Provide a shared glossary that applies across all bundles, merged with per-bundle entries.
**Acceptance Criteria:**

- [ ] Global glossary entries appear merged with per-bundle entries in GlossaryPanel
- [ ] Per-bundle entries take precedence when the same source term exists in both
- [ ] `.papia.json` export includes only per-bundle entries (global stays device-local)
- [ ] CSV import into global glossary is available across all bundles immediately
- [ ] Dexie v3 migration adds `globalGlossary` table without data loss to existing tables

---

## Out of Scope (Deferred)

- **GLO-005: TBX Import** — TBX-Basic XML parsing, lower priority
- **GLO-006: Fuzzy Term Matching** — Plural/spelling variation matching, lower priority

---

## Constraints

### Performance

- Source editor highlighting must not add latency beyond the existing 300ms debounce
- `DecorationSet.map(tr.changes)` for O(log n) position shifts on keystrokes; full rebuild only on glossary data changes
- Autocomplete source reads from in-memory ref (zero-latency local lookup)

### Compatibility

- Must not break existing `lintField` decorations in the target editor
- Must not break existing `Cmd+K` (add to word list) or `Cmd+Shift+G` (toggle glossary panel) shortcuts
- Dexie v3 migration must re-declare all existing tables to prevent data loss

### Dependencies

- `@codemirror/autocomplete` — new dependency for GLO-003
- `@codemirror/search` — `SearchCursor` for GLO-001 term matching (verify if already available)

### Architecture Constraints

- Module-level singletons for `StateEffect.define()` and `StateField.define()` (per-render definitions break `effect.is()` checks)
- Ref-closure pattern for autocomplete (not Compartment — `Compartment.reconfigure()` closes active dropdown)
- Single `useLiveQuery` for global glossary merge (not separate hooks + useMemo)
