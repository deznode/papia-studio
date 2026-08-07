# Wave 1 Context — Lexicon Build Pipeline

**Spec:** 064-lexicon-build-pipeline
**Wave:** 1 of 5
**Generated:** 2026-08-03
**Session:** completed

---

## Feature Summary

Make `packages/text-core/src/alupec/alupec-wordlist.json` a strictly generated build output whose
inputs are ordered, checked-in sources with declared authority and provenance, and prove it in CI.
Implements ADR-0032 Spec 1; closes #173 and #174.

**Spec path:** `arkhe/specs/064-lexicon-build-pipeline/`

---

## Architecture Overview

Option A — ordered `SOURCES` constant + generalized merge driver. The pipeline splits at
`extract_from_docling()`, its only PDF-dependent stage; that boundary is persisted as a committed
artifact so `build` runs from checked-in state without the (unredistributable) PDF or docling.

Three sources, and the two curator sources have **opposite** authority relative to extraction:
`supplemental-words.json` at `FILL_GAPS` (below — gap recovery, loses on collision) and
`wordlist-additions.json` at `CURATOR_OVERRIDE` (above — normative correction, wins on collision).

---

## Completed Wave 1 Summary

### Tasks Completed

| Task | Title                             | Effort | Status    |
| ---- | --------------------------------- | ------ | --------- |
| T-02 | Frozen-artifact serializer/loader | M      | COMPLETED |
| T-03 | Remove implicit `generated_at`    | S      | COMPLETED |

### Files Changed

```
M  packages/data-pipeline/src/extract_dictionary.py     (+136)
M  packages/data-pipeline/tests/test_extract_dictionary.py  (+145)
M  arkhe/specs/064-lexicon-build-pipeline/tasks.md      (resequencing + status)
M  arkhe/specs/064-lexicon-build-pipeline/plan.md       (T-01 rationale)
```

### Test Status

- **Tests added:** 12 (11 artifact + 1 `generated_at` guard)
- **Tests passing:** 164/164
- **Gates:** `ruff check` clean · `ruff format --check` clean · `mypy src` clean

### Commits

```
ffb97b1 feat(data-pipeline): spec 064 Wave 1 — frozen extraction artifact (T-02, T-03)
```

### Key Decisions

- **The artifact re-adds `variants` explicitly.** `WordEntry.variants` is `exclude=True` (ADR-0011
  v2 cutover) yet is live input to `clean_entries`, `deduplicate_entries`, and
  `blank_leaked_glosses`. A plain `model_dump()` drops it and the rebuilt corpus silently loses all
  `[GLOSS LEAKAGE]` tagging and variant dedup — no error, just a quietly different corpus. Covered
  by `test_blank_leaked_glosses_still_fires_after_roundtrip`, which asserts the field is still
  _usable_ downstream rather than merely present.
- **`generated_at` now means "when the source was extracted", not "when the build ran."** Once T-04
  lands it comes from the artifact's provenance and is stable across rebuilds.
- **Provenance stores the PDF filename only, never a path** — a machine-local path in a committed
  artifact would be both noise and a small information leak.
- **`sort_keys=True` + trailing newline** on the artifact, so re-extraction diffs are reviewable.

### Notes

`SUPPLEMENTAL_WORDS` is still a Python constant — T-06 migrates it. The docling imports remain at
module top level (`:36-38`), so importing the module still requires docling installed; T-04 must
defer them into `extract_from_docling()` to satisfy its "build runs with docling uninstalled"
criterion.

---

## Confessions — Wave 1

### T-02: Frozen-artifact serializer and loader

- **Shortcuts**: None.
- **Assumptions**: That pydantic's `exclude=True` affects only serialization and not validation, so
  `WordEntry(**data)` accepts a `variants` key on load. Verified by the round-trip test rather than
  assumed. Also assumes `importlib.metadata.version("docling")` resolves in the extract environment;
  falls back to `"unknown"` rather than raising, so a missing docling degrades the provenance record
  instead of breaking extraction.
- **Uncertainties**: The artifact has never been produced from the real PDF — every test uses
  synthetic fixtures. Size, diff legibility at ~3,200 entries, and whether `extract_from_docling`
  output round-trips cleanly at scale are all unverified until T-04 runs it for real. If the file
  turns out to be unwieldy, the format decision is worth revisiting before it is committed.
- **Deviations**: None from plan.md.

### T-03: Remove implicit `generated_at`

- **Shortcuts**: None.
- **Assumptions**: That `main()` is the only production `WordList` constructor. Confirmed by grep —
  the only other constructions are in tests, which were updated.
- **Uncertainties**: None material.
- **Deviations**: **Scope narrowed from the written task.** The original criteria demanded that two
  consecutive builds produce identical `generated_at`. That is not achievable in Wave 1: while
  `main()` still performs the extraction itself, "now" genuinely _is_ the extraction time, so
  non-determinism there is correct rather than a bug. The determinism assertion moved to T-05, where
  `build` is separated from `extract`. `tasks.md` was amended to record this rather than silently
  ticking a criterion that was not met.

---

## Wave Review Result

**Stage 1 (Spec Compliance)**: PASS — all T-02 criteria met; T-03 met as amended, with the deferred
criterion explicitly marked `[ ]` and reassigned to T-05.
**Stage 2 (Code Quality)**: PASS — ruff, ruff-format, and mypy clean; tests colocated with existing
conventions; the one subtle behaviour (`variants` re-add) carries an explanatory docstring.
**Verdict**: APPROVED WITH NOTES
**Notes**: The artifact format is unexercised against real data — see T-02 uncertainties. T-04
should treat the first real `extract` run as a format review checkpoint, not just a mechanical step.
**Fix cycles**: 0

---

## Next Wave: Wave 2

### Tasks

| Task | Title                                      | Effort | Dependencies Met? |
| ---- | ------------------------------------------ | ------ | ----------------- |
| T-04 | Split `main()` into `extract` / `build`    | M      | Yes (T-02 done)   |
| T-05 | Prove determinism; capture `baseline.json` | S      | Yes (T-03 done)   |

### Files to Modify

```
packages/data-pipeline/src/extract_dictionary.py
packages/data-pipeline/data/extraction-stage1.json      (new, committed)
packages/data-pipeline/README.md                        (command docs)
packages/data-pipeline/tests/test_extract_dictionary.py
arkhe/specs/064-lexicon-build-pipeline/baseline.json    (new, committed)
```

### Prerequisites

- **`docs/english-kriolu-dictionary.pdf` must be present locally.** T-04 performs the single docling
  run that produces the committed artifact — the only PDF-dependent step in the entire spec. Every
  task after it reads checked-in state.
- Defer the module-level docling imports (`:36-38`) into `extract_from_docling()`.
- **T-05's expected result is a diff, not a match.** `build` output must differ from the committed
  wordlist by exactly two entries — the `ku` conjunction and `y` — because those exist only in the
  generated file, put there by #171. That diff _is_ #173, demonstrated. Anything more means
  something in Wave 1–2 changed the corpus.

---

## Git State

- **Branch:** `main`
- **Last commit:** `ffb97b1 feat(data-pipeline): spec 064 Wave 1 — frozen extraction artifact`
- **Diff stat:** 364 insertions, 74 deletions, 4 files changed

---

## Resume Instructions

To continue from Wave 2:

```bash
/core:develop @arkhe/specs/064-lexicon-build-pipeline/
```

---

## Session Metadata

- **Waves completed:** 1 of 5
- **Total tasks completed:** 2 of 12
- **Tasks deferred:** 0 (T-01 resequenced Wave 1 → Wave 3, not deferred)
- **Remaining waves:** 2–5
