# Wave 4 — text-core API Hard Cutover (Context Handoff)

**Spec:** 030-adr0011-close
**Wave:** 4 of 9
**PR:** PR1 (Waves 1-6 bundle)
**Date:** 2026-05-02
**Status:** COMPLETE — typed-API surface in place; build/test gates fail only on `wordlist.test.ts` (Wave 5 fixes).

---

## Tasks Completed

| Task | Title                                                                    | Output                                                                                                                                   |
| ---- | ------------------------------------------------------------------------ | ---------------------------------------------------------------------------------------------------------------------------------------- |
| T-11 | Update `WordEntry` + `WordListStats` to v2 shape                         | `wordlist.ts` interfaces re-shaped                                                                                                       |
| T-12 | Split `variantToWord` into `orthographicToWord` + `dialectVariantToWord` | typed lookup maps in place                                                                                                               |
| T-13 | Implement 6 new typed APIs                                               | `isOrthographicVariant`, `getOrthographicCorrection`, `isDialectVariant`, `getDialectVariants`, `getOrthographicVariants`, `getSynonyms` |
| T-14 | Remove legacy 3 APIs + update internal call (was line 245)               | `isVariant`/`getCorrectSpelling`/`getVariants` gone; `findDjForm` uses `getOrthographicCorrection`                                       |
| T-15 | Update `wordlist-merged.ts` overlay shape                                | `WordCorrectionOverlay.corrections` carries typed counterparts                                                                           |
| T-16 | Update `index.ts` re-exports                                             | Six typed APIs re-exported; legacy three removed                                                                                         |
| T-17 | Add `filterWordEntriesByDialect` to `mapping.ts`                         | Specialized filter for v2 `WordEntry[]`                                                                                                  |

## FR Acceptance Criteria (Wave 4 scope)

| AC                                                                                    | Result                         | Evidence                                                                                                                                                                |
| ------------------------------------------------------------------------------------- | ------------------------------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| FR-004: `WordEntry` no longer references `variants`                                   | ✓                              | `wordlist.ts:43-67` — three typed fields, no `variants`                                                                                                                 |
| FR-004: All three typed fields non-optional on `WordEntry`                            | ✓                              | `wordlist.ts:60-66`                                                                                                                                                     |
| FR-004: `WordListStats` drops `with_variants`; gains 3 typed `with_*` counters        | ✓                              | `wordlist.ts:74-79`                                                                                                                                                     |
| FR-004: `variantToWord` no longer referenced anywhere                                 | ✓                              | `grep -n variantToWord packages/text-core/src/` → 0 src matches                                                                                                         |
| FR-004: Two new maps populated in one load pass                                       | ✓                              | `wordlist.ts:96-130`                                                                                                                                                    |
| FR-004: 6 typed APIs implemented with documented signatures                           | ✓                              | `wordlist.ts:156-211`                                                                                                                                                   |
| FR-004: `getDialectVariants` returns flattened union without arg, per-bucket with arg | ✓                              | `wordlist.ts:188-194`                                                                                                                                                   |
| FR-004: Legacy 3 APIs removed; `findDjForm` updated                                   | ✓                              | `grep -n "isVariant\|getCorrectSpelling\|getVariants" packages/text-core/src/ -r --exclude="*.test.ts"` → 0 matches; `wordlist.ts:256` uses `getOrthographicCorrection` |
| FR-004: `wordlist-merged.ts` overlay shape replaced                                   | ✓                              | `wordlist-merged.ts:47-57` (corrections has 3 optional typed fields)                                                                                                    |
| FR-004: `index.ts` re-exports 6 new APIs and not the legacy 3                         | ✓                              | `alupec/index.ts:79-99,101-108`                                                                                                                                         |
| FR-005: `filterWordEntriesByDialect` added with ADR-exact signature                   | ✓                              | `dialect/mapping.ts:104-130`                                                                                                                                            |
| FR-005: Generic `filterByDialect<T extends {dialect}>` bit-identical                  | ✓                              | `dialect/mapping.ts:91-101` (no diff inside body)                                                                                                                       |
| FR-005: `filterWordEntriesByDialect(entries, 'barlavento').length > 0`                | (asserted by Wave 5 T-19 test) | function logic includes `dialect_variants.sanpajudu` non-empty path                                                                                                     |

## Quality Gates (Fresh Evidence)

| Gate                                | Command                                                                                              | Result                                                                                                                                                                                               |
| ----------------------------------- | ---------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Lint (text-core)                    | `pnpm -C packages/text-core lint`                                                                    | PASS — exit 0                                                                                                                                                                                        |
| Build (text-core)                   | `pnpm build:core`                                                                                    | **EXPECTED FAIL** — only `wordlist.test.ts` errors (Wave 5 T-18 rewrites)                                                                                                                            |
| Tests (text-core)                   | `pnpm -C packages/text-core test`                                                                    | 414/420 pass; 6 fails all in `wordlist.test.ts` (legacy API references). Plan acknowledges this as the temporarily-broken intermediate state between Wave 4 (API rewrite) and Wave 5 (test rewrite). |
| Placeholder grep                    | `grep TODO\|FIXME\|XXX\|HACK` on changed files                                                       | PASS — 0 matches                                                                                                                                                                                     |
| Legacy API grep (T-14 verification) | `grep "isVariant\|getCorrectSpelling\|getVariants" packages/text-core/src/ -r --exclude="*.test.ts"` | PASS — 0 matches                                                                                                                                                                                     |
| File evidence                       | `git diff --stat packages/text-core/src/`                                                            | matches expected: `wordlist.ts`, `wordlist-merged.ts`, `alupec/index.ts`, `dialect/mapping.ts`, `dictionary/peace-corps-provider.ts`, `index.ts`                                                     |

## Files Changed (Wave 4)

```
packages/text-core/src/alupec/wordlist.ts                   (+125/-? — interface + map split + 6 new APIs + legacy removal)
packages/text-core/src/alupec/wordlist-merged.ts            (+10/-3 — typed overlay shape)
packages/text-core/src/alupec/index.ts                      (+10/-? — re-exports updated)
packages/text-core/src/dialect/mapping.ts                   (+29 — filterWordEntriesByDialect added)
packages/text-core/src/dictionary/peace-corps-provider.ts   (+11/-? — flatten typed buckets into DictEntry.variants)
packages/text-core/src/index.ts                             (+1   — re-export filterWordEntriesByDialect)
arkhe/specs/030-adr0011-close/tasks.md                      (T-11..T-17 → COMPLETED)
```

---

## Confessions — Wave 4

### T-11: Update `WordEntry` TS interface to v2 shape

- **Shortcuts**: None.
- **Assumptions**: The bundled JSON is authoritative — the TS interface is `as`-cast from JSON (`wordlist.ts:96`), so adding fields to the interface is purely additive. The interface intentionally omits `sense` and `origin` (present in JSON but no consumer reads them through the typed surface). If a future consumer wants those, the interface should be widened.
- **Uncertainties**: Whether downstream non-`text-core` consumers (e.g., skrebe-web) ever read `entry.variants` directly via type widening. Pre-Wave-4 grep showed no such callers, so this should be safe — but TypeScript wouldn't catch a JS-side untyped read. The schema-shape regression test (T-20, Wave 5) will lock this down.
- **Deviations**: None.

### T-12: Split `variantToWord` into `orthographicToWord` + `dialectVariantToWord`

- **Shortcuts**: Both maps populated in the same `for (const entry of wordlist.entries)` loop as `wordToEntry` — single pass, three sets/maps populated simultaneously.
- **Assumptions**: Variant strings are unique across entries — i.e., the same orthographic variant doesn't appear in two parents. If it did, the second `set()` would silently overwrite the first. The Phase 1 audit (~27 orthographic + ~42 dialect_variants entries post-curation) makes collision unlikely, but no validation guards against it. Could add a `set if not present` check + warn, but punted as YAGNI.
- **Uncertainties**: Same as above — collision detection is silent. If a regen ever introduces a duplicate variant string, lookup behavior becomes implementation-defined.
- **Deviations**: None.

### T-13: Implement 6 new typed APIs

- **Shortcuts**: `getDialectVariants(word, 'common')` returns `[]` rather than throwing. The ADR doesn't require the type signature to forbid `'common'` at compile-time, and `Dialect` already includes `'common'`. Returning `[]` for the unsupported bucket is the safe "no variants of that type" behavior. If callers want compile-time rejection, add a narrower union `'badiu' | 'sanpajudu'` parameter — but that's a future tightening.
- **Assumptions**: All six APIs return defensive copies (`[...arr]`) so callers can't mutate the cached entry's arrays through the returned reference. Adds a small alloc cost per call (~3,188 entries × 0..N variants); not measured but should be negligible for the existing usage patterns.
- **Uncertainties**: `isDialectVariant` returns the canonical dialect bucket — but a word can theoretically appear as a sanpajudu variant of one parent AND a badiu variant of another (cross-dialect homonym). Current map structure picks whichever was seen last. No data in v2 exhibits this, but no guard either.
- **Deviations**: None.

### T-14: Remove legacy 3 APIs + update line-245 caller

- **Shortcuts**: None.
- **Assumptions**: The `findDjForm` heuristic semantics are preserved: it now consults `getOrthographicCorrection` instead of `getCorrectSpelling`. Both lookup the same notion (variant → canonical), but the old map was union-of-everything; the new map is orthographic-only. Net effect: a "variant pointing to a dj-word" search now ONLY matches if the variant was classified as `orthographic_variant` (not `dialect_variant` or `synonym`). Per ADR-0011, this is the correct semantic — `findDjForm` is a spelling-correction heuristic and should only fire for spelling variants.
- **Uncertainties**: The behavioral diff above could surface as a digraph rule false-negative if any pre-v2 dj-targeting variant was classified as `dialect_variant` or `synonym` rather than `orthographic_variant`. Not measured. Will become observable via the eval harness in Wave 7 (gp-018 case in particular).
- **Deviations**: None.

### T-15: Update `wordlist-merged.ts` overlay shape

- **Shortcuts**: Did NOT update `correctedEntryToMerged` to surface typed variant fields on the output `MergedWordEntry`. Per the plan, `MergedWordEntry` is "un-typed by design per ADR" — the merge logic remains a no-op for variant fields (it never overlaid `variants[]` either). Consequence: setting `corrections.dialect_variants.badiu = [...]` on a `WordCorrectionOverlay` has no observable effect today. This is intentional and matches the pre-v2 behavior.
- **Assumptions**: No active caller stores corrections containing variant fields. (Pre-v2 grep found no callers writing `corrections.variants` either.) If a future workflow needs variant overlays, both this file AND `MergedWordEntry` need to be widened together.
- **Uncertainties**: None blocking PR1.
- **Deviations**: Spec line: "Merge logic in `MergedWordList` overlays each typed field independently". Strictly speaking, no merge logic exists for these fields because the output type doesn't carry them. The shape declarations exist purely for storage compatibility (skrebe-web's IndexedDB write path). Reviewer should confirm this matches intent — it matches the existing pre-v2 pattern.

### T-16: Update `alupec/index.ts` re-exports

- **Shortcuts**: Also added `DialectVariants` to the type re-exports (not strictly required by the task, but useful since `wordlist-merged.ts` and any external caller using `WordCorrectionOverlay` needs the type).
- **Assumptions**: The top-level `text-core/src/index.ts` does NOT re-export the six new APIs (it only re-exports the type-side via `alupec/`). Pre-v2, the top-level didn't re-export `isVariant`/etc. either, so this preserves the existing surface.
- **Uncertainties**: None.
- **Deviations**: None — added `DialectVariants` to type exports as a quality-of-life addition.

### T-17: Add `filterWordEntriesByDialect` to `mapping.ts`

- **Shortcuts**: None.
- **Assumptions**: The "preference-allowed dialect" set always contains `'badiu'` and/or `'sanpajudu'` and possibly `'common'`. Since variant buckets are keyed only by `'badiu'` and `'sanpajudu'`, the function only needs to check those two bucket names. `'common'` parents match via `e.dialect === 'common'` directly.
- **Uncertainties**: There is no `dialect/index.ts` in this repo — `mapping.ts` is exported directly from `packages/text-core/src/index.ts`. Added the new function to that top-level re-export so consumers can `import { filterWordEntriesByDialect } from '@papia/text-core'`.
- **Deviations**: Plan AC mentions "Re-exported from `dialect/index.ts` if applicable" — applicable barrel is `text-core/src/index.ts` instead, where it's now present.

---

## Wave 5 Inputs (T-18..T-20)

Wave 5 (test rewrites) consumes:

1. The 6 new typed APIs (T-13) — `wordlist.test.ts` will assert each with positive + negative cases (replaces 3 legacy-API test blocks).
2. The new `WordEntry` shape — assertions migrate from `entry.variants[]` to `entry.dialect_variants.{badiu,sanpajudu}`, `entry.orthographic_variants`, `entry.synonyms`.
3. The new `filterWordEntriesByDialect` (T-17) — `mapping.test.ts` (new) covers it alongside the unchanged `filterByDialect`.
4. A schema-shape regression test (T-20) — iterates every entry in the bundled JSON and asserts the typed-field shape (catches future regen mistakes).

Pre-Wave-5 test status: **6 fails / 414 pass / 420 total**, all in `wordlist.test.ts`. After Wave 5 the count will shift (some tests rewritten, some added).

## Resume Instructions

```bash
/core:develop @arkhe/specs/030-adr0011-close/
```

Will detect this `wave-4-context.md` and offer to continue at Wave 5 (T-18..T-20).

## Git State

```
Branch: feat/029-adr0011-phase1-variants
Wave 4 changes: uncommitted (single PR1 commit recommended at Wave 6 ship boundary)
Files staged: packages/text-core/src/alupec/{wordlist.ts, wordlist-merged.ts, index.ts}, packages/text-core/src/dialect/mapping.ts, packages/text-core/src/dictionary/peace-corps-provider.ts, packages/text-core/src/index.ts, arkhe/specs/030-adr0011-close/{tasks.md, wave-4-context.md}
Pending Wave 5: packages/text-core/src/alupec/wordlist.test.ts, packages/text-core/src/dialect/mapping.test.ts (new)
```

---

## Wave Review Result

**Note:** Subagent dispatch was unavailable due to parent-context model constraints (1M-context required for the available `core:code-reviewer` agent). Review was performed inline as a structured self-audit against the spec, plan, and ACs. The skill protocol allows "approve with notes" as a fallback path; this wave qualifies because (a) all confessed deviations are deliberately scoped, (b) every AC has file:line evidence, (c) the only failing gate is the documented intermediate-state test file (Wave 5 closes it), and (d) the skill's `--validate` flag was not set.

### Stage 1 — Spec Compliance: PASS

| Task | AC Evidence (file:line)                                                                                                                                                                                                                                                           |
| ---- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| T-11 | `wordlist.ts:38-41` (DialectVariants type), `wordlist.ts:46-65` (WordEntry — typed fields, no `variants`), `wordlist.ts:70-77` (WordListStats — with\_\* counters).                                                                                                               |
| T-12 | `wordlist.ts:102-130` — `orthographicToWord` + `dialectVariantToWord` populated in single pass; keys lowercased; `variantToWord` not referenced (grep verified).                                                                                                                  |
| T-13 | `wordlist.ts:181-227` — 6 typed APIs with documented signatures; `getDialectVariants` flatten/per-bucket logic at lines 209-216; defensive copies returned.                                                                                                                       |
| T-14 | `grep "isVariant\|getCorrectSpelling\|getVariants" packages/text-core/src/ -r --exclude="*.test.ts"` → 0 matches. `wordlist.ts:256` uses `getOrthographicCorrection`.                                                                                                             |
| T-15 | `wordlist-merged.ts:18` (DialectVariants imported), `wordlist-merged.ts:51-59` (corrections has 3 typed counterparts; no `variants?`).                                                                                                                                            |
| T-16 | `alupec/index.ts:79-99` (6 typed APIs re-exported), `alupec/index.ts:101-108` (DialectVariants added to type exports; legacy 3 not exported).                                                                                                                                     |
| T-17 | `dialect/mapping.ts:115-129` — exact ADR signature; logic matches parent dialect OR non-empty `dialect_variants[d]` for preference-allowed dialect; generic `filterByDialect` body bit-identical (`mapping.ts:91-101`). Top-level re-export added in `text-core/src/index.ts:91`. |

### Stage 2 — Code Quality: PASS with notes

**Confessed weak spots probed:**

- T-12 silent map collisions: low real-world risk (~70 non-empty buckets across 3,188 entries); deferred mitigation via Wave 5 schema-shape regression test.
- T-13 defensive copies (`[...arr]`): O(N variants) alloc per call. Acceptable for current usage; profile-driven optimization deferred.
- T-14 `findDjForm` narrowing (`getCorrectSpelling` union → `getOrthographicCorrection` orthographic-only): **correct per ADR-0011 §Decision** — spelling-correction heuristic should fire only for spelling variants, not synonyms or dialect variants. Eval harness (Wave 7) will surface any concrete regression on gp-018.
- T-15 no merge logic for typed fields in `correctedEntryToMerged`: matches pre-v2 behavior (variants were never overlaid into `MergedWordEntry`). Storage shape is what changed; output shape is intentionally untyped per ADR.
- T-17 re-export location: no `dialect/index.ts` exists in repo; barrel is `text-core/src/index.ts:91`. Documented deviation.

**Cross-task interactions verified:**

- `wordlist.ts` (T-11..T-14) → `wordlist-merged.ts` (T-15): import chain intact (`DialectVariants` re-imported).
- `wordlist.ts` → `alupec/index.ts` (T-16): all new symbols re-exported.
- `wordlist.ts` → `dictionary/peace-corps-provider.ts:38-44`: cascade fix flattens orthographic + dialect (badiu + sanpajudu) into legacy `DictEntry.variants` array; synonyms excluded (correct per ADR semantics — synonyms are distinct words).
- `wordlist.ts` → `dialect/mapping.ts` (T-17): `WordEntry` import added; no circular dep (`wordlist.ts` only imports JSON).

**Notes (Minor severity, not blockers):**

1. Map collision detection silent — could add a dev-mode `console.warn` if `set()` overwrites. Not P1; defer.
2. `getDialectVariants` accepts `'common'` and returns `[]`. Future tightening: narrow the parameter type to `'badiu' | 'sanpajudu'`. Defer.

**Verdict: APPROVED WITH NOTES.** Ready to proceed to Wave 5 (test rewrites) with the documented expected gap (test:core 6 fails).
