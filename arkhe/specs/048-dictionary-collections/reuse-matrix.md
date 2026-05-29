# Dictionary Collections Component Reuse Matrix

**Spec:** 048-dictionary-collections
**Analysis Date:** 2026-05-28

---

## Summary

| Decision           | Count | Components                                                                                                                   |
| ------------------ | ----- | ---------------------------------------------------------------------------------------------------------------------------- |
| REUSE              | 5     | `WordCorrection` overlay, `downloadBlob`, file-picker pattern, `PeaceCorpsProvider` test style, `glossary-io.ts` as template |
| ENHANCE            | 4     | `createSkrebeDictionaryRegistry()`, `useDictionaryEntries`, `DictionarySidebar`, `AddWordModal`                              |
| REPLACE / REFACTOR | 4     | `CommunityProvider` → `UserCollectionProvider`, `handleAddWordSubmit`, `selectedId` identity model, Dexie schema v9 → v10    |
| CREATE             | 3     | `dictionary-io.ts`, `BundledProvider` (consolidation), `db.collections` + `db.collectionEntries` tables                      |
| DEPRECATE          | 2     | `UserWordService` (post-migration), `LopesDaSilvaProvider` stub                                                              |

---

## REUSE - Use Existing As-Is

### `WordCorrection` overlay

**Location:** `packages/skrebe-web/src/lib/storage/db.ts:43`, consumed in `useDictionaryEntries.ts:241-246`
**Current Purpose:** FK-keyed corrections layer (`[sourceId+originalWord]` compound index) overlaying any bundled provider's entries at read time.
**Why Reuse:** Already scoped per provider via `sourceId`. New collections each get their own `sourceId === collectionId`; the existing compound index covers them automatically. No schema change. Touching this lane risks regressing the spec-047 W5d Mark-resolved fix and PR #116 corrections-merge fixes.

### `downloadBlob` utility

**Location:** `packages/skrebe-web/src/lib/utils.ts` (used by `DictionaryExport.tsx`)
**Current Purpose:** `URL.createObjectURL` + programmatic anchor click; canonical download helper.
**Why Reuse:** Single-purpose, no abstraction debt. Direct use for collection JSON/CSV export.

### Imperative file-picker pattern

**Location:** `packages/skrebe-web/src/app/(app)/editor/[id]/page.tsx:1092-1094, 1177-1180`
**Current Purpose:** `document.createElement("input"); input.type = "file"; input.accept = ".csv,.json"; input.onchange = ...` — modal-triggered import.
**Why Reuse:** No hidden ref required; element is GC'd after dialog closes. Same shape works for "Import collection" in the toolbar.

### `PeaceCorpsProvider` test pattern

**Location:** `packages/text-core/src/dictionary/__tests__/peace-corps-provider.test.ts`
**Current Purpose:** Pure in-memory constructor; asserts on `meta`, `lookup`, `search`.
**Why Reuse:** Direct template for `BundledProvider` tests. `UserCollectionProvider` tests follow the `community-provider.test.ts` snapshot-injection pattern.

### `glossary-io.ts` as structural template

**Location:** `packages/skrebe-web/src/lib/storage/glossary-io.ts`
**Current Purpose:** Hand-rolled RFC-4180 CSV parser (lines 115-148), `csvEscape`, `importGlossaryCSV`/`exportGlossaryCSV`, `importGlossaryJSON`/`exportGlossaryJSON`, type-guard validation, `nanoid()` ID assignment on import.
**Why Reuse:** Closest existing pattern. Copy parser + escape helpers verbatim; swap `GlossaryEntry` shape for `DictEntry`-compatible columns; preserve the `isValidEntry` type-guard pattern. Avoids re-implementing CSV parsing from scratch.

---

## ENHANCE - Extend Existing

### `createSkrebeDictionaryRegistry()`

**Location:** `packages/skrebe-web/src/lib/dictionary/registry.ts:30-37`
**Current Purpose:** Constructs registry with 3 static providers (PC, LdS stub, Community).
**Enhancement Needed:** Dynamic hydration of `UserCollectionProvider[]` from `db.collections` rows via livequery, with re-registration on table changes.
**Why Enhance:** The registry-as-factory pattern + the stable `SkrebeDictionaryRegistry` return shape are load-bearing for `useDictionaryEntries`'s `useState` lazy init (spec 047 W7/T-31).

**Proposed Changes:**

- Factory signature gains `initialCollections?: Collection[]` parameter (optional, for SSR/tests).
- Return type grows: `{ registry, bundledProviders, collectionProviders: Map<collectionId, UserCollectionProvider> }`.
- A new hook (or extended `useDictionaryEntries`) reconciles registry membership with `db.collections.toArray()` on livequery emit — register on insert, unregister on delete, no-op on no-change.

### `useDictionaryEntries`

**Location:** `packages/skrebe-web/src/hooks/useDictionaryEntries.ts`
**Current Purpose:** Composes registry + corrections overlay, exposes paginated/filtered entries for the workbench. Spec 047 W7 refactored it to use `useState` lazy init for the registry (T-31), justify `userWordsQuery` dep (T-33), and compute-during-render prop syncs (T-34).
**Enhancement Needed:**

1. Per-collection livequery wiring (one `setSnapshot` call per `UserCollectionProvider` instance).
2. Replace single `userWordsQuery` with `collectionEntriesQuery` keyed by all known `collectionId`s.
3. `activeProvider` default may become "default collection" rather than `"peace-corps"` for first-run UX (open question).
4. `selectedId` identity model migration (see REFACTOR section).
   **Why Enhance:** The hook is the single integration point for the workbench; rewriting from scratch loses the spec-047 W7 refactor gains. The Dexie-mock test pattern in `useDictionaryEntries.community-snapshot.test.tsx:109-116, 150` must be preserved.

**Proposed Changes:**

- Replace `useLiveQuery(() => db.userWords.toArray(), [])` with `useLiveQuery(() => db.collectionEntries.toArray(), [])` keyed group-by `collectionId`.
- Add `useLiveQuery(() => db.collections.toArray(), [])` to drive registry membership reconciliation.
- Update `allEntries` memo deps to track per-collection snapshot churn.

### `DictionarySidebar`

**Location:** `packages/skrebe-web/src/components/Dictionary/DictionarySidebar.tsx`
**Current Purpose:** 5-section nav (Datasets, Flags, Part of Speech, Jump to Letter, Tip).
**Enhancement Needed:** Split "Datasets" into two groups: **Bundled** (PC, future LdS) and **My Collections** (user-created). The latter group includes a "+ New collection" affordance and per-row context menu (rename/delete/export).
**Why Enhance:** Sidebar is purely presentational; insertion of a new group is additive. The `NavRow` component (used for dataset rows) is directly reusable.

**Proposed Changes:**

- Prop shape changes: `providers: DictMeta[]` → `bundledProviders: DictMeta[]`, `collectionProviders: DictMeta[]`.
- New section renders below Datasets, above Flags.
- Per-collection-row context menu (right-click or kebab).

### `AddWordModal`

**Location:** `packages/skrebe-web/src/components/Dictionary/AddWordModal.tsx`
**Current Purpose:** T-13 modal; fields = word/english/pos/dialect/example; writes to `db.userWords` via `handleAddWordSubmit`.
**Enhancement Needed:** Collection-first picker as the first control (per Spec A open question #4). Form fields unchanged; `onSubmit` payload gains `destinationCollectionId`. Header eyebrow shows selected collection name.
**Why Enhance:** The modal shell, validation, and route-as-modal pattern (`/dictionary/new`) all work — only the destination is parameterized.

**Proposed Changes:**

- Add a `<select>` or combobox at the top: "Add to: [collection picker]". Default = active collection if user is currently viewing one, else default collection.
- `onSubmit` signature: `(payload: { word, english, pos, dialect, example, destinationCollectionId }) => Promise<void>`.
- Header eyebrow text references the picked collection.

---

## REPLACE / REFACTOR - Breaking Changes

### `CommunityProvider` → `UserCollectionProvider` (parameterized, per-collection instances)

**Location:** `packages/skrebe-web/src/lib/dictionary/community-provider.ts:69-110`
**Current Purpose:** Single Dexie-backed provider with `sourceId: "community"`; snapshot bridged via `setSnapshot(UserWord[])`.
**Why Replace:** Single-instance model can't represent N user collections. Each collection needs its own `sourceId`, its own snapshot, and its own meta.
**Refactor Plan:** New class `UserCollectionProvider` parameterized by `{ collectionId, name, meta }`. Snapshot bridge pattern preserved verbatim (`setSnapshot` mutates in-place; `meta` ref stable — critical for `useState` lazy init at `useDictionaryEntries.ts:122-124`). One instance per `db.collections` row. The `toEntry` mapping function (`community-provider.ts:43-67`, including the `needs-review` virtual-flag overlay) is preserved and parameterized on `sourceId`.

### `handleAddWordSubmit` in `DictionaryWorkbench`

**Location:** `packages/skrebe-web/src/components/Dictionary/DictionaryWorkbench.tsx:193-217`
**Current Purpose:** Adds new row to `db.userWords`, forces `setActiveProvider("community")` to surface the new entry.
**Why Replace:** Hardcoded to `db.userWords` table and `"community"` source. Must route to the picked collection's slice of `db.collectionEntries` and switch active source to that collection.
**Refactor Plan:** Read `destinationCollectionId` from modal payload, write to `db.collectionEntries.add({ collectionId, ...fields })`, call `setActiveProvider(collectionId)`.

### `selectedId` identity model (raw headword → compound or UUID)

**Location:** `packages/skrebe-web/src/hooks/useDictionaryEntries.ts:455, 504, 510` (plus `checkedIds`, `correctionMap` keys, URL `?selectedId=` param).
**Current Purpose:** `selectedId` is a raw headword string; works because per-dataset views are single-source.
**Why Refactor:** Multi-collection global search (Scenario 4 from approved plan) requires distinguishing `kaza` in PC from `kaza` in `class-vocab`. Same goes for `checkedIds` bulk selection across collections.
**Refactor Plan:** Two options to evaluate in Phase 2:

1. **Compound key:** `selectedId = ${sourceId}:${headword}`. Backward-compatible URL parser tolerates bare `kaza` (resolves to active provider). Minimal cost; lookup remains O(1).
2. **Entry UUID:** Every `DictEntry` carries a `uid` synthesized at provider read time. URLs use `?selectedUid=`. Cleaner but every provider must expose stable UIDs and the legacy `?word=` URL handler (spec 047 PR #116 fix #2) needs a new resolver.
   **Recommendation:** Compound key. Smaller blast radius; preserves `?word=` URL semantics.

### Dexie schema v9 → v10 (first real `upgrade()` callback)

**Location:** `packages/skrebe-web/src/lib/storage/db.ts`
**Current Purpose:** v9 declares `userWords` + `wordCorrections` + 7 other tables. All 9 versions are pure additive store declarations; no `upgrade(tx => …)` exists yet.
**Why Refactor:** Adding `db.collections` + `db.collectionEntries` is additive (store declaration only), BUT migrating existing `db.userWords` rows to a default collection requires the first real data migration in this codebase.
**Refactor Plan:** v10 adds the two new stores + an `upgrade(tx => …)` that creates a "My words" default collection (stable `id`, e.g., `"default-user-collection"`) and `bulkPut`s all existing `userWords` rows into `db.collectionEntries` with the default `collectionId`. The original `userWords` table is preserved untouched in v10 for rollback safety, and dropped in v11 after a validation window.

---

## CREATE - Build New

### `dictionary-io.ts`

**Why New:** No dictionary-specific CSV/JSON I/O exists yet; the glossary version is the template.
**Similar Components Considered:**

- `glossary-io.ts` — different schema (`source/targets/policy`); copy structure, swap shape.
- `UserWordService.importJSON/exportJSON` — extant but minimal; doesn't handle CSV, doesn't set `flags: ["needs-review"]` on import (a latent bug per Phase 0 finding).

**Proposed Design:** Sibling at `packages/skrebe-web/src/lib/dictionary/dictionary-io.ts`. Exports `importCollectionCSV`, `exportCollectionCSV`, `importCollectionJSON`, `exportCollectionJSON`. Each round-trips through a `DictEntry`-compatible record. JSON shape mirrors `parsePapiaDictionary` (CLI consumer) so a workbench-exported file imports back via the CLI too (open question #3).

### `BundledProvider` (consolidates `PeaceCorpsProvider` + `LopesDaSilvaProvider` stub)

**Why New:** Today PC and the LdS stub are separate classes that do essentially the same job — wrap a JSON wordlist behind the provider contract. The stub will be dropped (per spec scope); rather than write a third bundled-class for any future dataset, parameterize.
**Similar Components Considered:**

- `PeaceCorpsProvider` (`packages/text-core/src/dictionary/peace-corps-provider.ts`) — model. Wraps `getEntries()/getEntry()/searchByPrefix()` from `wordlist.ts`.

**Proposed Design:** Single class `BundledProvider implements DictionaryProvider`, constructed from `{ id, name, shortName, license, attribution?, entries: WordEntry[] }`. PC becomes `new BundledProvider({ id: "peace-corps", ..., entries: getEntries() })`. The `toEntry` mapping function moves to a static utility.

### `db.collections` + `db.collectionEntries` Dexie tables

**Why New:** No equivalent storage exists; `userWords` is single-tenant.

**Proposed Design:**

```ts
db.collections        "id, createdAt, updatedAt"
  // { id, name, license?, description?, createdAt, updatedAt }

db.collectionEntries  "id, collectionId, word, pos, dialect, createdAt, [collectionId+word]"
  // { id, collectionId, word, english?, pos?, dialect?, example?, notes?, flags?, createdAt }
```

Compound index `[collectionId+word]` covers per-collection lookup and uniqueness checks. The `id` field is `nanoid()`. The default collection has a stable, non-random `id = "default-user-collection"` so migration is idempotent.

---

## DEPRECATE Post-Migration

### `UserWordService`

**Location:** `packages/skrebe-web/src/lib/storage/user-words.ts`
**Current Purpose:** CRUD over `db.userWords`. `importJSON` has a latent bug (doesn't set `flags: ["needs-review"]` on import).
**Why Deprecate:** After v10 migrates `userWords` rows into `collectionEntries`, all callers should route through a new `CollectionEntriesService`. The old service stays in v10 for backward-compat tests; removed in v11.

### `LopesDaSilvaProvider`

**Location:** `packages/text-core/src/dictionary/lopes-da-silva-provider.ts:25-42`
**Current Purpose:** Stub (entryCount: 0, all methods return empty/undefined).
**Why Deprecate:** Not a real dataset (user confirmed). Dropping the stub is part of the `BundledProvider` consolidation. Skrebe registry composition removes the `new LopesDaSilvaProvider()` registration. The text-core export is removed.

---

## Integration Points

| Existing Component                                     | Integration Type  | Notes                                                                                                                                                                                                               |
| ------------------------------------------------------ | ----------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `DictionaryRegistry` (text-core)                       | Called by         | Skrebe registry registers all providers (bundled + per-collection) against this. Contract unchanged: `lookup` returns `DictEntry[]`, no precedence enforced.                                                        |
| `WordCorrectionService`                                | Called by         | Corrections continue to scope by `sourceId === collectionId` for user collections. No service change.                                                                                                               |
| `DictionaryWorkbench`                                  | Called by / Calls | Top-level container. Reads from `useDictionaryEntries`, writes via `handleAddWordSubmit` + new collection CRUD handlers (create/rename/delete/import/export).                                                       |
| `MOVE_TARGETS` constant (`DictionaryWorkbench.tsx:34`) | Replaces          | Hardcoded `["peace-corps", "community"]` becomes a dynamic list of all writable collections + corrections-target bundled providers.                                                                                 |
| `EntryDetail` right pane                               | Calls / Reads     | Renders entry with source pill. Needs a 5-lane pill style per spec open question #5 (bundled / correction / collection / project-file / preset). Preset/project-file pills are Spec B; this spec ships first three. |
| `MobileList` / `MobileDictionary`                      | Calls / Reads     | Mobile views consume the same hook. "My Collections" group surfaces in `MobileFiltersSheet`.                                                                                                                        |
| `papia.dictionary.json` (CLI)                          | Indirect          | Spec A export contract must produce a file parseable by `parsePapiaDictionary` (`packages/text-cli/src/config/load-dictionary.ts:54-94`). The CLI never reads Dexie directly.                                       |
| `next/navigation` URL state                            | Reads / Writes    | `?source=`, `?selectedId=`, `?q=` query params. Selected-id migration to compound key affects URL parsing.                                                                                                          |

---

## Phase 0 Open Risks (carry into Phase 1)

1. **`selectedId` identity model migration** is the highest-blast-radius change. Affects URL state, keyboard nav, `checkedIds` bulk selection, correction lookup map, mobile detail navigation. Recommend Phase 2 ADR.
2. **First-ever Dexie `upgrade()` in this codebase.** No precedent. The migration callback runs once per browser; must be idempotent and rollback-safe.
3. **`UserWordService.importJSON` flags bug** (doesn't write `flags: ["needs-review"]`) — pre-existing latent issue. Decide whether to fix in this spec or carry as a separate ticket.
4. **`MOVE_TARGETS` hardcoded** — minor; easy to make dynamic; flag for tasks.md.
5. **`activeProvider` is session-only** — should it persist to `userPreferences`? Out of approved-plan scope but worth flagging.

---

## References

- Approved design plan: `~/.claude/plans/playful-frolicking-hopper.md`
- Predecessor spec: `arkhe/specs/047-dictionary-workbench-refresh/`
- ADR-0011 (typed variants / corrections): `docs/adr/0011-typed-variant-fields.md`
- ADR-0014 (normative vs descriptive): `docs/adr/0014-papia-vocabulary-architecture.md`
- ADR-0018 (cspell-kea sunset): cautionary tale
