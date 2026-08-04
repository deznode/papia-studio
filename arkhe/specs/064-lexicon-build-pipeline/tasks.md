# Lexicon Build Pipeline Tasks

**Spec:** 064-lexicon-build-pipeline
**Total Tasks:** 12
**Estimated Effort:** ~31 hours

> **Ordering is not negotiable.** Each of the three plan phases ends in a byte-comparison exit
> criterion. The CI gate lands **last** (Wave 5) because it is red by construction until T-10
> migrates the #171 hand-patch — enabling it earlier would present "delete `i`, `ku` and `y`" as the fix.

---

## Wave 1 (Parallel - No Dependencies)

### T-02: Frozen-artifact serializer and loader

**Type**: feature
**Priority**: P0
**Effort**: M
**Status**: COMPLETED
**Dependencies**: none
**Wave**: 1
**Files**: `packages/data-pipeline/src/extract_dictionary.py`, `packages/data-pipeline/data/`

#### Description

Add `write_artifact()` / `load_artifact()` for the stage-1 boundary, with a provenance header and —
critically — `variants` force-serialized despite `WordEntry.variants` being `exclude=True`.

#### Acceptance Criteria

- [x] Artifact JSON includes every `WordEntry` field **including `variants`**
- [x] Provenance header carries: source PDF filename, PDF sha256, extractor version, docling version
- [x] `load_artifact(write_artifact(entries)) == entries`, `variants` included — round-trip test
- [x] Artifact is diff-legible: stable key order, one entry per line-block, trailing newline
- [x] Loader rejects an artifact whose schema version it does not understand, with a clear error

#### Technical Notes

`variants` is `exclude=True` at `:66` for the _published_ wordlist (ADR-0011 v2 cutover) but is live
input to `clean_entries` (`:559-601`), `deduplicate_entries` (`:625`), and `blank_leaked_glosses`
(`:730`). Use an explicit field list or `model_dump(mode="json")` with an override — do **not** rely
on the model default. Dropping it silently disables `[GLOSS LEAKAGE]` tagging with no error raised.

#### Verification

```bash
cd packages/data-pipeline && uv run pytest tests/ -k "artifact_roundtrip or variants_survive" -v
```

**Expected:** round-trip tests pass, including an assertion that `variants` is non-empty for at
least one entry after reload.

---

### T-03: Pin `generated_at`

**Type**: refactor
**Priority**: P0
**Effort**: S
**Status**: COMPLETED
**Dependencies**: none
**Wave**: 1
**Files**: `packages/data-pipeline/src/extract_dictionary.py`

#### Description

`WordList.generated_at` defaults to `datetime.now(UTC)` (`:109`), so every build differs. Remove the
implicit default and make the value an explicit decision at the call site, recording **when the
source was extracted** rather than when the build ran.

**Scope corrected during implementation.** The original criteria demanded that two consecutive
builds agree — but while `main()` still performs the extraction itself, "now" genuinely _is_ the
extraction time, so non-determinism there is correct rather than a bug. Determinism only becomes
achievable once T-04 splits `extract` from `build` and the timestamp comes from the frozen
artifact. That assertion therefore lives in T-05, not here. What Wave 1 delivers is the removal of
the hidden default that makes the later fix possible.

#### Acceptance Criteria

- [x] `WordList.generated_at` has no `datetime.now()` default — it is a required field
- [x] A test asserts that constructing `WordList()` without it raises `ValidationError`
- [x] `main()` stamps the extraction time exactly once and threads it through explicitly
- [x] `datetime.now(UTC)` appears exactly once in the module, at the extraction site
- [x] The value stays an ISO-8601 string; consumers are unaffected
- [x] No diff-filtering hack — determinism will be a property of the build, not of the check
- [ ] _Deferred to T-05:_ two consecutive builds produce identical `generated_at`

#### Verification

```bash
cd packages/data-pipeline && \
  ! grep -q "default_factory=lambda: datetime.now" src/extract_dictionary.py && \
  [ "$(grep -c 'datetime.now(UTC)' src/extract_dictionary.py)" = "1" ] && \
  uv run pytest tests/ -k "requires_explicit_generated_at" -q
```

**Expected:** the implicit default is gone, exactly one `datetime.now(UTC)` remains, test passes.

---

## Wave 2 (Depends on Wave 1)

### T-04: Split `main()` into `extract` and `build` subcommands

**Type**: refactor
**Priority**: P0
**Effort**: M
**Status**: COMPLETED
**Dependencies**: [T-02]
**Wave**: 2
**Files**: `packages/data-pipeline/src/extract_dictionary.py`, `packages/data-pipeline/data/extraction-stage1.json`

#### Description

Insert the seam at the stage-1 boundary. `extract` reads the PDF and writes the artifact; `build`
reads the artifact plus curator sources and writes the wordlist. Generate and commit the artifact.

#### Acceptance Criteria

- [x] `extract` is the only code path importing/invoking docling
- [x] `build` runs to completion with the PDF absent and docling uninstalled
- [x] Stage order inside `build` is byte-for-byte the same sequence as today (steps 2–9)
- [x] `packages/data-pipeline/data/extraction-stage1.json` is committed
- [x] Both commands documented in the package README with runnable invocations
- [x] Existing tests in `tests/test_extract_dictionary.py` still pass

#### Technical Notes

Preserve the ordering comments in `main()` — they record why additions run after the typed-variant
pass. Argparse subparsers keep the existing flags working on `build`.

#### Verification

```bash
cd packages/data-pipeline && uv run python -m src.extract_dictionary build --help && \
  grep -rn "docling" src/ | grep -v "def extract_from_docling\|^src/.*extract_from_docling"
```

**Expected:** `build --help` succeeds; docling references confined to the extract path.

---

### T-05: Prove build determinism empirically

**Type**: test
**Priority**: P0
**Effort**: S
**Status**: COMPLETED
**Dependencies**: [T-03, T-04]
**Wave**: 2
**Files**: `packages/data-pipeline/tests/test_extract_dictionary.py`

#### Description

Establish — not assume — that stages 2–9 are byte-reproducible. ADR-0032 flags `generated_at` as
the only _confirmed_ nondeterminism; dict ordering, set serialization, and locale were never checked.

#### Acceptance Criteria

- [x] Two consecutive `build` runs produce byte-identical output
- [x] **The build output is captured as `baseline.json`** and committed to the spec directory. This
      is the reference every later wave compares against — _not_ the committed wordlist
- [x] **`baseline.json` differs from the committed `alupec-wordlist.json` by exactly three entries:
      `i`, `ku` (conj) and `y` are missing.** Zero invented entries; zero field diffs across the
      3,193 shared entries
- [x] Any nondeterminism found beyond `generated_at` is fixed and named in the PR description —
      **two** found, both in-process aliasing, both now guarded by tests that fail when the fix is
      reverted: (1) `SUPPLEMENTAL_WORDS` was merged by reference and mutated in place, so a curator
      source extending `kaza` rewrote the module constant; (2) `entries = list(raw_entries)` was a
      shallow copy, so `blank_leaked_glosses` and `clean_entries` rewrote the _caller's_ objects —
      a second build from one `load_artifact()` result tagged **0** leakage signatures instead of 755. Both fixed by deep-copying

#### Technical Notes

**The build cannot reproduce the committed wordlist yet, and must not be made to.** `i`, `ku` (conj)
and `y` live only in the generated file, put there by #171 — that is #173, and T-10 fixes it. If the
diff at this point is exactly those three entries, the refactor is proven behaviour-preserving; if
it is anything more, something in T-02/T-03/T-04 changed the corpus.

No wall-clock assertions (CLAUDE.md: CI runners are 3–5× slower than dev Apple Silicon).

#### Verification

```bash
cd packages/data-pipeline && uv run python -m src.extract_dictionary build -o /tmp/a.json && \
  uv run python -m src.extract_dictionary build -o /tmp/b.json && cmp /tmp/a.json /tmp/b.json && \
  python3 -c "
import json
a={(e['word'],e['english']) for e in json.load(open('/tmp/a.json'))['entries']}
b={(e['word'],e['english']) for e in json.load(open('../text-core/src/alupec/alupec-wordlist.json'))['entries']}
missing, extra = b-a, a-b
assert not extra, f'build invented entries: {extra}'
assert missing == {('i','and'),('ku','and / with'),('y','and')}, f'unexpected: {missing}'
print('OK — only the three #171 entries are missing, as expected')"
```

**Expected:** `cmp` exits 0, then prints `OK`.

---

## Wave 3 (Depends on Wave 2)

### T-01: Establish the true `SUPPLEMENTAL_WORDS` collision set

**Type**: task
**Priority**: P0
**Effort**: S
**Status**: COMPLETED
**Dependencies**: [T-04]
**Wave**: 3
**Files**: `arkhe/specs/064-lexicon-build-pipeline/collision-set.md`

#### Description

Determine exactly which of the 36 `SUPPLEMENTAL_WORDS` entries collide with an extraction headword
and are therefore discarded by `deduplicate_entries()` (keep-first). Phase 2's estimate of ~18 was
inferred from `confidence` mismatches over a regex parse that recovered only 35 of 36 entries — it
is motivation, not a baseline, and T-06's correctness depends on the real set.

**Sequenced after T-04 deliberately.** Once the frozen artifact exists it _is_ the post-stage-1
entry list, so the collision set is a set-intersection against a checked-in JSON file — no docling
run, no PDF, no instrumentation. Running this before T-04 would mean re-deriving the same data the
harder way.

#### Acceptance Criteria

- [x] Collision set computed against the committed artifact — reproducible by anyone, no PDF needed
- [x] For each colliding entry, the winning record's origin (extraction vs. supplemental) is recorded — **extraction wins all 18**
- [x] Result written to `arkhe/specs/064-lexicon-build-pipeline/collision-set.md`
- [x] All 36 entries accounted for — **18 collide, 18 append**; no internal duplicates
- [x] Any entry where the _supplemental_ record wins is flagged — **zero collisions are won by supplemental**; the 18 appends are the records `FILL_GAPS` must reproduce, and are listed as such

#### Technical Notes

The intersection must run against entries **after** `clean_entries()` and `verify_entries()`, since
those mutate headwords and confidence before the supplemental extend at `:1153` — comparing against
the raw artifact directly would miss normalization-induced collisions.

#### Verification

```bash
test -f arkhe/specs/064-lexicon-build-pipeline/collision-set.md && \
  grep -c '^| ' arkhe/specs/064-lexicon-build-pipeline/collision-set.md
```

**Expected:** file exists and enumerates all 36 supplemental headwords with a win/lose verdict.

---

### T-06: Introduce `Source` / `MergePolicy` / `merge_source()`; migrate `SUPPLEMENTAL_WORDS`

**Type**: refactor
**Priority**: P0
**Effort**: L
**Status**: COMPLETED
**Dependencies**: [T-01, T-04]
**Wave**: 3
**Files**: `packages/data-pipeline/src/extract_dictionary.py`, `packages/data-pipeline/data/supplemental-words.json`

#### Description

Add the ordered-source model and move the 36 hardcoded entries out of Python into
`supplemental-words.json` at `FILL_GAPS` authority — **below** extraction, reproducing today's
`extend` + `dedup-keep-first` semantics exactly.

#### Acceptance Criteria

- [x] `SOURCES` is an ordered list; each entry declares name, rank, path, policy, and rationale — validated at import by `_validate_sources()`
- [x] `FILL_GAPS` reproduces `extend` + dedup-keep-first, **including** the variant-merge side
      effect at `:625` (currently vacuous — no supplemental record declares `variants` — but
      implemented and tested)
- [x] All 36 entries live in JSON; the Python constant is deleted
- [x] Each entry carries `_source_note` provenance (extraction-loss recovery)
- [x] **Wordlist output is byte-identical to T-05's `baseline.json`** — zero diff, `cmp` clean
- [x] The collision set from T-01 is reproduced exactly; no entry flips — locked by `test_collision_set_matches_t01`
- [x] Adding a new source requires declaring its rank; there is no path that appends a merge call — `merge_source()` is the only merge entry point and dispatches on the declared policy

#### Technical Notes

Giving supplemental `CURATOR_OVERRIDE` would flip `confidence`/`english`/`pos`/`dialect` on the
T-01 collision set (~18 entries) and violate FR-004. Rank matters more than it looks here.

#### Verification

```bash
cd packages/data-pipeline && uv run python -m src.extract_dictionary build -o /tmp/after.json && \
  cmp /tmp/after.json ../../arkhe/specs/064-lexicon-build-pipeline/baseline.json && \
  ! grep -q "SUPPLEMENTAL_WORDS: list" src/extract_dictionary.py
```

**Expected:** byte-identical to the T-05 baseline, and the Python constant gone.

---

### T-07: Convert additions to `CURATOR_OVERRIDE` with `exclude_unset` semantics

**Type**: feature
**Priority**: P0
**Effort**: M
**Status**: COMPLETED
**Dependencies**: [T-06]
**Wave**: 3
**Files**: `packages/data-pipeline/src/extract_dictionary.py`

#### Description

Replace the extension path's "lists union, scalars untouched" with declared per-field precedence, so
a curator scalar lands on an existing headword. This closes #174.

#### Acceptance Criteria

- [x] Explicitly-provided scalars override: `english`, `pos`, `dialect`, `alupec_verified`,
      `confidence`, `sense`, `origin`
- [x] **Omitted** fields leave the existing value untouched — via `model_fields_set` /
      `exclude_unset=True`, never a default-value comparison. Both failure modes have a test
      **verified to fail when the fix is reverted**: a naive override, and a default-value
      comparison
- [x] List fields continue to union, order-preserving
- [x] The append path (new headword) is unchanged — the 5 appended additions entries are bit-identical
- [x] Idempotency preserved — running twice yields byte-identical entries (`cmp` clean)
- [x] **Exactly one entry changes versus T-05's `baseline.json`** — `kaza`, and only `kaza`.
      **Criterion amended at the Wave 3 checkpoint (2026-08-03, operator-approved):** _two_ of its
      fields move, not one — `alupec_verified` false→true **and** `dialect` badiu→common. The
      additions record declares `"dialect": "common"` explicitly and FR-002 lists `dialect` among
      the scalars an explicit curator value must set, so the second field landing is the spec
      working, not a bug; suppressing it would mean special-casing a field the curator wrote. The
      other five additions records already ship as `common` because they take the append path —
      `kaza` was the only one having its value dropped. Everything else is unchanged: `stats`
      block identical, headword set identical, 3,193 entries, no third field moved anywhere.

#### Technical Notes

`WordEntry` defaults (`alupec_verified=False`, `confidence=0.8`, `dialect="badiu"`) make
"set to the default" indistinguishable from "not mentioned" unless `model_fields_set` is used. Parse
the raw dict, not a fully-defaulted model.

#### Verification

```bash
cd packages/data-pipeline && uv run python -m src.extract_dictionary build -o /tmp/after.json && \
  diff <(jq -S . /tmp/after.json) \
       <(jq -S . ../../arkhe/specs/064-lexicon-build-pipeline/baseline.json)
```

**Expected:** the only difference is `kaza`'s `alupec_verified` flipping `false` → `true`.

---

## Wave 4 (Depends on Wave 3)

### T-08: Merge-policy test suite

**Type**: test
**Priority**: P0
**Effort**: M
**Status**: COMPLETED
**Dependencies**: [T-06, T-07]
**Wave**: 4
**Files**: `packages/data-pipeline/tests/test_extract_dictionary.py`

#### Description

Cover the merge semantics that are easy to get subtly wrong and impossible to notice.

#### Acceptance Criteria

- [x] **Omitted-field test:** an addition omitting `confidence` against an existing `0.9` entry
      leaves it at `0.9` — `test_omitted_field_does_not_clobber_with_a_schema_default`, **verified
      to fail** under a naive override. Paired with
      `test_explicitly_setting_a_field_to_its_default_still_applies`, the only test separating
      `model_fields_set` from a default-value comparison — also verified to fail under the wrong one
- [x] **`kaza` regression:** existing headword + `alupec_verified: true` → lands — `test_kaza_regression_alupec_verified_lands_on_an_existing_entry`
- [x] **Idempotency:** merge twice, byte-identical — `test_is_idempotent` on both policies, plus two consecutive full builds compared with `cmp`
- [x] **`FILL_GAPS` collision:** a supplemental entry colliding with extraction does not override,
      but its `variants` still merge — `test_colliding_headword_does_not_override_any_field` +
      `test_colliding_headword_still_unions_variants` + `test_collision_targets_the_first_occurrence`
- [x] **Round-trip:** `variants` survives artifact write/read, and `blank_leaked_glosses` still tags
      the entries it tags today. Wave 1 covered this on a 4-entry fixture, which would pass even if
      the real artifact had lost every variant; `TestArtifactVariantsSurviveIntoLeakageTagging` is the
      corpus-level version — **1,401 of 3,957** entries carry variants, and the pipeline tags
      **755 entries across 87 signatures**. Verified to collapse to **0** when variants are stripped
- [x] **Homograph:** documents current lossy behaviour on `ku` via an explicit test —
      `test_homograph_targets_the_last_record`. **The two policies disagree on which record they
      hit**: `CURATOR_OVERRIDE` targets the last (`by_word`), `FILL_GAPS` the first
      (`deduplicate_entries` keep-first). Both match what they replaced; both are now pinned. This
      matters directly to T-10

#### Technical Notes

Model Dexie-style fresh-object semantics: build fixtures per test, don't share mutable `WordEntry`
instances across cases — the merge functions mutate in place.

#### Verification

```bash
cd packages/data-pipeline && uv run pytest tests/ -v
```

**Expected:** all tests pass, including the six cases above.

---

### T-09: Curator-facing source-order documentation + parity test

**Type**: task
**Priority**: P1
**Effort**: S
**Status**: COMPLETED
**Dependencies**: [T-06]
**Wave**: 4
**Files**: `docs/skrebe/20-architecture/lexicon-sources.md`, `packages/data-pipeline/tests/`

#### Description

Document the source order where a curator will actually look, and keep it honest with a test — an
ADR about not restating content should not ship a hand-maintained copy of its own source table.

#### Acceptance Criteria

- [x] Doc lists every source in rank order with its policy and what it is for — `docs/skrebe/20-architecture/lexicon-sources.md`
- [x] Doc states the homograph limitation, **including that the two policies target opposite ends** (first vs. last record)
- [x] Doc explains how to add a curator entry, and when to use which source — decision table keyed on intent, not on convenience
- [x] A test asserts the documented table matches `SOURCES`; drift fails CI — `test_sources_doc_parity`,
      parametrized over **both** copies (the new doc and the `packages/data-pipeline/README.md` table
      added in Wave 3, which would otherwise have been a second drift source). Verified to fail on a
      changed rank and on a renamed policy, and verified to survive prettier's table realignment
- [x] Linked from `docs/adr/0032-one-normative-home-per-kriolu-claim.md`, and registered in `docs/skrebe/README.md`'s Key Documents index

#### Verification

```bash
cd packages/data-pipeline && uv run pytest tests/ -k "sources_doc_parity" -v
```

**Expected:** parity test passes.

---

## Wave 5 (Depends on Wave 4)

### T-10: Reconcile the #171 hand-patch (`i`, `ku`, `y`) into curator sources

**Type**: bug
**Priority**: P0
**Effort**: M
**Status**: COMPLETED
**Dependencies**: [T-07]
**Wave**: 5
**Files**: `arkhe/audit/wordlist-additions.json`, `packages/text-core/src/alupec/alupec-wordlist.json`

#### Description

Add the `i`, `ku` (conj) and `y` records to the override source so the pipeline reproduces them.
Until this lands, `build` deletes them — which is #173 in action.

#### Acceptance Criteria

- [x] `i`, `ku` (conj, "and / with") and `y` (conj, "and") added with `_source_note` provenance citing
      the ALUPEC rationale (Decreto-Lei n.º 67/98 for `y`; the NP-coordinator argument for `ku`)
- [x] **The `ku` noun record ("butt") survives** — required a new `_new_sense` opt-in, because the
      append path fires only when the headword is absent, so a plain `CURATOR_OVERRIDE` record would
      have overwritten the noun. **Verified**: removing `_new_sense` handling drops the build to
      3,195 entries with the noun gone, and two tests fail
- [x] A full build reproduces **eight** `alupec_verified: true` entries — the original seven plus
      `kaza` from T-07 — and both `ku` records
- [x] Entry count 3,196 and `stats.unique_words` 3,195 still differ by exactly one
- [x] The wordlist diff is reviewed entry-by-entry: **zero entries added or removed**; the only
      field changes are `kaza`'s two (accepted in Wave 3); the three #171 records are byte-identical
      in content and merely move from the unsorted tail into sorted position, leaving the array
      **fully sorted for the first time**. `generated_at` changes from the #171 patch timestamp to
      the artifact's `extracted_at` — nothing reads it (type-only in `wordlist.ts`)

#### Technical Notes

The homograph limitation in T-08 bites here: a `CURATOR_OVERRIDE` entry keyed on `ku` targets
whichever record `by_word` retained. Verify which one it hits and, if it is the noun, add the
conjunction via the append path or reorder so the intended record is targeted. **Do not** work
around it by deleting the noun.

#### Verification

```bash
cd packages/data-pipeline && uv run python -m src.extract_dictionary build && \
  python3 -c "
import json,collections
e=json.load(open('../text-core/src/alupec/alupec-wordlist.json'))['entries']
v=sorted(x['word'] for x in e if x['alupec_verified'])
c=collections.Counter(x['word'] for x in e)
assert v==['bai','fla-m','kaza','ku','manha','trabadja','txobe','y'], v
assert c['ku']==2, c['ku']
print('OK', v)"
```

**Expected:** prints `OK` with eight verified entries (the original seven plus `kaza`) and two `ku`
records.

---

### T-11: PR-blocking CI reproducibility gate (both hops)

**Type**: feature
**Priority**: P0
**Effort**: M
**Status**: COMPLETED
**Dependencies**: [T-10]
**Wave**: 5
**Files**: `.github/workflows/ci.yml`

#### Description

Rebuild both generated artifacts from checked-in inputs on every PR and byte-compare. Closes #173
by construction.

#### Acceptance Criteria

- [x] Gate 1: `alupec-wordlist.json` == `build`(artifact, curator sources), byte-for-byte
- [x] Gate 2: `kea.txt` == `build-cspell-dict.mjs`(wordlist), byte-for-byte
- [x] Runs on `pull_request`; failure blocks merge. **`paths-ignore` also had to go** — the old `docs/**` / `**/*.md` filters meant a PR editing only the parity-tested source tables skipped CI entirely, so T-09's "drift fails CI" was not actually true
- [x] Failure output shows the offending diff — `diff -u` into `$GITHUB_STEP_SUMMARY` with a collapsible block, an `::error file=` annotation on the offending file, and the fix command
- [x] The job installs neither docling nor the PDF — **docling moved to an `[extract]` optional extra**, so a plain `uv sync` cannot pull it; an explicit step asserts both are absent and fails the job if either appears
- [x] Passes on a clean checkout after T-10 — both gates rehearsed locally against the real tree

#### Technical Notes

Adapt the `diff -u` + report mechanics from `.github/workflows/schema-drift.yml`, but **invert its
posture**: that workflow is nightly and opens an issue without failing, because upstream drift is
not the contributor's fault. A hand-edited wordlist is. Needs no `issues: write`.

#### Verification

```bash
gh workflow view "CI" --yaml | grep -A5 "lexicon-repro\|cspell-dict"
```

**Expected:** both gate steps present in the PR-triggered workflow.

---

### T-12: Prove the gate actually fails

**Type**: test
**Priority**: P0
**Effort**: S
**Status**: SELECTED
**Dependencies**: [T-11]
**Wave**: 5
**Files**: — (throwaway verification commits)

#### Description

A gate that has never failed is not known to work. Demonstrate both hops rejecting a hand-edit.

#### Acceptance Criteria

- [~] A deliberate one-character edit to `alupec-wordlist.json` fails Gate 1 — **rehearsed locally**
  (`"english": "Zebra"` → `"Zebrb"`; Gate 1 fails and prints the diff). **CI run not yet linked**:
  that needs probe commits pushed to a branch, which is an outward-facing action awaiting
  operator authorization
- [~] A deliberate one-line edit to `kea.txt` fails Gate 2 — **rehearsed locally** (`zebra` →
  `zebrb`). **This rehearsal found a real gate bug**: the first implementation used
  `git diff --exit-code`, and since `build:cspell-dict` rewrites the file in place before the
  diff runs, an uncommitted edit was silently clobbered and the gate passed. Reimplemented as
  snapshot-then-`diff -u`, which fails in both cases. **CI run not yet linked**
- [x] Failure output names the file and shows the diff — verified in the local rehearsal for both
      gates; in CI it additionally emits an `::error file=` annotation and a collapsible diff in the
      job summary
- [ ] Both probe commits reverted; `main` left clean — pending the push

#### Technical Notes

Per EVIDENCE-GATES: paste the failing run URLs. "The gate should catch this" is not evidence.

#### Verification

```bash
gh run list --workflow=CI --limit 5
```

**Expected:** two failing runs on the probe branch with the expected diff output, then green on revert.

---

## Dependency Diagram

```mermaid
graph LR
    subgraph Wave1[Wave 1 - No Dependencies]
        T02[T-02: Artifact serializer]
        T03[T-03: Pin generated_at]
    end

    subgraph Wave2[Wave 2 - Seam]
        T04[T-04: extract/build split]
        T05[T-05: Prove determinism]
    end

    subgraph Wave3[Wave 3 - Sources]
        T01[T-01: Collision set]
        T06[T-06: SOURCES + supplemental]
        T07[T-07: CURATOR_OVERRIDE]
    end

    subgraph Wave4[Wave 4 - Tests and docs]
        T08[T-08: Merge-policy tests]
        T09[T-09: Curator doc + parity]
    end

    subgraph Wave5[Wave 5 - Reconcile and gate]
        T10[T-10: Reconcile ku/y]
        T11[T-11: CI gate]
        T12[T-12: Prove gate fails]
    end

    T02 --> T04
    T03 --> T05
    T04 --> T05
    T04 --> T01
    T01 --> T06
    T04 --> T06
    T06 --> T07
    T06 --> T08
    T07 --> T08
    T06 --> T09
    T07 --> T10
    T10 --> T11
    T11 --> T12
```

**Legend:**

- Tasks in the same subgraph can run in parallel
- Arrows show blocking dependencies
- **Critical path:** T-02 → T-04 → T-01 → T-06 → T-07 → T-10 → T-11 → T-12 (~25h)
- **Only T-04 needs the PDF.** It performs the one docling run that produces the committed artifact;
  every task after it reads checked-in state. T-01 was originally in Wave 1 and was moved here for
  exactly this reason — it would otherwise have required its own extraction run.

---

## Phase exit criteria

Every comparison after T-05 is against `baseline.json`, **not** against the committed wordlist —
the committed file contains three entries the build cannot yet produce.

| After | Build output must be                                                                    | Meaning                                          |
| ----- | --------------------------------------------------------------------------------------- | ------------------------------------------------ |
| T-05  | committed wordlist **minus** `i`, `ku` (conj) and `y`, nothing else → saved as baseline | refactor changed nothing; #173 shown empirically |
| T-06  | byte-identical to `baseline.json`                                                       | source migration is behaviour-preserving         |
| T-07  | baseline + `kaza.alupec_verified` false → true, only                                    | #174 fixed, nothing else moved                   |
| T-10  | committed wordlist + `kaza` flip; both `ku` records present                             | #173 reconciled; build now reproduces truth      |
| T-12  | unchanged, and provably un-hand-editable                                                | #173 closed by construction                      |

---

## Summary

| Wave      | Tasks            | Effort   | Dependencies |
| --------- | ---------------- | -------- | ------------ |
| 1         | T-02, T-03       | M, S     | none         |
| 2         | T-04, T-05       | M, S     | Wave 1       |
| 3         | T-01, T-06, T-07 | S, L, M  | Wave 2       |
| 4         | T-08, T-09       | M, S     | Wave 3       |
| 5         | T-10, T-11, T-12 | M, M, S  | Wave 4       |
| **Total** | **12**           | **~31h** |              |
