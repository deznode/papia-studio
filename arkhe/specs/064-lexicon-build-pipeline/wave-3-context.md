# Wave 3 Context — Lexicon Build Pipeline

**Spec:** 064-lexicon-build-pipeline
**Wave:** 3 of 5
**Generated:** 2026-08-03
**Session:** completed

---

## Feature Summary

Make `alupec-wordlist.json` a strictly generated build output whose inputs are ordered, checked-in
sources with declared authority and provenance, and prove it in CI. ADR-0032 Spec 1; closes
#173/#174.

**Spec path:** `arkhe/specs/064-lexicon-build-pipeline/`

---

## Completed Wave 3 Summary

### Tasks Completed

| Task | Title                                            | Effort | Status    |
| ---- | ------------------------------------------------ | ------ | --------- |
| T-01 | Establish the `SUPPLEMENTAL_WORDS` collision set | S      | COMPLETED |
| T-06 | `SOURCES` / `MergePolicy`; migrate supplemental  | L      | COMPLETED |
| T-07 | Additions → `CURATOR_OVERRIDE` (`exclude_unset`) | M      | COMPLETED |

### The headline result

**The collision set is 18 / 18.** Eighteen of the 36 supplemental records collide with an extraction
headword and are discarded; eighteen have no rival and are appended. Zero collisions are won by the
supplemental record. Phase 2's `~18` estimate was numerically right — and the reasoning behind it was
wrong, which is why T-01 existed.

`FILL_GAPS` migration is **byte-identical** to `baseline.json`. `CURATOR_OVERRIDE` changes **exactly
one entry**, `kaza` — but **two of its fields**, not the one the task predicted. See the flag below.

### Test Status

- **Tests added:** 39 (207 total, up from 168)
- **Tests passing:** 207/207 · runtime 0.27s
- **Gates:** `ruff check` clean · `ruff format --check` clean · `mypy src` clean
- **Two tests verified to fail when their fix is reverted** (see Confessions)

### Files

```
M  arkhe/audit/wordlist-additions.json                 (stale SUPPLEMENTAL_WORDS reference)
M  packages/data-pipeline/README.md                    (+ ordered-sources table)
M  packages/data-pipeline/src/extract_dictionary.py    (+549 / −180)
M  packages/data-pipeline/tests/test_extract_dictionary.py
A  packages/data-pipeline/data/supplemental-words.json (36 records, 4.9 KB)
A  arkhe/specs/064-lexicon-build-pipeline/collision-set.md
```

`packages/text-core/src/alupec/alupec-wordlist.json` is **deliberately untouched.** Regenerating it
now would delete `i`/`ku`/`y` — that is #173, and T-10 owns it.

---

## ✅ Resolved at checkpoint: `kaza` moves two fields, not one

> **Decision (2026-08-03, operator-approved): accept both fields.** T-07's acceptance criterion in
> `tasks.md` was amended to match. The analysis that led there is kept below.

T-07's exit criterion reads _"Exactly one entry changes versus `baseline.json`: `kaza` gains
`alupec_verified: true`. Any other diff is a bug, not an improvement."_

One entry changes. Two of its fields do:

```diff
  "word": "kaza",
- "alupec_verified": false,      →  true
- "dialect": "badiu",            →  "common"
```

`arkhe/audit/wordlist-additions.json` declares **both** for `kaza`: `"alupec_verified": true` and
`"dialect": "common"`. FR-002's first acceptance criterion lists `dialect` among the scalars an
explicit curator value must set. So the second field landing is not a bug in the merge — it is the
merge doing exactly what FR-002 specifies, on a field the criterion's author did not check the
source file for.

Suppressing it would mean special-casing `dialect` against the spec. **Recommendation: accept it.**
Corroborating evidence: all six additions records declare `"dialect": "common"`, and the other five
already ship as `common` because they took the append path — `kaza` was the only one whose value was
being dropped. The change makes `kaza` consistent with its five siblings rather than exceptional.

Everything else is clean: `stats` block identical, headword set identical, entry count 3,193
unchanged, and no third field moved anywhere in the corpus.

---

## Findings

### 1. `kaza` does not collide with extraction — and that is the actual mechanism of #174

`kaza` is in the **append** half of the collision set. There is no `kaza` anywhere in the extraction
corpus; the headword exists only because the supplemental source puts it there.

So #174 is one step subtler than "two sources disagree":

1. supplemental (stage 4) **appends** `kaza`;
2. additions (stage 8) finds it already present and takes the **extension** path;
3. that path unions lists and leaves scalars alone — so `alupec_verified: true` is dropped.

Had `kaza` been absent at stage 8, the additions file would have taken the _append_ path and the flag
would have landed. **The bug was never that supplemental outranks the curator — it is that being
present at all silently demoted a curator override to a variant union.** Which source did the
inserting decided the curator's authority. That is precisely the failure a declared rank removes.

### 2. `WordEntry` cannot express a partial curator record — found by writing the test

FR-002 requires that an addition omitting `confidence` leave an existing `0.9` alone. Writing that
test surfaced that it could not be expressed: `WordEntry.english` is **required**, so
`{"word": "kaza", "alupec_verified": true}` fails validation outright. The old code sidestepped this
by bypassing Pydantic on the extension path — which is also why `_coerce_addition_str_list` had to
exist, hand-rolling the shape check Pydantic would have done.

Resolved with a distinct `CuratorRecord` model: every field optional but `word`, still Pydantic-
validated, still carrying `model_fields_set`. `_coerce_addition_str_list` is deleted — Pydantic
rejects `"orthographic_variants": "kaza"` natively, and the four existing tests guarding that footgun
now pass against Pydantic's own error.

**This is the pre-condition FR-002's `exclude_unset` contract silently depended on and nobody
noticed, because all six records in the real file happen to declare every field.**

### 3. `model_fields_set` vs. a default-value comparison is a real fork, and only one test separates them

Two plausible implementations of "explicitly-provided fields win":

- `if field in record.model_fields_set` — correct
- `if value != WordEntry.model_fields[field].default` — plausible, wrong

They agree on every case except one: a curator explicitly writing a value that **is** the schema
default. `"confidence": 0.8` against an existing `0.9` must land — the curator wrote it — but the
default comparison reads it as "not mentioned" and refuses.

`test_explicitly_setting_a_field_to_its_default_still_applies` is the only test in the suite that
distinguishes them, and it was **verified to fail** under the wrong implementation. Without it, the
plausible-but-wrong version passes 206 of 207 tests.

### 4. `variants` needs _opposite_ answers under the two policies

`FILL_GAPS` unions `variants` (currently vacuous — no supplemental record declares any) because it
runs before `deduplicate_entries` / `blank_leaked_glosses`, which read it. `CURATOR_OVERRIDE`
deliberately does **not**, because by stage 8 every consumer of `variants` has already run and the
field is excluded from published output — honouring it would be an empty promise.

The asymmetry is stage position, not inconsistency. Documented in both docstrings and pinned by
`test_legacy_variants_field_is_not_unioned`, so a future "fix" for the inconsistency has to argue
with a test.

### 5. Five colliding headwords resolve to a `[GLOSS LEAKAGE]` record while a good gloss sits unused

`abandona`, `induvidu`, `lobu`, `parida`, `pintxa` all lose their collision to an extraction record
that is later tagged `[GLOSS LEAKAGE]` with `confidence: 0.0` — while a hand-written gloss for the
same headword sits inert in the supplemental source. `lobu` ships as "Gecko"; the supplemental record
says "Godchild", which is correct.

Real data-quality finding, **deliberately not fixed here**: promoting them is a curation decision for
`wordlist-additions.json` (which outranks extraction), not a merge-policy change, and doing it in this
spec would smuggle a corpus change into a build-process refactor. Recorded in `collision-set.md`
§Findings-2 as a follow-up worth filing.

---

## Confessions — Wave 3

### T-01: Collision set

- **Shortcuts**: None.
- **Assumptions**: That intersecting _after_ `clean_entries` + `verify_entries` is the right
  comparison point. Justified — that is the state the list is in when the merge runs — and
  corroborated by cross-checking all 36 verdicts against `baseline.json`, which accounted for
  13 verbatim winners + 5 gloss-leakage-tagged winners = 18, with zero unexplained rows.
- **Uncertainties**: The five gloss-leakage cases were initially read as verdict mismatches. They are
  not — `blank_leaked_glosses` runs after dedup and rewrites the winner. I only established that by
  checking `baseline[word].english == "[GLOSS LEAKAGE] " + winner.english` exactly, rather than
  eyeballing. My first eyeball count of that group was 6; it is 5.
- **Deviations**: The doc's reproduction snippet was written before the API existed and referenced a
  `SOURCES.load()` that I then chose not to build. Corrected, and the corrected command was **run
  verbatim** to confirm it prints `collide=18 append=18`.

### T-06: `SOURCES` / `MergePolicy` / supplemental migration

- **Shortcuts**: None. `supplemental-words.json` was **generated from the Python constant** rather
  than hand-transcribed, so the 36 records are exact by construction.
- **Assumptions**: That implementing `FILL_GAPS` as explicit keep-first semantics is equivalent to
  the old `extend` + downstream-dedup, rather than merely similar. Argued case-by-case (colliding →
  variants merge into the same first-occurrence object; non-colliding → appended in the same order;
  intra-extraction dedup untouched) and then **confirmed empirically by a byte-identical build**.
- **Uncertainties**: `Source.load()` was dropped once `CuratorRecord` made BASE and curator sources
  return different shapes. Callers now pick `load_artifact` or `load_curator_source` explicitly.
  That is honest but means `Source` is pure declaration with no behaviour — if T-09's parity test
  wants to enumerate-and-load, it will need a small dispatcher.
- **Deviations**: **A missing `supplemental-words.json` is now an error, not a silent no-op** —
  unlike `wordlist-additions.json`, which keeps its documented no-op. Justification: this source
  contributes 18 headwords that exist nowhere else, so degrading quietly would drop them from the
  shipped wordlist and, post-T-11, fail CI with a diff pointing at the output instead of the missing
  input. This is a new failure mode; it fires only when someone deletes a committed build input.

### T-07: `CURATOR_OVERRIDE`

- **Shortcuts**: None.
- **Assumptions**: That `dialect: badiu → common` on `kaza` is intended rather than collateral. This
  is the one judgment call in the wave and it is **flagged above for review**, not settled here.
- **Uncertainties**: `by_word` keeps the **last** record per headword, preserved deliberately from
  the pre-064 code. `test_homograph_targets_the_last_record` pins it — but note this differs from
  `FILL_GAPS`, which targets the **first** to match `deduplicate_entries`. Both are correct against
  the behaviour they replace; the divergence is now load-bearing and matters directly to T-10, which
  has to land a `ku` conjunction record against a corpus that already holds a `ku` noun.
- **Deviations**: Curator-source validation errors are now re-raised with file path and array index
  attached, replacing the old `missing valid \`word\``message. Pydantic names the model and field
but not the document, which is little help to someone holding a hand-edited JSON file. One existing
test's`match=` was updated; the behaviour (raise, don't corrupt) is unchanged, and the raise now
  happens at load time, before any entry is touched.

---

## Wave Review Result

**Stage 1 (Spec Compliance)**: PASS — T-01, T-06 and T-07 criteria met, with the T-07 field-count
criterion flagged rather than silently reinterpreted. FR-002's `exclude_unset` contract is now
actually expressible, which it was not before `CuratorRecord`.
**Stage 2 (Code Quality)**: PASS — gates clean; the two failure modes that would produce a
plausible-but-wrong merge each have a test verified to fail when its fix is reverted.
**Verdict**: APPROVED WITH NOTES
**Notes**: `kaza`'s `dialect` change was **accepted** at the checkpoint; the criterion was amended
rather than the code. T-06's zero-diff
criterion is a point-in-time verification — it cannot be re-checked from the final tree because T-07
intentionally moves one entry on top of it.
**Fix cycles**: 1 (`CuratorRecord` introduced after `WordEntry`'s required `english` made the
FR-002 contract unexpressible)

---

## Next Wave: Wave 4

### Tasks

| Task | Title                                  | Effort | Dependencies Met? |
| ---- | -------------------------------------- | ------ | ----------------- |
| T-08 | Merge-policy test suite                | M      | Yes               |
| T-09 | Curator source-order doc + parity test | S      | Yes               |

### Prerequisites and head start

- **T-08 is substantially pre-satisfied.** Wave 3 shipped 39 tests including five of T-08's six named
  cases: omitted-field, `kaza` regression, idempotency, `FILL_GAPS` collision + variant merge, and
  the homograph documentation test. **The one genuinely outstanding case is the round-trip**:
  `variants` surviving artifact write/read _and_ `blank_leaked_glosses` still tagging what it tags
  today. Wave 1 covered the round-trip alone; the leakage-tagging half is not yet asserted end to end.
- **T-09** should link `docs/skrebe/20-architecture/lexicon-sources.md` from ADR-0032 and parity-test
  the table against `SOURCES`. A compact version of that table already exists in
  `packages/data-pipeline/README.md` §"The ordered sources" — **it is hand-maintained and will need
  the same parity test, or it becomes a second copy to drift.**
- The homograph limitation is worth stating loudly in the doc: `CURATOR_OVERRIDE` targets the **last**
  record, `FILL_GAPS` the **first**. T-10 depends on knowing which.

---

## Git State

- **Branch:** `main`
- **Last commit:** `6f2b09d` (Wave 3 is uncommitted working tree)
- **Baseline:** `arkhe/specs/064-lexicon-build-pipeline/baseline.json` — still the reference. After
  T-07 the build differs from it by exactly `kaza`; every later comparison must account for that.

---

## Resume Instructions

```bash
/core:develop @arkhe/specs/064-lexicon-build-pipeline/
```

---

## Session Metadata

- **Waves completed:** 3 of 5
- **Total tasks completed:** 7 of 12
- **Remaining waves:** 4–5
