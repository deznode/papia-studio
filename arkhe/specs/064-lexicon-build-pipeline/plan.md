# Lexicon Build Pipeline Implementation Plan

**Spec:** 064-lexicon-build-pipeline
**Created:** 2026-08-03
**Architecture:** Option A — ordered `SOURCES` constant + generalized merge driver
**Implements:** ADR-0032 Spec 1

---

## Overview

Split the extraction pipeline at its only PDF-dependent stage, persist that boundary as a committed
artifact, and rebuild the wordlist from the artifact plus an explicitly-ordered list of curator
sources — each declaring an authority rank and a merge policy. A PR-blocking CI gate byte-compares
the result, so the checked-in wordlist can no longer diverge from its inputs.

Option A was chosen over a declarative manifest (Option B) because the manifest's per-source policy
column would be near-constant across today's three sources; it becomes worth building when Spec 2
adds mined candidates with a genuinely different lifecycle. Option C (one consolidated curation
file) was rejected outright once Phase 2 analysis showed the two curator sources need **opposite**
authority relative to extraction — see the finding below.

---

## Critical finding: the two curator sources have opposite authority

`main()` currently does `entries.extend(SUPPLEMENTAL_WORDS)` (`:1153`) and then
`deduplicate_entries()` (`:616`), which **keeps the first occurrence**. Extraction entries precede
the extend, so on a headword collision the _extraction_ record wins and the supplemental record is
discarded — except its `variants`, which are merged in.

Indicative evidence: of 35 `SUPPLEMENTAL_WORDS` entries parsed, 18 ship with a `confidence` other
than their declared `0.9` (values of `0.0`, `0.95`, `1.0` set by `verify_entries()` at stage 3, which
runs _before_ the extend). That is the signature of the extraction record winning.

**Consequence.** Converting `SUPPLEMENTAL_WORDS` into a curator source with override semantics
would flip `confidence` — and `english`, `pos`, `dialect` — on roughly 18 entries, violating
FR-004's behaviour-preservation criterion. The correct model is:

| Source                    | Rank vs. extraction | Policy             | Meaning                                      |
| ------------------------- | ------------------- | ------------------ | -------------------------------------------- |
| `supplemental-words.json` | **below**           | `FILL_GAPS`        | recover extraction losses; lose on collision |
| extraction artifact       | base                | —                  | the corpus                                   |
| `wordlist-additions.json` | **above**           | `CURATOR_OVERRIDE` | normative correction; win on collision       |

This is why "curation is a source" is not one rank but two: _supplementing_ an extraction and
_correcting_ one are different acts with different authority, and the current code encodes that
distinction accidentally, through list position and dedup order, rather than by declaration.

**Verification required before implementation.** The 18-entry figure is a proxy — it infers
collision from a confidence mismatch and the parse recovered 35 of 36 entries. T-01 must establish
the true collision set by intersecting the supplemental headwords against the frozen artifact —
which is why it is sequenced after T-04 rather than in Wave 1: once the artifact exists this is a
set operation over checked-in JSON, needing neither the PDF nor docling. Treat the number as
motivation, not as a baseline.

---

## Technical Architecture

### Component Structure

```
  docs/english-kriolu-dictionary.pdf        (gitignored, licensing)
            │
            │  `extract` — the ONLY docling consumer, run by hand
            ▼
  packages/data-pipeline/data/extraction-stage1.json     ← FROZEN ARTIFACT (committed)
    · output of extract_from_docling()
    · `variants` force-serialized (overrides WordEntry exclude=True)
    · provenance header: pdf sha256 · docling version · extractor version · timestamp
            │
            │  `build` — pure, no PDF, no docling
            ▼
  ┌─────────────────────────────────────────────────────────────┐
  │  SOURCES (ordered, each: name · rank · path · policy · why)  │
  │    rank -1  supplemental-words.json      FILL_GAPS           │
  │    rank  0  extraction-stage1.json       BASE                │
  │    rank +1  wordlist-additions.json      CURATOR_OVERRIDE    │
  └─────────────────────────────────────────────────────────────┘
            │
            ▼
  packages/text-core/src/alupec/alupec-wordlist.json      ← generated, CI-gated
            │
            │  build-cspell-dict.mjs  (unchanged)
            ▼
  packages/cspell-kea/kea.txt                             ← generated, CI-gated
```

### Data Flow — `build` stage order (unchanged from today)

| Step | Today                                | After                                                 |
| ---- | ------------------------------------ | ----------------------------------------------------- |
| 1    | `extract_from_docling(pdf)`          | `load_artifact()` — reads frozen JSON                 |
| 2    | `clean_entries()`                    | unchanged                                             |
| 3    | `verify_entries()`                   | unchanged                                             |
| 4    | `entries.extend(SUPPLEMENTAL_WORDS)` | `merge_source(entries, SUPPLEMENTAL)` `FILL_GAPS`     |
| 5    | `deduplicate_entries()`              | unchanged                                             |
| 6    | `blank_leaked_glosses()`             | unchanged                                             |
| 7    | `apply_typed_variants_from_csv()`    | unchanged                                             |
| 8    | `apply_wordlist_additions()`         | `merge_source(entries, ADDITIONS)` `CURATOR_OVERRIDE` |
| 9    | sort + `WordList(...)`               | `generated_at` pinned                                 |

Stage order is load-bearing (additions must run after the typed-variant pass so they can extend
freshly-populated lists) and does not change.

### Merge policy semantics

```python
class MergePolicy(StrEnum):
    BASE             = "base"              # establishes the entry list
    FILL_GAPS        = "fill-gaps"         # new headwords only; existing untouched but variants union
    CURATOR_OVERRIDE = "curator-override"  # explicitly-set fields win; lists union
```

`CURATOR_OVERRIDE` must use pydantic's `model_fields_set` / `exclude_unset=True` so that a field the
curator **omitted** does not clobber the existing value with a `WordEntry` default
(`alupec_verified=False`, `confidence=0.8`, `dialect="badiu"`). This is the FR-002 subtlety.

`FILL_GAPS` must reproduce today's `extend` + `dedup-keep-first` exactly, including the
variant-merge side effect at `:625`.

### Key Files

| File                                                      | Purpose                                                                       |
| --------------------------------------------------------- | ----------------------------------------------------------------------------- |
| `packages/data-pipeline/src/extract_dictionary.py`        | Split into `extract` / `build`; add `Source`, `MergePolicy`, `merge_source()` |
| `packages/data-pipeline/data/extraction-stage1.json`      | **New.** Frozen artifact, committed                                           |
| `packages/data-pipeline/data/supplemental-words.json`     | **New.** 36 entries migrated out of the Python constant                       |
| `arkhe/audit/wordlist-additions.json`                     | Gains `ku` (conj) and `y`; stays the override source                          |
| `packages/text-core/src/alupec/alupec-wordlist.json`      | Generated output; hand-edits now fail CI                                      |
| `packages/cspell-kea/kea.txt`                             | Generated output; brought under the gate                                      |
| `.github/workflows/ci.yml`                                | Reproducibility gate steps                                                    |
| `packages/data-pipeline/tests/test_extract_dictionary.py` | Merge-policy + round-trip + `kaza` regression tests                           |
| `docs/skrebe/20-architecture/lexicon-sources.md`          | **New.** Curator-facing source order; parity-tested vs `SOURCES`              |

---

## Implementation Phases

### Phase 1: Foundation — make the current output reproducible

Goal: the pipeline reproduces today's wordlist byte-for-byte, with no corpus change.

- Add the frozen artifact writer/reader, with `variants` force-serialized and a provenance header
- Split `main()` into `extract` / `build` subcommands; stage order untouched
- Pin `generated_at`; empirically verify stage 2–9 determinism (two runs, byte compare)
- Establish the true `SUPPLEMENTAL_WORDS` collision set by instrumentation, not inference

**Exit criterion: `build` reproduces the current `alupec-wordlist.json` byte-for-byte** — with
`ku`/`y` still absent, since FR-003 has not run yet. This is the honest baseline; it proves the
refactor is behaviour-preserving before any content changes.

### Phase 2: Sources — declare authority

- Introduce `Source`, `MergePolicy`, `merge_source()`
- Migrate `SUPPLEMENTAL_WORDS` → `supplemental-words.json` at `FILL_GAPS` (byte-identical output)
- Convert `apply_wordlist_additions()` to `merge_source(..., CURATOR_OVERRIDE)` with
  `exclude_unset` semantics
- Write the curator-facing source-order doc + the parity test

**Exit criterion:** output changes in exactly one way — `kaza` gains `alupec_verified: true`
(FR-002). Any other diff is a bug.

### Phase 3: Reconciliation and gating

- Add `ku` (conjunction) and `y` to `wordlist-additions.json` with `_source_note` provenance
- Regenerate; review the wordlist diff entry-by-entry; confirm both `ku` records survive and the
  entry/unique-word gap stays exactly one
- Add the CI gate (both hops), PR-blocking, with diff output on failure
- Prove the gate: a deliberate one-character edit of the wordlist fails it; likewise `kea.txt`

**Exit criterion:** gate green on a clean tree, red on a hand-edit. #173 and #174 closed.

---

## Dependencies & Risks

### Dependencies

- `pydantic>=2.0` (already present) — required for `model_fields_set` / `exclude_unset`
- `docling>=2.0` becomes `extract`-only; must not be installed in the gate job
- The PDF stays gitignored; nothing in CI may reference it
- Soft dep `classify-variants.mjs` → `variant-classification.csv` → build is unchanged

### Risks

| Risk                                                                                                                                | Mitigation                                                                                                                               |
| ----------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------- |
| **`variants` dropped from the artifact** — silently disables `[GLOSS LEAKAGE]` tagging and variant dedup, with no error             | Force-serialize; round-trip test; assert `blank_leaked_glosses` still tags the expected entries. Called out as an FR-001 criterion       |
| **Supplemental migration flips ~18 entries** if given override semantics                                                            | `FILL_GAPS` policy; Phase 2 exit criterion is a one-entry diff (`kaza` only). Establish the real collision set in Phase 1 first          |
| **`exclude_unset` misuse** silently downgrades `confidence` to the 0.8 default                                                      | Explicit test: addition omitting `confidence` vs. existing `0.9` entry                                                                   |
| **Determinism beyond `generated_at`** — dict ordering, set serialization, locale, docling version. Only the timestamp was confirmed | Prove empirically (two local runs) _and_ cross-machine (CI gate against a locally-built artifact). Fix and name anything found           |
| **Homograph-lossy merge key** — `by_word` keeps the last record, so a curator entry for `ku` targets an arbitrary sense             | Out of scope by decision; documented in FR-002 and in the curator doc. Constrains ADR-0032 Spec 2                                        |
| **First gate run is red by construction** — `ku`/`y` are unreproducible until FR-003 lands                                          | Phase ordering: gate is added in Phase 3, after reconciliation. Never enable it before                                                   |
| Re-extraction later flips canonical/variant status broadly (ADR-0032 Consequences)                                                  | Out of scope. This spec makes re-extraction _possible_; it does not perform one. FR-001 requires equivalence with current stage-1 output |

---

## Decision Rationale

**Selected Approach:** Option A — ordered `SOURCES` constant + generalized merge driver.

**Alternatives Considered:**

1. **Option B, declarative source manifest** — right end-state, premature now. The per-source policy
   column would be near-constant across three sources. Revisit when Spec 2's mined candidates add a
   fourth source with a distinct lifecycle; the `SOURCES` constant is a direct precursor.
2. **Option C, two-source collapse** — rejected. Phase 2 analysis showed the two curator sources
   need _opposite_ authority relative to extraction, so a single curation file with one rule would
   mis-handle ~18 entries. It also merges two distinct provenance stories.

**Key Factors:**

- The stage map made the freeze point unambiguous — stage 1 is the sole PDF/docling boundary
- Behaviour-preservation is the dominant constraint; every phase has a byte-comparison exit criterion
- Existing machinery is close to correct: `apply_wordlist_additions()` is generalized, not replaced

---

## Research References

**Topic:** N/A — domain research skipped
**Cache:** N/A
**Rationale:** The design is constrained by this codebase's specifics — the `variants` exclusion,
the `extend`+`dedup-keep-first` ordering, `WordEntry`'s Pydantic defaults — rather than by industry
practice. Generic reproducible-build guidance would not have changed any decision here.

**Source:** Skipped
