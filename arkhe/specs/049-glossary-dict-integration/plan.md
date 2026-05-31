# Glossary↔Dictionary Integration Implementation Plan

**Spec:** 049-glossary-dict-integration
**Created:** 2026-05-31
**Architecture:** Full implementation, single PR, 7 waves (W3 before W4 swap)

---

## Overview

Ship all 8 FRs of spec 049 in a single branch + PR as v0.13.0. Seven waves: pure logic → dictionary-side cross-ref → translation context → composer → bundle IO → glossary editor route → quality gates. Architecture is locked by the design handoff at `.claude-design/glossary/design_handoff_glossary/` and by Phase 0's reuse matrix. The single load-bearing constraint at every wave boundary: **cross-references are derived at render time, never written back to any table** (ADR-0021).

---

## Design Assets

**Source:** Existing designs (high-fidelity handoff bundle)
**Reference:** `.claude-design/glossary/design_handoff_glossary/`
**Key files:**

- `README.md` — authoritative handoff doc; resolves the UI-route checkpoint and maps each FR to its artboard.
- `Dictionary.html` — pan/zoom canvas. Section **"Glossary integration · spec 049"** holds artboards `gx-xref`, `gx-create`, `gx-dup`, `gx-glossary`, `gx-export`, `gx-import`.
- `papia/Glossary.jsx` — working JSX prototype for ALL spec-049 UI. Visual ground truth, NOT drop-in code.
- `papia/entries.js` — fixtures + the two derived-match helpers (`glossaryFor`, `dictHitsFor`) — illustrative stand-ins for the FR-001 selectors.

**Status:** Ready

---

## Technical Architecture

### Component Structure

```
packages/skrebe-web/src/
├── app/(app)/
│   ├── glossary/page.tsx                 [NEW W6] /glossary route
│   ├── editor/[id]/page.tsx              [ENHANCE W3] thread dictionary field
│   └── api/translate/route.ts            [ENHANCE W3] accept dictionary?: DictionaryContext[]
├── components/
│   ├── ui/
│   │   ├── XRefBadge.tsx                 [NEW W1] G/D primitive
│   │   ├── PolicyChip.tsx                [NEW W1] must/should/avoid chip
│   │   └── MiniToggle.tsx                [NEW W1] 26×15 pill switch
│   ├── Dictionary/
│   │   ├── EntryDetail.tsx               [ENHANCE W2] glossary inlay above fields
│   │   ├── DictionaryListRow.tsx         [ENHANCE W2] G badge after POS
│   │   ├── DictionarySidebar.tsx         [ENHANCE W3] per-collection toggle + Import bundle eyebrow
│   │   ├── CollectionKebabMenu.tsx       [ENHANCE W5] add Bundle export option
│   │   ├── DictionaryWorkbench.tsx       [ENHANCE W3/W4/W5] new modal state + delete-reconcile
│   │   ├── CreateGlossaryPolicyModal.tsx [NEW W4] FR-004 composer
│   │   └── ImportBundlePreviewModal.tsx  [NEW W5] FR-008 preview-before-commit
│   ├── Glossary/
│   │   ├── GlossaryEditor.tsx            [NEW W6] /glossary surface
│   │   ├── GlossaryListRow.tsx           [NEW W6] D-badge column
│   │   └── GlossaryDetail.tsx            [NEW W6] "In dictionary" cross-ref card
│   ├── GlossaryPanel.tsx                 [READ-ONLY] still owns editor's per-document panel
│   └── mobile/MobileFiltersSheet.tsx     [ENHANCE W3] toggle parity
├── hooks/
│   ├── useCrossRefIndex.ts               [NEW W1] memoized index from live snapshot
│   └── useEffectiveGlossary.ts           [ENHANCE W1] EntryOrigin += 'collection' variant
├── lib/
│   ├── dictionary/
│   │   ├── cross-ref.ts                  [NEW W1] buildCrossRefIndex/glossaryForEntry/dictHitsForTargets
│   │   └── dictionary-io.ts              [ENHANCE W5] declare CollectionJSON explicitly
│   ├── preset/
│   │   └── preset-bundle-io.ts           [NEW W5] PapiaPresetBundle envelope + helpers
│   ├── storage/
│   │   ├── settings.ts                   [ENHANCE W3] add translation-context get/set
│   │   └── global-glossary.ts            [READ-ONLY] consumed by composer + bundle import
│   └── translation/
│       └── translationService.ts         [ENHANCE W3] thread dictionary field
└── services/
    └── translation/                      [READ-ONLY] existing call site

packages/llm-core/src/prompts/
├── glossary-formatter.ts                 [ENHANCE W1] export truncate; add DICTIONARY_CONTEXT_CHAR_LIMIT + formatDictionaryContext
├── types.ts                              [ENHANCE W1] add DictionaryContext wire type
├── translate-prompt.ts                   [ENHANCE W3] conditional <dictionary_context> emission
└── __tests__/translate-prompt.test.ts    [ENHANCE W3] add empty-context invariance test
```

### Data Flow

**FR-001 cross-ref index (pure):**

```
db.globalGlossary  ─┐
                    ├─► useCrossRefIndex() ─► CrossRefIndex (memoized object)
db.collectionEntries ┘                          │
                                                ├─► glossaryForEntry(idx, english) ─► EntryDetail/Row
                                                └─► dictHitsForTargets(idx, targets) ─► Glossary list/detail
```

**FR-005/006 translation context:**

```
DictionarySidebar mini toggle ─► translationContextService.toggle(id)
                                       │
                                       ▼
                            db.userPreferences["translationContextCollections"] (string[])
                                       │
                                       ▼ (read on translate)
            editor/[id]/page.tsx ─► translationService.translateToKriolu(text, options)
                                       │ options.dictionary = DictionaryContext[]
                                       ▼
                            POST /api/translate { glossary, userWords, dictionary }
                                       │
                                       ▼
                            buildTranslateUserPrompt → <dictionary_context> if non-empty
                                       │ (byte-for-byte identical to pre-049 when empty)
                                       ▼
                                 Gemini call
```

**FR-007/008 bundle round-trip:**

```
Sidebar kebab → Export → "Bundle" ─► formatPresetBundle(collection, allGlossary) ─► .papia-preset.json
                                                                                    │
file picker ─► parsePresetBundle ─► validate envelope ─► ImportBundlePreviewModal ─► commit (atomic Dexie tx)
                                                                                       │ collection + entries first
                                                                                       └ glossary skip-on-source merge
```

### Key Files

| File                                                                          | Purpose                                                                                  |
| ----------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------- |
| `packages/text-core/src/glossary.ts`                                          | `GlossaryEntry` schema (REUSE)                                                           |
| `packages/skrebe-web/src/lib/storage/global-glossary.ts:12-40`                | `GlobalGlossaryService.create()` for FR-004 (REUSE)                                      |
| `packages/llm-core/src/prompts/glossary-formatter.ts`                         | Where `DICTIONARY_CONTEXT_CHAR_LIMIT=1000` + `formatDictionaryContext` land (W1 ENHANCE) |
| `packages/llm-core/src/prompts/translate-prompt.ts:45-66`                     | Conditional `<dictionary_context>` emission (W3 ENHANCE)                                 |
| `packages/skrebe-web/src/lib/dictionary/cross-ref.ts`                         | New: pure selector + memoizable index (W1 NEW)                                           |
| `packages/skrebe-web/src/hooks/useCrossRefIndex.ts`                           | Live-Dexie wrapper around `buildCrossRefIndex` (W1 NEW)                                  |
| `packages/skrebe-web/src/hooks/useEffectiveGlossary.ts:39-48`                 | `EntryOrigin` union additive extension (W1 ENHANCE — used by selector only)              |
| `packages/skrebe-web/src/components/Dictionary/EntryDetail.tsx:52-70`         | Inlay above existing fields (W2 ENHANCE)                                                 |
| `packages/skrebe-web/src/components/Dictionary/DictionaryListRow.tsx:92-103`  | G badge between POS and flag dot (W2 ENHANCE)                                            |
| `packages/skrebe-web/src/components/Dictionary/DictionarySidebar.tsx:19-49`   | Toggle prop + Import bundle eyebrow (W3 ENHANCE)                                         |
| `packages/skrebe-web/src/components/Dictionary/CreateGlossaryPolicyModal.tsx` | W4 NEW                                                                                   |
| `packages/skrebe-web/src/lib/preset/preset-bundle-io.ts`                      | W5 NEW envelope helpers                                                                  |
| `packages/skrebe-web/src/components/Dictionary/ImportBundlePreviewModal.tsx`  | W5 NEW                                                                                   |
| `packages/skrebe-web/src/app/(app)/glossary/page.tsx`                         | W6 NEW route                                                                             |
| `docs/adr/0021-glossary-dictionary-integration-contracts.md`                  | W7 NEW one ADR, five sections                                                            |

---

## Implementation Phases

### Wave 1 — Foundations (pure logic, no UI integration)

- `buildCrossRefIndex(glossaryEntries, allCollectionEntries) → CrossRefIndex`
- `glossaryForEntry(idx, englishGloss) → GlossaryEntry | null`
- `dictHitsForTargets(idx, targets) → CollectionHit[]`
- `XRefBadge`, `PolicyChip`, `MiniToggle` primitives
- `DICTIONARY_CONTEXT_CHAR_LIMIT = 1000` + `formatDictionaryContext(entries, opts?)` in `glossary-formatter.ts`
- `DictionaryContext` wire type in `llm-core/src/prompts/types.ts`
- Export `truncate(text, limit)` from `glossary-formatter.ts` (currently unexported)
- Additively extend `EntryOrigin` union with `kind: 'collection'` variant (**used by selector only — NOT injected into `mergeGlossaries`**)
- Unit tests for selectors + `formatDictionaryContext` truncation + token-budget invariants

### Wave 2 — Dictionary-side cross-ref (FR-001 + FR-002)

- `useCrossRefIndex()` hook wrapping `useLiveQuery` on `db.globalGlossary` + all `db.collectionEntries`
- Pass `glossaryMatch` to `EntryDetail` (match against post-correction `effectiveEnglish`, NOT raw `entry.english` — see Risk 2)
- Render inlay block: header (G + eyebrow + "Open in glossary" external-link icon → `href="/glossary?selectedId={id}"` — link 404s until W6 lands; explicit comment) + body (policy chip lg + arrow + mono targets) + footnote
- Empty-state prompt with "Create glossary policy" button (disabled until W4)
- `DictionaryListRow` G badge between POS and flag dot, with list-header legend
- Dexie live query reactivity test (≤100ms FR-002 acceptance)

### Wave 3 — Translation context (FR-005 + FR-006)

- `translationContextService` (extends `settingsService` pattern): `getEnabledIds()` / `add(id)` / `remove(id)` / `prune(currentIds)`
- Mini toggle on each writable `CollectionRow` in `DictionarySidebar` (eligibility inferred from `collectionProviders` vs `bundledProviders` array, see Risk 3)
- Caption "Toggle a collection to use as translation context" under the My Collections eyebrow
- Toolbar "Translation context: on" pill when ≥1 enabled
- Mobile parity in `MobileFiltersSheet`
- **FR-005 deletion reconciliation:** `translationContextService.remove(id)` runs inside the existing collection-delete handler in `DictionaryWorkbench`, BEFORE the modal closes — same async handler as `db.collections.delete(id)` to avoid the orphan-ID race
- Wire `dictionary?: DictionaryContext[]` through `TranslateRequestBody` → `translationService.ts` → `api/translate/route.ts` (cap 200 entries server-side)
- Pre-sort caller by `Collection.createdAt` ascending so `formatDictionaryContext` evicts newest-first (Risk 5)
- `buildTranslateUserPrompt` emits `<dictionary_context>` BETWEEN `<accepted_vocabulary>` and `<source_text>` — conditional on non-empty dictionary
- **Invariance test:** `expect(buildTranslateUserPrompt("x", { dictionary: [] })).toBe(buildTranslateUserPrompt("x"))` next to existing empty-array cases in `translate-prompt.test.ts:72-87`

### Wave 4 — Composer (FR-004)

- `CreateGlossaryPolicyModal` (560px shared shell)
- Pre-fill `source = entry.english`, `targets = [entry.headword]`, `policy = 'should'`, `context = entry.example`, `notes = entry.notes`
- Targets chip input (mono, removable)
- Policy as segmented control (must / should / avoid) with active-segment color preview
- Duplicate guard: case-insensitive `source` lookup → warning banner with click-through to existing entry
- Disabled trigger (with tooltip "Add an English gloss first") when `entry.english` empty
- Wire into `EntryDetail` "Create glossary policy" button (W2's disabled button now activates) and row kebab
- On save: `nanoid()` → `GlobalGlossaryService.create()`; reactive G badge appears via W2's live query within one tick
- Keys: ⌘⏎ submit, Esc close

### Wave 5 — Joint preset bundle (FR-007 + FR-008)

- Explicitly declare `CollectionJSON` interface in `dictionary-io.ts` (currently inferred from return type — gap)
- `PapiaPresetBundle` envelope type in `lib/preset/preset-bundle-io.ts`: `{ version: 1, kind: "papia-preset-bundle", collection, glossary, exportedAt }`
- `formatPresetBundle(collection, allGlossary): string`
- `parsePresetBundle(raw): Result<PapiaPresetBundle, ValidationError>` — validates envelope BEFORE any DB write
- Add "Bundle (collection + glossary)" option to `CollectionKebabMenu` Export submenu (disabled when global glossary empty)
- "Import preset bundle…" eyebrow action in My Collections group (upload icon)
- `ImportBundlePreviewModal` (480px) with two cards (dictionary / glossary stats) and envelope-verified indicator
- **Atomic write:** `db.transaction('rw', [db.collections, db.collectionEntries, db.globalGlossary], async () => { ... })` (Risk 4)
- **Custom skip-on-conflict merge** for glossary side — NOT `importGlossaryJSON`'s blind `bulkPut`; pre-load existing sources into a `Set<string>` (lowercased), iterate import entries, skip on hit, single `bulkAdd` at end (Risk 6)
- Round-trip integrity test: export → import → re-export equivalent (modulo `exportedAt` + nanoid regeneration)

### Wave 6 — Glossary editor (FR-003)

- New route `packages/skrebe-web/src/app/(app)/glossary/page.tsx`
- `GlossaryEditor` component: toolbar + two-pane (list + detail) layout matching `gx-glossary` artboard
- `GlossaryListRow` D-badge column wired to `dictHitsForTargets`; `×N` count for multi-hit, em-dash for empty
- Click-through navigates to `/dictionary?selectedId={uid}` (existing URL contract); on multi-hit prefer first writable collection
- `GlossaryDetail`: source headline + policy chip lg → targets, "In dictionary" cross-ref card, editable Context + Notes (delegates to `GlobalGlossaryService.update()`)
- Toolbar Export + "New policy" button (reuses `CreateGlossaryPolicyModal` in new-from-scratch mode)
- Now that route exists, W2's "Open in glossary" external-link href becomes functional (`?selectedId=` resolves)

### Wave 7 — Quality gates

- Full `pnpm lint` + `pnpm typecheck` + `pnpm test` (clean)
- Playwright smoke flows (desktop + mobile):
  1. G badge appears on dictionary entry with matching glossary; click "Open in glossary" navigates correctly
  2. "Create glossary policy" on dictionary entry → composer → save → G badge appears
  3. Sidebar toggle on → toolbar pill appears → translate request payload contains `<dictionary_context>` (capture via network)
  4. Export bundle → re-import bundle → counts match
  5. D badge on glossary entry → click navigates to correct dictionary entry
- ADR-0021 "Glossary↔Dictionary Integration Contracts" (one ADR, 5 sections)
- CLAUDE.md update: document `/glossary` route + `<dictionary_context>` prompt section + `translationContextCollections` preference
- `docs/skrebe/10-product/` doc update (cross-link from existing dictionary doc)

---

## Dependencies & Risks

### Dependencies

- No new runtime deps. Reuses Dexie, lucide-react, existing token system.
- Depends on spec 048 (Dictionary Collections) being merged — confirmed shipped 2026-05-29.
- Depends on PR #118 (mobile-modals fix) for clean mobile baseline — currently open; merge before W3 mobile parity work.

### Risks

| #   | Risk                                                                                      | Mitigation                                                                                                                                      |
| --- | ----------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------- |
| 1   | Cross-ref index rebuild on every render                                                   | Single `useCrossRefIndex()` hook with memo on `[glossarySnapshot, collectionEntriesSnapshot]` — per-row lookup is O(1) on the index             |
| 2   | `EntryDetail` matching raw `entry.english` instead of post-correction `effectiveEnglish`  | Pass `effectiveEnglish` (already computed at `EntryDetail.tsx:170-172`) into the lookup — flagged as code-review item for W2                    |
| 3   | `CollectionRow` layout — toggle + kebab competing for right padding                       | Adjust `reservedRight` from ~7-char pad to ~52px on collection rows specifically (NOT bundled rows); flagged for W3                             |
| 4   | FR-008 import partial write on mid-transaction failure                                    | Single `db.transaction('rw', ...)` covering collections + collectionEntries + globalGlossary; rollback automatic on throw                       |
| 5   | `formatDictionaryContext` truncation order — newest-collection eviction needs `createdAt` | Caller (`translationService.ts`) pre-sorts collections by `createdAt` ASC before passing — formatter drops from end                             |
| 6   | `importGlossaryJSON` `bulkPut` overwrites on `id` conflict, not skip-on-`source`          | Bundle import does NOT call `importGlossaryJSON`; custom merge loop pre-loads existing sources into a `Set`, skips matches, `bulkAdd` survivors |
| 7   | Empty-context prompt-cache invariance regression on any prompt-builder edit               | Single equality test `expect(a).toBe(b)` in `translate-prompt.test.ts` — fails fast on any prompt drift                                         |
| 8   | `EntryOrigin` union extension leaking into `mergeGlossaries`                              | Architect-flagged: collection-variant lives in `cross-ref.ts` only; `mergeGlossaries` unchanged. W1 code review verifies                        |

---

## Decision Rationale

**Selected Approach:** Full implementation, single PR, 7 waves (W1→W2→W3→W4→W5→W6→W7).

**Alternatives Considered:**

1. **MVP split + lite FR-003** — ship W1→W4 + D-badge on existing `GlossaryPanel` as v0.13.0; defer W5+W6 to v0.14.0. Rejected: user chose to ship the complete loop in one release; avoids follow-up coordination overhead; bundle IO is small enough not to delay v0.13.0.
2. **Tight MVP** — only FR-001/002/004/005/006; drop FR-003/007/008 entirely. Rejected: breaks the bidirectional cross-ref promise that motivates the spec.
3. **W3 after W4** — original ordering (composer before translation context). Rejected: W3 has no dependency on W4 and ships standalone value sooner; the W3↔W4 swap is non-controversial.

**Key Factors:**

- Handoff bundle locks the visual + data shapes; architecture risk is in plumbing, not invention.
- ADR-0014 "no glossary fields on dictionary entries" is the single load-bearing constraint — enforced by deriving cross-refs at render time, never persisting them.
- Wave 1 is pure logic (no UI integration) — gives a clean unit-test foundation and shrinks every later wave to a focused integration step.
- W6 (new `/glossary` route) is intentionally last because it has the lowest blast radius if it slips: W2's "Open in glossary" link 404s harmlessly until W6 merges.

---

## Research References

**Topic:** N/A — research skipped at Phase 2a-res gate (handoff already grounds the architecture; internal-integration scope).
**Cache:** N/A
**Source:** Skipped

---

## ADR

**Planned:** `docs/adr/0021-glossary-dictionary-integration-contracts.md` — one ADR with five sections (all five decisions derive from the foundational "cross-refs derived at render time" constraint, so a single ADR preserves the narrative; splitting would scatter the rationale).

**Sections:**

1. Cross-references derived at render time, never persisted (foundational).
2. `userPreferences.translationContextCollections: string[]` for FR-005 (vs `Collection.translationContext` field — rationale: no Dexie migration, no coupling to v11 userWords-drop).
3. `PapiaPresetBundle` v1 envelope schema + migration strategy (v2 plan: bump `version`, add backward-compat reader).
4. `formatDictionaryContext` 1000-char budget + oldest-collection-first eviction.
5. Prompt-cache invariance contract (empty `dictionary` → byte-for-byte identical prompt).
