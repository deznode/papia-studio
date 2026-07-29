# ADR-0011: Typed Variant Fields in Wordlist Schema

## Status

Accepted (2026-05-02)

Related: extends [ADR-0006](./0006-word-list-validation.md) (Word List Validation for ALUPEC Rules)
Implementation: [`arkhe/specs/030-adr0011-close/`](../../arkhe/specs/030-adr0011-close/) (Phase 0 PR #53, Phase 1 PR #54, Phase 2 PR2 — eval + docs)

## Context

ADR-0006 introduced `packages/text-core/src/alupec/alupec-wordlist.json` with a single `variants: string[]` field per entry, intended to hold "alternative spellings (non-ALUPEC variants)". Quality Sprint Phase 3 (`docs/skrebe/quality-sprint-plan.md`) proposed promoting all ~1,098 variant strings into standalone `dialect: "sanpajudu"` entries to make `filterByDialect(entries, 'barlavento')` return more than zero results.

A probe script (`scripts/audit/probe-variants.mjs`, output `arkhe/audit/variant-probe.csv`) classified all 1,223 variant pairs and revealed that the `variants[]` field is **conceptually overloaded**. Real examples from the wordlist:

| Parent → Variant    | Parent english | Variant nature                                                           |
| ------------------- | -------------- | ------------------------------------------------------------------------ |
| `abajour → konki`   | "lampshade"    | Synonym (konki = "kitchen", unrelated word that exists as its own entry) |
| `abastesi → ainda`  | "step"         | Noise (ainda = "still/yet", unrelated)                                   |
| `perdi → perde`     | "lose"         | Real Sanpajudu dialect spelling (final i↔e)                              |
| `dansa → dansá`     | "dance"        | Orthographic variant (verb infinitive accent)                            |
| `lagosta → lagosta` | "lobster"      | Duplicate (same string)                                                  |

Distribution under tightened phonological-rule heuristics:

- 39 high-confidence dialect variants (rule fires + short edit distance + shared first letter)
- 32 accent-only variants (likely Portuguese-influenced orthography, not dialect)
- 52 medium-confidence (need LLM or human judgment)
- ~1,100 rejections (in_wordset duplicates, length-ratio violations, far-no-rule synonyms)

**The promotion-as-planned approach would inject hundreds of synonyms and OCR noise as bogus `sanpajudu` entries**, polluting the linter's suggestion engine (the linter trusts entries with `confidence ≥ 0.5`).

The structural problem is that the data source's "see also" / "variant" column conflates three distinct relationships:

1. **Dialect spelling** — same word, different dialect's orthography (`perdi`/`perde`)
2. **Orthographic variation** — same dialect, accent or letter difference (`dansa`/`dansá`, `kaxa`/`kaixa`)
3. **Synonym / cross-reference** — different lexeme, related meaning (`abajour`/`konki`)

Each carries different semantics for the linter, the dialect filter, and translator-facing UI. They cannot be conflated without losing precision.

## Decision

Replace `variants: string[]` with three typed fields and migrate `wordlist.ts` callers in a single breaking change. Do **not** promote dialect variants to standalone entries — `filterByDialect` learns to match parents that have non-empty `dialect_variants` instead.

### New schema (per entry)

```ts
interface WordEntry {
  word: string;
  english: string;
  pos?: PartOfSpeech | null;
  dialect: "badiu" | "sanpajudu" | "common";
  alupec_verified: boolean;
  confidence: number;

  // NEW typed fields (replace `variants: string[]`)
  dialect_variants: { badiu: string[]; sanpajudu: string[] }; // spellings keyed by the dialect they belong to; the parent's own dialect key is, by convention, empty
  orthographic_variants: string[]; // accent/spelling variations within the SAME dialect
  synonyms: string[]; // distinct lexemes with related meaning
}
```

### API changes in `packages/text-core/src/alupec/wordlist.ts`

```ts
// REMOVE
isVariant(text: string): boolean
getCorrectSpelling(variant: string): string | undefined
getVariants(word: string): string[]

// ADD
isOrthographicVariant(text: string): boolean
getOrthographicCorrection(variant: string): string | undefined  // for spell-check suggestions
isDialectVariant(text: string): { word: string, dialect: Dialect } | undefined
getDialectVariants(word: string, dialect?: Dialect): string[]   // returns flattened list, or just one dialect's bucket
getOrthographicVariants(word: string): string[]
getSynonyms(word: string): string[]
```

The `variantToWord` lookup map is split into `orthographicToWord` and `dialectVariantToWord` (a `Map<string, { word: string, dialect: Dialect }>` so the reverse lookup carries the source dialect). Synonyms get no reverse map — they are discoverable only via parent entry.

### `filterByDialect` change in `packages/text-core/src/dialect/mapping.ts`

The current signature is generic (`T extends { dialect: Dialect }`) and is also called by `MergedWordList.filterByDialect` in `wordlist-merged.ts` with `MergedWordEntry` (which intentionally does not carry typed variant fields). We do **not** widen the generic — that would break the merged-entry caller path.

Instead, **add a wordlist-specialized function** alongside the existing one:

```ts
// existing — unchanged, still used by MergedWordList
export function filterByDialect<T extends { dialect: Dialect }>(
  entries: T[],
  preference: DialectPreference
): T[] {
  /* dialect-only filter */
}

// new — only for WordEntry arrays from the bundled wordlist
export function filterWordEntriesByDialect(
  entries: WordEntry[],
  preference: DialectPreference
): WordEntry[] {
  if (preference === "general") return entries;
  const allowed = preferenceToWordlistDialects(preference);
  return entries.filter(
    (e) =>
      allowed.includes(e.dialect) ||
      allowed.some((d) => d !== "common" && e.dialect_variants[d].length > 0)
  );
}
```

`MergedWordList.filterByDialect` continues calling the generic `filterByDialect`. The bundled-wordlist coverage check (and any test that asserts non-zero `barlavento` results) calls the new specialized function.

### Prerequisite: gloss-leakage cleanup (run BEFORE classification)

The variant-probe surfaced a deeper extraction defect that classification alone cannot fix. A spot-check of `abajour → konki / "Kitchen"` revealed that **17 unrelated parent words** all share the identical `english: "Kitchen"` + `variants: ["konki"]` pair (`abajour`, `dorminhoka`, `dura`, `grása`, `kafuka`, `kamuga`, `kanderu`, `konxi`, `kortadera`, `koxu`, `lampida`, `malandru`, `marotu`, `mas tardi`, `nabadja`, `podogó`, `txopu`, `ultimu`). This is a single OCR/extraction failure (likely a column-break in the source dictionary) where one gloss/variant pair leaked across an entire block of unrelated entries — and the leaked gloss is itself wrong (`konki` does not mean "kitchen"; the Kriolu word for kitchen is `kozinha`, and neither term exists as a standalone entry).

Classification will correctly drop these `→ konki` links into the `drop` bucket, but the parent entries themselves survive into v2 with the wrong `english` field. That is an unacceptable starting state for a typed schema.

1. `scripts/audit/probe-gloss-leakage.mjs` — flag any `english` value appearing on N≥3 unrelated parent words paired with the same `variants[]` array. Output: `arkhe/audit/gloss-leakage.csv` with one row per suspect block (gloss + variant-array signature + affected parents).
2. Human triage of the gloss-leakage CSV. For each block, decide:
   - **Blank the gloss** (set `english: null`, mark `confidence: 0`) if the leaked gloss is verifiably wrong for all parents in the block; or
   - **Restore from a trusted source** for any parents whose true english can be recovered; or
   - **Quarantine the entries** (move to a `quarantine.json` file, exclude from the bundled wordlist) if neither cleanup is feasible in this pass.
3. Apply the triage decisions to `alupec-wordlist.json` as a standalone PR, **before** the variants classification pipeline runs. This keeps the gloss-cleanup audit trail separate from the schema migration.

### Classification pipeline (one-shot for now)

1. `scripts/audit/classify-variants.mjs` — extends `probe-variants.mjs` with the additional rules (b↔v, s↔z, m↔n) and outputs `arkhe/audit/variant-classification.csv` with one row per (parent, variant) tagged `dialect | orthographic | synonym | drop`. Runs against the post-cleanup wordlist.
2. Manual hand-triage of the 32 accent-only rows in the CSV (Joaquim, ~30 min).
3. `scripts/audit/apply-classification.mjs` — reads the CSV plus the existing wordlist, writes a new wordlist JSON with the typed fields populated. Each variant lands in exactly one of the three arrays based on its CSV tag. `drop`-tagged variants are not retained.
4. Stratified 50-row hand-labeled validation gate (random-sampled across all three target buckets). Ship only if **both** of the following hold:
   - `dialect` bucket precision ≥ 95% (these feed `filterWordEntriesByDialect` and per-dialect linter rules)
   - `orthographic` bucket precision ≥ 95% (these feed `getOrthographicCorrection`, the user-facing spell-check suggestion path — a mis-tagged synonym here surfaces directly as a bad linter suggestion)
     The `synonyms` bucket has no precision gate: synonyms are only discoverable via the parent entry, so a misclassification there is silent rather than user-facing.

### Out of scope (Phase 4 territory)

- Porting the classifier into `packages/data-pipeline/src/extract_dictionary.py`. Decision deferred to Phase 4, which may instead fix the upstream extraction so synonyms never enter `variants[]` in the first place.
- A typed schema for `confidence` per variant (e.g., per-dialect-variant confidence). Current schema keeps confidence on the parent only.

## Open Questions for Review

1. **`dialect_variants` shape (resolved)** — keyed object `{ badiu: string[]; sanpajudu: string[] }` rather than a flat array. This resolves the `dialect: "common"` parent case explicitly: a common-parent entry can have entries in either or both buckets, with the bucket itself indicating direction. For `badiu` and `sanpajudu` parents, the parent's own dialect bucket is, by convention, empty (an entry's own dialect is already captured by `entry.dialect`). The `apply-classification.mjs` pipeline routes each CSV row tagged `dialect` into the bucket matching the variant's classified dialect, regardless of whether the parent is badiu, sanpajudu, or common.

2. **`orthographic_variants` granularity** — should we further sub-type into `accent_variant` vs `letter_variant` (e.g., `kaxa`/`kaixa`)? Recommendation: not yet. Add later if a linter rule needs the distinction.

3. **Backward-compatibility shim** — should we keep a deprecated `variants` getter that returns `[...dialect_variants, ...orthographic_variants, ...synonyms]`? Recommendation: no. Hard cutover is cleaner; the package is private and all callers are in the same monorepo. A shim would create ambiguity about which field is canonical.

4. **JSON shape** — should the typed fields be omitted when empty (`{ word, english, dialect_variants: [...] }`) or always present (`{ ..., dialect_variants: [], orthographic_variants: [], synonyms: [] }`)? Recommendation: always present. Simplifies TypeScript types, avoids `?? []` everywhere in callers, and makes the JSON self-documenting.

5. **Wordlist version bump** — bump `version` from `1.0.0` to `2.0.0` to signal the breaking change. Add a `schema_version: 2` field for explicit migration detection. Recommendation: yes to both.

## Alternatives Considered

### A. Promote dialect variants to standalone entries (original Phase 3 plan)

Each item in `variants[]` becomes a new `WordEntry` with `dialect: "sanpajudu"`, inheriting english + pos from the parent.

**Rejected because:**

- Promotion duplicates data (english, pos) that must stay in sync if the parent is corrected.
- Without typed source data, blind promotion injects synonyms and OCR noise as bogus sanpajudu entries.
- A typed schema makes promotion redundant — `filterByDialect` can use `dialect_variants` directly. Promotion was a workaround for the missing type information.

### B. Tagged union — `variants: { value: string, kind: 'dialect' | 'orthographic' | 'synonym' }[]`

Keep a single array but tag each item with its kind.

**Rejected because:**

- More verbose JSON (`{"value":"perde","kind":"dialect"}` vs `"perde"`) for no semantic gain — items don't share metadata beyond `kind`.
- Type-safety is weaker: callers must always filter by `kind`, vs `entry.dialect_variants` being statically typed.
- Harder to grep / read in the JSON file.
- The shared-metadata case that justifies tagged unions does not apply here.

### C. Additive — keep `variants[]`, add typed fields as parallel data

Both schemas coexist; `variants[]` becomes a deprecated mirror computed from the typed fields.

**Rejected because:**

- Creates ambiguity: callers don't know which field is canonical.
- Mirror logic must run on every load or be regenerated whenever typed fields change.
- The breaking-change cost is small (private package, ~5 callers in the same monorepo), so the value of avoiding it is low.

### D. Defer schema change, just fix data quality in `variants[]`

Apply the heuristic + LLM classifier to remove obvious noise from `variants[]`, leaving the field's semantics ambiguous but cleaner.

**Rejected because:**

- Doesn't solve the root cause: the linter and dialect filter still cannot distinguish dialect from orthographic variants.
- Re-extractions will re-pollute the field.
- The hard work (classification) is the same in either approach; the schema change is cheap once classification is done.

## Consequences

### Positive

- **Linter precision improves** — orthographic spell-check (`getOrthographicCorrection`) no longer suggests cross-dialect spellings as "corrections".
- **Dialect filtering works correctly** — `filterByDialect(entries, 'barlavento')` returns parents with sanpajudu dialect_variants without inflating the entry count.
- **Future linter rules unlocked** — e.g., "this is the Sotavento spelling of X; the Barlavento spelling is Y" becomes typed data the rule can consume directly.
- **Phase 4 has a clear target** — the extraction pipeline now knows it should populate three typed fields, not one undifferentiated array. Whatever heuristic ports there has a defined output schema.

### Negative

- **Breaking change to private API** — `isVariant()`, `getCorrectSpelling()`, `getVariants()` are removed. Concrete coupling sites (verified via grep across `packages/text-core/src/`):
  - `packages/text-core/src/alupec/index.ts` (lines 84–86) — re-exports; replace with new function names.
  - `packages/text-core/src/alupec/wordlist.ts` (lines 141, 149, 156, and the internal call at 245) — definitions and one internal use in spell-check pathway.
  - `packages/text-core/src/alupec/wordlist.test.ts` (imports at 18–19; assertions at 219, 231, 239, plus the structural assertions on `entry.variants[]` around 194–230) — these tests must be **rewritten** (not just renamed) to assert the typed buckets.
  - `packages/text-core/src/alupec/wordlist-merged.ts` (line 52) — `WordCorrectionOverlay.corrections.variants?: string[]` needs a typed counterpart (`dialect_variants?`, `orthographic_variants?`, `synonyms?`) so user corrections can express the same distinctions; this is its own non-trivial sub-change.
  - The `packages/text-core/src/alupec/rules/` directory has **zero** direct calls — the earlier "~5 callers in rules/" estimate was wrong. Coupling concentrates in tests and the merged overlay, not in linter rules.
- **Hand-triage cost** — ~30 min of human classification for the 32 accent-only entries; ~30 min for the 50-row validation sample.
- **Coverage drop is permanent for the rejected ~1,100 variants** — they will no longer surface anywhere unless re-classified. Some legitimate-but-low-signal variants will be lost.
- **JSON file size grows** — three empty-array fields per entry adds ~60 bytes × 3,239 entries = ~190 KB before compression. Bundle impact ~50 KB gzipped. Acceptable.

### Neutral

- **Migration is one-shot** — once the new wordlist is committed, future entries follow the typed schema.
- **The probe script becomes part of the toolchain** — `scripts/audit/probe-variants.mjs` is retained as a regression check (re-runnable on future wordlist changes).
- **`docs/skrebe/quality-sprint-plan.md` Phase 3 section needs rewriting** to reflect the new approach.
- **ADR-0006 is not superseded** — its core decision (use a structured wordlist for digraph validation) stands. This ADR refines the schema only.

### Trade-off Analysis

**Precision vs. coverage:** the typed schema sacrifices ~70% of the original `variants[]` data (synonyms, OCR noise) in exchange for the ~30% being trustworthy and typed. For a linter where false suggestions hurt user trust more than missing suggestions hurt usefulness, this is the correct trade.

**Schema cost vs. promotion cost:** both approaches require classification work. The schema approach uses that work to type the data; the promotion approach uses it to duplicate the data. The schema approach is strictly better information-density.

## Implementation Plan (separate from this ADR)

To be executed via `/core:develop` or equivalent, after this ADR is accepted:

**Phase 0 — Gloss-leakage cleanup (prerequisite, separate PR):**

1. Build `scripts/audit/probe-gloss-leakage.mjs`; output `arkhe/audit/gloss-leakage.csv`.
2. Human triage of suspect blocks; decide blank vs. restore vs. quarantine per block.
3. Apply triage to `alupec-wordlist.json`; commit as standalone PR before Phase 1.

**Phase 1 — Classification & schema migration:** 4. Extend `scripts/audit/probe-variants.mjs` → `classify-variants.mjs` with full classification rules (adds b↔v, s↔z, m↔n). Runs against the post-cleanup wordlist. 5. Hand-triage the accent-only bucket via CSV. 6. 50-row validation sample; require ≥95% precision on **both** `dialect` and `orthographic` buckets. 7. Schema migration script regenerates `alupec-wordlist.json` with typed fields.

**Phase 2 — API & consumer updates:** 8. Update `wordlist.ts` API (breaking) — remove `isVariant` / `getCorrectSpelling` / `getVariants`; add typed counterparts. 9. Update `wordlist-merged.ts` `WordCorrectionOverlay.corrections` to mirror the typed fields. 10. Add `filterWordEntriesByDialect` to `mapping.ts` (leave generic `filterByDialect` unchanged for `MergedWordEntry` callers). 11. Rewrite `wordlist.test.ts` against typed buckets; add `mapping.test.ts` per existing Phase 3 plan; add schema-shape regression tests. 12. Rewrite `docs/skrebe/quality-sprint-plan.md` Phase 3 section. 13. Add ADR index entry; flip status to Accepted.

## Addendum — Spec 027 outcome (2026-04-29)

**Phase 0 (gloss-leakage cleanup) retains its full scope.** Spec [027-docling-table-structure](../../arkhe/specs/027-docling-table-structure/) ran an upstream-fix experiment to test whether a Docling config change (`do_table_structure=True` + `TableFormerMode.ACCURATE` + `do_cell_matching=False`) would repair the multi-column reading-order leakage and let Phase 0 here be scoped down or skipped. **It did not.** Suspect-block count moved 81 → 78; the flagship Kitchen/konki cohort (this ADR's exemplar) was unchanged at 17 parents; spot-checked entries still carried the leaked gloss. See `arkhe/specs/027-docling-table-structure/result.md` for full metrics.

**All four experiment files reverted to HEAD** (full revert, corrected from the initial close-out's "partial keep"). A post-close probe disproved the original suspicion that the OCR backend swap (`ocrmac → rapidocr`) was the cause of the data-quality regressions — the PDF has a usable text layer, so rapidocr never runs. Docling 2.92 _itself_ parses the PDF differently than 2.69.1, which is now tracked as a separate follow-up investigation in `arkhe/roadmap/next-actions.md` ("User-Added"). Until that's resolved, the project stays pinned at `docling>=2.0` (resolves to 2.69.1).

**Implication for this ADR:** the Phase 0 plan above is unchanged. `probe-gloss-leakage.mjs`, manual triage, gloss-blanking, and quarantine remain the path forward.

## Author's Notes

- **Assumption (precision gate target)** — the 95% precision threshold for the `dialect` and `orthographic` buckets is borrowed from the prior phase's eval-harness convention, not derived from a measured user-tolerance study. If the validation sample shows the orthographic bucket can only hit ~85%, the right call may be to ship with a tighter heuristic (drop borderline rows) rather than relax the gate.
- **Shortcut (`common`-parent encoding)** — resolving Open Question 1 with a `{ badiu, sanpajudu }` keyed object closes the immediate ambiguity but assumes those are the only two dialects we ever care about. If a third dialect (e.g., Fogo) is added, the schema needs widening to `Record<Dialect, string[]>` minus `'common'`. Not blocking now, but flagging.
- **Uncertainty (`MergedWordEntry` evolution)** — the decision to leave `MergedWordEntry` un-typed (and keep the generic `filterByDialect` for it) means user-corrected variants flow through `WordCorrectionOverlay.corrections.variants?` without typing for the foreseeable future. If a future linter rule needs the user-correction layer to also be typed, the merged-overlay schema change is non-trivial and was not fully scoped here.
- **Shortcut (validation-sample stratification)** — "stratified 50-row" is named but not specified. Implementer needs to decide stratum sizes (e.g., 20 dialect / 20 orthographic / 10 synonym) and seed the random sampler reproducibly; current ADR leaves this as implementation discretion.
- **Uncertainty (Phase 4 boundary)** — porting the classifier into `extract_dictionary.py` is marked "out of scope," but if Phase 4 instead fixes the upstream extraction, parts of `classify-variants.mjs` become throwaway. The classification work is not wasted (it produces the v2 wordlist), but the script's lifetime as part of the toolchain is shorter than the "Neutral" consequences section implies.
- **Risk (Phase 0 cleanup scope unknown)** — the prerequisite gloss-leakage probe was added after the initial draft based on a single discovered case (`konki`/`Kitchen` leaked across 17 unrelated parents). The total leakage surface is unmeasured. If `probe-gloss-leakage.mjs` surfaces hundreds of suspect blocks, Phase 0 may need to be split further or partially deferred (quarantine more aggressively, restore less). Triage time for Phase 0 is currently un-estimated and could dominate the human-cost budget for the entire migration.

## References

- ADR-0006 — Word List Validation for ALUPEC Rules (current schema)
- `docs/skrebe/quality-sprint-plan.md` — Phase 3 closure narrative (rewritten 2026-05-02 to reflect this ADR)
- `scripts/audit/probe-variants.mjs` — classification probe
- `arkhe/audit/variant-probe.csv` — probe output (1,223 rows)
- `packages/text-core/src/alupec/wordlist.ts` — affected API
- `packages/text-core/src/dialect/mapping.ts` — affected by promotion-strategy decision

## Addendum — Implementation Outcome (2026-05-02)

Closure tracked in [`arkhe/specs/030-adr0011-close/`](../../arkhe/specs/030-adr0011-close/). Two-PR shipping strategy after the user-directed Wave 7 scope expansion replaced the original "run eval, document delta" plan with end-to-end closure (scorer wiring + curated wordlist coverage + baseline regen).

### Validation precisions (per-bucket)

| Bucket                        | Sample stratum                        | Precision                   | Notes                                                                                                                                                    |
| ----------------------------- | ------------------------------------- | --------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `dialect_variant @ 0.95`      | 25 rows                               | 100%                        | Truth set held; new phonological rules (`final:u<->i`, `final:u<->e`, apostrophe-elision) added cleanly.                                                 |
| `dialect_variant @ 0.70`      | dropped                               | n/a                         | Bucket eliminated by T-01/T-02 design (was 7% in pre-tightening sample).                                                                                 |
| `orthographic_variant @ 0.60` | 15 rows + full residual hand-curation | hybrid path                 | Heuristic raised precision; bucket reduced to ≤50 rows; every shipped row reviewed in `arkhe/audit/orthographic-residual-curated.csv`.                   |
| `dialect_variant` raw bucket  | 11-row noise sample                   | 88% raw → ≥95% via curation | Failed hard 95% gate; closed via Option A escalation: hand-curated `arkhe/audit/dialect-residual-curated.csv` mirrors the orthographic curation pattern. |

### Hand-curated residual count

- 27 rows kept in `orthographic-residual-curated.csv` (`decision: keep`); all rows individually verified.
- 9 rows kept in `dialect-residual-curated.csv` (Option A escalation for the dialect bucket's failed 95% gate).
- 6 hand-authored entries in `arkhe/audit/wordlist-additions.json` for the watched-pair gaps (`trabadja`, `kasa` extension, `txobe`, `bai`, `manha`, `fla-m`); each carries a `_source_note` citing the ALUPEC rule that justifies the canonical/variant choice.

### Eval delta verdict

End-to-end eval gain on `gemini-2.5-flash` (3-run majority vote, temp 0 / topK 1 pinned):

| Metric                      | Pre-PR1 | Post-PR2 | Delta  |
| --------------------------- | ------- | -------- | ------ |
| Pass count (of 18)          | 14      | 16       | **+2** |
| Watched pairs at 3/3        | 0       | 3        | **+3** |
| Bonus flips (off-watchlist) | —       | gp-010   | +1     |
| Regressions                 | —       | 0        | —      |

Watched-pair attribution (per `arkhe/specs/030-adr0011-close/eval-delta.md`):

- **gp-014** — flipped via `getOrthographicCorrection('trabaja') → 'trabadja'` lookup wired into `score.ts:matchesKeyword`.
- **gp-015** + **gp-010** — flipped via the `kasa → kaza` ortho-variant extension (one curation, two passes).
- **gp-018** — flipped via `fla-m + ortho [fram, flam]` curation; the `bai` keyword was found to be over-specified (model produces aspectual `ba`, not infinitive lemma) and removed in Wave 7d as a fixture-authoring correction with inline `_note` documenting the morphological-vs-orthographic boundary.

Two remaining fails (gp-001 Portuguese-leak, gp-004 lexeme substitution) sit outside the schema's design promise — documented honestly rather than rigged closed.

### Deviations from original Decision

1. **Wave 7 scope expansion.** Original FR-007 ("run `pnpm eval`, document delta") was structurally insufficient — the scorer didn't consume `orthographic_variants` and the wordlist had near-zero coverage for the watched-pair keywords. Per user direction (2026-05-02), Wave 7 was split into 7a (scorer wiring), 7c (`apply_wordlist_additions` + curated entries), 7b (eval run + delta), and an inline 7d (gp-018 fixture correction).
2. **Wordlist overrides mechanism added.** The ADR did not anticipate `wordlist-additions.json`; it was authored alongside the eval delta as a post-extraction additive layer with set-union semantics, idempotent across re-runs, and `_source_note` provenance fields per entry.
3. **Curator UI confidence:0 surfacing (T-29).** Phase 0 left 755 confidence:0 entries (24% of bundled wordlist) without a curator-UI surface. Surfaced in PR2 via a read-time virtual `needs-review` flag (no schema change, no IndexedDB seed): `DictEntry.confidence` propagated through the provider layer, `useDictionaryEntries.flagsOnly` extended to treat `confidence === 0` as a virtual flag, badge rendered in `DictionaryEntryRow.tsx`. This was a PR1-review surfaced gap, not part of the original ADR scope.
4. **Synonyms remain silent metadata.** As specified — `score.ts:matchesKeyword` deliberately consults only `getOrthographicCorrection`/`getOrthographicVariants`, not `getSynonyms`. The gp-004 fail (`pikinoti` vs `pikenu`) honors this boundary rather than blurring it.

The schema delivered what it promised: typed equivalence flows end-to-end from extractor through API through scorer, with measurable eval wins and an honest boundary on what the schema cannot bridge (Portuguese leakage, lexeme substitution, morphological aspect).
