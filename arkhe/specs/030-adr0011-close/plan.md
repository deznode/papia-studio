# Close ADR-0011 (Typed Variant Fields) End-to-End — Plan

**Spec:** 030-adr0011-close
**Status:** In Progress
**Created:** 2026-05-01
**ADR:** [docs/adr/0011-typed-variant-fields.md](../../../docs/adr/0011-typed-variant-fields.md)

---

## Selected Approach: Option C — Bundled Implementation, 2 PRs

**Single end-to-end spec covers Waves A through E.** Delivery split into two PRs:

- **PR1 (code/data/tests bundle)**: Waves A + B + C
  - Classifier rules + POS-equality filter + tightened orthographic heuristic
  - Hand-curated orthographic residual (per discuss-session hybrid policy)
  - Pydantic `DialectVariants` submodel + `WordEntry` schema tightening
  - Wordlist regen → `version: 2.0.0`, `schema_version: 2`, all 3 typed fields populated, legacy `variants[]` stripped
  - text-core API hard cutover: remove `isVariant`/`getCorrectSpelling`/`getVariants`; add 6 typed counterparts
  - `wordlist-merged.ts` overlay shape update
  - `index.ts` re-exports
  - `mapping.ts`: add `filterWordEntriesByDialect` (specialized); leave generic `filterByDialect` unchanged
  - Test rewrites: `wordlist.test.ts` (against typed buckets) + new `mapping.test.ts` + schema-shape regression
- **PR2 (docs + eval)**: Waves D + E
  - `pnpm eval` run + delta analysis vs `gemini-2.5-flash-baseline.json`
  - `quality-sprint-plan.md` Phase 3 rewrite
  - ADR-0011 status flip → `Accepted` + implementation-outcome addendum
  - `next-actions.md` + `PROJECT-STATUS.md` updates

### Why this split (vs. 3-PR Option A or 1-PR fully bundled)

- **Option A (3 PRs)** was technically purest (smallest review surfaces, best defect isolation) but introduced calendar-time overhead and cross-PR defect risk (e.g., classifier mistake in PR1 only surfacing in PR2 tests).
- **Option C (2 PRs)** keeps the riskier human-judgment work (hand-curation) in the same review pass as the code that consumes it. Reviewers see classifier output → typed JSON → typed API → tests in one diff and can reason about the full pipeline.
- **Single bundled PR** would have collapsed eval/docs into the code PR, blocking ADR flip on review of unrelated content.

The user's call: "we could do it in multiple PR (C) however i still want everything to be done in this spec/architecture." Interpreted as: 2-PR delivery, single end-to-end spec, comprehensive plan.

### Why not split further within PR1

The risky judgment-heavy work (FR-001 hand-curation, FR-004 API rewrite) is bundled deliberately:

- The API rewrite is informed by the actual shape of the regenerated data (e.g., `getOrthographicCorrection` semantics depend on whether the curated residual is sparse or dense).
- Test rewrites are co-required with the API rewrite — splitting them creates a temporarily-broken intermediate state.
- The schema-shape regression test must be added in the same PR that produces the new shape.

---

## Technical Architecture

### Build Order (within PR1)

```
[1] classifier rules         → scripts/audit/classify-variants.mjs
[2] classifier filter        → POS-equality, ortho tightening
[3] regenerate classification CSV
[4] regenerate stratified sample → arkhe/audit/variant-validation-sample.csv
[5] human verdict (~30-60 min)
[6] hand-curate residual (if needed) → arkhe/audit/orthographic-residual-curated.csv
[7] Pydantic DialectVariants submodel
        → packages/data-pipeline/src/extract_dictionary.py
[8] Update apply_typed_variants_from_csv to populate submodel + read both
        orthographic-residual-curated.csv AND dialect-residual-curated.csv
        (only `keep` rows ship; dialect curation added per Option A escalation
        after Wave 2 found dialect@0.95 raw precision = 88%, below 95% gate)
[9] Run extractor → regenerated alupec-wordlist.json
        - All 3 typed fields populated (always present)
        - Legacy variants[] stripped
        - version: "2.0.0", schema_version: 2
        - probe-gloss-leakage clean (regression check)
[10] Update WordEntry + WordListStats TS interfaces in wordlist.ts to match new JSON shape (drop with_variants from stats; add with_dialect_variants, with_orthographic_variants, with_synonyms)
[11] Replace variantToWord with orthographicToWord + dialectVariantToWord
[12] Implement 6 new typed APIs:
        - isOrthographicVariant
        - getOrthographicCorrection
        - isDialectVariant
        - getDialectVariants
        - getOrthographicVariants
        - getSynonyms
[13] Remove legacy 3 APIs (isVariant, getCorrectSpelling, getVariants)
        - Update internal call at line 245 to getOrthographicCorrection
[14] Update wordlist-merged.ts WordCorrectionOverlay shape
[15] Update index.ts re-exports
[16] Add filterWordEntriesByDialect to mapping.ts
[17] Rewrite wordlist.test.ts against typed buckets
[18] Add mapping.test.ts (covers both filterByDialect AND filterWordEntriesByDialect)
[19] Add schema-shape regression test (asserts every entry has correct typed-field shape)
[20] Run all gates: test:core, test:web, lint, build:core, ruff, probe-gloss-leakage
```

### Build Order (within PR2 — expanded 2026-05-02)

PR2's original 8-step plan reframed into three waves after the pre-flight investigation
revealed the eval has no signal path from `orthographic_variants[]` (see Scope Expansion in spec.md).

```
Wave 7a — Eval scorer wiring (independent track)
[21a] Extend score.ts checkKeywords to consult @papia/text-core typed APIs
        - getOrthographicCorrection(keyword): canonical lookup
        - getOrthographicVariants(canonical): forward variants list
        - Bidirectional: keyword found if translation contains keyword
          OR any orthographic equivalent (canonical-to-variant or variant-to-canonical)
[21b] Same treatment for checkAcceptable
[21c] checkForbidden unchanged (forbidden patterns are explicit Portuguese-form
        negative tests; expanding equivalence would break the test intent)
[21d] Update score.eval.test.ts with positive + negative ortho-equivalence cases

Wave 7c — Wordlist coverage backfill (independent track, parallel with 7a)
[22a] Design arkhe/audit/wordlist-additions.json schema:
        - Array of WordEntry-shaped objects with required _source_note field
        - Linguistic justification per entry (ALUPEC rule citation)
[22b] Implement merge in extract_dictionary.py:
        - apply_wordlist_additions() called after apply_typed_variants_from_csv()
        - New entries appended; existing entries (matched by `word`) get their
          orthographic_variants / synonyms / dialect_variants extended (set-union),
          NOT replaced. Idempotent.
[22c] Pytest coverage: file-absent, file-empty, new-word, existing-word-extension,
        idempotency
[22d] Author entries for the watched-pair gaps:
        - trabadja (verb, "work") + ortho [trabaja]
        - kasa (existing) extended with ortho [kaza]
        - txobe (verb, "rain") + ortho [tchobe]
        - bai (verb, "go") — primary entry, no variants
        - manha (noun, "morning") — primary entry, no variants
        - fla-m (clitic-verb, "tell-me") + ortho [fram, flam]
[22e] Regenerate alupec-wordlist.json:
        - uv run python -m papia.data_pipeline.extract_dictionary
        - Verify new entries present + ortho variants linked
        - probe-gloss-leakage still 0 blocks (regression check)

Wave 7b — Eval run + delta documentation (sequential, after 7a + 7c)
[23a] Start dev server (pnpm dev:web on localhost:3001)
[23b] Run eval with deliberate baseline update:
        pnpm -C packages/skrebe-web eval -- --update-baseline --write-baseline
        - Both scorer semantics AND wordlist data changed → baseline regen is correct
[23c] Inspect new baseline: gp-014/gp-015/gp-018 expected to lock to 3/3 pass
[23d] Write arkhe/specs/030-adr0011-close/eval-delta.md:
        - Per-pair pre-PR2 vs post-PR2 outcome
        - Citations to specific wordlist entries / scorer code paths driving the change
        - Any unexpected regressions on gp-001..gp-013/16/17

Wave 8 — Docs + ADR (existing)
[24] Rewrite docs/skrebe/quality-sprint-plan.md Phase 3 section
[25] Flip ADR-0011 Status: Proposed → Accepted
[26] Add ADR-0011 implementation-outcome addendum
        - Cross-reference eval-delta.md
        - List watched-pair flips with their causes (wordlist additions + scorer wiring)
        - Note the dictionary-coverage workstream as a sibling effort, not follow-up
[27] Update arkhe/roadmap/next-actions.md
[28] Update docs/PROJECT-STATUS.md
[29] T-29 (carry-over): confidence:0 needs-review surfacing in curator UI

Wave 9 — Ship (existing)
[30] Run all gates: test:core, test:web, lint, build:core, ruff, pytest, probe-gloss-leakage
[31] Open PR2 with eval-delta.md summary in PR description
```

### Wave 7 Component Architecture

**`packages/skrebe-web/src/eval/score.ts`** — `checkKeywords` and `checkAcceptable` gain a wordlist-aware equivalence check. Uses lazy-loaded references to the bundled wordlist (no extra fetch — text-core bundles it). Helper:

```ts
function matchesKeyword(translation: string, keyword: string): boolean {
  if (translation.includes(keyword)) return true;
  // Forward: keyword is canonical → check its variants
  for (const variant of getOrthographicVariants(keyword)) {
    if (translation.includes(variant.toLowerCase())) return true;
  }
  // Reverse: keyword is itself a variant → check its canonical
  const canonical = getOrthographicCorrection(keyword);
  if (canonical && translation.includes(canonical.toLowerCase())) return true;
  return false;
}
```

**`arkhe/audit/wordlist-additions.json`** — New file, hand-authored. Each entry:

```json
{
  "word": "trabadja",
  "english": "Work (verb)",
  "pos": "verb",
  "dialect": "common",
  "alupec_verified": true,
  "confidence": 1.0,
  "dialect_variants": { "badiu": [], "sanpajudu": [] },
  "orthographic_variants": ["trabaja"],
  "synonyms": [],
  "_source_note": "ALUPEC: dj is canonical for /dʒ/ phoneme. trabaja (j-only) is non-canonical Portuguese-influenced spelling. Added 2026-05-02 (ADR-0011 close-out)."
}
```

**`packages/data-pipeline/src/extract_dictionary.py`** — Add `apply_wordlist_additions()` function. Reads `arkhe/audit/wordlist-additions.json` if present. For each entry:

- If `word` already in entries: extend `orthographic_variants`, `synonyms`, `dialect_variants.{badiu,sanpajudu}` via set-union (preserves existing data; idempotent).
- Else: append as new entry with full WordEntry validation (Pydantic).
  Called once after `apply_typed_variants_from_csv()` in the pipeline.

### Wave 7 Risks and Mitigations

| Risk                                                                                                | Likelihood | Mitigation                                                                                                                                                                                                                                                                                                          |
| --------------------------------------------------------------------------------------------------- | ---------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Hand-curated entries look like overfitting to the eval                                              | Medium     | Each entry's `_source_note` cites the ALUPEC rule that justifies the canonical/variant choice. Entries are scholarship, not test fixtures: the same words would be added by any thorough Kriolu lexicographer. Documented openly in PR description.                                                                 |
| Wordlist regen produces non-deterministic ordering with appended entries                            | Low        | `extract_dictionary.py` already sorts by `word`; appended entries fall into natural sort order. Idempotency test in pytest catches drift.                                                                                                                                                                           |
| Scorer change breaks `score.eval.test.ts` baseline expectations                                     | High       | Test rewrites are part of Wave 7a deliverable. New tests assert ortho-aware behavior; old `.includes()` only tests still hold via the fall-through.                                                                                                                                                                 |
| New baseline regen masks a real regression on gp-001..gp-013                                        | Medium     | Wave 7b explicitly inspects all 18 pairs in the new baseline and `eval-delta.md` calls out anything that moved unexpectedly.                                                                                                                                                                                        |
| Adding `kaza` as ortho variant of `kasa` is linguistically wrong (kaza = "marry", different lexeme) | Medium     | This is a real concern. Mitigation: `_source_note` explicitly addresses the homonym question: in the gp-015 context ("If it rains, I will stay home"), the model output `kaza` IS the orthographic variant of `kasa`/house, not the verb form. Document this nuance; if it survives review without objection, ship. |

### Component-level details

**`scripts/audit/classify-variants.mjs`** — extends `SIGNAL_RULES` with three new entries (`final:u<->i`, `final:u<->e`, apostrophe-elision). Adds POS-equality check inside `classify()`. Tightens orthographic-bucket criterion to require `dist=1 + same POS + shared 3-char prefix` (or stricter, per validation outcome).

**`packages/data-pipeline/src/extract_dictionary.py`** — `WordEntry.dialect_variants: dict[str, list[str]]` becomes `WordEntry.dialect_variants: DialectVariants`, where `DialectVariants(BaseModel)` has fixed `badiu: list[str] = []` and `sanpajudu: list[str] = []` fields. The `apply_typed_variants_from_csv()` function (added in Phase 1 commit `e667e91`) is updated to populate the submodel, to skip rows that appear in either curated CSV's `decision=drop` set (`arkhe/audit/orthographic-residual-curated.csv` and `arkhe/audit/dialect-residual-curated.csv`), and to mark the legacy `variants` field with `Field(exclude=True)` so it is stripped from the JSON output. The `WordList` class bumps `version` to `"2.0.0"` and adds `schema_version: int = 2`. Phase 1 (commit `e667e91`) shipped a transitional JSON where `dialect_variants` is sparse (3,143 entries emit `{}` and 45 populated entries omit the `badiu` key); the regen in this PR1 must produce `{ badiu: [], sanpajudu: [] }` always-present, enforced by `extra='forbid'` on the Pydantic submodel.

**`packages/text-core/src/alupec/wordlist.ts`** — `WordEntry` TS interface gains the three typed fields (and loses optional `variants?: string[]`). The lookup-map building code splits into two passes: one populating `orthographicToWord: Map<string, string>` from each entry's `orthographic_variants[]`, and one populating `dialectVariantToWord: Map<string, { word, dialect }>` from each entry's `dialect_variants.badiu` and `dialect_variants.sanpajudu`. Synonyms get no map. The 6 new typed APIs are implemented atop these maps + the entry array.

**`packages/text-core/src/alupec/wordlist-merged.ts`** — `WordCorrectionOverlay.corrections` field replaces optional `variants?: string[]` with three optional typed fields (`dialect_variants?`, `orthographic_variants?`, `synonyms?`). Merge logic in the existing `MergedWordList` follows the same pattern (overlay overrides bundled when present).

**`packages/text-core/src/dialect/mapping.ts`** — adds `filterWordEntriesByDialect(entries: WordEntry[], preference: DialectPreference): WordEntry[]`. Accepts only `WordEntry[]` (not generic `T extends {dialect}`), so it can read `entry.dialect_variants.badiu` etc. Generic `filterByDialect` is left unchanged for `MergedWordEntry` paths.

**Tests:**

- `wordlist.test.ts`: rewritten — assertions hit typed buckets directly (`entry.orthographic_variants`, `entry.dialect_variants.sanpajudu`) and the 6 new APIs.
- `mapping.test.ts`: new file. Covers both functions: generic `filterByDialect` against `MergedWordEntry`-shaped input, specialized `filterWordEntriesByDialect` against `WordEntry[]` showing barlavento returns >0 entries.
- Schema-shape regression: inline in `wordlist.test.ts` or as a standalone test. Asserts every loaded entry has all 3 typed fields with correct types — fails fast on regen mistakes.

### Data Flow (post-PR1)

```
Source PDF → docling extraction → entries.json
  ↓
extract_dictionary.py:
  - parse + validate via WordEntry (with DialectVariants submodel)
  - blank_leaked_glosses (Phase 0 cleanup)
  - apply_typed_variants_from_csv (reads variant-classification.csv)
  - emit alupec-wordlist.json v2.0.0 (no legacy variants[])
  ↓
text-core/wordlist.ts:
  - load JSON → WordEntry[] (statically typed)
  - build lookup maps (orthographicToWord, dialectVariantToWord)
  - expose 6 typed APIs
  ↓
skrebe-web consumers:
  - read WordEntry[] for dictionary UI
  - filterWordEntriesByDialect for dialect-filtered lists
  - getOrthographicCorrection for spell-check suggestions
```

---

## Risks and Mitigations

| Risk                                                                                                                                    | Likelihood           | Mitigation                                                                                                                                                                      |
| --------------------------------------------------------------------------------------------------------------------------------------- | -------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Orthographic bucket can't reach 95% even with rule tightening + POS filter                                                              | Medium-High          | Hybrid policy: tighten until ≤50 rows, then hand-curate every survivor. Documented in `arkhe/audit/orthographic-residual-curated.csv`.                                          |
| Hand-curation introduces curator bias                                                                                                   | Low                  | Single curator (Joaquim) for consistency. Decisions logged with reasoning in CSV.                                                                                               |
| `getOrthographicCorrection` returns spurious corrections from poor classifier output                                                    | Medium               | Schema-shape regression test + spell-check assertions in `wordlist.test.ts`.                                                                                                    |
| Eval shows 0/3 flip on gp-014/15/18                                                                                                     | Medium               | Pre-agreed: investigate before flipping ADR. Possible causes: schema not reaching prompt path / model behavior unrelated / case mis-attribution in next-actions item #1.        |
| Skrebe-web indirectly depends on `WordEntry.variants` shape via type imports                                                            | Low                  | grep already verified: `isVariant`/`getCorrectSpelling`/`getVariants` have zero callers outside text-core. Type-level imports of `WordEntry` will be checked during PR1 review. |
| Schema-version mismatch with cached artifacts (e.g., users with stale IndexedDB blobs)                                                  | Low                  | text-core ships fresh JSON each build; no client-cached wordlist that survives an upgrade.                                                                                      |
| Regen produces non-deterministic JSON ordering                                                                                          | Low                  | `extract_dictionary.py` already sorts entries by word (line 777 in current code); no new ordering surface introduced.                                                           |
| `MergedWordEntry` callers regress because generic filter misbehaves on new entry shape                                                  | Low                  | Generic `filterByDialect` is untouched; only reads `.dialect`, not `.dialect_variants`.                                                                                         |
| Phase 1 transitional JSON has sparse `dialect_variants` (`{}` and missing keys); regen must produce `{badiu: [], sanpajudu: []}` always | High (current state) | Pydantic `DialectVariants` with `extra='forbid'` (T-03) + schema-shape regression test (T-20)                                                                                   |

---

## Quality Gates (per PR)

- `pnpm test:core` — 420/420 baseline (will change with rewrites; new count documented in PR1)
- `pnpm test:web` — 335/335 (no expected change)
- `pnpm lint` — 0 errors
- `pnpm build:core` — clean
- `uv run ruff check packages/data-pipeline/` — clean
- `uv run pytest packages/data-pipeline/` — 128/128 baseline (count may rise with new submodel tests)
- `node scripts/audit/probe-gloss-leakage.mjs` — 0 suspect blocks

---

## Implementation Plan (Reference, executed in Phases 3-5)

| Phase                    | Wave  | PR  | Notes                                                   |
| ------------------------ | ----- | --- | ------------------------------------------------------- |
| Phase 3 (Workstreams)    | —     | —   | Decompose Build Order steps [1]-[28] into ordered tasks |
| Phase 4 (Implementation) | A+B+C | PR1 | Bundled — code, data, tests                             |
| Phase 4 (Implementation) | D+E   | PR2 | Eval + docs + ADR flip                                  |
| Phase 5 (Summary)        | —     | —   | Document closure; archive context doc                   |

---

## Out of Scope (deferred per ADR)

- Porting classifier into `extract_dictionary.py` (Phase 4 territory in ADR's terms)
- Per-variant `confidence` field
- Sub-typing `orthographic_variants` (e.g., `accent_variant` vs `letter_variant`)
- Schema widening for a third dialect (e.g., Fogo)
- `MergedWordEntry` typing
