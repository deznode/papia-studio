# Wave 4 Context — Lexicon Build Pipeline

**Spec:** 064-lexicon-build-pipeline
**Wave:** 4 of 5
**Generated:** 2026-08-03
**Session:** completed

---

## Feature Summary

Make `alupec-wordlist.json` a strictly generated build output whose inputs are ordered, checked-in
sources with declared authority and provenance, and prove it in CI. ADR-0032 Spec 1; closes
#173/#174.

**Spec path:** `arkhe/specs/064-lexicon-build-pipeline/`

---

## Completed Wave 4 Summary

### Tasks Completed

| Task | Title                                  | Effort | Status    |
| ---- | -------------------------------------- | ------ | --------- |
| T-08 | Merge-policy test suite                | M      | COMPLETED |
| T-09 | Curator source-order doc + parity test | S      | COMPLETED |

### The headline result

Wave 3 had already covered five of T-08's six named cases, so the wave's real content was the sixth
— and it turned out to be the one that mattered. Wave 1's round-trip test ran on a **four-entry
synthetic fixture**, which would have passed just as happily if the real artifact had lost every
variant it carries. The corpus-level version asserts what actually ships: **1,401 of 3,957** entries
carry `variants`, and the pipeline tags **755 entries across 87 leakage signatures**. Stripping
`variants` collapses that to **0** — verified, not assumed.

T-09's parity test is parametrized over **two** documents, not one: the new curator doc and the
`packages/data-pipeline/README.md` table added in Wave 3. That second table was a drift source this
spec introduced, and it is now checked against `SOURCES` like the first.

### Test Status

- **Tests added:** 5 (212 total, up from 207)
- **Tests passing:** 212/212 · runtime 0.35s
- **Gates:** `ruff check` clean · `ruff format --check` clean · `mypy src` clean
- **Three of the five new tests verified to fail** under the drift they exist to catch

### Files

```
A  docs/skrebe/20-architecture/lexicon-sources.md    (curator-facing source order)
M  docs/adr/0032-one-normative-home-per-kriolu-claim.md   (links the doc + collision-set)
M  docs/skrebe/README.md                             (Key Documents index entry)
M  packages/data-pipeline/README.md                  (parity markers on the Wave 3 table)
M  packages/data-pipeline/tests/test_extract_dictionary.py
```

No source change in this wave. `build` output is unchanged: still `baseline.json` + the `kaza` flip.

---

## Findings

### 1. The Wave 1 round-trip test proved less than it appeared to

`test_blank_leaked_glosses_still_fires_after_roundtrip` builds four `WordEntry` objects, writes them,
reads them back, and asserts tagging fires. It is a correct unit test and it passes — but it
constructs its own `variants` in-process, so it cannot detect the failure it is named for: the
**committed artifact** losing variants. Both halves of the round-trip are synthetic.

FR-001's criterion is specifically that `blank_leaked_glosses` "still tags the entries it tags
today", which is a claim about the corpus, not about the function. `TestArtifactVariantsSurviveIntoLeakageTagging`
asserts the real numbers, and the sabotage run confirms it is load-bearing: strip `variants` from the
loaded artifact and tagging goes 755 → 0 while every other test in the suite still passes.

**The exact counts are deliberate.** They move only on a re-extraction, which is a reviewable act —
and a re-extraction that silently shifted gloss tagging is exactly the unreviewed risk Wave 2's T-04
confession flagged. The assertion message says so, so a future failure reads as "review the diff",
not "the test is brittle."

### 2. The Wave 3 README table was a second drift source, introduced by this spec

Wave 3 added a compact source table to `packages/data-pipeline/README.md` — helpful, and exactly the
hand-maintained restatement ADR-0032 argues against. Rather than delete it, both tables now carry
`<!-- sources-table:start/end -->` markers and the parity test is parametrized over both. Adding a
third copy costs one line.

Verified the parity check survives **prettier's table realignment** — prettier pads cells to align
pipes, which would break a naive column-position parser. It was a real risk on a repo where a
pre-commit hook reformats markdown.

### 3. The two policies target opposite ends of a homograph

Writing the doc forced this into the open. `CURATOR_OVERRIDE` builds `by_word = {e.word: e ...}` and
so hits the **last** record; `FILL_GAPS` uses `setdefault` and hits the **first**, matching
`deduplicate_entries()`' keep-first. Each is correct against the behaviour it replaced, so neither is
a bug — but "the merge targets one arbitrary sense" understates it. Which sense depends on the
policy.

Documented as a table in `lexicon-sources.md` and pinned by a test on each side. **This is a direct
input to T-10**, which must land a `ku` conjunction record against a corpus that already holds a `ku`
noun, and must not resolve the collision by deleting the noun.

---

## Confessions — Wave 4

### T-08: Merge-policy test suite

- **Shortcuts**: I did not write five new tests for the five criteria Wave 3 already satisfied. I
  audited each against a specific existing test and recorded the mapping in `tasks.md` instead.
  Duplicating them would have inflated the count without adding coverage — but it does mean T-08's
  visible contribution is two tests, not six.
- **Assumptions**: That `1401` and `755 / 87` are the correct "today" values. Measured against the
  committed artifact, and `755 / 87` independently matches what Wave 2 recorded from a full build,
  so it is corroborated by a second observation rather than self-reported.
- **Uncertainties**: These two tests read the 1.5 MB artifact and run four pipeline stages, taking
  the suite from 0.27s to ~0.35–0.48s. Still trivial, but they are the first tests whose cost scales
  with the corpus, and CI runners are 3–5× slower (CLAUDE.md). No wall-clock assertion was added.
- **Deviations**: Imported the private `_GLOSS_LEAKAGE_PREFIX` into the test module. The alternative
  was hardcoding the literal in a test that exists partly to catch that literal changing.

### T-09: Curator doc + parity test

- **Shortcuts**: None.
- **Assumptions**: That `docs/skrebe/20-architecture/` is the right home. It is what the spec says,
  and the wordlist is consumed by Skrebe — but the build pipeline lives in `packages/data-pipeline`
  and the ASR docs tree is a defensible alternative. Cross-linked from the package README either way.
- **Uncertainties**: The parity test checks rank, path and policy — **not** the prose. A rationale in
  `SOURCES` could still drift from the doc's explanation of it without failing anything. Testing
  prose equality would be worse; this is a real, accepted gap.
- **Deviations**: The doc's ADR-0011 link was written as `0011-wordlist-variant-schema.md`, which does
  not exist — the file is `0011-typed-variant-fields.md`. Caught by link-checking the finished doc
  rather than by review. All four links now resolve.

---

## Wave Review Result

**Stage 1 (Spec Compliance)**: PASS — all six T-08 cases and all five T-09 criteria met, with the
five pre-satisfied T-08 cases mapped to their existing tests rather than claimed as new work.
**Stage 2 (Code Quality)**: PASS — gates clean; the new tests are guards rather than theatre, each
demonstrated failing under the drift it targets.
**Verdict**: APPROVED
**Notes**: Parity covers structure, not prose (T-09 uncertainty). The corpus-level counts will need
updating on any re-extraction — by design, and the failure message says so.
**Fix cycles**: 0

---

## Next Wave: Wave 5 — reconcile and gate

### Tasks

| Task | Title                                        | Effort | Dependencies Met? |
| ---- | -------------------------------------------- | ------ | ----------------- |
| T-10 | Reconcile the #171 hand-patch (`i`/`ku`/`y`) | M      | Yes (T-07 done)   |
| T-11 | PR-blocking CI reproducibility gate          | M      | After T-10        |
| T-12 | Prove the gate actually fails                | S      | After T-11        |

### Prerequisites and hazards

- **T-10 is the first task in the whole spec that changes the shipped wordlist.** Everything so far
  left `packages/text-core/src/alupec/alupec-wordlist.json` untouched. After T-10 it is regenerated
  and the diff must be reviewed entry by entry.
- **The homograph mechanics from Finding 3 decide how `ku` must be authored.** A `CURATOR_OVERRIDE`
  record keyed on `ku` hits whichever record `by_word` retained — and since `ku` (noun, "butt") comes
  from extraction and the conjunction does not exist yet, the override will hit the **noun**. Adding
  the conjunction requires the append path, which only fires when the headword is absent. **This is
  the central problem of T-10 and it is not solved by the current merge.** Do not resolve it by
  deleting the noun.
- **`i` must keep `alupec_verified: false` with `confidence: 1.0`** — deliberately attested but not
  endorsed. Flipping it asserts a normative claim the curator declined to make (FR-003).
- **T-11 must add all three new generated files to `.prettierignore`** or the byte-comparison gate
  fails permanently — Wave 2's finding #5, and the failure looks like a broken gate rather than a
  formatting problem.
- Expected final state: 3,196 entries, `stats.unique_words` 3,195, both `ku` records present, eight
  `alupec_verified: true` entries (the original seven plus `kaza`).

---

## Git State

- **Branch:** `main`
- **Last commit:** `6f2b09d` (Waves 3–4 are uncommitted working tree)
- **Baseline:** `arkhe/specs/064-lexicon-build-pipeline/baseline.json` — the build differs from it by
  exactly `kaza` (two fields, accepted at the Wave 3 checkpoint).

---

## Resume Instructions

```bash
/core:develop @arkhe/specs/064-lexicon-build-pipeline/
```

---

## Session Metadata

- **Waves completed:** 4 of 5
- **Total tasks completed:** 9 of 12
- **Remaining waves:** 5
