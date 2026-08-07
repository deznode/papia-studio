# Lexicon Build Pipeline Specification

**ID:** 064-lexicon-build-pipeline
**Created:** 2026-08-03
**Status:** Draft
**Implements:** ADR-0032 Spec 1 (`docs/adr/0032-one-normative-home-per-kriolu-claim.md`, `43dcc28`)
**Closes:** #173, #174 — makes #175 answerable

---

## Overview

Make `packages/text-core/src/alupec/alupec-wordlist.json` a strictly generated build output whose
inputs are ordered, checked-in sources with declared authority and provenance, and prove it in CI.

---

## Phase 0 findings that shape these requirements

Two discoveries from discovery that are not in ADR-0032 and change the work:

**1. The shipped wordlist is not reproducible from its sources today.** `i`, `ku` (conj) and `y`
exist in **neither** `SUPPLEMENTAL_WORDS` nor `wordlist-additions.json`. They were written directly
into the generated file by the #171 surgical patch. Running the pipeline right now would _delete_
them. This is #173 confirmed empirically, and it means **the first CI gate run is guaranteed to
fail until the hand-patch is migrated into curator sources.** Reconciliation is therefore a
requirement of this spec, not a follow-up (FR-003).

> **Corrected in Wave 2 (T-05).** Phase 0–1 recorded this as _two_ entries, `ku` and `y`. That came
> from enumerating `alupec_verified: true` records, and `i` is `alupec_verified: false` with
> `confidence: 1.0` — so it fell outside the filter. Issue #173's own title says "i/y/ku
> conjunction entries" and was right all along. The real build confirms three: 3,196 committed −
> 3 = 3,193 built. Counting from a metric instead of the content, again.

**2. `kaza` sits in two sources at once.** Its `_source_note` says "EXTENSION (entry also in
`SUPPLEMENTAL_WORDS`)". `SUPPLEMENTAL_WORDS` (stage 4) inserts it, so `wordlist-additions.json`
(stage 8) takes the _extension_ path and its `alupec_verified: true` is dropped. That is the whole
of #174, end to end, in one headword — and it only happens because two un-ranked sources both
claim the same word. It is the concrete argument for a declared authority order.

---

## Requirements

### FR-001: Frozen extraction artifact at the stage-1 boundary

**Description:** Persist the output of `extract_from_docling()`
(`packages/data-pipeline/src/extract_dictionary.py:480`) as a committed, versioned
source-of-record. Every later stage already reads only checked-in inputs, so this is the single
cut that removes both the unredistributable PDF and the `docling>=2.0` dependency from CI while
leaving all normalization logic inside the reproducibility gate.

**Acceptance Criteria:**

- [ ] Artifact is committed and is the sole PDF-derived input to the build
- [ ] Building the wordlist requires neither the PDF nor `docling` installed
- [ ] Artifact is diff-legible — a reviewer can see what a re-extraction changed
- [ ] Artifact records its own provenance: source filename, a content hash of the PDF, extractor
      version, and the `docling` version that produced it
- [ ] Re-extraction is a separate, explicitly-invoked command that rewrites the artifact
- [ ] Regenerating the artifact from the current PDF produces content equivalent to what the
      current pipeline's stage 1 produces (no silent corpus change smuggled in by this spec)
- [ ] **The artifact serializes `WordEntry.variants`.** This field is declared `exclude=True`
      (`:66`) because it is dropped from the _published_ wordlist per ADR-0011's v2 cutover — but it
      is live input to three later stages: `clean_entries` mutates it (`:559-601`),
      `deduplicate_entries` merges it (`:625`), and `blank_leaked_glosses` derives its collision
      signature from it (`:730`). A naive `model_dump_json()` drops it and the rebuilt corpus
      silently loses all `[GLOSS LEAKAGE]` tagging and variant dedup, with no error raised. The
      artifact's serializer must override the exclusion; a test must assert `variants` survives a
      write/read round-trip and that `blank_leaked_glosses` still tags the expected entries.

### FR-002: Curator-source merge resolves by declared per-field precedence

**Description:** Replace the extension path in `apply_wordlist_additions()` (`:930`), which
set-unions `orthographic_variants` / `synonyms` / `dialect_variants.*` and leaves every scalar
untouched, with a declared per-field merge policy so a curator's scalar lands on an existing
headword. This closes #174.

**Critical subtlety:** "curator wins" must mean _explicitly-provided_ fields only. `WordEntry` has
Pydantic defaults (`alupec_verified=False`, `confidence=0.8`, `dialect="badiu"`), so a naive
override would let an addition that simply omits `confidence` silently downgrade an existing 0.9
entry to 0.8. Use `model_fields_set` / `exclude_unset=True` (pydantic>=2.0 is already a dependency)
to distinguish "set to the default" from "not mentioned".

**Acceptance Criteria:**

- [ ] A curator entry for an **existing** headword sets scalars it explicitly provides:
      `english`, `pos`, `dialect`, `alupec_verified`, `confidence`, `sense`, `origin`
- [ ] Fields the curator **omits** leave the existing value untouched — verified by a test with an
      addition that omits `confidence` against an entry with `confidence: 0.9`
- [ ] List fields (`orthographic_variants`, `synonyms`, `dialect_variants.badiu`,
      `dialect_variants.sanpajudu`) continue to union, order-preserving, as today
- [ ] `kaza` ships with `alupec_verified: true` after the change — the named regression case
- [ ] The append path (new headword) behaves exactly as today
- [ ] Idempotency is preserved: running the merge twice yields byte-identical entries
- [ ] Merge is total-ordered and deterministic when two sources claim the same headword

**Known limitation (documented, not fixed here):** `apply_wordlist_additions()` builds
`by_word = {e.word: e for e in entries}` (`:1085`), which keeps only the last record. On a
homograph such as `ku`, a curator entry silently targets whichever sense won the dict build. This
spec preserves the existing behaviour and does not add sense-aware keying — doing so would change
the merge contract and is properly ADR-0032 Spec 2's concern (the concept layer must carry sense
identity, not just spelling). The limitation must be stated in the curator-facing documentation
required by FR-008 so a curator does not author a homograph entry expecting it to work.

### FR-003: Reconcile the #171 hand-patch into curator sources

**Description:** Migrate the `i`, `ku` (conj) and `y` entries — currently existing only in the
generated file — into a curator source so the pipeline reproduces them. Without this the gate in
FR-007 cannot go green, and turning the gate on would be equivalent to deleting them.

**Both `ku` records are preserved.** They are homographs, not a correction pair — `ku` "butt"
(noun, `confidence: 0.75`, from the Peace Corps source) and `ku` "and / with" (conj,
`confidence: 1.0`, from #171). `WordEntry` is keyed by `word` alone with no sense-disambiguation
field, so two records is the only encoding the schema offers, and the `unique_words: 3,195` vs
3,196-entry gap is that homograph — expected, not drift.

**Acceptance Criteria:**

- [ ] All three records — `i`, `ku` (conj) and `y` — are expressed in a curator source with
      `_source_note` provenance citing the ALUPEC rationale (Decreto-Lei n.º 67/98 for `y`; the
      NP-coordinator argument for `ku`; `i` as widely-used-but-not-spec — see #176 and the
      `alupec_and_conjunction_design` rationale)
- [ ] `i` keeps `alupec_verified: false` with `confidence: 1.0` — it is deliberately _attested but
      not endorsed_, and flipping it would assert a normative claim the curator did not make
- [ ] The `ku` noun record continues to come from the extraction artifact and is **not** dropped
- [ ] After migration, a full build reproduces all seven `alupec_verified: true` entries **and**
      both `ku` records
- [ ] The wordlist diff produced by this migration is reviewed entry-by-entry and attached to the PR
- [ ] `stats.unique_words` (3,195) and entry count (3,196) still differ by exactly one afterwards —
      a change here means a homograph was lost

### FR-004: Migrate `SUPPLEMENTAL_WORDS` to a checked-in source

**Description:** Move the 36 hardcoded `WordEntry` objects at `:512` into a data source with
declared authority and provenance, ranked in the ordered-source model. They are lexicon content
living in Python — the same defect class as `wordlist-additions.json`, predating it, and the direct
cause of the `kaza` collision.

**Acceptance Criteria:**

- [ ] All 36 entries live in a checked-in data source, not a Python constant
- [ ] The migration is behaviour-preserving: the wordlist is byte-identical across it, except for
      changes explicitly required by FR-002/FR-003 and reviewed as such
- [ ] The source declares its authority relative to the extraction artifact and to
      `wordlist-additions.json`
- [ ] Each entry carries provenance explaining why it exists (extraction-loss recovery)
- [ ] `kaza` is no longer duplicated across two sources, or if it remains in both, precedence
      resolves it deterministically and the outcome is asserted by a test

### FR-005: Deterministic build

**Description:** The build (stages 2–9) must be byte-reproducible over fixed inputs. `generated_at`
is currently `datetime.now(UTC)` (`:109`). ADR-0032 flags that the timestamp is the only
_confirmed_ nondeterminism and that others were not checked.

**Acceptance Criteria:**

- [ ] `generated_at` is pinned — derived from input content, or excluded from the gate comparison
      by construction rather than by a diff filter
- [ ] Determinism is established **empirically**, not assumed: two consecutive builds from
      identical inputs on the same machine produce byte-identical output
- [ ] Determinism holds across machines — verified by the CI gate passing against a locally-built
      artifact (this is what catches dict-ordering, set-serialization, and locale effects)
- [ ] Any nondeterminism found beyond `generated_at` is fixed, and named in the PR description

### FR-006: Split `main()` into `extract` and `build`

**Description:** Insert a seam at the stage-1 boundary so the PDF-dependent half and the pure half
are independently invocable. The existing stage functions and their ordering are load-bearing and
correct (e.g. additions run after the typed-variant pass so they can extend freshly-populated
lists) and must not be reordered.

**Acceptance Criteria:**

- [ ] `extract` reads the PDF and writes the frozen artifact; it is the only docling consumer
- [ ] `build` reads the artifact plus curator sources and writes `alupec-wordlist.json`
- [ ] Both are runnable from the repo root via documented commands
- [ ] Stage order within `build` is unchanged from today
- [ ] Existing tests in `packages/data-pipeline/tests/test_extract_dictionary.py` still pass

### FR-007: PR-blocking CI reproducibility gate

**Description:** Verify both hops on every PR by rebuilding from checked-in inputs and
byte-comparing. This closes #173 by construction — a hand-edit cannot merge.

**Posture note:** adapt the diff mechanics of `.github/workflows/schema-drift.yml`, **not** its
failure semantics. That workflow is nightly and reports via a labelled issue without failing,
because upstream drift is not the contributor's fault. A hand-edited wordlist is, so this gate
fails the run.

**Acceptance Criteria:**

- [ ] Gate 1: `alupec-wordlist.json` == build(frozen artifact, curator sources), byte-for-byte
- [ ] Gate 2: `packages/cspell-kea/kea.txt` == `build-cspell-dict.mjs`(wordlist), byte-for-byte —
      currently ungated entirely
- [ ] Both run on `pull_request`, and a failure blocks merge
- [ ] Failure output shows the offending diff, not just a non-zero exit
- [ ] The gate job does not install `docling` and does not need the PDF
- [ ] A deliberate one-character hand-edit of the wordlist fails the gate (proven, not asserted)
- [ ] A deliberate hand-edit of `kea.txt` fails the gate (proven, not asserted)

### FR-008: Ordered sources with declared authority and provenance

**Description:** Express the inputs as an explicit ordered list, each declaring an authority level
and carrying provenance, so precedence — not merge-function position in `main()` — decides
conflicts. ADR-0032 notes this has no prior art in the repo.

**Scope boundary:** **build-time only.** Query-time precedence (wordlist canon vs. project glossary
vs. user vocabulary) is ADR-0032 Spec 3, inside the findings pipeline. Nothing in this spec touches
runtime resolution.

**Acceptance Criteria:**

- [ ] Sources are enumerable, ordered, and each declares an authority level
- [ ] `_source_note` is the provenance carrier — reused, not replaced by a competing field
- [ ] Adding a future source (e.g. Spec 2's mined candidates) requires declaring its rank, and
      cannot be done by silently appending another merge call
- [ ] The order is documented where a curator will find it, not only in code
- [ ] No runtime/query-time behaviour changes

---

## Constraints

### Compatibility

- **No schema change.** `alupec-wordlist.json` stays `schema_version: 2`. This is a build-process
  spec; the data format is out of scope.
- **No downstream behaviour change.** `text-core/src/alupec/wordlist.ts`, `packages/cspell-kea`,
  `vscode-papia`'s bundled dictionary, and `text-cli` consume the same artifact with the same shape.
- Any wordlist _content_ change must be an intentional, reviewed diff traceable to FR-002/003/004 —
  never an incidental by-product.
- `apply_wordlist_additions()` idempotency, currently guaranteed and documented, is preserved.

### Dependencies

- The source PDF (`docs/english-kriolu-dictionary.pdf`) stays gitignored; redistribution is not
  cleared. Nothing in CI may depend on it.
- `docling>=2.0` becomes an `extract`-only dependency, excluded from the gate job.
- The soft build dependency `scripts/audit/classify-variants.mjs` → `variant-classification.csv` →
  extractor is unchanged; its ordering comment stays accurate.

### Code Style

- Python 3.11+, Ruff (E, F, I, UP, B, SIM), line length 100, strict mypy — per CLAUDE.md.
- No hard wall-clock budgets in tests; CI runners are 3–5× slower than dev Apple Silicon.

### Security

- No secrets involved. Gate runs on `pull_request` with read-only content permissions; unlike
  `schema-drift.yml` it needs no `issues: write`.

---

## Open questions carried into Phase 2

1. **Artifact format and location.** JSON is the obvious default and keeps the diff legible, but
   the file will be large; whether it lives in `packages/data-pipeline/`, `arkhe/audit/`, or beside
   the wordlist in `text-core` is a Phase 2 decision.
2. **Where curator sources live.** `arkhe/audit/` is an audit directory, and FR-008 promotes these
   files to build inputs. Relocation is likely but affects paths in `main()` and in docs.
3. **Whether `SUPPLEMENTAL_WORDS` becomes its own source or merges into `wordlist-additions.json`.**
   They have different provenance stories (extraction-loss recovery vs. normative curation), which
   argues for keeping them distinct even though the merge machinery is shared.
4. ~~Confirm the `stats.unique_words` / entry-count gap is entirely the `ku` homograph.~~
   **Resolved during Phase 1.** Verified against the full entry list: 3,196 entries, 3,195 distinct
   headwords, `stats.unique_words: 3,195` — and `ku` is the _only_ duplicate headword in the corpus.
   The stat is correct and the gap is fully explained. FR-003's invariant (gap stays exactly one)
   is therefore a valid regression check.
