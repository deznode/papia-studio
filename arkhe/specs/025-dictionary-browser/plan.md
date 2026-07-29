# Dictionary Browser Implementation Plan

**Spec:** 025-dictionary-browser
**Created:** 2026-03-13
**Architecture:** Provider Abstraction (Option A)

---

## Overview

Multi-source ALUPEC dictionary browser using a GoldenDict-style provider registry. Each dictionary source implements a shared `DictionaryProvider` interface; a `DictionaryRegistry` fans out lookups and merges results. The UI never knows which format a result came from. User corrections are stored in IndexedDB and overlay bundled entries at runtime, affecting both display and ALUPEC linting.

---

## Technical Architecture

### Component Structure

```
text-core/src/dictionary/
├── types.ts              ← DictionaryProvider, DictionaryEntry, DictionaryMeta
├── peace-corps-provider.ts ← Adapter wrapping existing wordlist
├── registry.ts           ← DictionaryRegistry + createDefaultRegistry()
└── index.ts              ← Barrel export

skrebe-web/src/
├── lib/storage/
│   ├── db.ts             ← +WordCorrection type, v4 migration
│   └── word-corrections.ts ← WordCorrectionService (CRUD + patch export)
├── hooks/
│   └── useDictionaryEntries.ts ← Shared hook for /dictionary + panel
├── app/dictionary/
│   └── page.tsx           ← Standalone dictionary route
└── components/
    ├── Dictionary/        ← Page components (6 files)
    └── WordListPanel.tsx  ← +Browse tab
```

### Data Flow

```
DictionaryRegistry
  └─ PeaceCorpsProvider (adapter over wordlist.ts)
       └─ getEntries(), getEntry(), searchByPrefix()

WordCorrectionService (IndexedDB via Dexie v4)
  └─ CRUD corrections → overlay on DictionaryEntry display
  └─ exportPatch() → JSON diff for developer review

MergedWordList (enhanced)
  └─ Accepts corrections[] → overlays on bundled entries
  └─ Feeds into ALUPECLinter via useAnnotations
```

### Key Files

| File                                               | Purpose                                                                    |
| -------------------------------------------------- | -------------------------------------------------------------------------- |
| `text-core/src/dictionary/types.ts`                | `DictionaryProvider`, `DictionaryEntry`, `DictionaryMeta`, `LookupOptions` |
| `text-core/src/dictionary/peace-corps-provider.ts` | Adapter mapping `WordEntry` → `DictionaryEntry`                            |
| `text-core/src/dictionary/registry.ts`             | `DictionaryRegistry` with fan-out + merge                                  |
| `text-core/src/alupec/wordlist-merged.ts`          | Enhanced with corrections overlay                                          |
| `skrebe-web/src/lib/storage/db.ts`                 | `WordCorrection` type + Dexie v4 schema                                    |
| `skrebe-web/src/lib/storage/word-corrections.ts`   | `WordCorrectionService` (CRUD + patch export)                              |
| `skrebe-web/src/hooks/useDictionaryEntries.ts`     | Shared hook: registry + corrections + filtering                            |
| `skrebe-web/src/app/dictionary/page.tsx`           | `/dictionary` route                                                        |
| `skrebe-web/src/components/Dictionary/*.tsx`       | 6 UI components for dictionary page                                        |
| `skrebe-web/src/components/WordListPanel.tsx`      | Browse tab addition                                                        |
| `skrebe-web/src/app/editor/[id]/page.tsx`          | Wire corrections to panel + linter                                         |

---

## Implementation Phases

### Phase 1: Data Layer + Provider Interface

- Define `DictionaryProvider`, `DictionaryEntry`, `DictionaryMeta` types
- Create `PeaceCorpsProvider` adapter wrapping existing wordlist
- Create `DictionaryRegistry` with `createDefaultRegistry()`
- Export from text-core barrel
- Add `WordCorrection` type + Dexie v4 migration
- Create `WordCorrectionService` (CRUD + patch export/import)
- Extend `MergedWordList` for corrections overlay

### Phase 2: /dictionary Page

- Route + page shell following `/settings` pattern
- `DictionaryPage`, `DictionaryEntryRow`, `DictionaryEditForm`
- `DictionaryFilters`, `DictionaryExport`, `DictionarySourceSelector`
- `useDictionaryEntries` hook
- URL param deep linking

### Phase 3: Browse Tab in Editor Panel

- Add tab toggle to `WordListPanel` ("My Words" / "Browse")
- Browse tab uses `DictionaryRegistry.search()`, read-only
- Click navigates to `/dictionary?word=X`
- Wire corrections in editor page

### Phase 4: Integration + Polish

- Pass corrections to `MergedWordList` in `useAnnotations`
- Add "Dictionary" link in app navigation
- Keyboard shortcuts (`/` focus search, `Escape` close entry)

---

## Dependencies & Risks

### Dependencies

- `@papia/text-core` must be built before skrebe-web can consume new dictionary types
- No new npm dependencies required

### Risks

| Risk                                                   | Mitigation                                                             |
| ------------------------------------------------------ | ---------------------------------------------------------------------- |
| Dexie v4 migration loses data                          | Re-declare ALL existing tables; test migration in dev first            |
| Provider abstraction over-engineered for single source | Minimal interface (3 sync methods); PeaceCorpsProvider is thin adapter |
| 3,240 entries too large for unvirtualized list         | Pagination (50/page) + `useMemo` filtering; virtualize only if needed  |

---

## Decision Rationale

**Selected Approach:** Provider Abstraction (Option A)

**Alternatives Considered:**

1. Minimal Direct (Option B) — Use wordlist.ts directly without provider layer. Rejected: requires refactoring UI when adding second source (Wiktionary ~580 entries is a near-term candidate).

**Key Factors:**

- Multiple Kriolu dictionary sources exist (Wiktionary CC BY-SA, Serra Malagueta public domain)
- Provider interface is thin (3 methods) — minimal overhead
- Registry fan-out pattern is proven (GoldenDict, Stardict)
- UI components stay source-agnostic, reducing future coupling

## Design Assets

**Source:** None (skip Stitch workflow)
**Status:** Skipped — implementing directly following Skrebe design system patterns
