# Glossary↔Dictionary Integration Specification

**ID:** 049-glossary-dict-integration
**Created:** 2026-05-31
**Status:** Complete (2026-05-31 — W7 close)

---

## Overview

Wire the user-curated dictionary collections (spec 048, ADR-0020) to the existing glossary system (ADR-0014): bidirectional cross-reference badges, a "Create glossary policy" composer that pre-fills from a dictionary entry, an exportable+importable joint preset bundle, and an opt-in per-collection toggle that injects dictionary entries into the LLM translation prompt as a new `<dictionary_context>` XML section. **No glossary fields are added to dictionary entries** — ADR-0014 normative-vs-descriptive boundary stays intact.

---

## Requirements

### FR-001: Bidirectional cross-reference detection

**Description:** A pure function (or memoized selector) detects glossary↔dictionary links by matching English source ↔ dictionary `english` field, and Kriolu glossary `targets` ↔ dictionary `headword`. Match is case-insensitive on the English side, ALUPEC-exact on the Kriolu side. Match scope: global glossary (`db.globalGlossary`) + installed presets only — the per-document bundle glossary is excluded because the dictionary workbench is document-agnostic.

**Acceptance Criteria:**

- [ ] Given a dictionary entry with `english: "to walk"`, when a global glossary entry exists with `source: "To walk"`, the match function returns the glossary entry.
- [ ] Given a glossary entry with `targets: ["kanta"]`, when any dictionary collection has an entry with `headword: "kanta"`, the match function returns that dictionary entry (with collection name).
- [ ] Match function is pure / memoizable — same inputs return same outputs without side effects.
- [ ] Match function ignores entries where the dictionary `english` is empty.
- [ ] Unit-tested for: exact match, case-mismatch on English side, no match, multi-collection match (returns all hits), glossary `source` whitespace tolerance.

### FR-002: Cross-reference inlay in dictionary workbench

**Description:** When a dictionary entry has a glossary cross-reference, `EntryDetail` shows a "Glossary policy: must|should|avoid → targets" inlay with click-through to open the corresponding glossary entry. `DictionaryListRow` shows a small "G" badge. Inlay re-renders reactively when `db.globalGlossary` changes (Dexie live query).

**Acceptance Criteria:**

- [ ] `EntryDetail` renders the inlay block above the dictionary entry's own fields, distinguishable by surface color (`background-secondary`).
- [ ] Inlay shows policy chip (must/should/avoid) using existing semantic tokens (`success` / `warning` / `destructive`).
- [ ] Click-through opens the global-glossary editor scrolled to / selecting the matched entry.
- [ ] `DictionaryListRow` "G" badge appears for matched entries; tooltip shows policy + targets.
- [ ] No badge when match is empty; no badge for entries where `english` is empty.
- [ ] Inlay updates within 100ms of a glossary edit (Dexie live query).

### FR-003: Cross-reference inlay in glossary editor

**Description:** Symmetric: when a glossary entry's `targets` includes a Kriolu word that exists in any dictionary collection, the glossary entry shows a "D" badge listing the collection name(s) with click-through to the dictionary workbench filtered to that entry.

**Acceptance Criteria:**

- [ ] Glossary list rows show "D" badge when at least one `target` has a dictionary hit; tooltip shows "in: Peace Corps, My Words".
- [ ] Click-through navigates to `/dictionary?selectedId={uid}` (existing URL contract from spec 048).
- [ ] When a `target` matches entries in multiple collections, click-through prefers the first writable collection; multi-hits are exposed in the tooltip.
- [ ] No badge when no dictionary match exists.

### FR-004: "Create glossary policy" composer — per-entry action

**Description:** A new modal opened from a dictionary entry's `EntryDetail` (and row kebab) pre-fills a new glossary entry with `source = entry.english`, `targets = [entry.headword]`, `policy = 'should'` (default), `context = entry.example` (if present), `notes = entry.notes` (if present). User can edit any field before saving. On save, calls `GlobalGlossaryService.create()` and closes. **No bulk-from-selection** — this is a deliberate per-entry action (one policy per deliberate decision).

**Acceptance Criteria:**

- [ ] Modal opens with all five fields pre-filled per the rules above.
- [ ] User can edit any field; required fields are `source` + at least one `target` + `policy`.
- [ ] Source field shows a warning if a glossary entry with the same case-insensitive `source` already exists ("Editing this will create a duplicate — consider editing the existing entry instead", with click-through).
- [ ] Save writes to `db.globalGlossary` and reactive `useEffectiveGlossary` consumers (editor, linter) see the new entry within one tick.
- [ ] Cancel discards changes; ⌘⏎ submits; Esc closes.
- [ ] Action is disabled (with tooltip "Add an English gloss first") when the dictionary entry has no `english` field.
- [ ] After save, the source dictionary entry shows the "G" cross-reference badge.

### FR-005: Per-collection "Use for translation" toggle

**Description:** A toggle (checkbox) per writable collection in `DictionarySidebar`'s "My Collections" group enables/disables that collection as translation context. Bundled collections (Peace Corps) are NOT eligible (read-only + curated; would inflate prompt without consent). State persists in `db.userPreferences` under key `translationContextCollections: string[]` (array of collection IDs). Default: empty array (all collections off).

**Acceptance Criteria:**

- [ ] Toggle appears next to each writable collection row in the "My Collections" sidebar group (desktop + mobile).
- [ ] Toggle state persists across reloads via `db.userPreferences`.
- [ ] When a collection is deleted, its ID is automatically removed from `translationContextCollections` (no orphan IDs).
- [ ] Bundled collections do not render the toggle.
- [ ] Toggling does NOT trigger an immediate translation re-run; affects only subsequent translation requests.

### FR-006: `<dictionary_context>` injection in translation prompt

**Description:** When at least one collection is enabled via FR-005, entries from those collections are emitted as a structured `<dictionary_context>` XML block in the translation user prompt, placed between `<accepted_vocabulary>` and `<source_text>`. Block format groups by collection name. Hard cap: **1000 chars total** (Phase 2 confirms; truncation marker `[+N more]` when exceeded). Each entry serializes as `headword (pos): english — example` with optional `example` truncated to 60 chars.

**Acceptance Criteria:**

- [ ] When `translationContextCollections` is empty, the prompt contains NO `<dictionary_context>` block (byte-for-byte equivalence with current prompt — prompt-cache hit preserved).
- [ ] When enabled, the block appears exactly once, grouped by collection name as a sub-header.
- [ ] Entries are sorted alphabetically within each collection.
- [ ] Total block contents truncated to 1000 chars with `[+N more]` marker; oldest-collection-first eviction.
- [ ] New `dictionary?: DictionaryContext[]` field on `TranslateRequestBody`; capped server-side at 200 entries.
- [ ] Existing `glossary` + `userWords` channels unchanged.
- [ ] Unit-tested for: empty input → no block; small input → unchanged; oversized → truncation marker present.

### FR-007: Joint preset bundle — export

**Description:** A new "Bundle (collection + glossary)" option appears in the `DictionarySidebar` per-collection export kebab (alongside CSV and JSON). Exports a single `.papia-preset.json` file containing the collection's entries + the entire global glossary, with metadata.

**Acceptance Criteria:**

- [ ] Export produces a file matching the `PapiaPresetBundle` schema (defined in Phase 2): `{ version: 1, kind: "papia-preset-bundle", collection: CollectionJSON, glossary: GlossaryEntry[], exportedAt: ISO8601 }`.
- [ ] Filename pattern: `{collection-name-slug}-bundle-{YYYY-MM-DD}.papia-preset.json`.
- [ ] Export reuses existing `formatCollectionJSON` and `exportGlossaryJSON` helpers (no duplicate serialization).
- [ ] Export action is disabled when global glossary is empty (with tooltip "Add at least one glossary entry first").
- [ ] Unit-tested round-trip with FR-008.

### FR-008: Joint preset bundle — import

**Description:** A new "Import preset bundle…" action in the "My Collections" sidebar group eyebrow accepts a `.papia-preset.json` file. Imports the dictionary side as a new collection (suffixing `(N)` on name collision per spec 048 precedent) and merges the glossary side into `db.globalGlossary` (skip-on-source-conflict). Presents a preview summary before commit (entries to be created vs skipped, both sides).

**Acceptance Criteria:**

- [ ] File picker accepts `.papia-preset.json` and `.json` (with content-sniff for `kind: "papia-preset-bundle"`).
- [ ] Invalid envelope (wrong `version`, missing `collection`, missing `glossary`) rejected with a clear error.
- [ ] Preview modal shows: "Will create collection 'Foo' with N entries. Will add M glossary entries, skip K duplicates (by `source`)."
- [ ] On confirm, atomic write: collection + entries created first, then glossary merged. Either both succeed or both rolled back.
- [ ] Imported collection auto-opens in workbench (existing post-import behavior).
- [ ] Glossary merge respects existing `source` case-insensitive uniqueness (skip duplicates; do not overwrite).
- [ ] Round-trip integrity test: export → import → re-export produces an equivalent bundle (modulo `exportedAt` timestamp + nanoid regeneration).

---

## Visual Direction

**Route:** Existing designs (design handoff bundle)

**Bundle:** `.claude-design/glossary/design_handoff_glossary/`

| File                        | Purpose                                                                                                                                                                           |
| --------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `README.md`                 | Authoritative handoff doc — resolves the UI-route checkpoint and maps each FR to its artboard.                                                                                    |
| `Dictionary.html`           | Pan/zoom canvas. Section **"Glossary integration · spec 049"** holds the six new artboards: `gx-xref`, `gx-create`, `gx-dup`, `gx-glossary`, `gx-export`, `gx-import`.            |
| `papia/Glossary.jsx`        | Working JSX prototype — all spec-049 UI (badges, policy chip, mini toggle, inlay, composer, glossary editor, export menu, import preview). Visual ground truth, NOT drop-in code. |
| `papia/entries.js`          | Fixtures (`GLOSSARY`, `POLICY_TOKEN`) + the two derived-match helpers (`dictHitsFor`, `glossaryFor`) — illustrative stand-ins for the FR-001 selectors.                           |
| `papia/Collections.jsx`     | Spec-048 surface this integration layers onto (context only — already shipped).                                                                                                   |
| `papia/Mobile.jsx`          | Mobile parity for the FR-005 toggle in `MobileFiltersSheet`.                                                                                                                      |
| `papia/colors_and_type.css` | Token snapshot — reference only. Live source is `packages/skrebe-web/src/app/globals.css`.                                                                                        |

**Direction:** Recreate the prototype pixel-perfectly in the existing Next.js + Tailwind codebase, reusing spec-047's `Modal` shell, spec-048's sidebar `My Collections` group + kebab-popover pattern, `ConfirmDialog`, and the token system. **No new visual language** — every surface is an additive enhancement to the spec-047/048 workbench.

**Shared primitives (build once, use everywhere):**

- **`XRefBadge`** — 16×16 rounded-square (`radius-sm`), single bold letter (10px / 800). G variant: `bg-primary-muted` + `text-primary`. D variant: `bg = oklch(from var(--accent) l c h / 0.16)` + `text = oklch(from var(--accent) calc(l - 0.12) c h)`. Always carries a `title=` tooltip (`cursor: help`). **Never persisted** — driven entirely by the derived FR-001 match.
- **`PolicyChip`** — pill chip mapping `must → --success`, `should → --warning`, `avoid → --destructive`. Background `oklch(from <token> l c h / 0.12)`, 5px dot of `<token>`, uppercase 0.05em tracking. Two sizes: `sm` (10.5px, list/inline) and `lg` (12px, detail headers). Functional use of `--destructive` for "avoid" is correct (distinct from CV-flag red).
- **Mini toggle switch (FR-005)** — 26×15 pill, 11px knob, 150ms ease. On = `bg-primary`; off = `bg-background-tertiary` + 1px border. `title="Use for translation"`.

**Per-artboard locks (load-bearing visual decisions):**

- `gx-xref` (dictionary workbench): `EntryDetail` inlay is `bg-background-secondary` + 1px border + `radius-md`, **above the entry's own fields**, with header (`G` + `GLOSSARY POLICY` eyebrow + right-aligned "Open in glossary" external-link icon) + body (`PolicyChip lg` → arrow → mono bordered ALUPEC target tokens) + footnote ("Linked from the global glossary on '<source>'. Editing the policy happens in the glossary, not here."). When no policy yet: dashed-border prompt + book icon + "No glossary policy yet" + primary "Create glossary policy" button (disabled tooltip "Add an English gloss first" when `english` empty). List rows render the `G` badge inline (after POS, before flag dot); list header carries a tiny `G + "glossary link"` legend.
- `gx-xref` sidebar: one-line caption under the "My Collections" eyebrow (`link-2` icon + "Toggle a collection to use as translation context"); mini toggle between count and kebab on each writable row; bundled rows render no toggle. Toolbar shows a "Translation context: on" pill when ≥1 collection is enabled.
- `gx-glossary` (global glossary editor): toolbar (neutral "Global glossary" pill + book icon + mono count, caption "Normative rules · shared across all documents", right cluster: ghost Export + primary "New policy"). 4-column list (English source 14.5px/600 · `PolicyChip sm` · Kriolu mono bordered targets · `D` badge with `×N` mono count when multi-hit). Detail pane: source headline + `PolicyChip lg` → targets, plus an "In dictionary" cross-ref card listing each hit collection (dot + name + "Open entry →") with `?selectedId=` contract footnote, then editable Context + Notes.
- `gx-create` / `gx-dup` (composer modal): 560px shared shell. Targets as a chip input (mono, removable), pre-seeded with the headword. Policy as a segmented control (must / should / avoid) previewing the chosen segment's semantic color. Info card "Saves to the global glossary — the editor and linter pick it up immediately. The dictionary entry is unchanged." Duplicate guard: warning banner under the source field with click-through to the existing entry. Keys: ⌘⏎ submit, Esc close.
- `gx-export`: Bundle option lives in the per-collection kebab's Export submenu, beneath CSV and JSON. Two-line item: title + `.papia-preset.json` subtitle + bundle/box icon in primary. Disabled (tooltip "Add at least one glossary entry first") when global glossary is empty.
- `gx-import`: 480px preview-before-commit modal. Two cards: dictionary side ("Will create collection '<name>' with N entries · all flagged Needs review", success-tinted) and glossary side (two stat tiles: policies added / skipped duplicates). Info card "Glossary merge skips entries whose English source already exists… Collection + glossary commit together." Footer: envelope-verified indicator (`version 1`) + Cancel / **Import bundle**.

Reference: `docs/skrebe/10-product/design-system.md` for the underlying token system. The handoff README explicitly states the prototype IS the resolved UI-route checkpoint — treat it as final.

---

## Constraints

### Performance

- Cross-reference match function: O(n+m) build a lookup map once per Dexie snapshot; per-row lookup is O(1). Total UI re-render latency budget: ≤16ms (one frame) on 10k dictionary entries × 500 glossary entries.
- Translation prompt assembly: existing `formatGlossary` already runs synchronously; `formatDictionaryContext` budget is ≤5ms for 200 entries.
- `db.userPreferences` write (FR-005 toggle): ≤50ms.

### Security

- Joint preset bundle import (FR-008): validate envelope structure before any DB write. Reject malformed JSON, unknown `version`, missing required fields. No HTML rendering of imported strings (already enforced by React, but flagged for review).
- Import does not auto-grant any new privileges; imported collections obey the same writable / not-bundled rules as user-created ones.

### Compatibility

- ADR-0014 (normative-vs-descriptive boundary) stays intact. No glossary fields added to `CollectionEntry`. No dictionary fields added to `GlossaryEntry`. **All cross-references are derived at render time, never persisted on either record** — this is the single most load-bearing architectural constraint in the spec.
- Spec 048's ADR-0020 contract preserved: `CollectionEntry.uid` shape unchanged; `UserCollectionProvider` interface unchanged; URL contract (`?selectedId=`, `?word=`, `?source=`, `?q=`) unchanged.
- CLI invariance: `papia lint` output identical before/after enabling FR-005 toggle (Dexie collections + userPreferences remain invisible to the CLI).
- When `translationContextCollections` is empty, the translation prompt is **byte-for-byte identical** to the pre-spec-049 prompt (preserves prompt-cache hit rate; see existing prompt-caching architecture).
- `useEffectiveGlossary` `EntryOrigin` union additively gains `kind: 'collection'` variant (ADR-0020:118 anticipated this) — no existing consumer breaks.

### Dependencies

- No new runtime dependencies. Reuses `glossary-io.ts` + `dictionary-io.ts` for the joint preset bundle (FR-007/008).
- No Dexie schema migration (storage decision: `userPreferences` map per Phase 0 checkpoint). Avoids concurrent-migration coupling with the v11 userWords-drop spec.
- No backend changes. All work is client-side + Next.js API route extension.

---

## Out of Scope

- `db.userWords` table drop (separate v11 spec).
- `activeProvider` persistence to `userPreferences` (separate follow-up; orthogonal to multi-select translation toggle).
- Bulk "Create glossary policy" from N selected dictionary entries (deliberate cut per FR-004).
- Per-bundle (per-document) glossary participation in cross-reference (FR-001 scope is global + presets only).
- Replacing the existing `<accepted_vocabulary>` / `userWords` channel — `<dictionary_context>` is additive.
- Sharing / multi-user sync of preset bundles (export/import only).
- Versioned preset bundle format beyond `version: 1` (Phase 2 may add a strict schema; v2 is a future concern).

---

## Open Questions

1. **Glossary editor location for "D" badge click-through (FR-003)**: glossary lives in two places — bundle-glossary in `GlossaryPanel` (per editor) and global glossary in… (Phase 0 noted no `/glossary` route — confirm where the global-glossary editor lives and what URL the "D" badge should navigate to). Phase 2 to confirm.
2. **Token budget for `<dictionary_context>`** (FR-006): drafted at 1000 chars. Phase 2 to confirm given existing glossary 1500 / userWords 800 budgets.
3. **Empty-context invariance test** (FR-006 + Compatibility): need a concrete snapshot test comparing prompt strings to confirm byte-for-byte equivalence when `translationContextCollections` is empty.
