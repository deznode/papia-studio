# Wave 5 Context — Lexicon Build Pipeline

**Spec:** 064-lexicon-build-pipeline
**Wave:** 5 of 5
**Generated:** 2026-08-04
**Session:** T-10 and T-11 complete; T-12 blocked on operator authorization

---

## Feature Summary

Make `alupec-wordlist.json` a strictly generated build output whose inputs are ordered, checked-in
sources with declared authority and provenance, and prove it in CI. ADR-0032 Spec 1; closes
#173/#174.

**Spec path:** `arkhe/specs/064-lexicon-build-pipeline/`

---

## Completed Wave 5 Summary

### Tasks

| Task | Title                                        | Effort | Status                     |
| ---- | -------------------------------------------- | ------ | -------------------------- |
| T-10 | Reconcile the #171 hand-patch (`i`/`ku`/`y`) | M      | COMPLETED                  |
| T-11 | PR-blocking CI reproducibility gate          | M      | COMPLETED                  |
| T-12 | Prove the gate actually fails                | S      | **BLOCKED** — needs a push |

### The headline result

**`alupec-wordlist.json` is now reproducible from checked-in inputs, and the array is fully sorted
for the first time.** The three #171 records were sitting in an unsorted tail — indices 3193–3195,
appended after the sorted body. That is the fingerprint of a surgical patch, and it was visible in
the file the whole time.

The regenerated wordlist adds and removes **zero entries**. Both `ku` records survive. The only
field changes are `kaza`'s two, accepted at the Wave 3 checkpoint.

### Test Status

- **Tests added:** 9 (221 total, up from 212)
- **Tests passing:** 221 data-pipeline · 51 inference · 1,057 text-core
- **Gates:** `ruff check .` clean · `ruff format --check` clean · `mypy` clean
- Both CI gates **rehearsed locally**: pass clean, fail on each probe with a readable diff, pass on
  revert

### Files

```
M  .github/workflows/ci.yml                        (lexicon-repro job; data-pipeline tests; paths-ignore)
M  arkhe/audit/wordlist-additions.json             (+ i, ku conj, y)
M  packages/text-core/src/alupec/alupec-wordlist.json   (REGENERATED — first shipped-output change)
M  packages/data-pipeline/pyproject.toml           (docling -> [extract] extra; mypy config)
M  packages/data-pipeline/src/extract_dictionary.py (_new_sense; docling ImportError message)
M  packages/data-pipeline/README.md                (uv sync --extra extract)
M  docs/skrebe/20-architecture/lexicon-sources.md  (_new_sense section)
M  pyproject.toml                                  (mypy override for docling)
M  uv.lock
```

---

## ⚠️ T-12 needs authorization: it requires pushing probe commits

T-12's criteria are explicitly about **CI runs with linked URLs** — "a gate that has never failed is
not known to work", and per EVIDENCE-GATES, "the gate should catch this" is not evidence.

Producing that evidence means pushing a branch with deliberately broken files to GitHub and letting
CI fail twice. That is outward-facing and not something to do unasked.

**What is already proven, locally, against the real tree:**

| Probe                                        | Result                                           |
| -------------------------------------------- | ------------------------------------------------ |
| Clean tree                                   | both gates pass                                  |
| `"english": "Zebra"` → `"Zebrb"` in wordlist | **Gate 1 fails**, prints the offending diff hunk |
| `zebra` → `zebrb` in `kea.txt`               | **Gate 2 fails**, prints the offending diff hunk |
| Revert both                                  | both gates pass again                            |

What the local rehearsal cannot establish: that the gates behave the same on `ubuntu-latest` against
a macOS-produced artifact. **That cross-machine check is the one Wave 2 explicitly deferred to
T-11** ("determinism holds across machines — verified by the CI gate"), so it is still open.

---

## Findings

### 1. The `ku` conjunction could not be added by any existing mechanism

Wave 4 predicted this; it turned out to be exactly as blocking as feared. `CURATOR_OVERRIDE` merges
on the bare headword and the append path fires **only when the headword is absent**. `ku` (noun,
"butt") comes from extraction, so a curator record for the conjunction would have overwritten the
noun — destroying a real word, which FR-003 forbids outright.

Added `_new_sense`, an opt-in curator key that says _append as an additional record rather than
merging_. Deliberately **not** sense-aware keying, which FR-002 defers to ADR-0032 Spec 2: the merge
key is still the bare headword and every record that does not opt in behaves exactly as before. It
is an escape hatch, not a contract change.

Verified by removing the handling: the build drops to **3,195 entries with the `ku` noun gone**, and
two tests fail.

### 2. The gate's first implementation did not fail, and only a local rehearsal caught it

Gate 2 was written as `pnpm build:cspell-dict && git diff --exit-code -- kea.txt`. It looked
obviously correct. It is not: `build:cspell-dict` **rewrites the file in place**, so a hand-edit that
has not been committed is clobbered before `git diff` runs, and the gate passes.

It would have worked in CI, where the edit arrives committed — so this would have shipped as a gate
that appears to work, cannot be rehearsed locally, and silently passes in the one situation a
developer would use to test it. Reimplemented as snapshot-then-`diff -u`, which fails in both cases.

**This is the entire argument for T-12 existing**, reproduced in miniature before ever reaching CI.

### 3. `docling` had to become an optional extra for the gate's claim to be true

FR-007 requires the gate job to install neither docling nor the PDF. But docling was a **hard
dependency** of `papia-data-pipeline`, so any `uv sync` pulled it (and its torch/transformers tail).
The lazy import made the _code_ independent of docling; the _dependency graph_ was not.

Moved to `[project.optional-dependencies] extract`. `build` now runs in an environment where
`import docling` genuinely fails, and the gate job asserts that rather than assuming it. Two
follow-on fixes this forced:

- `build_converter()` now catches `ImportError` and names the fix (`uv sync --extra extract`),
  instead of a bare `ModuleNotFoundError`.
- mypy needed a `docling.*` `ignore_missing_imports` override — which exposed that **mypy run from
  inside `packages/data-pipeline` was never strict at all.** mypy does not walk up to the repo root
  for config, and the package's `pyproject.toml` had no `[tool.mypy]` section. Every previous wave's
  "mypy src clean" was a weaker check than it appeared. Config added to the package so it is strict
  from either directory.

### 4. `paths-ignore` made T-09's "drift fails CI" untrue

`ci.yml` ignored `docs/**`, `**/*.md` and `**/README*`. Both files carrying the parity-tested source
table are matched by those filters, so a PR editing **only** the tables skipped CI entirely and the
parity test could never fail on the exact change it exists to catch.

Removed the filters. Every doc PR now runs CI — slower, but the alternative is a test that cannot
fire. **This is a repo-wide CI policy change made from inside one spec; flagging it explicitly so it
can be reverted if the cost is unwelcome.**

### 5. The data-pipeline test suite was never running in CI

`test-python` only ran `pytest` in `packages/inference`. All 221 data-pipeline tests — the merge
policies, the parity check, the gloss-leakage counts — ran only on developer machines. Added to the
job.

---

## Confessions — Wave 5

### T-10: Reconcile the #171 hand-patch

- **Shortcuts**: None.
- **Assumptions**: That `_new_sense` is the proportionate answer rather than sense-aware keying. The
  spec's own technical note offered "add the conjunction via the append path or reorder so the
  intended record is targeted", and neither works as written — the append path is unreachable for an
  existing headword and there is nothing to reorder, since the conjunction did not exist. So this is
  a **new mechanism the task did not specify**. It is opt-in and additive, but it is an invention.
- **Uncertainties**: `_new_sense` has no guard against misuse. A curator who meant to _correct_ an
  entry and set the flag gets a duplicate headword rather than an error — there is no way to tell the
  two intents apart from the record alone. Documented ("use it only for a genuinely distinct sense"),
  not enforced.
- **Deviations**: `generated_at` changes from `2026-05-02T17:38:38` (the #171 patch) to the
  artifact's `2026-08-04T03:05:19`. Confirmed nothing reads it — it is type-only in `wordlist.ts` —
  which closes the Wave 2 uncertainty about whether any consumer treats it as build time.

### T-11: CI reproducibility gate

- **Shortcuts**: None.
- **Assumptions**: That the gates behave identically on `ubuntu-latest`. **Unverified**, and it is
  the assumption T-12 exists to kill. Cross-machine determinism has been assumed since Wave 2.
- **Uncertainties**: Diff output is truncated to 60,000 characters in the job summary. A large
  regression will be clipped — the full `diff -u` is still in the raw log, but the summary is what
  people read. No `log()`-style note is emitted when truncation happens.
- **Deviations**: Three changes beyond the task's stated scope, each because a stated criterion was
  otherwise false: docling → optional extra (FR-007's "installs neither"), `paths-ignore` removal
  (T-09's "drift fails CI"), and adding data-pipeline tests to CI. The mypy strictness fix was
  collateral from the first.

### T-12: Prove the gate fails

- **Status**: Not attempted. Requires pushing probe commits to the remote, which is outward-facing.
- **Partial evidence**: The full probe sequence has been rehearsed locally and is recorded above —
  including one genuine gate bug it caught. That is not a substitute for the linked CI runs the
  criteria ask for.

---

## Wave Review Result

**Stage 1 (Spec Compliance)**: PASS for T-10 and T-11. T-12 incomplete by design, not by omission.
FR-003 is met in full: all three records reproduce, both `ku` records survive, `i` keeps
`alupec_verified: false`, and the entry/unique-word gap is still exactly one.
**Stage 2 (Code Quality)**: PASS — all gates clean; the `_new_sense` mechanism is guarded by tests
verified to fail when it is removed.
**Verdict**: APPROVED WITH NOTES
**Notes**: `_new_sense` is a mechanism the task did not specify (T-10 confession). Three
out-of-scope changes were needed to make stated criteria true (T-11 confession), one of which is a
repo-wide CI policy change. T-12 awaits authorization to push.
**Fix cycles**: 1 (Gate 2 reimplemented after the local rehearsal showed it could not fail)

---

## Remaining work

1. **T-12** — push probe commits, link the two failing runs, revert. Needs operator go-ahead.
2. **Commit Wave 5.** Nothing in this wave is committed yet.
3. **Spec close-out** — `spec.md` status is still `Draft`; flip to Complete once T-12 lands.
4. Consider filing the follow-up from `collision-set.md` §Findings-2: five colliding headwords
   resolve to a `[GLOSS LEAKAGE]`, `confidence: 0.0` extraction record while a correct hand-written
   gloss sits unused in the supplemental source (`lobu` ships as "Gecko", should be "Godchild").

---

## Git State

- **Branch:** `feat/064-lexicon-build-pipeline`
- **Last commit:** `d3e07fa` (Wave 5 — T-10, T-11)
- **All of spec 064 moved off `main` (2026-08-04).** Waves 1–4 had been committed straight to
  `main`, but none of it was ever pushed, so all 11 commits — including `43dcc28`, the ADR-0032
  adoption that opens the program — were moved onto this branch and `main` was reset to
  `origin/main` (`9502f3f`). No remote history was rewritten; nothing was lost.
- **Not pushed.** T-12 is what needs the push.

---

## Resume Instructions

```bash
/core:develop @arkhe/specs/064-lexicon-build-pipeline/
```

---

## Session Metadata

- **Waves completed:** 5 of 5 (T-12 outstanding)
- **Total tasks completed:** 11 of 12
