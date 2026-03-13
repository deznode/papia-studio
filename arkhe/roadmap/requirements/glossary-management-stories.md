# Theme 3: Glossary Management UI — User Stories

**Date:** 2026-03-11
**Theme:** Skrebe Backlog Theme 3
**Source:** Product analysis of current glossary implementation vs. CAT tool research

---

## Context

The backlog (Theme 3) described glossary as "hardcoded `SAMPLE_GLOSSARY`" — this is **outdated**. Significant glossary infrastructure is already built:

| Capability | Status |
|-----------|--------|
| `GlossaryEntry` type with `must/should/avoid` policies | Built |
| `GlossaryCheck` in quality pipeline | Built |
| Per-bundle glossary storage in IndexedDB | Built |
| GlossaryPanel sidebar with add/edit/delete | Built |
| CSV + JSON import/export | Built |
| Glossary toggle via `Cmd+Shift+G` | Built |
| Glossary context fed to LLM prompts | Built |
| Glossary violations in annotation panel | Built |
| Mobile support (embedded in BottomSheet) | Built |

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

### GLO-007: Glossary Gap Detection in Source Editor

**As a** translator reviewing AI-translated output,
**I want** source terms whose approved translation is missing from the target to be visually flagged,
**So that** I can catch accidental omissions or overwrites of correct glossary terms during post-editing.

**Research basis:** MateCat terminology QA, Volkart et al. "Source or Target First?" (JDMDH), Chen 2025 eye-tracking study. Post-editors tend toward monolingual editing and can accidentally overwrite correct glossary terms — visual gap detection in the source editor catches this before review.

#### Sub-stories

**GLO-007a: Visual Gap Indicator on Source Terms (Must)**

**As a** translator,
**I want** source terms with missing target translations to show a yellow/warning underline instead of the blue dotted baseline,
**So that** I can instantly see which glossary terms still need attention in the target.

**Acceptance Criteria:**

- **Given** a glossary entry with policy `must`, source "memory" and target "memória"
- **When** the target text does NOT contain "memória" (case-insensitive, whole-word)
- **Then** "memory" in the source editor shows a yellow dotted underline + amber background (class `cm-glossary-term-gap`)

- **Given** the same entry but the target text DOES contain "memória"
- **When** the source editor renders
- **Then** "memory" keeps the standard blue dotted underline (`cm-glossary-term`)

- **Given** a glossary entry with policy `should`, source "hello" and targets ["oi", "ola"]
- **When** the target text contains "ola" (a non-preferred alternative) but NOT "oi"
- **Then** "hello" in the source editor shows a yellow dotted underline (gap = preferred term missing, though an alternative exists)

- **Given** a glossary entry with policy `should`, source "hello" and targets ["oi", "ola"]
- **When** the target text contains "oi" (the preferred term)
- **Then** "hello" keeps the standard blue dotted underline (no gap)

- **Given** a glossary entry with policy `avoid`
- **Then** gap detection does NOT apply (avoid entries have no expected target translation to be "missing")

- **Given** a glossary with 100+ entries
- **When** the target text changes
- **Then** source decorations update within the existing 300ms debounce cycle (no additional lag)

**Edge Cases:**

- **Given** the target text is empty (translation hasn't started yet)
- **Then** all `must`/`should` source terms show yellow (all gaps)

- **Given** a glossary entry with multiple targets ["oi", "ola"] and policy `must`
- **When** ANY of the targets appears in the target text
- **Then** no gap — blue underline (any acceptable translation satisfies `must`)

- **Given** overlapping glossary entries (e.g., "memory" and "memory leak")
- **When** only one has a gap
- **Then** each term shows the correct decoration independently (longer match wins on overlap, per existing dedup logic)

---

**GLO-007b: Gap-Aware Tooltip on Source Terms (Must)**

**As a** translator hovering over a yellow-highlighted source term,
**I want** the tooltip to show which target translation is missing,
**So that** I know exactly what to add without opening the glossary panel.

**Acceptance Criteria:**

- **Given** a source term "memory" with a gap (target "memória" missing)
- **When** the user hovers over "memory" in the source editor
- **Then** the tooltip shows:
  - Policy badge (MUST/SHOULD) in its usual color
  - Target terms: "memória" (as today)
  - **New:** A gap indicator line: "Missing in target" (amber text)

- **Given** a source term "hello" with NO gap (target contains "oi")
- **When** the user hovers
- **Then** the tooltip shows the standard glossary info (policy badge + targets) with no gap indicator

---

**GLO-007c: Dynamic Gap Updates on Target Edit (Must)**

**As a** translator editing the target text,
**I want** source highlights to update automatically when I add or remove glossary terms from the target,
**So that** I get real-time feedback as I work.

**Acceptance Criteria:**

- **Given** a source term "memory" showing yellow (gap detected)
- **When** the user types "memória" into the target editor
- **Then** after the debounce cycle, "memory" in the source editor reverts to blue

- **Given** a source term "memory" showing blue (no gap)
- **When** the user deletes "memória" from the target editor
- **Then** after the debounce cycle, "memory" upgrades to yellow

- **Given** bulk translation completes (AI fills the target)
- **When** the translation includes all glossary terms
- **Then** all source terms stay/revert to blue (no gaps)

---

**GLO-007d: IssuesPanel Cross-Reference (Should)**

**As a** translator reviewing the issues list,
**I want** glossary gap annotations in the IssuesPanel to visually link to the highlighted source term,
**So that** I can navigate from the issue to the relevant source context.

**Acceptance Criteria:**

- **Given** a `GLOSSARY_MUST` annotation exists in the IssuesPanel (from existing `GlossaryCheck`)
- **When** the user clicks the issue row
- **Then** the source editor scrolls to and briefly pulses the yellow-highlighted source term
  `[NEEDS VALIDATION]` — Current `onNavigateToIssue` scrolls in the target editor (annotation range is target-side). Navigating to the source term requires mapping the annotation back to the source glossary entry's position. May need a new navigation path.

- **Given** a glossary gap annotation is dismissed in the IssuesPanel
- **Then** the source term decoration should NOT change (it reflects live target state, not annotation state)

**Implementation Notes:**
- This is a "should have" because the core gap visualization (007a-c) works independently of IssuesPanel navigation
- The existing `GlossaryCheck` annotations have `range.side: 'target'` with sentinel `{start: 0, end: 0}` for `must` policy gaps — navigating to the source term requires a different code path
- Consider deferring to a follow-up if the navigation mapping adds too much complexity

---

#### Color System Summary (MateCat-inspired)

| Source Editor Decoration | Meaning | CSS Class |
|--------------------------|---------|-----------|
| Blue dotted underline | Glossary term — translation present in target | `cm-glossary-term` |
| Yellow dotted underline | Glossary gap — approved translation missing from target | `cm-glossary-term-gap` |
| Red dotted underline | Avoid term — this term should not be used (existing) | `cm-glossary-term-avoid` |

| Target Editor Decoration | Meaning | Source |
|--------------------------|---------|--------|
| Red underline on avoided term | Forbidden term appears | Existing `GlossaryCheck` + lint decorations |
| Warning underline on non-preferred term | Alternative used instead of preferred | Existing `GlossaryCheck` + lint decorations |

#### Architecture Notes

- **Detection is already built**: `GlossaryCheck` in text-core handles `must`/`should`/`avoid` enforcement and produces annotations in the IssuesPanel
- **What's new**: A visual layer in the **source editor** that reflects gap status by comparing glossary entries against the target text
- **Key data flow**: `buildGlossaryDecorations(entries, sourceText)` needs a `targetText` parameter to determine which decoration class to apply (blue vs yellow)
- **Reactivity**: Target text changes must trigger source editor decoration rebuild. Currently, the source editor only rebuilds on source text changes or glossary entry changes. A new `setTargetText` StateEffect (or pre-computed gap flags passed through React) is needed
- **Performance**: Gap checking is O(entries × targets) regex matching — same order as existing glossary decoration. Should be negligible within the 300ms debounce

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

### GLO-008: CSV/JSON Import to Global Glossary

**As a** translator managing a shared glossary across documents,
**I want** to import CSV or JSON files directly into the global glossary,
**So that** I can bulk-load terminology that applies to all my documents without importing per-bundle.

**Acceptance Criteria:**

- **Given** the user is in the GlossaryPanel with global scope visible
- **When** they click Import and select a CSV/JSON file
- **Then** entries are added to the global glossary (not per-bundle)

- **Given** imported entries conflict with existing global entries (same source term)
- **When** the import completes
- **Then** existing entries are preserved (skip duplicates with toast notification)

**Implementation Notes:**
- Current import (`handleGlossaryImport` in page.tsx) only targets per-bundle glossary
- Need to add scope-aware import: route to `GlobalGlossaryService.create()` when global scope is active
- Reuse existing `importGlossaryCSV` / `importGlossaryJSON` parsers from `glossary-io.ts`
- Gap identified in 022 verification report (line 149)

---

## Known Issues

### BUG 5: Cmd+Shift+K Pre-fill from Source Selection (Unverified)

**Confidence:** 60% — may be a Playwright automation artifact, needs manual verification.
**Test:** Select text in the source editor → press Cmd+Shift+K → verify the glossary form opens with the source field pre-filled from the selection.
**Source:** 022 verification report (line 148)

---

## Priority Summary

| Story | Priority | Value | Effort | Dependencies | Status |
|-------|----------|-------|--------|-------------|--------|
| GLO-002 | **P1** | High | Low | None | Done |
| GLO-001 | **P2** | High | Medium | CodeMirror source decorations | Done |
| GLO-003 | **P3** | Medium | Medium | `@codemirror/autocomplete` | Done |
| GLO-004 | **P4** | Medium | High | New Dexie table, merge logic | Done |
| GLO-007 | **P5** | High | Medium | GLO-001 + target text comparison | Done (a/b/c), 007d deferred |
| GLO-008 | **P5** | Medium | Low | GLO-004 (global glossary) | Backlog |
| GLO-005 | **P6** | Low | Medium | XML parsing | Backlog |
| GLO-006 | **P7** | Low | Medium | Fuzzy matching algorithm | Backlog |

**Completed:** GLO-001 → GLO-004 (Waves 1-5, verified), GLO-007a/b/c (gap detection — visual, tooltip, dynamic updates), plus spec 023 UX polish (inline dictionary + scope toggle)
**Recommended next:** GLO-008 (global glossary CSV/JSON import) or GLO-007d (IssuesPanel cross-reference navigation)

---

## Cross-References

- [Skrebe Backlog Theme 3](../../../docs/skrebe/10-product/backlog.md#theme-3-glossary-management-ui)
- [Quality Checks Architecture](../../../docs/skrebe/20-architecture/quality-checks.md) — GlossaryCheck, types, integration
- [CAT Tool Glossary Research](../../../docs/skrebe/30-research/cat-tool-glossary-management.md) — OmegaT, memoQ, Trados, Smartcat, MateCat patterns
- [Design System](../../../docs/skrebe/10-product/design-system.md) — UI tokens for highlights and panels
- [Spec 023: Glossary UX Polish](../../specs/023-glossary-ux-polish/spec.md) — Inline dictionary + scope toggle (complete)
