# Lexicon Build Pipeline Tasks

**Spec:** 064-lexicon-build-pipeline
**Total Tasks:** 12
**Estimated Effort:** ~31 hours

> **Ordering is not negotiable.** Each of the three plan phases ends in a byte-comparison exit
> criterion. The CI gate lands **last** (Wave 5) because it is red by construction until T-10
> migrates the #171 hand-patch — enabling it earlier would present "delete `ku` and `y`" as the fix.

---

## Wave 1 (Parallel - No Dependencies)

### T-01: Establish the true `SUPPLEMENTAL_WORDS` collision set

**Type**: task
**Priority**: P0
**Effort**: S
**Status**: SELECTED
**Dependencies**: none
**Wave**: 1
**Files**: `packages/data-pipeline/src/extract_dictionary.py` (temporary instrumentation)

#### Description

Determine exactly which of the 36 `SUPPLEMENTAL_WORDS` entries collide with an extraction headword
and are therefore discarded by `deduplicate_entries()` (keep-first). Phase 2's estimate of ~18 was
inferred from `confidence` mismatches over a regex parse that recovered only 35 of 36 entries — it
is motivation, not a baseline, and T-06's correctness depends on the real set.

#### Acceptance Criteria

- [ ] The exact collision set is enumerated by instrumenting the real dedup, not by inference
- [ ] For each colliding entry, the winning record's origin (extraction vs. supplemental) is recorded
- [ ] Result is written to `arkhe/specs/064-lexicon-build-pipeline/collision-set.md`
- [ ] All 36 entries are accounted for — none lost to a parse gap
- [ ] Any entry where the _supplemental_ record wins is flagged, since `FILL_GAPS` must reproduce it

#### Technical Notes

Requires the PDF locally (`docs/english-kriolu-dictionary.pdf`) since it runs stage 1. This is a
read-only analysis task — revert the instrumentation before committing.

#### Verification

```bash
test -f arkhe/specs/064-lexicon-build-pipeline/collision-set.md && \
  grep -c '^| ' arkhe/specs/064-lexicon-build-pipeline/collision-set.md
```

**Expected:** file exists and enumerates all 36 supplemental headwords with a win/lose verdict.

---

### T-02: Frozen-artifact serializer and loader

**Type**: feature
**Priority**: P0
**Effort**: M
**Status**: SELECTED
**Dependencies**: none
**Wave**: 1
**Files**: `packages/data-pipeline/src/extract_dictionary.py`, `packages/data-pipeline/data/`

#### Description

Add `write_artifact()` / `load_artifact()` for the stage-1 boundary, with a provenance header and —
critically — `variants` force-serialized despite `WordEntry.variants` being `exclude=True`.

#### Acceptance Criteria

- [ ] Artifact JSON includes every `WordEntry` field **including `variants`**
- [ ] Provenance header carries: source PDF filename, PDF sha256, extractor version, docling version
- [ ] `load_artifact(write_artifact(entries)) == entries`, `variants` included — round-trip test
- [ ] Artifact is diff-legible: stable key order, one entry per line-block, trailing newline
- [ ] Loader rejects an artifact whose schema version it does not understand, with a clear error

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
**Status**: SELECTED
**Dependencies**: none
**Wave**: 1
**Files**: `packages/data-pipeline/src/extract_dictionary.py`

#### Description

`WordList.generated_at` defaults to `datetime.now(UTC)` (`:109`), making every build differ. Derive
it from input content or exclude it from the gated comparison by construction.

#### Acceptance Criteria

- [ ] Two consecutive builds over identical inputs produce identical `generated_at`
- [ ] The value still conveys something useful (input-derived, not a hardcoded constant)
- [ ] No diff-filtering hack in the CI gate — determinism is a property of the build, not the check
- [ ] Existing consumers reading `generated_at` are unaffected (string, ISO-8601)

#### Technical Notes

Prefer deriving from the artifact's PDF sha256 + curator-source hashes so the field still answers
"which inputs produced this?".

#### Verification

```bash
cd packages/data-pipeline && uv run python -c "
from src.extract_dictionary import build_wordlist
a=build_wordlist(); b=build_wordlist()
assert a.generated_at==b.generated_at, 'generated_at not stable'
print('stable:', a.generated_at)"
```

**Expected:** prints a stable value; exits 0.

---

## Wave 2 (Depends on Wave 1)

### T-04: Split `main()` into `extract` and `build` subcommands

**Type**: refactor
**Priority**: P0
**Effort**: M
**Status**: SELECTED
**Dependencies**: [T-02]
**Wave**: 2
**Files**: `packages/data-pipeline/src/extract_dictionary.py`, `packages/data-pipeline/data/extraction-stage1.json`

#### Description

Insert the seam at the stage-1 boundary. `extract` reads the PDF and writes the artifact; `build`
reads the artifact plus curator sources and writes the wordlist. Generate and commit the artifact.

#### Acceptance Criteria

- [ ] `extract` is the only code path importing/invoking docling
- [ ] `build` runs to completion with the PDF absent and docling uninstalled
- [ ] Stage order inside `build` is byte-for-byte the same sequence as today (steps 2–9)
- [ ] `packages/data-pipeline/data/extraction-stage1.json` is committed
- [ ] Both commands documented in the package README with runnable invocations
- [ ] Existing tests in `tests/test_extract_dictionary.py` still pass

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
**Status**: SELECTED
**Dependencies**: [T-03, T-04]
**Wave**: 2
**Files**: `packages/data-pipeline/tests/test_extract_dictionary.py`

#### Description

Establish — not assume — that stages 2–9 are byte-reproducible. ADR-0032 flags `generated_at` as
the only _confirmed_ nondeterminism; dict ordering, set serialization, and locale were never checked.

#### Acceptance Criteria

- [ ] Two consecutive `build` runs produce byte-identical output
- [ ] **The build output is captured as `baseline.json`** and committed to the spec directory. This
      is the reference every later wave compares against — _not_ the committed wordlist
- [ ] **`baseline.json` differs from the committed `alupec-wordlist.json` by exactly two entries:
      the `ku` conjunction and `y` are missing.** Nothing else differs
- [ ] Any nondeterminism found beyond `generated_at` is fixed and named in the PR description

#### Technical Notes

**The build cannot reproduce the committed wordlist yet, and must not be made to.** `ku` (conj) and
`y` live only in the generated file, put there by #171 — that is #173, and T-10 fixes it. If the
diff at this point is exactly those two entries, the refactor is proven behaviour-preserving; if it
is anything more, something in T-02/T-03/T-04 changed the corpus.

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
assert missing == {('ku','and / with'),('y','and')}, f'unexpected diff: {missing}'
print('OK — only the two #171 entries are missing, as expected')"
```

**Expected:** `cmp` exits 0, then prints `OK`.

---

## Wave 3 (Depends on Wave 2)

### T-06: Introduce `Source` / `MergePolicy` / `merge_source()`; migrate `SUPPLEMENTAL_WORDS`

**Type**: refactor
**Priority**: P0
**Effort**: L
**Status**: SELECTED
**Dependencies**: [T-01, T-04]
**Wave**: 3
**Files**: `packages/data-pipeline/src/extract_dictionary.py`, `packages/data-pipeline/data/supplemental-words.json`

#### Description

Add the ordered-source model and move the 36 hardcoded entries out of Python into
`supplemental-words.json` at `FILL_GAPS` authority — **below** extraction, reproducing today's
`extend` + `dedup-keep-first` semantics exactly.

#### Acceptance Criteria

- [ ] `SOURCES` is an ordered list; each entry declares name, rank, path, policy, and rationale
- [ ] `FILL_GAPS` reproduces `extend` + dedup-keep-first, **including** the variant-merge side
      effect at `:625`
- [ ] All 36 entries live in JSON; the Python constant is deleted
- [ ] Each entry carries `_source_note` provenance (extraction-loss recovery)
- [ ] **Wordlist output is byte-identical to T-05's `baseline.json`** — zero diff
- [ ] The collision set from T-01 is reproduced exactly; no entry flips
- [ ] Adding a new source requires declaring its rank; there is no path that appends a merge call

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
**Status**: SELECTED
**Dependencies**: [T-06]
**Wave**: 3
**Files**: `packages/data-pipeline/src/extract_dictionary.py`

#### Description

Replace the extension path's "lists union, scalars untouched" with declared per-field precedence, so
a curator scalar lands on an existing headword. This closes #174.

#### Acceptance Criteria

- [ ] Explicitly-provided scalars override: `english`, `pos`, `dialect`, `alupec_verified`,
      `confidence`, `sense`, `origin`
- [ ] **Omitted** fields leave the existing value untouched — via `model_fields_set` /
      `exclude_unset=True`, never a default-value comparison
- [ ] List fields continue to union, order-preserving
- [ ] The append path (new headword) is unchanged
- [ ] Idempotency preserved — running twice yields byte-identical entries
- [ ] **Exactly one entry changes versus T-05's `baseline.json`: `kaza` gains
      `alupec_verified: true`.** Any other diff is a bug, not an improvement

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
**Status**: SELECTED
**Dependencies**: [T-06, T-07]
**Wave**: 4
**Files**: `packages/data-pipeline/tests/test_extract_dictionary.py`

#### Description

Cover the merge semantics that are easy to get subtly wrong and impossible to notice.

#### Acceptance Criteria

- [ ] **Omitted-field test:** an addition omitting `confidence` against an existing `0.9` entry
      leaves it at `0.9` — the naive-override regression
- [ ] **`kaza` regression:** existing headword + `alupec_verified: true` → lands
- [ ] **Idempotency:** merge twice, byte-identical
- [ ] **`FILL_GAPS` collision:** a supplemental entry colliding with extraction does not override,
      but its `variants` still merge
- [ ] **Round-trip:** `variants` survives artifact write/read, and `blank_leaked_glosses` still tags
      the entries it tags today
- [ ] **Homograph:** documents current lossy behaviour on `ku` via an explicit test, so a future
      change to it is a deliberate choice rather than an accident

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
**Status**: SELECTED
**Dependencies**: [T-06]
**Wave**: 4
**Files**: `docs/skrebe/20-architecture/lexicon-sources.md`, `packages/data-pipeline/tests/`

#### Description

Document the source order where a curator will actually look, and keep it honest with a test — an
ADR about not restating content should not ship a hand-maintained copy of its own source table.

#### Acceptance Criteria

- [ ] Doc lists every source in rank order with its policy and what it is for
- [ ] Doc states the homograph limitation (headword-keyed merge targets one arbitrary sense)
- [ ] Doc explains how to add a curator entry, and when to use which source
- [ ] A test asserts the documented table matches `SOURCES`; drift fails CI
- [ ] Linked from `docs/adr/0032-one-normative-home-per-kriolu-claim.md`

#### Verification

```bash
cd packages/data-pipeline && uv run pytest tests/ -k "sources_doc_parity" -v
```

**Expected:** parity test passes.

---

## Wave 5 (Depends on Wave 4)

### T-10: Reconcile the #171 hand-patch (`ku`, `y`) into curator sources

**Type**: bug
**Priority**: P0
**Effort**: M
**Status**: SELECTED
**Dependencies**: [T-07]
**Wave**: 5
**Files**: `arkhe/audit/wordlist-additions.json`, `packages/text-core/src/alupec/alupec-wordlist.json`

#### Description

Add the `ku` conjunction and `y` records to the override source so the pipeline reproduces them.
Until this lands, `build` deletes them — which is #173 in action.

#### Acceptance Criteria

- [ ] `ku` (conj, "and / with") and `y` (conj, "and") added with `_source_note` provenance citing
      the ALUPEC rationale (Decreto-Lei n.º 67/98 for `y`; the NP-coordinator argument for `ku`)
- [ ] **The `ku` noun record ("butt") survives** — it is a homograph, not a stale duplicate
- [ ] A full build reproduces all seven `alupec_verified: true` entries and both `ku` records
- [ ] Entry count 3,196 and `stats.unique_words` 3,195 still differ by exactly one
- [ ] The wordlist diff is reviewed entry-by-entry and attached to the PR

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
**Status**: SELECTED
**Dependencies**: [T-10]
**Wave**: 5
**Files**: `.github/workflows/ci.yml`

#### Description

Rebuild both generated artifacts from checked-in inputs on every PR and byte-compare. Closes #173
by construction.

#### Acceptance Criteria

- [ ] Gate 1: `alupec-wordlist.json` == `build`(artifact, curator sources), byte-for-byte
- [ ] Gate 2: `kea.txt` == `build-cspell-dict.mjs`(wordlist), byte-for-byte — currently ungated
- [ ] Runs on `pull_request`; failure blocks merge
- [ ] Failure output shows the offending diff, not just a non-zero exit
- [ ] The job installs neither docling nor the PDF
- [ ] Passes on a clean checkout of `main` after T-10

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

- [ ] A deliberate one-character edit to `alupec-wordlist.json` fails Gate 1 in CI (run linked)
- [ ] A deliberate one-line edit to `kea.txt` fails Gate 2 in CI (run linked)
- [ ] Failure output names the file and shows the diff
- [ ] Both probe commits reverted; `main` left clean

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
        T01[T-01: Collision set]
        T02[T-02: Artifact serializer]
        T03[T-03: Pin generated_at]
    end

    subgraph Wave2[Wave 2 - Seam]
        T04[T-04: extract/build split]
        T05[T-05: Prove determinism]
    end

    subgraph Wave3[Wave 3 - Sources]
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
- **Critical path:** T-02 → T-04 → T-06 → T-07 → T-10 → T-11 → T-12 (~24h)

---

## Phase exit criteria

Every comparison after T-05 is against `baseline.json`, **not** against the committed wordlist —
the committed file contains two entries the build cannot yet produce.

| After | Build output must be                                                                   | Meaning                                          |
| ----- | -------------------------------------------------------------------------------------- | ------------------------------------------------ |
| T-05  | committed wordlist **minus** `ku` (conj) and `y`, nothing else → saved as the baseline | refactor changed nothing; #173 shown empirically |
| T-06  | byte-identical to `baseline.json`                                                      | source migration is behaviour-preserving         |
| T-07  | baseline + `kaza.alupec_verified` false → true, only                                   | #174 fixed, nothing else moved                   |
| T-10  | committed wordlist + `kaza` flip; both `ku` records present                            | #173 reconciled; build now reproduces truth      |
| T-12  | unchanged, and provably un-hand-editable                                               | #173 closed by construction                      |

---

## Summary

| Wave      | Tasks            | Effort   | Dependencies |
| --------- | ---------------- | -------- | ------------ |
| 1         | T-01, T-02, T-03 | S, M, S  | none         |
| 2         | T-04, T-05       | M, S     | Wave 1       |
| 3         | T-06, T-07       | L, M     | Wave 2       |
| 4         | T-08, T-09       | M, S     | Wave 3       |
| 5         | T-10, T-11, T-12 | M, M, S  | Wave 4       |
| **Total** | **12**           | **~31h** |              |
