# Dictionary Browser Specification

**ID:** 025-dictionary-browser
**Created:** 2026-03-13
**Status:** In Progress

---

## Overview

Multi-source ALUPEC dictionary browser with pluggable provider architecture, standalone browse/edit page, editor panel integration, and user correction workflow with patch export.

---

## Requirements

### FR-001: DictionaryProvider Interface
**Description:** Define a common abstraction for any dictionary source so new sources can be plugged in without UI changes.
**Acceptance Criteria:**
- [ ] `DictionaryProvider` interface with `lookup()`, `search()`, `listEntries()` methods
- [ ] `DictionaryEntry` type with headword, definitions, dialects, pronunciation, etymology, cross-references, sourceId
- [ ] `DictionaryMeta` type with id, name, shortName (badge label), entryCount, license, attribution
- [ ] `LookupOptions` with limit, fuzzy, dialect filter, target language filter
- [ ] Methods are synchronous for bundled/in-memory sources

### FR-002: Peace Corps Provider
**Description:** Adapter wrapping the existing 3,240-entry wordlist into the DictionaryProvider interface.
**Acceptance Criteria:**
- [ ] `PeaceCorpsProvider` implements `DictionaryProvider`
- [ ] `lookup()` delegates to existing `getEntry()`, maps `WordEntry` → `DictionaryEntry`
- [ ] `search()` delegates to existing `searchByPrefix()`
- [ ] `listEntries()` slices `getEntries()` array with offset/limit
- [ ] Meta: id `peace-corps`, shortName `PC`, license `public-domain`

### FR-003: Dictionary Registry
**Description:** Registry that fans out lookups across all registered providers and merges results.
**Acceptance Criteria:**
- [ ] `DictionaryRegistry` with `register()`, `lookup()`, `search()`, `listProviders()`
- [ ] `search()` merges and deduplicates results by headword across providers
- [ ] `createDefaultRegistry()` factory returns registry pre-loaded with PeaceCorpsProvider
- [ ] Adding a new source requires only implementing the interface and calling `register()`

### FR-004: Word Corrections Storage
**Description:** Persist user corrections and flags for dictionary entries in IndexedDB.
**Acceptance Criteria:**
- [ ] `WordCorrection` type with sourceId, originalWord, corrections (word, english, POS, dialect, variants), flags, notes
- [ ] Dexie v4 migration adds `wordCorrections` table with compound index `[sourceId+originalWord]`
- [ ] All existing tables re-declared in v4 schema (Dexie requirement)
- [ ] No data loss on migration from v3

### FR-005: Word Correction Service
**Description:** CRUD service for corrections following existing `UserWordService` pattern.
**Acceptance Criteria:**
- [ ] `create()`, `getByWord()`, `getAll()`, `getBySource()`, `getAllFlagged()`, `update()`, `delete()`
- [ ] `exportPatch()` generates a JSON diff file with before/after values and stats
- [ ] `importPatch()` applies a patch as corrections
- [ ] `count()` returns total correction count

### FR-006: /dictionary Page
**Description:** Standalone page for browsing, searching, filtering, editing, and flagging dictionary entries.
**Acceptance Criteria:**
- [ ] Route at `/dictionary` with sticky header, search input, and stats bar
- [ ] Source selector showing registered providers with entry counts
- [ ] Filter row: POS dropdown, dialect dropdown, flags filter
- [ ] Paginated word list (50/page) with `useMemo` filter + slice
- [ ] URL param deep link: `/dictionary?word=X&source=Y` auto-expands that entry
- [ ] `max-w-4xl` centered layout

### FR-007: Dictionary Entry Editing
**Description:** Inline editing of dictionary entries with correction persistence.
**Acceptance Criteria:**
- [ ] Expandable entry rows showing word, POS badge, dialect badge, definitions, source badge
- [ ] Inline edit form: word, english, POS select, dialect select, variants, flag checkboxes, notes
- [ ] Save creates/updates a `WordCorrection` via `WordCorrectionService`
- [ ] "Edited" and flag indicators visible on corrected entries

### FR-008: Patch Export
**Description:** Export corrections as a JSON diff file for developer review.
**Acceptance Criteria:**
- [ ] Export button triggers JSON download
- [ ] Patch includes version, sourceId, exportedAt, corrections array, flags array, stats
- [ ] Each correction records field, oldValue, newValue
- [ ] Summary count shown after export

### FR-009: Browse Tab in Editor Panel
**Description:** Add a "Browse" tab to the existing WordListPanel showing dictionary entries from the registry.
**Acceptance Criteria:**
- [ ] Two tabs in panel header: "My Words" (existing) / "Browse" (dictionary entries)
- [ ] Browse tab uses `DictionaryRegistry.search()` for search queries
- [ ] Shows first 50 entries alphabetically, filtered by search
- [ ] Each row: word, POS badge, dialect badge, definition, source badge
- [ ] Read-only — no edit/delete buttons; click navigates to `/dictionary?word=X`
- [ ] "Edited" indicator if correction exists for entry

### FR-010: Corrections Affect Linting
**Description:** Corrected words are recognized by the ALUPEC linter immediately.
**Acceptance Criteria:**
- [ ] `MergedWordList` accepts optional corrections parameter
- [ ] Corrected spellings overlay bundled entries in `getEntry()`
- [ ] Editor loads corrections and passes to `MergedWordList` via `useAnnotations`

### FR-011: Keyboard Shortcuts
**Description:** Keyboard navigation on the /dictionary page.
**Acceptance Criteria:**
- [ ] `/` focuses the search input
- [ ] `Escape` closes an expanded entry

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
