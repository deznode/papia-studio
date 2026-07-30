# Dictionary Browser Specification

**ID:** 025-dictionary-browser
**Created:** 2026-03-13
**Status:** Complete

---

## Overview

Multi-source ALUPEC dictionary browser with pluggable provider architecture, standalone browse/edit page, editor panel integration, and user correction workflow with patch export.

---

## Requirements

### FR-001: DictionaryProvider Interface

**Description:** Define a common abstraction for any dictionary source so new sources can be plugged in without UI changes.
**Acceptance Criteria:**

- [x] `DictionaryProvider` interface with `lookup()`, `search()`, `listEntries()` methods
- [x] `DictionaryEntry` type with headword, definitions, dialects, pronunciation, etymology, cross-references, sourceId
- [x] `DictionaryMeta` type with id, name, shortName (badge label), entryCount, license, attribution
- [x] `LookupOptions` with limit, fuzzy, dialect filter, target language filter
- [x] Methods are synchronous for bundled/in-memory sources

### FR-002: Peace Corps Provider

**Description:** Adapter wrapping the existing 3,240-entry wordlist into the DictionaryProvider interface.
**Acceptance Criteria:**

- [x] `PeaceCorpsProvider` implements `DictionaryProvider`
- [x] `lookup()` delegates to existing `getEntry()`, maps `WordEntry` → `DictionaryEntry`
- [x] `search()` delegates to existing `searchByPrefix()`
- [x] `listEntries()` slices `getEntries()` array with offset/limit
- [x] Meta: id `peace-corps`, shortName `PC`, license `public-domain`

### FR-003: Dictionary Registry

**Description:** Registry that fans out lookups across all registered providers and merges results.
**Acceptance Criteria:**

- [x] `DictionaryRegistry` with `register()`, `lookup()`, `search()`, `listProviders()`
- [x] `search()` merges and deduplicates results by headword across providers
- [x] `createDefaultRegistry()` factory returns registry pre-loaded with PeaceCorpsProvider
- [x] Adding a new source requires only implementing the interface and calling `register()`

### FR-004: Word Corrections Storage

**Description:** Persist user corrections and flags for dictionary entries in IndexedDB.
**Acceptance Criteria:**

- [x] `WordCorrection` type with sourceId, originalWord, corrections (word, english, POS, dialect, variants), flags, notes
- [x] Dexie v4 migration adds `wordCorrections` table with compound index `[sourceId+originalWord]`
- [x] All existing tables re-declared in v4 schema (Dexie requirement)
- [x] No data loss on migration from v3

### FR-005: Word Correction Service

**Description:** CRUD service for corrections following existing `UserWordService` pattern.
**Acceptance Criteria:**

- [x] `create()`, `getByWord()`, `getAll()`, `getBySource()`, `getAllFlagged()`, `update()`, `delete()`
- [x] `exportPatch()` generates a JSON diff file with before/after values and stats
- [x] `importPatch()` applies a patch as corrections
- [x] `count()` returns total correction count

### FR-006: /dictionary Page

**Description:** Standalone page for browsing, searching, filtering, editing, and flagging dictionary entries.
**Acceptance Criteria:**

- [x] Route at `/dictionary` with sticky header, search input, and stats bar
- [x] Source selector showing registered providers with entry counts
- [x] Filter row: POS dropdown, dialect dropdown, flags filter
- [x] Paginated word list (50/page) with `useMemo` filter + slice
- [x] URL param deep link: `/dictionary?word=X&source=Y` auto-expands that entry
- [x] `max-w-4xl` centered layout

### FR-007: Dictionary Entry Editing

**Description:** Inline editing of dictionary entries with correction persistence.
**Acceptance Criteria:**

- [x] Expandable entry rows showing word, POS badge, dialect badge, definitions, source badge
- [x] Inline edit form: word, english, POS select, dialect select, variants, flag checkboxes, notes
- [x] Save creates/updates a `WordCorrection` via `WordCorrectionService`
- [x] "Edited" and flag indicators visible on corrected entries

### FR-008: Patch Export

**Description:** Export corrections as a JSON diff file for developer review.
**Acceptance Criteria:**

- [x] Export button triggers JSON download
- [x] Patch includes version, sourceId, exportedAt, corrections array, flags array, stats
- [x] Each correction records field, oldValue, newValue
- [x] Summary count shown after export

### FR-009: Browse Tab in Editor Panel

**Description:** Add a "Browse" tab to the existing WordListPanel showing dictionary entries from the registry.
**Acceptance Criteria:**

- [x] Two tabs in panel header: "My Words" (existing) / "Browse" (dictionary entries)
- [x] Browse tab uses `DictionaryRegistry.search()` for search queries
- [x] Shows first 50 entries alphabetically, filtered by search
- [x] Each row: word, POS badge, dialect badge, definition, source badge
- [x] Read-only — no edit/delete buttons; click navigates to `/dictionary?word=X`
- [x] "Edited" indicator if correction exists for entry

### FR-010: Corrections Affect Linting

**Description:** Corrected words are recognized by the ALUPEC linter immediately.
**Acceptance Criteria:**

- [x] `MergedWordList` accepts optional corrections parameter
- [x] Corrected spellings overlay bundled entries in `getEntry()`
- [x] Editor loads corrections and passes to `MergedWordList` via `useAnnotations`

### FR-011: Keyboard Shortcuts

**Description:** Keyboard navigation on the /dictionary page.
**Acceptance Criteria:**

- [x] `/` focuses the search input
- [x] `Escape` closes an expanded entry

---

## Constraints

### Performance

- All dictionary lookups synchronous (in-memory); no network calls for bundled sources
- Search/filter operations < 50ms for 3,240 entries (no virtualization needed)
- `useMemo` for filtered/paginated results to avoid unnecessary re-renders

### Security

- No external API calls; all dictionary data is bundled or user-local
- Exported patches contain no PII; corrections are word-level only

### Compatibility

- Dexie v4 migration must preserve all existing v3 data (bundles, userWords, globalGlossary)
- Existing `WordEntry` and `MergedWordEntry` types remain unchanged
- No changes to `RightPanel` union type — browse tab fits inside existing `'wordlist'` panel

### Dependencies

- `@papia/text-core` must be built before skrebe-web can use new dictionary types
- No new npm dependencies required
