# Reuse Matrix — Dictionary Browser

## REUSE (use as-is)

| Component                                        | File                                         | Notes                                      |
| ------------------------------------------------ | -------------------------------------------- | ------------------------------------------ |
| `WordEntry` type                                 | `text-core/src/alupec/wordlist.ts:37`        | Primary record type for dictionary entries |
| `getEntries()`, `getEntry()`, `searchByPrefix()` | `text-core/src/alupec/wordlist.ts:120-206`   | All lookup functions                       |
| `getWordsByPos()`                                | `text-core/src/alupec/wordlist.ts:194`       | POS filter                                 |
| `MergedWordList` class                           | `text-core/src/alupec/wordlist-merged.ts:61` | Combined bundled+user lookup               |
| `MergedWordEntry` type                           | `text-core/src/alupec/wordlist-merged.ts:40` | Output type for browse results             |
| `UserWordService` pattern                        | `skrebe-web/src/lib/storage/user-words.ts`   | Clone for WordCorrectionService            |

## ENHANCE (extend existing)

| Component        | File                                          | Change                                      |
| ---------------- | --------------------------------------------- | ------------------------------------------- |
| `WordListPanel`  | `skrebe-web/src/components/WordListPanel.tsx` | Add browse tab with MergedWordEntry display |
| Dexie schema     | `skrebe-web/src/lib/storage/db.ts`            | Add `wordCorrections` table in v4 migration |
| Editor page      | `skrebe-web/src/app/editor/[id]/page.tsx`     | Thread corrections to panel and linter      |
| `MergedWordList` | `text-core/src/alupec/wordlist-merged.ts`     | Add corrections overlay                     |

## CREATE (build new)

| Component                       | Location                                           | Purpose                          |
| ------------------------------- | -------------------------------------------------- | -------------------------------- |
| `DictionaryProvider` interface  | `text-core/src/dictionary/types.ts`                | Multi-source abstraction         |
| `PeaceCorpsProvider`            | `text-core/src/dictionary/peace-corps-provider.ts` | Adapter for existing wordlist    |
| `DictionaryRegistry`            | `text-core/src/dictionary/registry.ts`             | Fan-out + merge across providers |
| `/dictionary` page + components | `skrebe-web/src/app/dictionary/`                   | Standalone dictionary UI         |
| `WordCorrectionService`         | `skrebe-web/src/lib/storage/word-corrections.ts`   | CRUD + patch export              |
| `useDictionaryEntries` hook     | `skrebe-web/src/hooks/useDictionaryEntries.ts`     | Shared data loading              |

## Integration Points

- `PanelIconStrip` and `MobileTabBar` already label the panel "Dictionary" — no nav changes needed
- Browse tab fits inside existing `'wordlist'` panel — no new `RightPanel` entry
- Corrections overlay in `MergedWordList` feeds into ALUPEC linter via `useAnnotations`
