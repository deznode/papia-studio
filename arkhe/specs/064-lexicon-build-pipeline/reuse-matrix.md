# Lexicon Build Pipeline Component Reuse Matrix

**Spec:** 064-lexicon-build-pipeline
**Analysis Date:** 2026-08-03
**Implements:** ADR-0032 Spec 1 (`docs/adr/0032-one-normative-home-per-kriolu-claim.md`, `43dcc28`)

---

## Summary

| Decision | Count | Components                                                                                         |
| -------- | ----- | -------------------------------------------------------------------------------------------------- |
| REUSE    | 4     | `build-cspell-dict.mjs`, `_source_note` convention, curation-CSV gating pattern, `test-python` job |
| ENHANCE  | 3     | `apply_wordlist_additions()`, `main()` stage pipeline, `SUPPLEMENTAL_WORDS`                        |
| CREATE   | 3     | Frozen extraction artifact, source-authority model, reproducibility CI gate                        |

---

## Key finding: the pipeline stage map answers the ADR's open design question

`main()` (`packages/data-pipeline/src/extract_dictionary.py:1061`) runs nine stages. Only the
first touches the PDF:

| #   | Stage                                | Defined at | External input                                     | PDF-dependent? |
| --- | ------------------------------------ | ---------- | -------------------------------------------------- | -------------- |
| 1   | `extract_from_docling()`             | `:480`     | `docs/english-kriolu-dictionary.pdf` via docling   | **YES — only** |
| 2   | `clean_entries()`                    | `:554`     | —                                                  | no             |
| 3   | `verify_entries()`                   | `:642`     | —                                                  | no             |
| 4   | `entries.extend(SUPPLEMENTAL_WORDS)` | `:1153`    | 36 hardcoded `WordEntry` at `:512`                 | no             |
| 5   | `deduplicate_entries()`              | `:616`     | —                                                  | no             |
| 6   | `blank_leaked_glosses()`             | `:696`     | —                                                  | no             |
| 7   | `apply_typed_variants_from_csv()`    | `:774`     | 3 CSVs in `arkhe/audit/` (checked in)              | no             |
| 8   | `apply_wordlist_additions()`         | `:930`     | `arkhe/audit/wordlist-additions.json` (checked in) | no             |
| 9   | sort + `WordList(...)`               | `:1160+`   | `generated_at = datetime.now(UTC)` (`:109`)        | no             |

**Consequence — the freeze point is unambiguous: the output of stage 1.** The ADR left open
whether the frozen artifact should be the raw pre-normalization dump or the post-normalization
entry list. Stage 1 is the exact PDF/docling boundary, and every downstream stage already reads
only checked-in inputs. Freezing there removes **both** the unredistributable PDF **and** the
`docling>=2.0` dependency from CI, and keeps stages 2–9 — which is where all the interesting
normalization logic lives — inside the reproducibility gate rather than baked into the artifact.

Freezing post-normalization would do the opposite: it would put `clean_entries`,
`blank_leaked_glosses`, and the typed-variant pass _inside_ the frozen blob, so a change to any of
them would be invisible to the gate. That is the weaker option and this spec rejects it.

---

## Discovery: a sixth content home the ADR does not count

`SUPPLEMENTAL_WORDS` (`extract_dictionary.py:512`) is a list of **36 hardcoded `WordEntry`
objects** merged into the corpus at `:1153`, described in-code as "legitimate entries lost due to
Docling layout changes."

This is the same defect class ADR-0032 names — lexicon _content_ living in a place that declares
no authority and carries no provenance — but in Python rather than JSON, and it **predates**
`wordlist-additions.json`. The ADR's Context section counts five homes and omits it. It is
functionally a curator source with the ergonomics of a code constant: editing it requires a Python
change and code review, and it cannot express a rejection.

**Handling:** fold it into the ordered-source model as a checked-in data source alongside
`wordlist-additions.json`. Flagged for a Phase 1 scope decision — this is adjacent to the stated
scope, not inside it, and it is a behaviour-preserving data migration that could also be deferred.

---

## REUSE - Use Existing As-Is

### `build-cspell-dict.mjs`

**Location:** `packages/text-core/scripts/build-cspell-dict.mjs`
**Current Purpose:** Flattens `alupec-wordlist.json` entries (plus their `dialect_variants` and
`orthographic_variants`, `:37-50`) into `packages/cspell-kea/kea.txt`.
**Why Reuse:** Verified in the ADR to regenerate the checked-in file byte-identically. It is
correct; it is simply ungated. This spec wires it into CI and changes nothing about the script.

### `_source_note` provenance convention

**Location:** `arkhe/audit/wordlist-additions.json` (all 6 entries), stripped before Pydantic
validation at `extract_dictionary.py:~1090`.
**Current Purpose:** Curator-only free-text justification citing the ALUPEC rule behind a decision.
**Why Reuse:** It is already the repo's provenance primitive and every existing curated entry
carries one. The source-authority model should formalize it rather than invent a competing field.

### Curation-CSV gating pattern

**Location:** `arkhe/audit/dialect-residual-curated.csv`, `orthographic-residual-curated.csv`,
consumed at `extract_dictionary.py:774` via `dialect_curated_csv` / `orthographic_curated_csv`.
**Current Purpose:** Rows marked `decision=drop` exclude classifier output from the shipped result.
**Why Reuse:** This is already "curator decisions as checked-in data with veto authority" — the
nearest working precedent in the repo for what the authority model must generalize. It also shows
the codebase already distinguishes _machine proposal_ from _human decision_.

### `test-python` CI job

**Location:** `.github/workflows/ci.yml:61`
**Current Purpose:** Runs pytest on PR and push.
**Why Reuse:** Existing Python CI surface with `uv` already provisioned; the reproducibility gate
attaches here rather than standing up new workflow infrastructure.

---

## ENHANCE - Extend Existing

### `apply_wordlist_additions()`

**Location:** `packages/data-pipeline/src/extract_dictionary.py:930`
**Current Purpose:** Merges `wordlist-additions.json` into the entry list. Two paths — **append**
when the headword is new (full `WordEntry` validation, all fields land), **extend** when it already
exists (set-unions `orthographic_variants` / `synonyms` / `dialect_variants.*` and, per its own
docstring, "Other fields on the existing entry are left untouched").
**Enhancement Needed:** Replace the extension path's implicit field policy with declared,
per-field precedence so a curator scalar lands on an existing headword.
**Why Enhance:** This function already _is_ the curator-source merge; 5 of the 7 shipped
`alupec_verified: true` entries came through its append path. #174 is a defect in one branch of it,
not an argument for a replacement.

**Proposed Changes:**

- Per-field merge policy (curator-wins for scalars, union for lists) instead of "lists union,
  scalars untouched"
- Declared authority on the source rather than implicit position in `main()`
- Preserve idempotency (currently guaranteed and asserted in the docstring)
- Regression coverage for the `kaza` case specifically — existing headword + `alupec_verified: true`

### `main()` stage pipeline

**Location:** `packages/data-pipeline/src/extract_dictionary.py:1061`
**Current Purpose:** Single linear run PDF → wordlist, with all nine stages in one invocation.
**Enhancement Needed:** Split at the stage-1 boundary into `extract` (PDF → frozen artifact) and
`build` (artifact + curator sources → wordlist), so the second half is independently runnable and
CI-gateable without the PDF.
**Why Enhance:** The stage sequence and its ordering comments are load-bearing and correct (e.g.
additions run after the typed-variant pass so they can extend freshly-populated lists). This is a
seam insertion, not a rewrite.

**Proposed Changes:**

- Two entry points sharing the existing stage functions unchanged
- Pin `generated_at` (`:109`) — derive from input hash or exclude from the gate comparison
- Empirically establish stage 2–9 determinism (two runs, byte compare) rather than assume it

### `SUPPLEMENTAL_WORDS`

**Location:** `packages/data-pipeline/src/extract_dictionary.py:512`, merged at `:1153`
**Current Purpose:** 36 hardcoded entries recovering PDF-extraction losses.
**Enhancement Needed:** Migrate to a checked-in data source with declared authority + provenance.
**Why Enhance:** See "sixth content home" above. Scope decision deferred to Phase 1.

---

## CREATE - Build New

### Frozen extraction artifact

**Why New:** No equivalent exists; the PDF→entries step has never had a persisted intermediate.
**Similar Components Considered:**

- `arkhe/audit/*.csv` — curator decisions, not extraction output; different lifecycle
- `alupec-wordlist.json` — the _end_ of the pipeline, not its source-of-record

**Proposed Design:** Serialized output of `extract_from_docling()` (stage 1), committed, becoming
the versioned source-of-record. Re-extraction from the PDF is a deliberate, reviewable bump by
whoever holds the source. Format/location TBD in Phase 2; must be diff-legible enough to review.

### Source-authority model

**Why New:** ADR-0032 states this explicitly has no prior art in the repo. The walk-up resolution
in `text-cli/src/config/` locates _which file_ to read and does not merge competing claims.
**Similar Components Considered:**

- `apply_wordlist_additions()` — merges, but by implicit hardcoded policy, not declared authority
- Curation CSVs — express veto only, not a general precedence order

**Proposed Design:** Ordered sources, each declaring an authority level and carrying provenance;
conflicts resolved by precedence at build time. Per ADR-0032's revised layering this is
**build-time only** — query-time precedence is Spec 3's concern, inside the findings pipeline.

### Reproducibility CI gate

**Why New:** `build:cspell-dict` appears in no workflow; no gate exists on either hop.
**Similar Components Considered:**

- `.github/workflows/schema-drift.yml` — the repo's established byte-diff drift-detection pattern.
  **Adapt the diff mechanics, not the posture:** schema-drift is nightly and reports via a labelled
  issue _without failing the run_, because upstream drift is not the contributor's fault. A
  hand-edited wordlist **is**, so this gate must be PR-blocking. Same `diff -u`/report shape,
  opposite failure semantics.

**Proposed Design:** On PR, rebuild both hops from checked-in inputs and byte-compare:

1. `alupec-wordlist.json` == f(frozen artifact, curator sources) — stages 2–9
2. `kea.txt` == `build-cspell-dict.mjs`(wordlist) — currently ungated

---

## Integration Points

| Existing Component                                        | Integration Type | Notes                                                                     |
| --------------------------------------------------------- | ---------------- | ------------------------------------------------------------------------- |
| `extract_dictionary.py::main()`                           | Extends          | Split into `extract` / `build` at the stage-1 seam                        |
| `extract_dictionary.py::apply_wordlist_additions()`       | Modifies         | Set-union → declared per-field precedence                                 |
| `arkhe/audit/wordlist-additions.json`                     | Promotes         | Ad-hoc audit file → first-class ordered source (relocation TBD Phase 2)   |
| `packages/text-core/src/alupec/alupec-wordlist.json`      | Guards           | Becomes gate output; hand-edits fail CI                                   |
| `packages/cspell-kea/kea.txt`                             | Guards           | Second hop brought under the same gate                                    |
| `.github/workflows/ci.yml`                                | Extends          | New gate step/job alongside `test-python` (`:61`)                         |
| `packages/data-pipeline/tests/test_extract_dictionary.py` | Extends          | Regression coverage for the `kaza` extension-path case                    |
| `scripts/audit/classify-variants.mjs`                     | Unaffected       | Soft build dep (classifier → CSV → extractor); ordering comment preserved |
