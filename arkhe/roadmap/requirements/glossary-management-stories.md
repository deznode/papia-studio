# Theme 3: Glossary Management UI — User Stories

**Date:** 2026-03-11
**Theme:** Skrebe Backlog Theme 3
**Source:** Product analysis of current glossary implementation vs. CAT tool research

> **Implementation Status (verified 2026-05-08):** GLO-001, GLO-003, GLO-004 shipped. GLO-002 still open (sourceEditorRef plumbed but no selection-aware handler). GLO-005 / GLO-006 remain deferred per "Could-have" priority. See [`../glossary-management-architecture.md`](../glossary-management-architecture.md) for the per-story evidence map.

---

## Context

The backlog (Theme 3) described glossary as "hardcoded `SAMPLE_GLOSSARY`" — this is **outdated**. Significant glossary infrastructure is already built:

| Capability                                             | Status |
| ------------------------------------------------------ | ------ |
| `GlossaryEntry` type with `must/should/avoid` policies | Built  |
| `GlossaryCheck` in quality pipeline                    | Built  |
| Per-bundle glossary storage in IndexedDB               | Built  |
| GlossaryPanel sidebar with add/edit/delete             | Built  |
| CSV + JSON import/export                               | Built  |
| Glossary toggle via `Cmd+Shift+G`                      | Built  |
| Glossary context fed to LLM prompts                    | Built  |
| Glossary violations in annotation panel                | Built  |
| Mobile support (embedded in BottomSheet)               | Built  |

The remaining work is **UX enhancement**, not foundational.

---

## Must Have

### GLO-001: Inline Term Highlighting in Source Editor

**As a** translator editing a document,
**I want** glossary terms underlined in the source (English) editor,
**So that** I can see at a glance which terms have glossary coverage and ensure I use the correct translations.

**Acceptance Criteria:**

- **Given** a bundle with glossary entries containing `source` terms
- **When** the source editor renders text containing those terms
- **Then** matching terms are underlined (blue, dotted) via CodeMirror decorations

- **Given** a glossary entry with policy `avoid`
- **When** the `avoid` target term appears in the target editor
- **Then** the term is highlighted with a red/warning underline (distinct from `must`/`should`)

- **Given** a glossary with 100+ entries
- **When** the user types in either editor
- **Then** highlighting updates within the existing 300ms debounce cycle (no additional lag)

**Implementation Notes:**

- Same CodeMirror `Decoration` pattern used by ALUPEC linter
- Source editor currently has no decorations — this would be the first
- Match by case-insensitive whole-word boundary

---

### GLO-002: Add to Glossary from Text Selection

**As a** translator who notices a recurring term,
**I want** to select text in the source editor and add it to the glossary via keyboard shortcut or context action,
**So that** I can build my glossary without leaving the editing flow.

**Acceptance Criteria:**

- **Given** text is selected in the source editor
- **When** the user presses `Cmd/Ctrl+K` (or clicks an "Add to glossary" button)
- **Then** the glossary entry form opens with the `source` field pre-filled from the selection

- **Given** text is selected in the target editor
- **When** the user triggers the same action
- **Then** the form opens with the `targets[0]` field pre-filled from the selection

- **Given** no text is selected
- **When** the user presses `Cmd/Ctrl+K`
- **Then** the form opens empty (same as current "Add" button behavior)

**Implementation Notes:**

- The `GlossaryFormDialog` already exists and accepts initial values
- Need to read current selection from CodeMirror `EditorView.state.selection`
- `Cmd+K` is already wired for glossary panel toggle — may need `Cmd+Shift+K` instead, or repurpose if panel toggle has `Cmd+Shift+G`

---

## Should Have

### GLO-003: Autocomplete in Target Editor

**As a** translator typing in the target (Kriolu) editor,
**I want** glossary term suggestions to appear as I type,
**So that** I can insert the correct translation quickly without switching to the glossary panel.

**Acceptance Criteria:**

- **Given** the user types 2+ characters in the target editor
- **When** those characters match the prefix of a glossary `targets[]` entry
- **Then** a dropdown appears showing matching glossary terms with their source term and policy

- **Given** the autocomplete dropdown is visible
- **When** the user presses `Enter` or `Tab`
- **Then** the selected term replaces the current partial input

- **Given** the autocomplete dropdown is visible
- **When** the user presses `Escape` or continues typing past the match
- **Then** the dropdown dismisses

- **Given** glossary autocomplete and CodeMirror's default autocomplete
- **When** both would trigger
- **Then** glossary suggestions appear first, visually distinguished (e.g., book icon)

**Implementation Notes:**

- CodeMirror 6 has `@codemirror/autocomplete` extension with `autocompletion()` function
- Glossary terms become a `CompletionSource`
- Must not conflict with existing editor behavior

---

### GLO-004: Global Glossary (Shared Across Bundles)

**As a** translator working across multiple documents in the same domain,
**I want** a shared glossary that applies to all my bundles,
**So that** I don't have to re-enter the same terms for every new document.

**Acceptance Criteria:**

- **Given** the user creates glossary entries in the "Global" glossary
- **When** they open any bundle
- **Then** global entries appear merged with per-bundle entries in the GlossaryPanel

- **Given** a term exists in both global and per-bundle glossary with different targets
- **When** the quality checks run
- **Then** per-bundle entry takes precedence (override semantics)

- **Given** the user exports a bundle as `.papia.json`
- **When** the export includes glossary
- **Then** only per-bundle entries are included (global glossary stays local)

- **Given** the user imports a CSV into the global glossary
- **When** the import succeeds
- **Then** entries are available across all bundles immediately

**Implementation Notes:**

- New Dexie table: `globalGlossary` (same `GlossaryEntry` shape)
- Merge logic in `useAnnotations`: `[...globalEntries, ...bundleEntries]` with dedup by source term
- Settings page or GlossaryPanel tab to manage global vs. per-bundle
- Bundle export remains per-bundle only (portability)

---

## Could Have

### GLO-005: TBX Import

**As a** professional translator with existing termbases,
**I want** to import TBX-Basic files into Skrebe's glossary,
**So that** I can reuse my terminology work from other CAT tools.

**Acceptance Criteria:**

- **Given** a valid TBX-Basic XML file
- **When** the user selects it via the Import button
- **Then** entries are parsed and added to the glossary with source, target(s), and notes mapped

- **Given** a TBX file with entries in languages other than English and Kriolu
- **When** imported
- **Then** only `en` → `kea` (or `pt` as fallback) language pairs are extracted; others are skipped with a toast notification

**Implementation Notes:**

- Parse XML with `DOMParser` (browser-native)
- Map TBX `termType` (preferred/forbidden) → `GlossaryPolicy` (must/avoid)
- Start with TBX-Basic only; skip TBX-Core V3 complexity

---

### GLO-006: Fuzzy Term Matching

**As a** translator,
**I want** the glossary check to catch plural and minor spelling variations of defined terms,
**So that** I don't miss glossary violations due to inflected forms.

**Acceptance Criteria:**

- **Given** a glossary entry for "memory leak"
- **When** the source text contains "memory leaks" (plural)
- **Then** the term is still recognized and highlighted

- **Given** fuzzy matching is enabled
- **When** a near-match is found (edit distance ≤ 2)
- **Then** it's shown as a "possible match" (info severity, not error)

**Implementation Notes:**

- Simple approach: strip trailing `s`/`es` for English source matching
- For Kriolu targets: Kriolu has less morphological complexity, so exact match covers most cases
- Levenshtein distance for general fuzzy matching (optional, could be expensive on large glossaries)

---

## Priority Summary

| Story   | Priority | Value  | Effort | Dependencies                  |
| ------- | -------- | ------ | ------ | ----------------------------- |
| GLO-002 | **P1**   | High   | Low    | None                          |
| GLO-001 | **P2**   | High   | Medium | CodeMirror source decorations |
| GLO-003 | **P3**   | Medium | Medium | `@codemirror/autocomplete`    |
| GLO-004 | **P4**   | Medium | High   | New Dexie table, merge logic  |
| GLO-005 | **P5**   | Low    | Medium | XML parsing                   |
| GLO-006 | **P6**   | Low    | Medium | Fuzzy matching algorithm      |

**Recommended path:** GLO-002 → GLO-001 (single PR) → GLO-003 → GLO-004 (deferred)

---

## Cross-References

- [Skrebe Backlog Theme 3](../../../docs/skrebe/10-product/backlog.md#theme-3-glossary-management-ui)
- [Quality Checks Architecture](../../../docs/skrebe/20-architecture/quality-checks.md) — GlossaryCheck, types, integration
- [CAT Tool Glossary Research](../../../docs/skrebe/30-research/cat-tool-glossary-management.md) — OmegaT, memoQ, Trados, Smartcat, MateCat patterns
- [Design System](../../../docs/skrebe/10-product/design-system.md) — UI tokens for highlights and panels
