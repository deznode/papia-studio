# Close ADR-0011 (Typed Variant Fields) End-to-End — Tasks

**Spec:** 030-adr0011-close
**Status:** In Progress
**Created:** 2026-05-01
**PR Strategy:** Option C — bundled PR1 (Waves 1-6) + docs/eval PR2 (Waves 7-9)

---

## Dependency Diagram

```mermaid
graph LR
    subgraph W1[Wave 1 - Classifier + Schema Foundation]
        T01[T-01: New phonological rules]
        T02[T-02: POS filter + tighten ortho]
        T03[T-03: DialectVariants Pydantic submodel]
    end
    subgraph W2[Wave 2 - Validation]
        T04[T-04: Regen classification CSV]
        T05[T-05: Regen 50-row sample]
        T06[T-06: Hand-verdict sample]
        T07[T-07: Hand-curate residual conditional]
    end
    subgraph W3[Wave 3 - Wordlist Regen]
        T08[T-08: Update apply_typed_variants_from_csv]
        T09[T-09: Regen alupec-wordlist.json v2.0.0]
        T10[T-10: Verify probe-gloss-leakage clean]
    end
    subgraph W4[Wave 4 - text-core API]
        T11[T-11: Update WordEntry TS interface]
        T12[T-12: Split variantToWord into 2 maps]
        T13[T-13: Implement 6 new typed APIs]
        T14[T-14: Remove legacy APIs + update line 245]
        T15[T-15: Update wordlist-merged overlay]
        T16[T-16: Update index.ts re-exports]
        T17[T-17: Add filterWordEntriesByDialect]
    end
    subgraph W5[Wave 5 - Tests]
        T18[T-18: Rewrite wordlist.test.ts]
        T19[T-19: Add mapping.test.ts]
        T20[T-20: Schema-shape regression test]
    end
    subgraph W6[Wave 6 - PR1 Ship]
        T21[T-21: Gates green; open PR1]
    end
    subgraph W7[Wave 7 - Eval Verification]
        T22[T-22: Run pnpm eval]
        T23[T-23: Compare delta; investigate if needed]
    end
    subgraph W8[Wave 8 - Docs + ADR]
        T24[T-24: Rewrite quality-sprint-plan Phase 3]
        T25[T-25: Flip ADR-0011 + addendum]
        T26[T-26: Update next-actions.md]
        T27[T-27: Update PROJECT-STATUS.md]
    end
    subgraph W9[Wave 9 - PR2 Ship]
        T28[T-28: Gates green; open PR2]
    end

    T01 --> T04
    T02 --> T04
    T04 --> T05
    T05 --> T06
    T06 --> T07
    T03 --> T08
    T07 --> T09
    T08 --> T09
    T09 --> T10
    T10 --> T11
    T11 --> T12
    T12 --> T13
    T13 --> T14
    T14 --> T15
    T15 --> T16
    T16 --> T17
    T17 --> T18
    T18 --> T19
    T19 --> T20
    T20 --> T21
    T21 --> T22
    T22 --> T23
    T23 --> T24
    T24 --> T25
    T25 --> T26
    T26 --> T27
    T27 --> T28
```

---

## Summary

| Wave | Tasks | Total Effort | PR | Notes |
|---|---|---|---|---|
| 1 | T-01..T-03 | ~3h (parallel) | PR1 | Classifier + Pydantic foundation |
| 2 | T-04..T-07 | ~2-3h (incl. ~1h human) | PR1 | Validation + hand-curation |
| 3 | T-08..T-10 | ~2h | PR1 | Wordlist v2.0.0 regen |
| 4 | T-11..T-17 | ~4-6h | PR1 | text-core API hard cutover |
| 5 | T-18..T-20 | ~3-4h | PR1 | Test rewrites + regression |
| 6 | T-21 | ~1h | PR1 | Gates + ship |
| 7 | T-22..T-23 | ~1-2h | PR2 | Eval delta |
| 8 | T-24..T-27 | ~2h | PR2 | Docs + ADR flip |
| 9 | T-28 | ~0.5h | PR2 | Ship |

**Total estimated effort:** 18-25h across the two PRs.

---

## Wave 1 — Classifier + Schema Foundation

### T-01: Add three new phonological rules to classifier
**Status:** COMPLETED
**Type:** task
**Priority:** P1
**Effort:** S
**Dependencies:** none
**Wave:** 1
**Files:** `scripts/audit/classify-variants.mjs`
**FR:** FR-001

**Description:** Extend `SIGNAL_RULES` with `final:u<->i`, `final:u<->e`, and apostrophe-elision rules to capture dialect variants the current classifier misses (~4 rows that leaked into orthographic_variant @ 0.60 in the pre-tightening sample).

**Acceptance Criteria:**
- [ ] `SIGNAL_RULES` array contains entries for `final:u<->i`, `final:u<->e`, apostrophe-elision
- [ ] `--check-truth` mode passes (truth set unchanged)
- [ ] Manually inspect 5 known dialect-leaked rows from prior sample — they should now classify as `dialect_variant`

**Verification:**
```bash
node scripts/audit/classify-variants.mjs --check-truth
```
**Expected:** Exit 0, "PASS: classifier output matches truth set"

### T-02: Add POS-equality filter and tighten orthographic criterion
**Status:** COMPLETED
**Type:** task
**Priority:** P1
**Effort:** S
**Dependencies:** none
**Wave:** 1
**Files:** `scripts/audit/classify-variants.mjs`
**FR:** FR-001

**Description:** Inside `classify()`, add a POS-equality check: if parent and variant POS differ, demote orthographic candidates to `synonym` (POS mismatch is a strong synonym signal). Tighten orthographic-bucket criterion to require `dist=1 + same POS + shared 3-char prefix` (default; tighten further if validation fails).

**Acceptance Criteria:**
- [ ] `classify()` reads parent POS and variant POS (note: variant POS not directly available — read from wordSet lookup if possible, else only orthographic-via-rule path uses POS check)
- [ ] Orthographic-bucket entries require shared 3-char prefix
- [ ] `--check-truth` still passes after tightening

**Technical Notes:**
- Variant POS is only known if the variant exists in `wordSet`. For pairs where the variant is NOT in wordSet, fall back to the looser `dist + sharedFirst` criterion or default to `synonym`.

**Verification:**
```bash
node scripts/audit/classify-variants.mjs --check-truth && echo "OK"
```
**Expected:** "PASS: classifier output matches truth set" then "OK"

### T-03: Define DialectVariants Pydantic submodel
**Status:** COMPLETED
**Type:** refactor
**Priority:** P1
**Effort:** S
**Dependencies:** none
**Wave:** 1
**Files:** `packages/data-pipeline/src/extract_dictionary.py`
**FR:** FR-002

**Description:** Add a `DialectVariants(BaseModel)` Pydantic submodel with two fixed-key fields: `badiu: list[str] = []` and `sanpajudu: list[str] = []`. Replace `WordEntry.dialect_variants: dict[str, list[str]]` with `WordEntry.dialect_variants: DialectVariants`.

**Acceptance Criteria:**
- [ ] `DialectVariants` class defined as a Pydantic `BaseModel` with two list-default fields
- [ ] `WordEntry.dialect_variants` typed as `DialectVariants`
- [ ] Model `extra = 'forbid'` to reject unknown dialect keys
- [ ] Existing pytest tests still pass (or are updated for the new shape)

**Verification:**
```bash
uv run pytest packages/data-pipeline/tests/test_extract_dictionary.py -v 2>&1 | tail -20
```
**Expected:** All tests pass; new tests added for DialectVariants shape

---

## Wave 2 — Validation + Hand-Curation

### T-04: Regenerate full classification CSV
**Status:** COMPLETED
**Type:** task
**Priority:** P1
**Effort:** S
**Dependencies:** T-01, T-02
**Wave:** 2
**Files:** `arkhe/audit/variant-classification.csv`
**FR:** FR-001

**Description:** Run the updated classifier in full mode against the post-Phase-0 wordlist to regenerate the classification CSV.

**Verification:**
```bash
node scripts/audit/classify-variants.mjs && wc -l arkhe/audit/variant-classification.csv
```
**Expected:** Bucket distribution printed; ~1,463 rows in CSV (or similar — count may shift with new rules)

### T-05: Regenerate stratified 50-row validation sample
**Status:** COMPLETED
**Type:** task
**Priority:** P1
**Effort:** S
**Dependencies:** T-04
**Wave:** 2
**Files:** `arkhe/audit/variant-validation-sample.csv`
**FR:** FR-001

**Description:** Run the classifier in `--sample` mode to regenerate the 50-row stratified validation sample (25 dialect@0.95, 15 ortho@0.60, 10 noise). Note: `dialect@0.70` stratum dropped because T-01/T-02 are designed to eliminate that bucket; widening `dialect@0.95` to 25 tightens the precision CI on the gate the ADR actually enforces.

**Verification:**
```bash
node scripts/audit/classify-variants.mjs --sample && wc -l arkhe/audit/variant-validation-sample.csv
```
**Expected:** "Wrote 50 sample rows..."; 51 lines in CSV (header + 50 rows)

### T-06: Hand-verdict the 50-row sample
**Status:** COMPLETED
**Type:** task
**Priority:** P0
**Effort:** M
**Dependencies:** T-05
**Wave:** 2
**Files:** `arkhe/audit/variant-validation-sample.csv` (verdict columns)
**FR:** FR-001
**HUMAN-IN-LOOP:** ~30-60 min user time

**Description:** Open the regenerated sample CSV; for each row, fill `verdict` with `agree | wrong-bucket:<bucket> | drop | flag-dictionary`. Compute precision per bucket. Required gates: `dialect_variant @ 0.95` ≥95%, `orthographic_variant` ≥95% OR small-enough-to-curate.

**Acceptance Criteria:**
- [ ] All 50 rows have a verdict
- [ ] Precision computed per bucket
- [ ] Decision recorded: ortho bucket meets 95% gate, OR proceeds to T-07 (hand-curate residual)

### T-07: Hand-curate orthographic residual (conditional)
**Status:** COMPLETED
**Type:** task
**Priority:** P0
**Effort:** M
**Dependencies:** T-06
**Wave:** 2
**Files:** `arkhe/audit/orthographic-residual-curated.csv` (new)
**FR:** FR-001
**HUMAN-IN-LOOP:** ~30-60 min user time
**Conditional:** Only required if orthographic precision <95% after T-06.

**Description:** If T-06 shows ortho bucket precision <95% but the bucket is small enough (~≤50 rows), manually review every orthographic_variant in `variant-classification.csv`. Mark each `keep` or `drop` in a new file `arkhe/audit/orthographic-residual-curated.csv`. Only `keep` rows propagate into the wordlist.

**Acceptance Criteria:**
- [ ] CSV exists with one row per orthographic_variant candidate
- [ ] Each row has a `decision` column: `keep` or `drop`
- [ ] Notes column documents reasoning for non-obvious decisions
- [ ] Final orthographic_variant count documented in PR description

---

## Wave 3 — Wordlist Regeneration v2.0.0

### T-08: Update apply_typed_variants_from_csv for submodel + strip legacy variants[]
**Status:** COMPLETED
**Type:** refactor
**Priority:** P1
**Effort:** M
**Dependencies:** T-03, T-07
**Wave:** 3
**Files:** `packages/data-pipeline/src/extract_dictionary.py`
**FR:** FR-002, FR-003

**Description:** Update `apply_typed_variants_from_csv()` to:
1. Populate the new `DialectVariants` submodel (route each `dialect_variant` row by `dialect_bucket` column into `badiu` or `sanpajudu`) — DONE in T-03
2. Read `arkhe/audit/orthographic-residual-curated.csv` if present (only `keep` rows propagate)
3. **Read `arkhe/audit/dialect-residual-curated.csv` if present (only `keep` rows propagate)** — added in Wave 2 per Option A escalation; mirrors orthographic curation for the dialect bucket which failed the hard 95% gate at 88% raw precision
4. Strip the legacy `variants` field from each entry's JSON output (Pydantic `Field(exclude=True)`)
5. Bump top-level `version → "2.0.0"` and add `schema_version: 2`

**Acceptance Criteria:**
- [ ] Function signature unchanged (still reads classification CSV path)
- [ ] If `orthographic-residual-curated.csv` exists, only `decision=keep` rows are added to `orthographic_variants[]`
- [ ] Output JSON has no `variants` field on any entry
- [ ] Top-level `version === "2.0.0"`, `schema_version === 2`
- [ ] Idempotent — running twice produces byte-identical output
- [ ] Pytest covers all three branches (with curated CSV, without curated CSV, with empty curated CSV)

### T-09: Run extractor → regenerate alupec-wordlist.json v2.0.0
**Status:** COMPLETED
**Type:** task
**Priority:** P1
**Effort:** S
**Dependencies:** T-08
**Wave:** 3
**Files:** `packages/text-core/src/alupec/alupec-wordlist.json`
**FR:** FR-003

**Description:** Run the extractor end-to-end to regenerate the wordlist with the new schema.

**Verification:**
```bash
uv run python -m papia.data_pipeline.extract_dictionary && \
  jq '.version, .schema_version, [.entries[] | select(has("variants"))] | length, [.entries[] | select(.dialect_variants.sanpajudu | length > 0)] | length' \
  packages/text-core/src/alupec/alupec-wordlist.json
```
**Expected:**
```
"2.0.0"
2
0    # zero entries with legacy variants[] field
≥45  # dialect_variants.sanpajudu count (Phase 1 baseline)
```

### T-10: Verify probe-gloss-leakage clean
**Status:** COMPLETED
**Type:** task
**Priority:** P1
**Effort:** S
**Dependencies:** T-09
**Wave:** 3
**Files:** none (verification only)
**FR:** FR-003 (regression check)

**Description:** Re-run the Phase 0 gloss-leakage probe against the regenerated wordlist to ensure no regressions.

**Verification:**
```bash
node scripts/audit/probe-gloss-leakage.mjs
```
**Expected:** "0 suspect blocks"

---

## Wave 4 — text-core API Hard Cutover

### T-11: Update WordEntry TS interface to match v2 JSON
**Status:** COMPLETED
**Type:** refactor
**Priority:** P1
**Effort:** S
**Dependencies:** T-10
**Wave:** 4
**Files:** `packages/text-core/src/alupec/wordlist.ts`
**FR:** FR-004

**Description:** Update the TS `WordEntry` interface so it mirrors the v2 JSON: remove optional `variants?: string[]`, add `dialect_variants: { badiu: string[]; sanpajudu: string[] }`, `orthographic_variants: string[]`, `synonyms: string[]`. Also update `WordListStats` interface (line 57-62): remove `with_variants`, add `with_dialect_variants`, `with_orthographic_variants`, `with_synonyms` (all `number`).

**Acceptance Criteria:**
- [ ] `WordEntry` no longer references `variants`
- [ ] All three typed fields are non-optional (always present in JSON per FR-003)
- [ ] `Dialect` type imported / referenced if needed for the buckets
- [ ] `WordListStats` interface no longer references `with_variants`; has the three new `with_*` counterparts as `number`

### T-12: Split variantToWord into orthographicToWord + dialectVariantToWord
**Status:** COMPLETED
**Type:** refactor
**Priority:** P1
**Effort:** M
**Dependencies:** T-11
**Wave:** 4
**Files:** `packages/text-core/src/alupec/wordlist.ts`
**FR:** FR-004

**Description:** Replace the single `variantToWord: Map<string, string>` with two purpose-specific maps:
- `orthographicToWord: Map<string, string>` — built from each entry's `orthographic_variants[]`
- `dialectVariantToWord: Map<string, { word: string; dialect: Dialect }>` — built from `dialect_variants.badiu` and `dialect_variants.sanpajudu` (annotated with which dialect bucket the variant came from)

Synonyms get no reverse map (per ADR — discoverable only via parent entry).

**Acceptance Criteria:**
- [ ] `variantToWord` no longer referenced anywhere
- [ ] Both maps populated during the same load pass over `wordlist.entries`
- [ ] Lookup keys are lowercased per existing convention

### T-13: Implement 6 new typed APIs
**Status:** COMPLETED
**Type:** feature
**Priority:** P1
**Effort:** M
**Dependencies:** T-12
**Wave:** 4
**Files:** `packages/text-core/src/alupec/wordlist.ts`
**FR:** FR-004

**Description:** Add the six new typed functions per ADR § API changes:
- `isOrthographicVariant(text: string): boolean`
- `getOrthographicCorrection(variant: string): string | undefined`
- `isDialectVariant(text: string): { word: string; dialect: Dialect } | undefined`
- `getDialectVariants(word: string, dialect?: Dialect): string[]` — flattened or per-dialect
- `getOrthographicVariants(word: string): string[]`
- `getSynonyms(word: string): string[]`

**Acceptance Criteria:**
- [ ] All six functions implemented with correct signatures
- [ ] Lookups use the new maps from T-12 where applicable
- [ ] `getDialectVariants(word, undefined)` returns flattened union; `getDialectVariants(word, 'sanpajudu')` returns just that bucket
- [ ] All functions handle the "word doesn't exist" case gracefully (return `undefined` / `[]` / `false`)

### T-14: Remove legacy 3 APIs + update internal call at line 245
**Status:** COMPLETED
**Type:** refactor
**Priority:** P1
**Effort:** S
**Dependencies:** T-13
**Wave:** 4
**Files:** `packages/text-core/src/alupec/wordlist.ts`
**FR:** FR-004

**Description:** Delete `isVariant`, `getCorrectSpelling`, `getVariants`. Update the internal call at line 245 (was `getCorrectSpelling`) to `getOrthographicCorrection`.

**Acceptance Criteria:**
- [ ] No `isVariant`/`getCorrectSpelling`/`getVariants` declarations remain
- [ ] Line 245 (or moved equivalent) uses `getOrthographicCorrection`
- [ ] `pnpm build:core` succeeds (no broken internal references)

**Verification:**
```bash
grep -n "isVariant\|getCorrectSpelling\|getVariants" packages/text-core/src/ -r
```
**Expected:** No matches

### T-15: Update wordlist-merged.ts overlay shape
**Status:** COMPLETED
**Type:** refactor
**Priority:** P1
**Effort:** S
**Dependencies:** T-14
**Wave:** 4
**Files:** `packages/text-core/src/alupec/wordlist-merged.ts`
**FR:** FR-004

**Description:** Replace `WordCorrectionOverlay.corrections.variants?: string[]` with three optional typed counterparts: `dialect_variants?`, `orthographic_variants?`, `synonyms?`. Update merge logic accordingly.

**Acceptance Criteria:**
- [ ] `WordCorrectionOverlay.corrections` no longer has a `variants` field
- [ ] Three new optional typed fields added
- [ ] Merge logic in `MergedWordList` overlays each typed field independently
- [ ] No regression in `MergedWordEntry`-shaped output (un-typed by design per ADR)

### T-16: Update index.ts re-exports
**Status:** COMPLETED
**Type:** refactor
**Priority:** P1
**Effort:** S
**Dependencies:** T-15
**Wave:** 4
**Files:** `packages/text-core/src/alupec/index.ts`
**FR:** FR-004

**Description:** Replace lines 84-86 (re-exports of `isVariant`/`getCorrectSpelling`/`getVariants`) with re-exports of the six new typed APIs.

**Acceptance Criteria:**
- [ ] Six new APIs re-exported
- [ ] Three legacy names not exported

### T-17: Add filterWordEntriesByDialect to mapping.ts
**Status:** COMPLETED
**Type:** feature
**Priority:** P1
**Effort:** S
**Dependencies:** T-16
**Wave:** 4
**Files:** `packages/text-core/src/dialect/mapping.ts`
**FR:** FR-005

**Description:** Add `filterWordEntriesByDialect(entries: WordEntry[], preference: DialectPreference): WordEntry[]` per ADR § Filter change. Preserve generic `filterByDialect` unchanged.

**Acceptance Criteria:**
- [ ] New function added; signature matches ADR exactly
- [ ] Returns parents matching `preference` directly OR parents whose `dialect_variants[d]` is non-empty for any preference-allowed dialect
- [ ] Generic `filterByDialect<T extends {dialect: Dialect}>` is bit-identical to current implementation
- [ ] Re-exported from `dialect/index.ts` if applicable

---

## Wave 5 — Tests

### T-18: Rewrite wordlist.test.ts against typed buckets
**Status:** COMPLETED
**Type:** test
**Priority:** P1
**Effort:** M
**Dependencies:** T-17
**Wave:** 5
**Files:** `packages/text-core/src/alupec/wordlist.test.ts`
**FR:** FR-006

**Description:** Replace assertions on `entry.variants[]` with assertions on `entry.dialect_variants.{badiu,sanpajudu}`, `entry.orthographic_variants`, `entry.synonyms`. Replace tests for `isVariant`/`getCorrectSpelling`/`getVariants` with tests for the six new typed APIs.

**Acceptance Criteria:**
- [ ] No references to `isVariant`/`getCorrectSpelling`/`getVariants` in the file
- [ ] Each of the six new APIs has at least one positive and one negative test
- [ ] Structural assertions verify the typed fields exist with correct types on a sampled entry

**Verification:**
```bash
pnpm -C packages/text-core test wordlist 2>&1 | tail -20
```
**Expected:** All tests pass

### T-19: Add mapping.test.ts
**Status:** COMPLETED
**Type:** test
**Priority:** P1
**Effort:** S
**Dependencies:** T-18
**Wave:** 5
**Files:** `packages/text-core/src/dialect/mapping.test.ts` (new)
**FR:** FR-005, FR-006

**Description:** New test file covering both `filterByDialect` (generic) and `filterWordEntriesByDialect` (specialized).

**Acceptance Criteria:**
- [ ] Generic `filterByDialect` tested against synthetic `MergedWordEntry`-shaped fixtures
- [ ] Specialized `filterWordEntriesByDialect` tested against the bundled `WordEntry[]`
- [ ] Critical assertion: `filterWordEntriesByDialect(entries, 'barlavento').length > 0`
- [ ] Both functions tested with `'general'` (returns all)

**Verification:**
```bash
pnpm -C packages/text-core test mapping 2>&1 | tail -20
```
**Expected:** All tests pass

### T-20: Add schema-shape regression test
**Status:** COMPLETED
**Type:** test
**Priority:** P1
**Effort:** S
**Dependencies:** T-19
**Wave:** 5
**Files:** `packages/text-core/src/alupec/wordlist.test.ts` (or new `schema-shape.test.ts`)
**FR:** FR-006

**Description:** Add a test that loads the bundled JSON and asserts every entry has all three typed fields with correct types. Catches future regen mistakes.

**Acceptance Criteria:**
- [ ] Test iterates every entry and checks: `dialect_variants` is an object with `badiu: string[]` and `sanpajudu: string[]`; `orthographic_variants: string[]`; `synonyms: string[]`
- [ ] Test fails if any entry has extra/missing variant-related fields
- [ ] Test asserts top-level `schema_version === 2` and `version === "2.0.0"`

---

## Wave 6 — PR1 Ship

### T-21: Run all gates green; open PR1
**Status:** COMPLETED
**Type:** task
**Priority:** P0
**Effort:** S
**Dependencies:** T-20
**Wave:** 6
**FR:** FR-009

**Description:** Final gate run on the bundle (Waves 1-5). Open PR1 to main with link to this spec.

**Acceptance Criteria:**
- [ ] `pnpm test:core` passes
- [ ] `pnpm test:web` passes (335/335 expected; no expected change)
- [ ] `pnpm lint` 0 errors
- [ ] `pnpm build:core` clean
- [ ] `uv run ruff check packages/data-pipeline/` clean
- [ ] `uv run pytest packages/data-pipeline/` passes
- [ ] `node scripts/audit/probe-gloss-leakage.mjs` 0 blocks
- [ ] PR1 opened with description linking to `arkhe/specs/030-adr0011-close/`

**Verification:**
```bash
pnpm test:core && pnpm test:web && pnpm lint && pnpm build:core && \
  uv run ruff check packages/data-pipeline/ && \
  uv run pytest packages/data-pipeline/ && \
  node scripts/audit/probe-gloss-leakage.mjs
```
**Expected:** All commands exit 0

---

## Wave 7 — Eval Verification (PR2 begins after PR1 merge)

### T-22: Run pnpm eval against new wordlist
**Status:** DEFERRED
**Type:** task
**Priority:** P1
**Effort:** S
**Dependencies:** T-21 (PR1 merged)
**Wave:** 7
**FR:** FR-007

**Description:** Run the LLM regression eval and capture output to a fresh JSON. Compare against `gemini-2.5-flash-baseline.json`.

**Verification:**
```bash
pnpm -C packages/skrebe-web eval && \
  ls -lh arkhe/eval/gemini-2.5-flash-*.json | tail -2
```
**Expected:** Fresh eval output present; baseline + new file both readable

### T-23: Compare delta; investigate if 0/3 flip
**Status:** DEFERRED
**Type:** task
**Priority:** P0
**Effort:** M (conditional)
**Dependencies:** T-22
**Wave:** 7
**FR:** FR-007

**Description:** Compare new eval to baseline. Pay special attention to gp-014 ("mas grandi"), gp-015 (`kaza/kasa`), gp-018 (`fla-m/ba`). At least one should flip — if 0 flip, investigate before proceeding to ADR flip.

**Acceptance Criteria:**
- [ ] Pass count delta vs baseline computed
- [ ] gp-014/gp-015/gp-018 status documented (Pass/Fail before vs after)
- [ ] If 0 flip: root-cause investigation written into PR2 description (schema not reaching prompt path / model behavior unrelated to schema / case mis-attribution)
- [ ] Decision: proceed to ADR flip, OR halt + escalate

---

## Wave 8 — Docs + ADR Flip

### T-24: Rewrite quality-sprint-plan.md Phase 3 section
**Status:** DEFERRED
**Type:** task
**Priority:** P1
**Effort:** S
**Dependencies:** T-23
**Wave:** 8
**Files:** `docs/skrebe/quality-sprint-plan.md`
**FR:** FR-008

**Description:** Replace the legacy Phase 3 description (variant promotion approach) with the typed-schema closure narrative.

**Acceptance Criteria:**
- [ ] Phase 3 section reflects typed-schema approach
- [ ] References ADR-0011 for design rationale
- [ ] Notes the closed status

### T-25: Flip ADR-0011 status to Accepted + add implementation-outcome addendum
**Status:** DEFERRED
**Type:** task
**Priority:** P0
**Effort:** S
**Dependencies:** T-24
**Wave:** 8
**Files:** `docs/adr/0011-typed-variant-fields.md`
**FR:** FR-008

**Description:** Change `Status: Proposed` → `Status: Accepted`. Add `## Addendum — Implementation Outcome (YYYY-MM-DD)` at end of file with: per-bucket validation precisions, hand-curated residual count (if applicable), eval delta verdict, and any deviations from the original Decision section.

**Acceptance Criteria:**
- [ ] Status line reads `Accepted`
- [ ] New addendum section present with all four data points
- [ ] Cross-reference: link to `arkhe/specs/030-adr0011-close/` for implementation history

### T-26: Update next-actions.md
**Status:** DEFERRED
**Type:** task
**Priority:** P2
**Effort:** S
**Dependencies:** T-25
**Wave:** 8
**Files:** `arkhe/roadmap/next-actions.md`
**FR:** FR-008

**Description:** Mark variant-handling items (item #1 etc.) closed. Reference the eval delta and ADR closure.

### T-27: Update PROJECT-STATUS.md
**Status:** DEFERRED
**Type:** task
**Priority:** P2
**Effort:** S
**Dependencies:** T-26
**Wave:** 8
**Files:** `docs/PROJECT-STATUS.md`
**FR:** FR-008

**Description:** Update the project-status doc to reflect ADR-0011 closure and v2.0.0 wordlist ship.

---

### T-29: Surface confidence:0 entries via virtual `needs-review` flag
**Status:** DEFERRED
**Type:** task
**Priority:** P2
**Effort:** S
**Dependencies:** T-21 (PR1 merged)
**Wave:** 8
**Files:** `packages/skrebe-web/src/hooks/useDictionaryEntries.ts`, `packages/skrebe-web/src/components/Dictionary/DictionaryEntryRow.tsx` (optional)
**FR:** (no new FR; carry-over from PR1 review on 2026-05-02)

**Description:** Surface the 755 confidence:0 wordlist entries (24% of total) — which Phase 0 marked with `[GLOSS LEAKAGE]` prefix and `confidence: 0` — in the existing curator UI via the existing `needs-review` `CorrectionFlag` mechanism. Read-time virtual flag approach: extend `useDictionaryEntries.ts:143-147` so the `flagsOnly` filter branch treats `bundledEntry.confidence === 0` as a virtual `needs-review` flag. No `WordCorrection` schema change, no `MergedWordEntry` schema change, no IndexedDB seeding. Optionally render a `needs-review` badge in `DictionaryEntryRow.tsx:88-96` for confidence:0 entries even when no IndexedDB correction exists.

**Acceptance Criteria:**
- [ ] Curator UI's "Flagged only" filter (`DictionaryFilters.tsx:54-64`) surfaces all 755 confidence:0 entries
- [ ] No `WordCorrection` schema change
- [ ] No `MergedWordEntry` schema change
- [ ] Existing IndexedDB user corrections continue to render correctly
- [ ] `pnpm test:web` passes (add a test for the virtual flag if feasible)

---

## Wave 9 — PR2 Ship

### T-28: Run all gates green; open PR2
**Status:** DEFERRED
**Type:** task
**Priority:** P0
**Effort:** S
**Dependencies:** T-27, T-29
**Wave:** 9
**FR:** FR-009

**Description:** Final gate run on PR2 changes (eval + docs + needs-review surfacing). Open PR2 with eval delta in description.

**Verification:**
```bash
pnpm test:core && pnpm test:web && pnpm lint && pnpm build:core
```
**Expected:** All commands exit 0

---

## Post-Spec Backlog (handoff to future iterations)

### T-30: Add apostrophe-elision rule to classify-variants.mjs
**Status:** BACKLOG
**Type:** task
**Priority:** P2
**Effort:** M
**Dependencies:** None (independent of PR2; out of ADR-0011 close scope)
**Wave:** post-9
**Files:** `scripts/audit/classify-variants.mjs`, `arkhe/audit/variant-classification.csv`, `arkhe/audit/dialect-residual-curated.csv`, `packages/text-core/src/alupec/alupec-wordlist.json`
**FR:** (no FR; surfaced during PR1 review on 2026-05-02)

**Description:** Validation sample row 40 in `arkhe/audit/variant-validation-sample.csv` (`rubera/r'bera`, "Canyon") was misclassified as `noise @ 0.20` but the user verdict notes confirm it's a real `dialect_variant` — *"apostrophe-elision rule should catch this but classifier kept it as noise"*. The current rule set in `classify-variants.mjs` lacks an apostrophe-elision phonological rule, so real Sotavento-style elision pairs (parent V1CV2 → V1'CV2 where C ∈ b/d/g/k/r/t-class) silently fall into the noise bucket and are excluded from `dialect_variants.sanpajudu` admission at wordlist regen. **Impact**: recall regression, not precision — kept entries remain correct, but real variants are excluded. False-negative rate in the 11-row noise sample was 1/11 = ~9%; true rate unknown (small sample).

**Acceptance Criteria:**
- [ ] New rule added (e.g., `final:apostrophe-elision` for V1CV2 → V1'CV2 patterns)
- [ ] `variant-classification.csv` regenerated against the new rule
- [ ] Stratified validation sample re-run focused on noise-bucket re-classifications
- [ ] Kept entries propagated into `dialect-residual-curated.csv`
- [ ] Wordlist regenerated; `pnpm test:core` and `pnpm test:web` remain green
- [ ] `node scripts/audit/probe-gloss-leakage.mjs` continues to report 0 suspect blocks
