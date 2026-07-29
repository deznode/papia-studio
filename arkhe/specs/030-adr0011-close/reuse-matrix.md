# Reuse Matrix — 030-adr0011-close

**Generated:** 2026-05-01
**Source:** Conversation discovery (predecessor /core:discuss session) + context document `.scratch/context/context-2026-05-01-adr-0011-close.md`.

The earlier ADR-0011 phases (0 and 1 narrow ship) plus the discuss session already surveyed the relevant subsystems. This matrix captures the classification decisions for the remaining closure work.

---

## REUSE (use as-is)

| Asset                         | Path                                                         | Why reuse                                                                                                           |
| ----------------------------- | ------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------- |
| Gloss-leakage probe           | `scripts/audit/probe-gloss-leakage.mjs`                      | Already shipped in Phase 0 (PR #53). Becomes a regression check after wordlist regen.                               |
| Eval harness + baseline       | `arkhe/eval/gemini-2.5-flash-baseline.json`, `pnpm eval`     | The 14/18 baseline is the Phase 2 success metric. gp-014/gp-015/gp-018 are the variant-tied cases that should flip. |
| Test infra                    | Vitest for `text-core`, pytest for `data-pipeline`           | Existing patterns in `wordlist.test.ts` (rewrite, not replace) and `test_extract_dictionary.py` (already extended). |
| Pydantic validation patterns  | `extract_dictionary.py` lines 42–76                          | `WordEntry` already lives here; tighten `dialect_variants` to a fixed-key submodel.                                 |
| Phase-1 typed extractor       | `apply_typed_variants_from_csv()` in `extract_dictionary.py` | Uses CSV from classifier — only the classifier output changes, not the apply pipeline.                              |
| Stratified validation pattern | `--sample` mode in `classify-variants.mjs` (lines 320–366)   | Re-runnable after rule changes; already deterministic via stride sampling.                                          |

## ENHANCE (extend existing)

| Asset                | Path                                                                  | Change                                                                                                                                                                                                                                 |
| -------------------- | --------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Classifier rules     | `scripts/audit/classify-variants.mjs` lines 44–55                     | Add `final:u<->i`, `final:u<->e`, apostrophe-elision rules to `SIGNAL_RULES`.                                                                                                                                                          |
| Classifier filters   | `scripts/audit/classify-variants.mjs` `classify()` lines 142–167      | Add POS-equality filter; tighten orthographic-bucket criterion to `dist=1 + same POS + shared 3-char prefix`.                                                                                                                          |
| Python schema        | `packages/data-pipeline/src/extract_dictionary.py` lines 42–76        | Replace `dialect_variants: dict[str, list[str]]` with `DialectVariants(BaseModel)` (fixed `badiu`/`sanpajudu` keys).                                                                                                                   |
| Dialect filter       | `packages/text-core/src/dialect/mapping.ts` lines 91–101              | ADD `filterWordEntriesByDialect(WordEntry[], DialectPreference)` that also matches non-empty `dialect_variants[d]`. Leave generic `filterByDialect<T extends {dialect}>` unchanged for `MergedWordEntry` callers.                      |
| text-core API        | `packages/text-core/src/alupec/wordlist.ts` lines 141–245             | REMOVE `isVariant`/`getCorrectSpelling`/`getVariants`. ADD `isOrthographicVariant`, `getOrthographicCorrection`, `isDialectVariant`, `getDialectVariants`, `getOrthographicVariants`, `getSynonyms`. Update internal call at line 245. |
| Merged-overlay shape | `packages/text-core/src/alupec/wordlist-merged.ts` line 52            | Replace `WordCorrectionOverlay.corrections.variants?: string[]` with typed counterparts (`dialect_variants?`, `orthographic_variants?`, `synonyms?`).                                                                                  |
| Re-exports           | `packages/text-core/src/alupec/index.ts` lines 84–86                  | Update to new function names.                                                                                                                                                                                                          |
| Tests                | `packages/text-core/src/alupec/wordlist.test.ts` lines 18–19, 194–239 | Rewrite imports + assertions against typed buckets (not just rename).                                                                                                                                                                  |
| Wordlist artifact    | `packages/text-core/src/alupec/alupec-wordlist.json`                  | Bump `version → "2.0.0"`, add `schema_version: 2`, populate all 3 typed fields, strip legacy `variants[]`.                                                                                                                             |
| Quality sprint plan  | `docs/skrebe/quality-sprint-plan.md`                                  | Rewrite Phase 3 section per ADR § Implementation Plan step 12.                                                                                                                                                                         |
| ADR                  | `docs/adr/0011-typed-variant-fields.md`                               | Flip Status `Proposed → Accepted` + add implementation-outcome addendum (validation precisions, hand-curated residual count, eval delta).                                                                                              |

## CREATE (new)

| Asset                        | Path                                                                                   | Why new                                                                                                                               |
| ---------------------------- | -------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------- |
| Fresh validation sample      | `arkhe/audit/variant-validation-sample.csv`                                            | Old 50-row sample is verdicted against pre-tightening rules; needs regen + re-verdict after Wave A rule changes.                      |
| Hand-curated residual list   | `arkhe/audit/orthographic-residual-curated.csv`                                        | Per discuss decision (hybrid policy): after tightening, every surviving orthographic_variant gets manually confirmed.                 |
| Mapping tests                | `packages/text-core/src/dialect/mapping.test.ts`                                       | Per ADR § Implementation Plan step 11. Covers `filterWordEntriesByDialect` matching parents whose `dialect_variants[d]` is non-empty. |
| Schema-shape regression test | `packages/text-core/src/alupec/schema-shape.test.ts` (or inline in `wordlist.test.ts`) | Asserts every entry has all 3 typed fields with correct shape; fails fast on regen mistakes.                                          |

---

## Integration Points

- **Branch**: continuing on `feat/029-adr0011-phase1-variants`. PR1 (Wave A) bundles the existing Phase 1 commit with the closure work (per discuss-session decision: 3-PR sequencing means PR1 = "close Phase 1 properly", which includes the in-flight Phase 1 commit).
- **Consumers**: `packages/skrebe-web/*` imports text-core but does **not** call any of the removed APIs (`isVariant`/`getCorrectSpelling`/`getVariants`) — verified via grep. Hard cutover safe per ADR Open Question 3.
- **Eval gate**: `pnpm -C packages/skrebe-web eval` against `gemini-2.5-flash-baseline.json`. Wave D bar = at least one of gp-014/gp-015/gp-018 flips, OR investigation explains why none did.

## Decisions Already Locked (from /core:discuss)

1. **Orthographic gate fallback**: Hybrid — tighten heuristic until the bucket is small enough (~≤50 rows), then hand-curate every survivor.
2. **PR sequencing**: 3 PRs — PR1 (close Phase 1) / PR2 (breaking API rewrite + tests) / PR3 (eval + ADR flip + docs).
3. **Eval gate failure mode**: If 0/3 cases flip, investigate before flipping ADR Accepted (don't auto-pass, don't strict-block).

## Open Questions Resolved

- ✅ **ADR Open Q2 (no external consumers)**: confirmed via grep — only text-core internals reference removed APIs.
- ✅ **ADR Open Q3 (backward-compat shim)**: no shim, hard cutover (already in ADR).
- ✅ **ADR Open Q5 (version bump)**: yes — `2.0.0` + `schema_version: 2`.
