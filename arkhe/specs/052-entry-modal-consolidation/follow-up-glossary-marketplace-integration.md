# Follow-up: Surface marketplace-preset glossary in the `/glossary` authoring editor

**Status:** Deferred — not yet implemented, planned on top of Spec 052
**Created:** 2026-06-09
**Parent spec:** `052-entry-modal-consolidation`
**Origin:** `/core:discuss` audit of `/marketplace` ↔ `/dictionary` ↔ `/glossary` (2026-06-09)

---

## Why this lives under Spec 052

This is **new feature work** (Spec 052 itself is "consolidation only" — Open Assumption 3), but it
depends directly on two Spec-052 deliverables, so it is anchored here rather than spun into a
fresh spec:

1. **FR-008 migrates `Glossary/GlossaryEditor.tsx:333`** from `<CreateGlossaryPolicyModal>` to
   `<GlossaryEntryModal context='glossary' mode='add'>`. The fork-to-edit flow below needs the same
   modal in `mode='edit'`, so it is cheapest to build once 052 has landed that swap.
2. **`<GlossaryEntryModal>` is the canonical edit surface.** The "fork a preset entry on edit"
   prompt belongs inside / adjacent to that modal, not in a bespoke form.

Implement **after** Spec 052's modal consolidation is merged.

---

## Goal

In the **standalone `/glossary` route** (`GlossaryEditor.tsx`), let users:

- **Browse** installed marketplace-preset glossary entries alongside their own global entries.
- **Fork-to-edit**: preset entries are read-only until the user edits one, at which point a copy is
  written into the device-local `globalGlossary` (which already takes precedence over presets in the
  merge), preserving the upstream-update path. This mirrors current `.papia-preset.json`
  bundle-import semantics.

Scope target = the **glossary layer only**. The ADR-0014 / ADR-0025 normative (glossary) vs.
descriptive (dictionary) split stays intact — this does **not** merge glossary into the dictionary.

---

## Key finding — the pattern already exists, just not on this route

| Surface                           | Component                                | Sees preset entries?                                      | Fork-to-edit?                                                                                                                                            |
| --------------------------------- | ---------------------------------------- | --------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Document-editor glossary panel    | `components/GlossaryPanel.tsx`           | ✅ via `useEffectiveGlossary`                             | ✅ `presetOverridePrompt` (lines ~70–85): editing an `_origin.kind === 'preset'` entry prompts, then writes a higher-precedence copy to `globalGlossary` |
| **`/glossary` route (authoring)** | `components/Glossary/GlossaryEditor.tsx` | ❌ reads only `db.globalGlossary.toArray()` (line ~50–51) | ❌ N/A — preset entries never appear                                                                                                                     |

The merge engine (`hooks/useEffectiveGlossary.ts`, four-layer precedence: presets < global < bundle)
and the fork semantics (`_origin.kind === 'preset'` → write-through to `globalGlossary`) are **both
already shipping**. `GlossaryEditor` simply predates them (scoped in Spec 049 W6 as a pure
`globalGlossary` editor) and was never wired to the effective merge.

So this is **reuse/wiring**, not new architecture.

---

## Delta (tasks)

1. **Data source swap** — `GlossaryEditor` reads `useEffectiveGlossary()` instead of
   `db.globalGlossary.toArray()`. Preset entries appear tagged by `_origin`.
2. **Origin badge** — add a preset/global origin indicator to `Glossary/GlossaryListRow.tsx`
   (precedent: the existing D-badge / `XRefBadge` pattern from Spec 049).
3. **Fork-on-edit (shared)** — extract `GlossaryPanel`'s `presetOverridePrompt` logic into a shared
   hook, e.g. `hooks/useGlossaryForkOnEdit.ts`, consumed by **both** `GlossaryPanel` and
   `GlossaryEditor`. One source of truth, no drift. (This shared-extraction posture matches Spec
   052's shared-primitives philosophy — FR-005.)
4. **Read-only affordances** — preset-origin rows: no destructive delete on the upstream entry;
   edit routes through the fork prompt; deep-link to the source preset where useful.
5. **Detail pane** — `Glossary/GlossaryDetail.tsx` shows preset provenance ("From preset: {name}")
   for `_origin.kind === 'preset'` entries, with a Fork / Customize CTA.

### Decision locked during discuss

- **Fork logic = shared hook** (`useGlossaryForkOnEdit`), not duplicated into `GlossaryEditor`.
- **Process = lightweight** — short plan + implement directly (no full 6-phase SDLC).

---

## Out of scope / explicitly NOT this

- ❌ Making `db.installedPresets` writable (no in-place CRUD on upstream presets).
- ❌ Turning marketplace presets into dictionary **collections** (that is the separate
  `.papia-preset.json` bundle-import path — `lib/preset/preset-bundle-import.ts` — already shipping).
- ❌ Unifying glossary + dictionary stores (would reopen ADR-0014 / ADR-0025).

---

## Bundled cleanup (deferred from the same discuss)

**Marketplace filter-facet labels.** On `/marketplace`, the Domain (`tech`) and Dialect (`Santiago`)
filters render as two unlabeled `role="group"` chip rows (`Marketplace/DomainFilterChips.tsx`,
mounted at `Marketplace/MarketplacePage.tsx:260` and `:269`). With one option each, they read as an
accidental line-break — the facet labels exist only as `aria-label` (screen-reader only), no visible
heading. **Add visible facet headings (and/or hide single-option facets)** as part of revisiting the
marketplace filter UI. Cosmetic; can ship independently of the glossary work above.
