# Glossary↔Dictionary Integration Component Reuse Matrix

**Spec:** 049-glossary-dict-integration
**Analysis Date:** 2026-05-31

---

## Summary

| Decision | Count | Components                                                                                                                                                             |
| -------- | ----- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| REUSE    | 6     | `GlossaryEntry` type, `GlobalGlossaryService`, `formatGlossary`, `buildTranslateUserPrompt`, `DictionarySidebar` callback pattern, `glossary-io.ts`                    |
| ENHANCE  | 5     | `useEffectiveGlossary` (`EntryOrigin` union), `EntryDetail`, `DictionaryListRow`, `DictionaryWorkbench` modal state, `dictionary-io.ts` (joint bundle envelope)        |
| CREATE   | 4     | `CreateGlossaryPolicyModal`, `DictionaryContext` channel + `<dictionary_context>` XML section, per-collection "Use for translation" preference, joint preset bundle IO |

Spec B is **a UI cross-reference + a translation-time integration**, not a data-model merge — confirmed by spec 048 `spec.md:215` ("No glossary fields added to collection entries") and explicitly anticipated by ADR-0020 `docs/adr/0020-dictionary-collections-data-model.md:118` (the `EntryOrigin` union extension point).

---

## REUSE — Use Existing As-Is

### `GlossaryEntry` type

**Location:** `packages/text-core/src/glossary.ts:48-73`
**Current Purpose:** Normative glossary entry schema (source, targets, policy: must/should/avoid, context, notes). Lives in `@papia/text-core`, shared across linter + Skrebe + CLI.
**Why Reuse:** Spec B's "Create glossary policy" composer must write a real glossary entry — same schema, same downstream consumers. No new field needed.

### `GlobalGlossaryService`

**Location:** `packages/skrebe-web/src/lib/storage/global-glossary.ts:12-40`
**Current Purpose:** Dexie CRUD over `db.globalGlossary` (`create`, `getAll`, `update`, `delete`, `bulkCreate`).
**Why Reuse:** The composer writes into the global glossary; this is the existing service. No reason to bypass.

### `formatGlossary` + glossary prompt block

**Location:** `packages/llm-core/src/prompts/glossary-formatter.ts:17-46`, `packages/llm-core/src/prompts/translate-prompt.ts:45-66`
**Current Purpose:** Groups glossary by policy, sorts alphabetically within groups, truncates to 1500 chars, emits `<glossary>` XML section.
**Why Reuse:** Spec B does NOT change the glossary's role in the prompt. Only the dictionary-context section is new.

### `buildTranslateUserPrompt` signature

**Location:** `packages/llm-core/src/prompts/translate-prompt.ts` (function), `packages/skrebe-web/src/app/api/translate/route.ts:24-28` (request body), `packages/skrebe-web/src/services/translationService.ts:21-43` (client)
**Current Purpose:** Translation pipeline already accepts `glossary?: GlossaryContext[]` and `userWords?: UserWordContext[]`.
**Why Reuse:** Adding a third optional `dictionary?: DictionaryContext[]` param follows the established additive pattern — no breaking change to existing call sites.

### `DictionarySidebar` callback-prop pattern

**Location:** `packages/skrebe-web/src/components/Dictionary/DictionarySidebar.tsx:19-49`
**Current Purpose:** All collection-level actions are prop callbacks (`onExportCollection`, `onRenameCollection`, `onDeleteCollection`, `onCreateCollection`) handled in `DictionaryWorkbench`.
**Why Reuse:** New Spec B actions (`onCreateGlossaryPolicy`, `onToggleTranslationContext`) fit this pattern with zero structural change.

### `glossary-io.ts` export helpers

**Location:** `packages/skrebe-web/src/lib/storage/glossary-io.ts`
**Current Purpose:** `exportGlossaryCSV`, `importGlossaryCSV`, `exportGlossaryJSON`, `importGlossaryJSON`.
**Why Reuse:** Joint preset bundles compose existing glossary export with existing dictionary export; no need to re-implement either side.

---

## ENHANCE — Extend Existing

### `useEffectiveGlossary` — `EntryOrigin` union

**Location:** `packages/skrebe-web/src/hooks/useEffectiveGlossary.ts:39-48` (and `:98-134` for the merge)
**Current Purpose:** Discriminated union tagging glossary entries with their source (`preset` / `global` / `bundle`) for UI inlay and conflict resolution.
**Enhancement Needed:** Add `kind: 'collection'` variant carrying `{ collectionId, collectionName, entryUid }`. This is the extension point ADR-0020 explicitly anticipated.
**Why Enhance:** Additive — no breaking change; lets dictionary collections participate in the same merge precedence model without inventing a parallel scheme.

**Proposed Changes:**

- Add `CollectionOrigin` variant to `EntryOrigin`.
- No change to merge precedence yet (collection entries are NOT glossary entries — they only appear as cross-reference badges).

### `EntryDetail` cross-reference inlay

**Location:** `packages/skrebe-web/src/components/Dictionary/EntryDetail.tsx`
**Current Purpose:** Right-pane detail view for a dictionary entry.
**Enhancement Needed:** When a dictionary entry's headword matches an English `source` in any glossary entry, show a "Glossary policy: must/should/avoid → targets" inlay block linking back to the glossary editor.
**Why Enhance:** This is the entry-level cross-reference UI; reuses existing pane.

**Proposed Changes:**

- Add `glossaryMatches: GlossaryEntry[]` prop derived from a new selector.
- Render badge + click-through to glossary editor (per-document or global).

### `DictionaryListRow` cross-reference badge

**Location:** `packages/skrebe-web/src/components/Dictionary/DictionaryListRow.tsx`
**Current Purpose:** Row in the dictionary list.
**Enhancement Needed:** Render small "G" badge when entry has a glossary cross-reference (matched by English source ↔ dictionary `english`).
**Why Enhance:** List-level surface, parity with the detail badge.

### `DictionaryWorkbench` modal state

**Location:** `packages/skrebe-web/src/components/Dictionary/DictionaryWorkbench.tsx`
**Current Purpose:** Owns modal state for `NewCollection`, `Import`, `Delete` modals; threads handlers through to `DictionarySidebar` and `EntryDetail`.
**Enhancement Needed:** Add modal state and handlers for `CreateGlossaryPolicyModal` (per-entry composer) and a per-collection "Use for translation" toggle.
**Why Enhance:** Single owner pattern is established; new modals plug in without refactor.

### `dictionary-io.ts` — joint preset bundle envelope

**Location:** `packages/skrebe-web/src/lib/dictionary/dictionary-io.ts`
**Current Purpose:** `formatCollectionCSV`, `parseCollectionCSV`, `formatCollectionJSON`, `parseCollectionJSON`; defines `CollectionJSON`.
**Enhancement Needed:** Add a composite envelope type (e.g., `PapiaPresetBundle { collection: CollectionJSON, glossary: GlossaryEntry[] }`) and matching format/parse helpers; extend the export-format choice already passed as `"csv" | "json"` to also accept `"bundle"`.
**Why Enhance:** Symmetric with the existing IO pattern; the only piece glossary-io.ts doesn't already give us is the composite envelope.

---

## CREATE — Build New

### `CreateGlossaryPolicyModal`

**Why New:** No existing modal converts a dictionary entry into a glossary entry. `GlossaryEntryForm` exists for direct glossary editing, but the composer needs to pre-fill source (English from dictionary), targets (Kriolu headword), and let the user pick policy (must/should/avoid).
**Similar Components Considered:**

- `GlossaryEntryForm` (in editor) — wrong context: assumes already-known glossary entry; no dictionary-entry pre-fill.
- `NewCollectionModal` — wrong domain.
- `AddWordModal` — adds dictionary entries, not glossary entries.

**Proposed Design:**
Modal opened from `EntryDetail` or per-row action. Pre-fills: `source = entry.english`, `targets = [entry.headword]`, `policy = 'should'` (default). User picks final policy + optional context/notes. On save, calls `GlobalGlossaryService.create()` and closes. Follows the spec-048 modal shell pattern (440px, autofocus first field, ⌘⏎ submit).

### `DictionaryContext` channel + `<dictionary_context>` prompt section

**Why New:** Translation pipeline has no dictionary-aware channel today. The existing `<accepted_vocabulary>` block carries only headwords; dictionary entries carry richer structure (English gloss, POS, dialect, example) that improves translation context.
**Similar Components Considered:**

- `formatUserWords` (pipe-joined headwords, 800-char cap) — too lossy for dictionary entries; throws away the English gloss which is the whole point of "translation context".
- Reusing the `<glossary>` block — would violate ADR-0014's normative-vs-descriptive boundary (dictionary entries are descriptive, glossary entries are normative).

**Proposed Design:**

- New `DictionaryContext { word, english, pos?, dialect?, example? }` wire type in `packages/llm-core/src/prompts/types.ts`.
- New `formatDictionaryContext(entries, opts)` in `glossary-formatter.ts` neighborhood, emitting a structured `<dictionary_context>` block. Token budget TBD in Phase 2 — likely 1000 chars, between the glossary and userWords caps.
- New `dictionary?: DictionaryContext[]` field on `TranslateRequestBody` (`route.ts`), threaded through `translationService.ts` and `buildTranslateUserPrompt`.

### Per-collection "Use for translation" preference

**Why New:** No per-collection toggle exists today. `Collection` has no `enabledForTranslation` field; `userPreferences` has no per-collection map.
**Similar Components Considered:**

- `activeProvider` (deferred in spec 048 at `spec.md:228`) — single-active-provider model is for the workbench UI; translation context can include multiple collections simultaneously and is orthogonal.
- Adding an `enabled` field to `Collection` table — possible, but needs a Dexie v11 migration and ties together two unrelated UI states.

**Proposed Design:**
Phase 2 architecture decision: either (a) new field `Collection.translationContext: boolean` (Dexie v11 — depends on user feedback on the v11-userWords-drop ordering) or (b) new `userPreferences.translationContextCollections: string[]` map (no schema migration, but requires reconciliation when collections are deleted). Recommend (b) for v0.13.0 to avoid a second concurrent migration with the v11 userWords drop.

### Joint preset bundle IO

**Why New:** Composes glossary-io + dictionary-io into a single artifact. Neither side exports a composite envelope today.
**Similar Components Considered:**

- `dictionary-io.ts` alone — no glossary.
- `glossary-io.ts` alone — no collection.
- A zip archive — would need a new dep (jszip); both existing IO modules use raw text formats, so a single JSON envelope is structurally consistent.

**Proposed Design:**
New `PapiaPresetBundle` JSON envelope:

```ts
{
  version: 1,
  kind: "papia-preset-bundle",
  collection: CollectionJSON,           // existing dictionary-io shape
  glossary: GlossaryEntry[],            // existing glossary-io shape
  exportedAt: string                    // ISO timestamp
}
```

Helpers `formatPresetBundle()` / `parsePresetBundle()` in a new `packages/skrebe-web/src/lib/preset/preset-bundle-io.ts`. Triggered from `DictionarySidebar`'s export kebab when format = "bundle".

---

## Integration Points

| Existing Component               | Integration Type | Notes                                                                                             |
| -------------------------------- | ---------------- | ------------------------------------------------------------------------------------------------- |
| `useEffectiveGlossary.ts`        | Extends          | `EntryOrigin` union gains `kind: 'collection'` variant (ADR-0020-sanctioned).                     |
| `EntryDetail.tsx`                | Calls            | Renders cross-reference inlay; opens `CreateGlossaryPolicyModal`.                                 |
| `DictionaryListRow.tsx`          | Calls            | Renders "G" cross-reference badge.                                                                |
| `DictionarySidebar.tsx`          | Calls            | New `onCreateGlossaryPolicy(uid)`, `onToggleTranslationContext(collectionId)` callbacks.          |
| `DictionaryWorkbench.tsx`        | Extends          | Owns new modal state + new callbacks.                                                             |
| `GlobalGlossaryService.create()` | Calls            | `CreateGlossaryPolicyModal` writes here.                                                          |
| `db.userPreferences`             | Extends          | New `translationContextCollections` key (or per-collection enabled field — Phase 2 decision).     |
| `translationService.ts`          | Extends          | New `dictionary` field on outbound payload.                                                       |
| `api/translate/route.ts`         | Extends          | Accepts new `dictionary` field; caps it (e.g., 100 entries / 1000 chars).                         |
| `buildTranslateUserPrompt`       | Extends          | Emits new `<dictionary_context>` XML section between `<accepted_vocabulary>` and `<source_text>`. |
| `dictionary-io.ts`               | Extends          | New `"bundle"` format option for export.                                                          |
| `glossary-io.ts`                 | Reuses           | Joint bundle exports/imports glossary side via existing helpers.                                  |

---

## Known Drift Risks (for Phase 2 to resolve)

1. **`userWords` vs `collectionEntries` parallel channel**: The editor still reads `db.userWords` for linter + WordListPanel (per code-explorer report, `editor/[id]/page.tsx:140`). Spec B's translation-context feature must NOT create a third independent channel; ideally it reads from `collectionEntries` directly and the v11 userWords drop reconciles `userWords` → `collectionEntries` separately.
2. **Glossary scope question**: Glossary today is per-document (bundle) + global. Dictionary cross-reference: is the match against bundle glossary, global, or both? Probably both (mirroring `useEffectiveGlossary`'s precedence) — Phase 2 confirms.
3. **Token budget allocation**: `<glossary>` is 1500 chars, `<accepted_vocabulary>` is 800 chars. Adding `<dictionary_context>` requires a deliberate budget — Phase 2 picks a ceiling.
4. **`activeProvider` persistence ordering**: Spec 048 `spec.md:228` deferred this. Spec B's per-collection translation toggle is independent (multi-select, not single-active), so it does not block on `activeProvider`. But user may want both shipped together for v0.13.0.
