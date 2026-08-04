# Wave 2 Context — Lexicon Build Pipeline

**Spec:** 064-lexicon-build-pipeline
**Wave:** 2 of 5
**Generated:** 2026-08-03
**Session:** completed

---

## Feature Summary

Make `alupec-wordlist.json` a strictly generated build output whose inputs are ordered, checked-in
sources with declared authority and provenance, and prove it in CI. ADR-0032 Spec 1; closes
#173/#174.

**Spec path:** `arkhe/specs/064-lexicon-build-pipeline/`

---

## Completed Wave 2 Summary

### Tasks Completed

| Task | Title                                      | Effort | Status    |
| ---- | ------------------------------------------ | ------ | --------- |
| T-04 | Split `main()` into `extract` / `build`    | M      | COMPLETED |
| T-05 | Prove determinism; capture `baseline.json` | S      | COMPLETED |

### The headline result

`build` produces **3,193 entries**. The committed wordlist has **3,196**. The difference is
**exactly three entries — `i`, `ku` (conj), `y` — with zero invented entries and zero field diffs
across all 3,193 shared entries.**

That is both halves of what Wave 2 had to establish: the refactor changed nothing, and #173 is real
and now measured rather than argued.

### Test Status

- **Tests added:** 4 (build determinism / purity)
- **Tests passing:** 168/168
- **Gates:** `ruff check` clean · `ruff format --check` clean · `mypy src` clean
- Suite runtime dropped 8.9s → 0.2s once the docling import was deferred

### Artifact

```
packages/data-pipeline/data/extraction-stage1.json   1.5 MB, 70,200 lines, 3,957 entries
provenance: english-kriolu-dictionary.pdf @ sha256 ee69a9f3…4158a
            docling 2.92.0 · extractor 2.0.0 · extracted 2026-08-04T03:05:19Z
```

---

## Findings

### 1. Three hand-patched entries, not two (corrects Phase 0–1 and ADR-0032)

Phase 0–1 recorded the #171 hand-patch as `ku` and `y`. It is `i`, `ku` and `y`. The omission came
from enumerating `alupec_verified: true` records — `i` is `alupec_verified: false` with
`confidence: 1.0`, deliberately _attested but not endorsed_, so it fell outside the filter. **Issue
#173's own title says "i/y/ku conjunction entries" and was correct the whole time.**

T-10 must migrate all three, and must preserve `i`'s `alupec_verified: false` — flipping it would
assert a normative claim the curator explicitly declined to make.

### 2. `variants` matters more than the design assumed

**1,401 of 3,957 artifact entries (35%) carry non-empty `variants`.** A plain `model_dump()` would
have dropped every one, and `blank_leaked_glosses` would have tagged nothing instead of 755 entries
across 87 signatures. The Wave 1 decision was correct and the margin was not narrow.

### 3. Two in-process aliasing bugs — found by verification, not by reading

Both were pre-existing hazards that only surface once `build_wordlist()` is callable more than once
per process, which is new as of T-04:

- **`SUPPLEMENTAL_WORDS` merged by reference.** A curator source extending `kaza` wrote
  `orthographic_variants: ["kasa"]` onto the module-level constant.
- **`entries = list(raw_entries)` was a shallow copy.** `clean_entries` and `blank_leaked_glosses`
  mutate `WordEntry` objects in place, so the first build rewrote the caller's entries. Observed:
  a second build from one `load_artifact()` result tagged **0** leakage signatures instead of 755.

Both fixed by deep-copying. Both now guarded by tests **verified to fail when the fix is reverted.**

### 4. The artifact was blanket-gitignored

`.gitignore:84`'s `data/` rule (intended for ML training data) captured
`packages/data-pipeline/data/`. `git add` would have silently skipped the artifact — and the
artifact is the entire source-of-record, so the spec would have broken quietly. Added a scoped
negation; verified other `data/` directories remain ignored. Same collateral-exclusion pattern as
the PDF under `*.pdf`.

### 5. Prettier would have made the T-11 gate impossible to pass

The pre-commit hook ran prettier over both new JSON files and reformatted them — prettier collapses
short arrays (`"synonyms": ["konki"]`) where `json.dump(indent=2)` expands them. The committed
copies stopped matching generator output immediately.

This is fatal for a byte-comparison gate, and not in an obvious way: prettier rewrites the
committed file on **every** commit, while the gate compares against **fresh** generator output. The
gate would have failed permanently, and the natural-looking "fix" would be to weaken the comparison.

The repo already knew this — `.prettierignore` carries a comment on
`packages/text-core/src/alupec/alupec-wordlist.json` describing the same failure verbatim. The two
new generated files needed the same entry. Both were then re-serialized through their generators and
verified byte-exact.

**Generalization for T-11:** any file the gate compares must be in `.prettierignore`, and adding a
new generated artifact means adding it in three places — `.gitignore` (if a blanket rule catches
it), `.prettierignore`, and the gate itself.

---

## Confessions — Wave 2

### T-04: `extract` / `build` split

- **Shortcuts**: None.
- **Assumptions**: That `extract`'s output is equivalent to what the old single-shot `main()`
  produced at stage 1. Not directly provable — the old code path no longer exists — but strongly
  implied by the downstream result: identical stage counts (755/87 leakage, 1,105 typed variants,
  5 new + 1 extended additions) and zero field diffs on 3,193 entries.
- **Uncertainties**: The 1.5 MB / 70,200-line artifact is committed. It is diff-legible per line but
  a full re-extraction will produce an unreviewable diff. That is inherent to freezing an extraction
  and is what the provenance header exists to compensate for, but nobody has yet reviewed a real
  re-extraction diff.
- **Deviations**: `--input`/`--output` no longer live on a single parser — `extract` takes
  `--input`/`--artifact`, `build` takes `--artifact`/`--output`. The bare
  `uv run python -m src.extract_dictionary` invocation **no longer works**; a subcommand is
  required. Updated `README-SKREBE.md`, the package README, and the module docstring.

### T-05: Determinism

- **Shortcuts**: **One, and it was caught.** My first pass at the determinism tests used fixtures too
  small to reach the mutation paths — `blank_leaked_glosses` needs ≥3 colliding parents, and the
  supplemental mutation needs a curator source. The tests passed identically with and without the
  fixes, i.e. they were theater. I only discovered this by reverting each fix to check the tests
  failed. They are now rewritten with fixtures that reach the paths, and each is verified to fail
  when its fix is reverted. **Any test asserting an invariant should be shown failing at least
  once.**
- **Assumptions**: That determinism holds across machines. Only same-machine repetition is proven;
  dict-ordering and locale effects would show up cross-platform. T-11's CI gate is the real test —
  it runs `build` on ubuntu-latest against a macOS-produced artifact.
- **Uncertainties**: `generated_at` is now the artifact's `extracted_at`, so it changes only on
  re-extraction. Whether any consumer treats it as "when the wordlist was built" is unchecked;
  nothing in-repo appeared to read it.
- **Deviations**: None.

---

## Wave Review Result

**Stage 1 (Spec Compliance)**: PASS — T-04 and T-05 criteria met; FR-001's `variants` criterion
confirmed against real data (35% of entries affected).
**Stage 2 (Code Quality)**: PASS — gates clean; `build_wordlist()` is now a pure function, which is
what makes the CI gate expressible at all.
**Verdict**: APPROVED WITH NOTES
**Notes**: The re-extraction diff remains unreviewed (T-04 uncertainty). Cross-machine determinism
is assumed until T-11.
**Fix cycles**: 1 (determinism tests rewritten after they were found not to guard anything)

---

## Next Wave: Wave 3

### Tasks

| Task | Title                                            | Effort | Dependencies Met? |
| ---- | ------------------------------------------------ | ------ | ----------------- |
| T-01 | Establish the `SUPPLEMENTAL_WORDS` collision set | S      | Yes (T-04 done)   |
| T-06 | `SOURCES` / `MergePolicy`; migrate supplemental  | L      | After T-01        |
| T-07 | Additions → `CURATOR_OVERRIDE` (`exclude_unset`) | M      | After T-06        |

### Prerequisites

- **No PDF needed from here on.** T-01 is now a set-intersection against the committed artifact.
- **T-06's exit criterion is a zero diff** against `baseline.json`.
- **T-07's exit criterion is a one-entry diff** — `kaza` gaining `alupec_verified: true`.
- Wave 2 gave a concrete prior for T-01: `build` reports "Wordlist additions: 5 new entry(ies),
  1 existing entry(ies) extended" — the 1 extended is `kaza`, i.e. #174's casualty, confirming the
  collision is real. The supplemental-vs-extraction collision count is still unmeasured.

---

## Git State

- **Branch:** `main`
- **Baseline:** `arkhe/specs/064-lexicon-build-pipeline/baseline.json` (1.1 MB) — the reference for
  every later wave. Compare against this, **not** the committed wordlist.

---

## Resume Instructions

```bash
/core:develop @arkhe/specs/064-lexicon-build-pipeline/
```

---

## Session Metadata

- **Waves completed:** 2 of 5
- **Total tasks completed:** 4 of 12
- **Remaining waves:** 3–5
