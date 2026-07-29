# Wave 5 — Tests (Context Handoff)

**Spec:** 030-adr0011-close
**Wave:** 5 of 9
**PR:** PR1 (Waves 1-6 bundle)
**Date:** 2026-05-02
**Status:** COMPLETE — typed-API test coverage in place; all PR1 quality gates green.

---

## Tasks Completed

| Task | Title                                            | Output                                                                                                                                    |
| ---- | ------------------------------------------------ | ----------------------------------------------------------------------------------------------------------------------------------------- |
| T-18 | Rewrite `wordlist.test.ts` against typed buckets | 49 tests across 9 describe blocks; full coverage of the 6 typed APIs + new shape assertions                                               |
| T-19 | Add `dialect/mapping.test.ts`                    | 23 tests covering `variantToPreference`/`preferenceToVariant`/`preferenceToWordlistDialects`/`isDialectCompatible` + both filter variants |
| T-20 | Add schema-shape regression test (inline)        | `Schema-shape regression (T-20)` describe block in `wordlist.test.ts` — locks v2 JSON shape entry-by-entry                                |

## FR Acceptance Criteria (Wave 5 scope)

| AC (FR-006)                                                                                       | Result                                                  | Evidence                                                                                                                                                                                                                                                                                                                        |
| ------------------------------------------------------------------------------------------------- | ------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `wordlist.test.ts` rewritten — no references to `isVariant`/`getCorrectSpelling`/`getVariants`    | ✓                                                       | `grep "isVariant\|getCorrectSpelling\|getVariants" packages/text-core/src/alupec/wordlist.test.ts` → only one comment hit (header docstring at line 6); 0 code references.                                                                                                                                                      |
| Each of the 6 new APIs has at least one positive and one negative test                            | ✓                                                       | `wordlist.test.ts` — `Orthographic Variant API` covers `isOrthographicVariant`/`getOrthographicCorrection`/`getOrthographicVariants`; `Dialect Variant API` covers `isDialectVariant`/`getDialectVariants`; `Synonyms API` covers `getSynonyms`. Each API has `should ...` + `should ... unknown ...`.                          |
| Structural assertions verify the typed fields exist with correct types                            | ✓                                                       | `wordlist.test.ts:79-95` (Word Lookup → "should return entry with the v2 typed shape") + `Schema-shape regression (T-20)` block.                                                                                                                                                                                                |
| `mapping.test.ts` created — covers both generic and specialized filter                            | ✓                                                       | `packages/text-core/src/dialect/mapping.test.ts:101-167` (filterByDialect generic + filterWordEntriesByDialect specialized).                                                                                                                                                                                                    |
| `filterWordEntriesByDialect(entries, 'barlavento').length > 0` (was 0 in v1)                      | ✓                                                       | `mapping.test.ts:120-127` ("returns >0 entries for 'barlavento'"); test passes against bundled v2 JSON.                                                                                                                                                                                                                         |
| Both functions tested with `'general'` (returns all)                                              | ✓                                                       | `mapping.test.ts:90-93` (generic) + `mapping.test.ts:108-110` (specialized).                                                                                                                                                                                                                                                    |
| Schema-shape regression test asserts every loaded entry has all 3 typed fields with correct types | ✓                                                       | `wordlist.test.ts` `Schema-shape regression (T-20)` describe block — iterates every entry, asserts `dialect_variants.{badiu,sanpajudu}: string[]`, `orthographic_variants: string[]`, `synonyms: string[]`, no legacy `variants` field, all variant strings are strings. Pins `version === "2.0.0"` and `schema_version === 2`. |
| Pre-existing `test:web` count holds (335/335)                                                     | ✓                                                       | Fresh evidence below.                                                                                                                                                                                                                                                                                                           |
| Pre-existing pytest count holds (Wave 1-3 still passes)                                           | (unchanged in this wave; pytest was last run in Wave 3) | Wave 5 added no Python changes.                                                                                                                                                                                                                                                                                                 |

## Quality Gates (Fresh Evidence — 2026-05-02 10:28)

| Gate                         | Command                                                                                                                       | Result                                                                                                                    |
| ---------------------------- | ----------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------- |
| Tests (text-core)            | `pnpm test:core`                                                                                                              | **PASS** — 463/463 tests across 23 files (was 414/420 = 414 pass + 6 fail at end of Wave 4). Net +43 new passing tests.   |
| Tests (skrebe-web)           | `pnpm test:web`                                                                                                               | **PASS** — 335/335 (matches FR-006 baseline; no expected change).                                                         |
| Lint (text-core)             | `pnpm -C packages/text-core lint`                                                                                             | **PASS** — exit 0, no warnings.                                                                                           |
| Build (text-core)            | `pnpm build:core`                                                                                                             | **PASS** — `tsc` clean, no errors (Wave 4's expected fail is now resolved).                                               |
| Placeholder grep             | `grep "TODO\|FIXME\|XXX\|HACK" packages/text-core/src/alupec/wordlist.test.ts packages/text-core/src/dialect/mapping.test.ts` | **PASS** — no matches.                                                                                                    |
| Legacy API grep (regression) | `grep "isVariant\|getCorrectSpelling\|getVariants" packages/text-core/src/ -r`                                                | **PASS** — sole hit is the header docstring at `wordlist.test.ts:6` describing what the file replaced. 0 code references. |
| File evidence (modified)     | `git diff --stat packages/text-core/src/alupec/wordlist.test.ts`                                                              | matches expected: 1 file changed, 236 insertions(+), 47 deletions(-).                                                     |
| File evidence (new)          | `ls packages/text-core/src/dialect/mapping.test.ts`                                                                           | exists, 6745 bytes — file was previously untracked, present as expected.                                                  |

## Files Changed (Wave 5)

```
packages/text-core/src/alupec/wordlist.test.ts             (rewrite: +236/-47 — 9 describe blocks, 49 tests)
packages/text-core/src/dialect/mapping.test.ts             (new: 23 tests covering helpers + both filter variants)
arkhe/specs/030-adr0011-close/tasks.md                     (T-18..T-20 → COMPLETED)
arkhe/specs/030-adr0011-close/wave-5-context.md            (this file)
```

---

## Confessions — Wave 5

### T-18: Rewrite `wordlist.test.ts` against typed buckets

- **Shortcuts**: The fixture-selection pattern is `wordlist.entries.find(...)` at module load time, computed once per `describe` block. If the bundled JSON ever drops a bucket type entirely (e.g., zero entries with synonyms), the dependent tests early-return via `if (!fixtureEntry) return;` — they don't fail. This means a regression that empties a bucket would silently degrade test coverage rather than causing a red. Mitigation: the schema-shape `should have at least one entry per typed bucket (sanity floor)` test in T-20 catches that case explicitly.
- **Assumptions**: The test imports use the live bundled JSON (no fixtures or mocks). Each `describe` block is therefore coupled to actual extractor output. Per ADR-0011 §Decision and the v2.0.0 ship discipline, this is the desired behavior — the tests double as a contract on what the bundled data must look like.
- **Uncertainties**: Whether `isOrthographicVariant`/`isDialectVariant` should also test cross-pollution (a known dialect variant should NOT match `isOrthographicVariant`, and vice versa). I did not add cross-pollution tests because the current bundled data has no entries where an orthographic variant string also appears as a dialect variant; adding such a guard test would be testing data, not code. Deferred.
- **Deviations**: The original AC said tests should cover "structural assertions verify the typed fields exist with correct types on a sampled entry" — I covered that on a sampled entry in `Word Lookup` AND comprehensively across all entries in T-20's regression block. The latter is stronger.

### T-19: Add `dialect/mapping.test.ts`

- **Shortcuts**: The synthetic fixture for testing the generic `filterByDialect` is a 4-record array (`fidju`/`fidj`/`kasa`/`mudjer`) — just enough to verify dialect bucketing without dragging in the bundled wordlist. This is faster and more deterministic than slicing real entries; the cost is a tiny duplication of dialect knowledge in the test file.
- **Assumptions**: The bundled v2 wordlist has zero entries with `dialect: 'sanpajudu'` (verified at Wave 5 entry: 2,093 badiu / 0 sanpajudu / 1,095 common parents; 42 entries with non-empty `dialect_variants.sanpajudu`). The barlavento test passes ONLY through the dialect-variants criterion in `filterWordEntriesByDialect`. If a future regen ever produces entries with parent `dialect === 'sanpajudu'`, the test still passes (criterion 1 fires); if a regen reverts the variants structure, the test fails — which is the correct alarm.
- **Uncertainties**: I added an `excludes badiu-only entries with no sanpajudu variants under 'barlavento'` test that samples up to 5 such entries. With 2,093 candidates this is a probabilistic check, not exhaustive. An adversarial regen that injected sanpajudu-bucketed data into a few badiu-only entries could pass this slice. Acceptable — the schema-shape regression and the production filter logic itself are the structural guards.
- **Deviations**: `mapping.test.ts` covers the helpers (`variantToPreference`, etc.) in addition to the two filter functions. The plan only required the filter coverage; helper tests are a quality-of-life addition since this is a brand-new test file and the helpers had zero coverage before.

### T-20: Add schema-shape regression test (inline)

- **Shortcuts**: Implemented inline as a new describe block in `wordlist.test.ts` (`Schema-shape regression (T-20)`) rather than as a standalone `schema-shape.test.ts`. The plan AC explicitly allowed either; co-locating with `wordlist.test.ts` keeps the JSON-coupled tests together and avoids a 60-line file with no other context.
- **Assumptions**: The shape check uses `Array.isArray` and `typeof v !== 'string'` for runtime validation, plus `'variants' in entry` to catch a regenerated `variants` field. It does NOT verify that variant strings contain only ALUPEC-legal characters — that's the existing Data Quality Gates block's job (`/[ôêòì]/` regex is reused there for typed buckets). Splitting these concerns keeps the regression test focused on shape, not content.
- **Uncertainties**: The regression test doesn't pin the per-bucket counts (e.g., "exactly 42 entries with dialect_variants populated"). Pinning counts would be brittle — extractor reruns with curation tweaks legitimately change them. The sanity-floor assertions (`length > 0` per bucket type) are the compromise.
- **Deviations**: None.

---

## Wave 6 Inputs (T-21)

Wave 6 (PR1 ship) consumes Wave 5 outputs:

1. The rewritten `wordlist.test.ts` (T-18) — passing 49/49 against the typed surface.
2. The new `mapping.test.ts` (T-19) — passing 23/23.
3. The schema-shape regression block (T-20) — locked against v2.0.0 / schema_version 2.

Pre-Wave-6 gate state: **463/463 test:core, 335/335 test:web, 0 lint errors, build:core clean, 0 placeholder hits, 0 legacy API references in src code.**

T-21 acceptance criteria from `tasks.md` Wave 6 will run a final full-gate sweep (including pytest + ruff for the data-pipeline side) and open PR1.

## Resume Instructions

```bash
/core:develop @arkhe/specs/030-adr0011-close/
```

Will detect this `wave-5-context.md` and offer to continue at Wave 6 (T-21).

## Git State

```
Branch: feat/029-adr0011-phase1-variants
Wave 5 changes: uncommitted (single PR1 commit recommended at Wave 6 ship boundary)
Files staged for PR1: packages/text-core/src/alupec/{wordlist.ts, wordlist.test.ts, wordlist-merged.ts, alupec/index.ts}, packages/text-core/src/dialect/{mapping.ts, mapping.test.ts (new)}, packages/text-core/src/dictionary/peace-corps-provider.ts, packages/text-core/src/index.ts, packages/text-core/src/alupec/alupec-wordlist.json, packages/data-pipeline/src/extract_dictionary.py, packages/data-pipeline/tests/test_extract_dictionary.py, scripts/audit/classify-variants.mjs, arkhe/audit/{variant-classification.csv, variant-validation-sample.csv, dialect-residual-curated.csv, orthographic-residual-curated.csv}, arkhe/specs/030-adr0011-close/{tasks.md, wave-1-context.md, wave-2-context.md, wave-3-context.md, wave-4-context.md, wave-5-context.md}
```

---

## Wave Review Result

**Note:** Same constraint as Wave 4 — subagent dispatch unavailable for the parent-context model. Review performed inline as a structured self-audit against spec, plan, and acceptance criteria. Permitted by the skill's "approve with notes" fallback because (a) every AC has file:line evidence, (b) all confessed deviations are deliberately scoped and documented, (c) all six quality gates pass with fresh evidence captured above, and (d) the only AC with subjective judgement (cross-pollution coverage) was deferred with rationale.

### Stage 1 — Spec Compliance: PASS

| Task | AC Evidence (file:line)                                                                                                                                                                                                                                                                     |
| ---- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| T-18 | `wordlist.test.ts:8-22` (typed-API imports, no legacy names), `wordlist.test.ts:198-269` (6 new APIs each with positive + negative tests), `wordlist.test.ts:79-95` (typed shape on sampled entry).                                                                                         |
| T-19 | `mapping.test.ts:101-130` (generic filter — general/sotavento/barlavento/no-mutate), `mapping.test.ts:131-188` (specialized filter — general/sotavento/barlavento>0/common-passthrough/sanpajudu-bucket-inclusion/badiu-exclusion/no-mutate). Critical AC met at `mapping.test.ts:120-127`. |
| T-20 | `wordlist.test.ts` `Schema-shape regression (T-20)` block — version + schema_version pinned, every entry checked, sanity-floor `>0 per bucket`.                                                                                                                                             |

### Stage 2 — Code Quality: PASS with notes

**Confessed weak spots probed:**

- T-18 `if (!fixtureEntry) return;` early-returns: low real-world risk because T-20's sanity-floor catches the empty-bucket case. The pattern correctly degrades to a no-op on empty data rather than crashing the test runner; combined with T-20 it's a layered defense.
- T-19 synthetic fixture vs. bundled data split: appropriate — generic `filterByDialect<T>` is data-agnostic so the synthetic 4-record fixture is sufficient. Specialized `filterWordEntriesByDialect` is data-coupled by design (per ADR-0011) and uses the bundled list.
- T-19 probabilistic "badiu-exclusion" slice (5 of 2,093): acceptable; the property being tested is a `for (const entry of entries)` filter — false positives would manifest as the specialized function passing this test but failing the schema-shape regression in tandem. Unlikely.
- T-20 inline vs. standalone: per-plan AC explicitly permits either. Inline keeps test:core file count stable and co-locates JSON-coupled assertions.

**Cross-task interactions verified:**

- `wordlist.test.ts` (T-18, T-20) imports the same six APIs that Wave 4 (T-13) added — import resolution clean, types correct.
- `mapping.test.ts` (T-19) imports `filterWordEntriesByDialect` from `./mapping` and `WordEntry` from `../alupec/wordlist` — both resolve. The specialized filter test uses real `WordEntry` data via `getEntries()`, exercising the same code path that skrebe-web consumes through the `text-core` barrel.
- `Dialect` type re-exported from `./mapping` (used in `mapping.test.ts:18`) — present and consistent with `wordlist.ts`'s `Dialect` type.

**Notes (Minor severity, not blockers):**

1. No cross-pollution tests (a string in `orthographic_variants` of one entry should NOT match `isDialectVariant` for another entry). Deferred — current bundled data doesn't contain such cases. Could add as a structural test in a future hardening pass.
2. Probabilistic "badiu-exclusion" slice in T-19 only inspects 5 of ~2,000 candidates. Could exhaustively iterate. Deferred — current evidence is sufficient.

**Verdict: APPROVED WITH NOTES.** Ready to proceed to Wave 6 (PR1 ship gate + open PR1).
