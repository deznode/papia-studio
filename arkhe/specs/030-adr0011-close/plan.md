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

### Build Order (within PR2)

```
[21] pnpm -C packages/skrebe-web eval
        → arkhe/eval/<new-output>.json
        → compare to gemini-2.5-flash-baseline.json
[22] If 0/3 of gp-014/gp-015/gp-018 flip: investigate, document root cause
[23] Rewrite docs/skrebe/quality-sprint-plan.md Phase 3 section
[24] Flip ADR-0011 Status: Proposed → Accepted
[25] Add ADR-0011 implementation-outcome addendum
[26] Update arkhe/roadmap/next-actions.md
[27] Update docs/PROJECT-STATUS.md
[28] Run all gates one final time
```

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

| Risk | Likelihood | Mitigation |
|---|---|---|
| Orthographic bucket can't reach 95% even with rule tightening + POS filter | Medium-High | Hybrid policy: tighten until ≤50 rows, then hand-curate every survivor. Documented in `arkhe/audit/orthographic-residual-curated.csv`. |
| Hand-curation introduces curator bias | Low | Single curator (Joaquim) for consistency. Decisions logged with reasoning in CSV. |
| `getOrthographicCorrection` returns spurious corrections from poor classifier output | Medium | Schema-shape regression test + spell-check assertions in `wordlist.test.ts`. |
| Eval shows 0/3 flip on gp-014/15/18 | Medium | Pre-agreed: investigate before flipping ADR. Possible causes: schema not reaching prompt path / model behavior unrelated / case mis-attribution in next-actions item #1. |
| Skrebe-web indirectly depends on `WordEntry.variants` shape via type imports | Low | grep already verified: `isVariant`/`getCorrectSpelling`/`getVariants` have zero callers outside text-core. Type-level imports of `WordEntry` will be checked during PR1 review. |
| Schema-version mismatch with cached artifacts (e.g., users with stale IndexedDB blobs) | Low | text-core ships fresh JSON each build; no client-cached wordlist that survives an upgrade. |
| Regen produces non-deterministic JSON ordering | Low | `extract_dictionary.py` already sorts entries by word (line 777 in current code); no new ordering surface introduced. |
| `MergedWordEntry` callers regress because generic filter misbehaves on new entry shape | Low | Generic `filterByDialect` is untouched; only reads `.dialect`, not `.dialect_variants`. |
| Phase 1 transitional JSON has sparse `dialect_variants` (`{}` and missing keys); regen must produce `{badiu: [], sanpajudu: []}` always | High (current state) | Pydantic `DialectVariants` with `extra='forbid'` (T-03) + schema-shape regression test (T-20) |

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

| Phase | Wave | PR | Notes |
|---|---|---|---|
| Phase 3 (Workstreams) | — | — | Decompose Build Order steps [1]-[28] into ordered tasks |
| Phase 4 (Implementation) | A+B+C | PR1 | Bundled — code, data, tests |
| Phase 4 (Implementation) | D+E | PR2 | Eval + docs + ADR flip |
| Phase 5 (Summary) | — | — | Document closure; archive context doc |

---

## Out of Scope (deferred per ADR)

- Porting classifier into `extract_dictionary.py` (Phase 4 territory in ADR's terms)
- Per-variant `confidence` field
- Sub-typing `orthographic_variants` (e.g., `accent_variant` vs `letter_variant`)
- Schema widening for a third dialect (e.g., Fogo)
- `MergedWordEntry` typing
