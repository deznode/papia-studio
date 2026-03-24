# TM Implementation — Continuation Plan

## What's Done (Phases 1A through 3D)

Branch: `refactor/023-dictionary-tm-research` (14 commits)

| Phase | What | Status |
|-------|------|--------|
| 1A | `normalizeText()` in text-core | Done |
| 2A | `TMEntry` type + barrel export | Done |
| 2B | Dexie v5 schema with `translationMemory` table | Done |
| 2C | `TranslationMemoryService` (CRUD) + 14 tests | Done |
| 2D | `useTMIngestion` hook (event-driven approval/unapproval) | Done |
| 2E | "TM paused" footer warning on paragraph count mismatch | Done |
| 3A | `tmLookupExact()` pure function + 5 tests | Done |
| 3B | `SuggestionSource` extended with `'tm'` (priority 4) | Done |
| 3C | `translateWithTM()` service (paragraph decomposition) + 5 tests | Done |
| 3D | EditorView wired: translate button uses TM, toast shows breakdown | Done |

**Tests:** 236 text-core + 297 skrebe-web = 533 passing

## What's Left

### Phase E: Eval Harness (parallel, no TM dependency)

- Expand `golden-pairs.json` from 5 to 12-15 pairs
- Create `scoreALUPECCompliance()` in `text-core/src/eval/`
- Add ALUPEC compliance assertion to `llm-regression.spec.ts`
- **Spec:** `arkhe/roadmap/theme1-tm-eval-harness.md` Phase E
- **Can ship independently as its own PR**

### Phase 5: Full Tokenizer Pipeline

- Sentence segmentation, word tokenization, MWE detection, pipeline orchestrator
- 8 new files in `text-core/src/tokenizer/`
- **Spec:** `arkhe/roadmap/theme1-tm-eval-harness.md` Phase 5
- **Prerequisite for Phase 6 (fuzzy matching needs `tokenizeWords`)**

### Phase 6: Fuzzy Matching + Export

- `tmLookupFuzzy()` with word-level edit distance + bands (75-100%)
- `translateWithTM` extended to use unified lookup (exact + fuzzy)
- Bundle export with optional `translationMemory` snapshot
- TMX 1.4b export/import (`skrebe-tm-en-kea.tmx`)
- Settings UI: TM entry count, threshold slider, export/import/clear buttons
- **Spec:** `arkhe/roadmap/theme1-tm-eval-harness.md` Phase 6

## How to Resume

1. Read `arkhe/roadmap/theme1-tm-eval-harness.md` for full spec
2. Pick the next phase (E is independent; 5 then 6 are sequential)
3. Use `/writing-plans` to create the implementation plan
4. Execute with `/subagent-driven-development`

## Known Issues to Address

- `normalizeText` preserves case — TM matching is case-sensitive. If this causes missed matches in practice, consider adding `.toLowerCase()` to both ingestion and lookup paths consistently.
- `TranslationMemoryService.getAll()` is called on every translate click. Fine for <10K entries but should be cached or use a web worker if TM grows large.
