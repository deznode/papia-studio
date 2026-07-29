# Dictionary Browser Tasks

**Spec:** 025-dictionary-browser
**Total Tasks:** 15
**Estimated Effort:** ~26-48h

---

## Wave 1 (Parallel - No Dependencies)

### T-01: Define DictionaryProvider interface and types

**Type**: feature
**Priority**: P1 (high)
**Effort**: S (1-2h)
**Status**: COMPLETED
**Dependencies**: none
**Wave**: 1
**Files**: `packages/text-core/src/dictionary/types.ts`, `packages/text-core/src/dictionary/index.ts`

#### Description

Define `DictionaryProvider`, `DictionaryEntry`, `DictionaryMeta`, `DictionaryDefinition`, `DialectTag`, and `LookupOptions` types. Create barrel export.

#### Acceptance Criteria

- [x] `DictionaryProvider` interface with `lookup()`, `search()`, `listEntries()` methods
- [x] `DictionaryEntry` type with headword, definitions, dialects, pronunciation, etymology, crossRefs, sourceId
- [x] `DictionaryMeta` type with id, name, shortName, entryCount, license, attribution
- [x] Barrel export from `dictionary/index.ts`

#### Technical Notes

Methods are synchronous for bundled sources. `DialectTag` extends beyond existing `Dialect` type to include island-level tags (santiago, brava, fogo, etc.).

---

### T-02: Add WordCorrection type + Dexie v4 migration

**Type**: feature
**Priority**: P1 (high)
**Effort**: S (1-2h)
**Status**: COMPLETED
**Dependencies**: none
**Wave**: 1
**Files**: `packages/skrebe-web/src/lib/storage/db.ts`

#### Description

Add `WordCorrection` interface and Dexie v4 schema migration with `wordCorrections` table.

#### Acceptance Criteria

- [x] `WordCorrection` type with id, sourceId, originalWord, corrections, flags, notes, timestamps
- [x] Dexie v4 migration re-declares ALL existing tables (bundles, userWords, globalGlossary)
- [x] Compound index `[sourceId+originalWord]` for efficient lookups
- [x] No data loss on migration from v3

#### Technical Notes

Follow existing v2→v3 pattern. CRITICAL: always re-declare all existing tables in version block or they get deleted.

---

## Wave 2 (Depends on Wave 1)

### T-03: Create PeaceCorpsProvider adapter

**Type**: feature
**Priority**: P1 (high)
**Effort**: M (2-4h)
**Status**: COMPLETED
**Dependencies**: [T-01]
**Wave**: 2
**Files**: `packages/text-core/src/dictionary/peace-corps-provider.ts`

#### Description

Adapter wrapping existing `wordlist.ts` functions into the `DictionaryProvider` interface. Maps `WordEntry` → `DictionaryEntry`.

#### Acceptance Criteria

- [x] Implements `DictionaryProvider` interface
- [x] `lookup()` delegates to `getEntry()`, maps `WordEntry` → `DictionaryEntry`
- [x] `search()` delegates to `searchByPrefix()`
- [x] `listEntries()` slices `getEntries()` with offset/limit
- [x] Meta: id `peace-corps`, shortName `PC`, license `public-domain`

#### Technical Notes

Mapping: `WordEntry.english` → `DictionaryDefinition { gloss, targetLang: 'en' }`, `WordEntry.dialect` → `DialectTag[]` (map `badiu`→`santiago`, `sanpajudu`→`sao-vicente`), `WordEntry.pos` → `partOfSpeech`.

---

### T-04: Create DictionaryRegistry

**Type**: feature
**Priority**: P1 (high)
**Effort**: S (1-2h)
**Status**: COMPLETED
**Dependencies**: [T-01]
**Wave**: 2
**Files**: `packages/text-core/src/dictionary/registry.ts`

#### Description

Registry class that manages providers and fans out lookups. Includes `createDefaultRegistry()` factory.

#### Acceptance Criteria

- [x] `register()` adds a provider
- [x] `lookup()` returns results grouped by provider
- [x] `search()` merges and deduplicates results by headword
- [x] `listProviders()` returns metadata for all registered providers
- [x] `createDefaultRegistry()` returns registry with PeaceCorpsProvider

#### Technical Notes

Deduplication: when multiple providers return same headword, group results by provider (don't merge entries). `search()` returns flat array with `sourceId` discriminant.

---

### T-05: Create WordCorrectionService

**Type**: feature
**Priority**: P1 (high)
**Effort**: M (2-4h)
**Status**: COMPLETED
**Dependencies**: [T-02]
**Wave**: 2
**Files**: `packages/skrebe-web/src/lib/storage/word-corrections.ts`

#### Description

CRUD service for word corrections following `UserWordService` pattern. Includes patch export/import.

#### Acceptance Criteria

- [x] `create()`, `getByWord()`, `getAll()`, `getBySource()`, `getAllFlagged()`, `update()`, `delete()`
- [x] `exportPatch()` generates JSON diff with version, sourceId, corrections, flags, stats
- [x] `importPatch()` applies a patch as corrections
- [x] `count()` returns total correction count
- [x] Uses `nanoid()` for IDs

#### Technical Notes

Follow `UserWordService` pattern (object literal, async methods, `db.wordCorrections.*`). Compound index query: `db.wordCorrections.where('[sourceId+originalWord]').equals([sourceId, word])`.

---

### T-06: Export dictionary types from text-core + extend MergedWordList

**Type**: feature
**Priority**: P1 (high)
**Effort**: M (2-4h)
**Status**: COMPLETED
**Dependencies**: [T-03, T-04]
**Wave**: 2
**Files**: `packages/text-core/src/index.ts`, `packages/text-core/src/alupec/wordlist-merged.ts`

#### Description

Re-export dictionary module from text-core barrel. Extend `MergedWordList` to accept optional corrections parameter and overlay corrected fields on bundled entries.

#### Acceptance Criteria

- [x] text-core exports: `DictionaryProvider`, `DictionaryEntry`, `DictionaryMeta`, `DictionaryRegistry`, `createDefaultRegistry`, `PeaceCorpsProvider`
- [x] `MergedWordList` constructor accepts optional `corrections` parameter
- [x] Corrected spellings overlay bundled entries in `getEntry()` and `hasWord()`
- [x] `pnpm build:core` succeeds

#### Technical Notes

Add `source: 'correction'` variant to `MergedWordEntry`. Corrections take precedence over bundled but user words still win over corrections.

---

## Wave 3 (Depends on Wave 2)

### T-07: /dictionary page shell + DictionaryPage component

**Type**: feature
**Priority**: P1 (high)
**Effort**: L (4-8h)
**Status**: COMPLETED
**Dependencies**: [T-04, T-05, T-06]
**Wave**: 3
**Files**: `packages/skrebe-web/src/app/dictionary/page.tsx`, `packages/skrebe-web/src/components/Dictionary/DictionaryPage.tsx`, `packages/skrebe-web/src/components/Dictionary/DictionaryFilters.tsx`, `packages/skrebe-web/src/components/Dictionary/DictionarySourceSelector.tsx`, `packages/skrebe-web/src/hooks/useDictionaryEntries.ts`

#### Description

Create the `/dictionary` route and main page component with search, filter, pagination, and source selection. Create `useDictionaryEntries` hook.

#### Acceptance Criteria

- [x] Route at `/dictionary` with sticky header, search input, stats bar
- [x] Source selector showing registered providers with entry counts
- [x] Filter row: POS dropdown, dialect dropdown, flags filter
- [x] Paginated word list (50/page) via `useMemo` filter + slice
- [x] URL param deep link: `/dictionary?word=X&source=Y`
- [x] `max-w-4xl` centered layout following `/settings` pattern

#### Technical Notes

Follow `/settings` and `/papia` page patterns. `useDictionaryEntries` hook manages: registry instance, active provider, filters, pagination, correction overlay from IndexedDB.

---

### T-08: DictionaryEntryRow + DictionaryEditForm

**Type**: feature
**Priority**: P1 (high)
**Effort**: L (4-8h)
**Status**: COMPLETED
**Dependencies**: [T-07]
**Wave**: 3
**Files**: `packages/skrebe-web/src/components/Dictionary/DictionaryEntryRow.tsx`, `packages/skrebe-web/src/components/Dictionary/DictionaryEditForm.tsx`

#### Description

Expandable entry rows with inline editing form. Save creates/updates `WordCorrection` via `WordCorrectionService`.

#### Acceptance Criteria

- [x] Entry rows show: word, POS badge, dialect badge, definitions, source badge
- [x] Click to expand reveals edit form
- [x] Edit form: word, english, POS select, dialect select, variants, flag checkboxes, notes
- [x] Save creates/updates `WordCorrection`
- [x] "Edited" and flag indicators on corrected entries

#### Technical Notes

Reuse badge styling from `WordListPanel`'s `WordRow` component. Flag options: `ocr-artifact`, `non-alupec`, `needs-review`.

---

### T-09: DictionaryExport + patch download

**Type**: feature
**Priority**: P2 (medium)
**Effort**: S (1-2h)
**Status**: COMPLETED
**Dependencies**: [T-07]
**Wave**: 3
**Files**: `packages/skrebe-web/src/components/Dictionary/DictionaryExport.tsx`

#### Description

Export button that calls `WordCorrectionService.exportPatch()` and triggers JSON download.

#### Acceptance Criteria

- [x] Export button in dictionary page header
- [x] Triggers `exportPatch(sourceId)` → JSON download
- [x] Shows summary count after export
- [x] File named `dictionary-corrections-{sourceId}-{date}.json`

#### Technical Notes

Use `URL.createObjectURL` + `<a download>` pattern for file download. Follow `glossary-io.ts` export pattern.

---

## Wave 4 (Depends on Wave 3)

### T-10: Browse tab in WordListPanel

**Type**: feature
**Priority**: P1 (high)
**Effort**: M (2-4h)
**Status**: COMPLETED
**Dependencies**: [T-06, T-07]
**Wave**: 4
**Files**: `packages/skrebe-web/src/components/WordListPanel.tsx`, `packages/skrebe-web/src/app/editor/[id]/page.tsx`

#### Description

Add "My Words" / "Browse" tab toggle to WordListPanel. Browse tab shows dictionary entries from registry, read-only. Wire corrections in editor page.

#### Acceptance Criteria

- [x] Two tabs in panel header: "My Words" (existing) / "Browse"
- [x] Browse tab uses `DictionaryRegistry.search()` filtered by search query
- [x] Shows first 50 entries alphabetically
- [x] Each row: word, POS badge, dialect badge, definition, source badge
- [x] Read-only; click navigates to `/dictionary?word=X`
- [x] "Edited" indicator if correction exists
- [x] Editor page loads corrections and passes to panel + `MergedWordList`

#### Technical Notes

Tab state as local `useState`. Browse tab can import `createDefaultRegistry()` directly. Router: `useRouter().push('/dictionary?word=...')`.

---

### T-11: Integration + keyboard shortcuts

**Type**: task
**Priority**: P2 (medium)
**Effort**: S (1-2h)
**Status**: COMPLETED
**Dependencies**: [T-07, T-10]
**Wave**: 4
**Files**: `packages/skrebe-web/src/app/dictionary/page.tsx`, `packages/skrebe-web/src/app/editor/[id]/page.tsx`

#### Description

Pass corrections to `MergedWordList` in `useAnnotations` for linting. Add navigation link and keyboard shortcuts.

#### Acceptance Criteria

- [x] Corrected words recognized by ALUPEC linter immediately
- [x] `/` focuses search input on /dictionary page
- [x] `Escape` closes expanded entry
- [x] "Dictionary" link accessible from app navigation

#### Technical Notes

Keyboard shortcuts via `useEffect` + `keydown` listener, following existing pattern in editor page.

---

## Wave 5 (Testing - Depends on Waves 2-3)

### T-12: Unit tests for PeaceCorpsProvider

**Type**: test
**Priority**: P2 (medium)
**Effort**: S (1-2h)
**Status**: COMPLETED
**Dependencies**: [T-03]
**Wave**: 5
**Files**: `packages/text-core/src/dictionary/__tests__/peace-corps-provider.test.ts`

#### Description

Unit tests for PeaceCorpsProvider adapter covering lookup, search, and listEntries mapping.

#### Acceptance Criteria

- [x] Tests cover `lookup()` with valid and invalid headwords
- [x] Tests cover `search()` prefix matching
- [x] Tests cover `listEntries()` with offset/limit pagination
- [x] Tests verify `WordEntry` → `DictionaryEntry` mapping correctness
- [x] Tests verify meta properties (id, shortName, license)

#### Technical Notes

Use Vitest. Import directly from `peace-corps-provider.ts`. The bundled wordlist has 3,240 entries — use known entries for assertions.

---

### T-13: Unit tests for DictionaryRegistry

**Type**: test
**Priority**: P2 (medium)
**Effort**: S (1-2h)
**Status**: COMPLETED
**Dependencies**: [T-04]
**Wave**: 5
**Files**: `packages/text-core/src/dictionary/__tests__/registry.test.ts`

#### Description

Unit tests for DictionaryRegistry covering registration, fan-out, and merge behavior.

#### Acceptance Criteria

- [x] Tests cover `register()` and `listProviders()`
- [x] Tests cover `lookup()` fan-out to multiple providers
- [x] Tests cover `search()` merge and deduplication
- [x] Tests cover `createDefaultRegistry()` factory

#### Technical Notes

Use mock providers implementing `DictionaryProvider` for isolation. Test with 2+ providers to verify fan-out.

---

### T-14: Unit tests for WordCorrectionService

**Type**: test
**Priority**: P2 (medium)
**Effort**: M (2-4h)
**Status**: COMPLETED
**Dependencies**: [T-05]
**Wave**: 5
**Files**: `packages/skrebe-web/src/lib/storage/__tests__/word-corrections.test.ts`

#### Description

Unit tests for WordCorrectionService CRUD operations and patch export/import.

#### Acceptance Criteria

- [x] Tests cover create, getByWord, getAll, update, delete
- [x] Tests cover `getBySource()` and `getAllFlagged()` filtering
- [x] Tests cover `exportPatch()` JSON structure and stats
- [x] Tests cover `importPatch()` round-trip
- [x] Tests cover `count()`

#### Technical Notes

Use `fake-indexeddb` for Dexie testing (follow existing test patterns in the project). Check if project already has IndexedDB mocking setup.

---

### T-15: Unit tests for useDictionaryEntries hook

**Type**: test
**Priority**: P2 (medium)
**Effort**: M (2-4h)
**Status**: COMPLETED
**Dependencies**: [T-07]
**Wave**: 5
**Files**: `packages/skrebe-web/src/hooks/__tests__/useDictionaryEntries.test.ts`

#### Description

Unit tests for the shared dictionary entries hook covering filtering, pagination, and correction overlay.

#### Acceptance Criteria

- [x] Tests cover initial load with default provider
- [x] Tests cover search filtering
- [x] Tests cover POS and dialect filtering
- [x] Tests cover pagination (page change, total count)
- [x] Tests cover correction overlay on entries

#### Technical Notes

Use `@testing-library/react` + `renderHook`. Mock `DictionaryRegistry` and `WordCorrectionService`.

---

## Dependency Diagram

```mermaid
graph LR
    subgraph Wave1[Wave 1 - No Dependencies]
        T-01[T-01: Provider types]
        T-02[T-02: WordCorrection + Dexie v4]
    end

    subgraph Wave2[Wave 2]
        T-03[T-03: PeaceCorpsProvider]
        T-04[T-04: DictionaryRegistry]
        T-05[T-05: WordCorrectionService]
        T-06[T-06: Exports + MergedWordList]
    end

    subgraph Wave3[Wave 3]
        T-07[T-07: /dictionary page]
        T-08[T-08: Entry row + edit form]
        T-09[T-09: Export + patch]
    end

    subgraph Wave4[Wave 4]
        T-10[T-10: Browse tab]
        T-11[T-11: Integration + shortcuts]
    end

    subgraph Wave5[Wave 5 - Testing]
        T-12[T-12: PeaceCorpsProvider tests]
        T-13[T-13: Registry tests]
        T-14[T-14: CorrectionService tests]
        T-15[T-15: Hook tests]
    end

    T-01 --> T-03
    T-01 --> T-04
    T-02 --> T-05
    T-03 --> T-06
    T-04 --> T-06
    T-04 --> T-07
    T-05 --> T-07
    T-06 --> T-07
    T-07 --> T-08
    T-07 --> T-09
    T-06 --> T-10
    T-07 --> T-10
    T-07 --> T-11
    T-10 --> T-11
    T-03 --> T-12
    T-04 --> T-13
    T-05 --> T-14
    T-07 --> T-15
```

**Legend:**

- Tasks in same subgraph can run in parallel
- Arrows show blocking dependencies
- Critical path: T-01 → T-03 → T-06 → T-07 → T-10 → T-11

---

## Summary

| Wave      | Tasks                  | Effort            | Dependencies |
| --------- | ---------------------- | ----------------- | ------------ |
| 1         | T-01, T-02             | 2×S (2-4h)        | none         |
| 2         | T-03, T-04, T-05, T-06 | 2×S + 2×M (6-12h) | Wave 1       |
| 3         | T-07, T-08, T-09       | 2×L + S (9-18h)   | Wave 2       |
| 4         | T-10, T-11             | M + S (3-6h)      | Wave 3       |
| 5         | T-12, T-13, T-14, T-15 | 2×S + 2×M (6-12h) | Waves 2-3    |
| **Total** | **15**                 | **~26-48h**       |              |
