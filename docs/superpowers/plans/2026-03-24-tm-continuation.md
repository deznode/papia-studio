# TM Implementation — Continuation Plan

## What's Done (Phases 1A through 5)

Branch: `refactor/023-dictionary-tm-research` (16 commits)

| Phase | What                                                                                                       | Status |
| ----- | ---------------------------------------------------------------------------------------------------------- | ------ |
| 1A    | `normalizeText()` in text-core                                                                             | Done   |
| 2A    | `TMEntry` type + barrel export                                                                             | Done   |
| 2B    | Dexie v5 schema with `translationMemory` table                                                             | Done   |
| 2C    | `TranslationMemoryService` (CRUD) + 14 tests                                                               | Done   |
| 2D    | `useTMIngestion` hook (event-driven approval/unapproval)                                                   | Done   |
| 2E    | "TM paused" footer warning on paragraph count mismatch                                                     | Done   |
| 3A    | `tmLookupExact()` pure function + 5 tests                                                                  | Done   |
| 3B    | `SuggestionSource` extended with `'tm'` (priority 4)                                                       | Done   |
| 3C    | `translateWithTM()` service (paragraph decomposition) + 5 tests                                            | Done   |
| 3D    | EditorView wired: translate button uses TM, toast shows breakdown                                          | Done   |
| 5     | Full tokenizer pipeline (sentence segmentation, word tokenization, MWE detection, pipeline orchestrator)   | Done   |
| —     | Code review cleanup: extracted shared constants, optimized `deriveSegments` caching, Map-indexed TM lookup | Done   |

**Tests:** 333 text-core + 297 skrebe-web = 630 passing

## What Shipped (Phases E + 6, PR #35)

### Phase E: Eval Harness — Done

- ~~Expand `golden-pairs.json` from 5 to 12-15 pairs~~ — Done (14 pairs, gp-001 through gp-014)
- ~~Create `scoreALUPECCompliance()` in `text-core/src/eval/`~~ — Done (`alupec-score.ts` + 7 tests)
- ~~Add ALUPEC compliance assertion to `llm-regression.spec.ts`~~ — Done (≥ 0.7 threshold)

### Phase 6: Fuzzy Matching + Export — Done

- ~~`tmLookupFuzzy()` with word-level edit distance + bands~~ — Done (`tm/fuzzy.ts`)
- ~~`translateWithTM` extended to use unified lookup (exact + fuzzy)~~ — Done (`tmLookup()` chains exact-then-fuzzy)
- ~~Bundle export with optional `translationMemory` snapshot~~ — Done (`lib/storage/export.ts`)
- ~~TMX 1.4b export/import~~ — Done (`lib/storage/tmx-export.ts`)
- ~~Settings UI: TM entry count, threshold slider, export/import/clear buttons~~ — Done (`TranslationMemorySection.tsx`)

## What's Still Open

These items were not part of the original Phase E/6 scope but are identified as next steps:

1. **Standalone eval batch runner** — run ALUPEC compliance scoring without Playwright/dev server dependency, persist JSON baseline, diff against prior runs
2. **CI test workflow** — GitHub Actions running `pnpm test:core` + `pnpm test:web` on PRs (currently only `release.yml` exists)
3. **TM per-segment match indicators** — `SuggestionSource = 'tm'` typed with priority 4, but no visual surface in the editor gutter yet

See [`docs/PROJECT-STATUS.md`](../../PROJECT-STATUS.md) for current status.

## Known Issues to Address

- `normalizeText` preserves case — TM matching is case-sensitive. If this causes missed matches in practice, consider adding `.toLowerCase()` to both ingestion and lookup paths consistently.
- `TranslationMemoryService.getAll()` is called on every translate click. Fine for <10K entries but should be cached or use a web worker if TM grows large.
