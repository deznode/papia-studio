# ADR-0032: One normative home per Kriolu form claim

**Date:** 2026-08-03
**Status:** Proposed
**Deciders:** Joaquim Costa
**Amends/Extends:** ADR-0006 (word-list validation for ALUPEC rules — establishes the wordlist as a rule input), ADR-0025 (consolidate vocabulary files — assigns roles to the three project files)
**Related ADRs:** ADR-0011 (needs-review surfacing), ADR-0018 (sunset `@papia/cspell-kea` npm publication), ADR-0021 (glossary/dictionary integration contracts), ADR-0026 (entry-modal consolidation), ADR-0028 (Kriolu→Kriolu `prefer` policy)
**Related issues:** [#173](https://github.com/deznode/papia-studio/issues/173) (regeneration destroys curated entries), [#174](https://github.com/deznode/papia-studio/issues/174) (`alupec_verified` never reaches the shipped wordlist), [#175](https://github.com/deznode/papia-studio/issues/175) (`pickCanonical()` has no ALUPEC knowledge), [#172](https://github.com/deznode/papia-studio/issues/172) (`ALUPEC_CALQUE_MAS` context-awareness)
**Related:** `skola.dev/skola-research/scripts/` (external corpus-normalization pipeline, ~3,900 lines of Python built _around_ `@papia/text-cli`, of which ~1,500 encode ALUPEC rule knowledge)

## Context

Papia Studio has four consumers of ALUPEC knowledge — the Skrebe web editor, the VS Code
extension, the `papia` CLI, and the `kriolu-code-auditor` Claude skill. Three of them already
depend on `@papia/text-core`, so a rule added there propagates for free:

```
vscode-papia   → @papia/text-core + @papia/llm-core
text-cli       → @papia/text-core + @papia/llm-core
skrebe-web     → @papia/text-core + @papia/skrebe-editor + @papia/llm-core
skrebe-editor  → @papia/text-core + @papia/llm-core
```

Distribution is therefore **not** the problem. The problem is that the underlying knowledge has
no single authoritative home, and the resulting inconsistency is compounding.

### One claim, five homes

The claim _"Kriolu form X should be form Y"_ is currently expressible in five incompatible places.
Only one declares provenance, none declares authority, and nothing reconciles them:

| Home                                                      | Scope                     | Lifecycle                        | Authority | Provenance     |
| --------------------------------------------------------- | ------------------------- | -------------------------------- | --------- | -------------- |
| `alupec-wordlist.json` → `orthographic_variants`          | global                    | **regenerated** — hand-edits die | implicit  | none           |
| `arkhe/audit/wordlist-additions.json` (ADR-0011 addendum) | global                    | curated, survives regeneration   | implicit  | `_source_note` |
| `papia.glossary.json` → `prefer` (ADR-0028)               | per-project, device-local | user-owned                       | implicit  | none           |
| Hardcoded tables in `text-core/src/alupec/rules/`         | global                    | code review                      | implicit  | none           |
| `papia.vocabulary.txt` (ADR-0025)                         | per-project               | manual                           | implicit  | none           |

The second row matters more than its size suggests. `wordlist-additions.json` was introduced by
ADR-0011's implementation as an unplanned post-extraction layer ("the ADR did not anticipate
`wordlist-additions.json`", ADR-0011 §312) and is merged by `apply_wordlist_additions()` in
`packages/data-pipeline/src/extract_dictionary.py:1078`. It is already **the curator-source layer
this ADR wants**, in embryo: it survives regeneration and it carries `_source_note` provenance. It
holds 6 entries. What it lacks is a declared authority — it merges by set-union, which is precisely
the defect #174 reports. So the layer below is not missing; it is under-specified, and it was built
as a workaround rather than as a designed input.

### The symptoms are one defect, observed at different distances from the data

- **#173** — curated entries destroyed on regeneration → _curation is a patch, not a source._
- **#174** — a curator sets `alupec_verified: true`; `apply_wordlist_additions()` appends it
  faithfully when the headword is new, but when the headword already exists it takes the
  _extension_ path, which set-unions the list fields and leaves every scalar untouched (the
  function's own docstring says so). → _set-union is doing a job that precedence should do._
- **#175** — `pickCanonical()` has no ALUPEC knowledge for non-accent pairs → _canonicity is
  treated as computable when it is a stored, human-made decision._
- **`RULE_OWNED_TOKENS`** — `new Set(["co", "porque"])` hardcoded inside `rules/c-elimination.ts:62`;
  the rule that _owns_ those tokens has no idea. The documented process is "grep for overlaps
  before shipping any new generic rule" → _rules restate content instead of querying it._
- **Skill drift** — `kriolu-code-auditor` is `allowed-tools: Read, Grep, Glob`, so it cannot call
  `papia`. It paraphrases rule content in prose and already claims the wordlist holds **3,240**
  entries when it holds **3,196** → _the same defect as above, expressed in prose instead of code._

Suppression alone has three unrelated implementations: `RULE_OWNED_TOKENS`, the spec-056
`prefer`-suppresses-`AND_CONSISTENCY` post-filter, and the user-dictionary post-filter in the
linter loop.

### Measurements (2026-08-03, `main` @ `9923fbb`)

The data layer is thinner than its schema suggests:

| Measurement                                                 | Value                                                |
| ----------------------------------------------------------- | ---------------------------------------------------- |
| Total entries                                               | 3,196 (`unique_words: 3,195`)                        |
| **`alupec_verified: true`**                                 | **7 (0.2%)**                                         |
| Entries with `orthographic_variants`                        | 31 (1.0%)                                            |
| — of which mechanical accent-only pairs (`altera`/`alterá`) | 25                                                   |
| — of which real linguistic variants                         | 6                                                    |
| Duplicate headwords                                         | 1 (`ku` — a homograph, see below; not a defect)      |
| `generated_at`                                              | 2026-05-02 (source: `peace-corps-dictionary` v2.0.0) |

Seven verified entries is the entire trust surface, and the provenance of those seven is itself
the argument for this ADR:

| Headword a curator asserted as verified      | Shipped as | How it got there                                                |
| -------------------------------------------- | ---------- | --------------------------------------------------------------- |
| `trabadja`, `txobe`, `bai`, `manha`, `fla-m` | ✅ `true`  | `wordlist-additions.json` **append** path — worked as intended  |
| `ku`, `y`                                    | ✅ `true`  | #171 surgical hand-patch of the generated file — dies on regen  |
| `kaza`                                       | ❌ `false` | `wordlist-additions.json` **extension** path — scalar discarded |

So the supported channel is not inert — it is _conditionally_ inert. It carries a curator's scalar
when the headword is new and discards it when the headword already exists, which is exactly the
case where a curator is correcting the extraction rather than supplementing it. `kaza` ships as
`alupec_verified: false` with `orthographic_variants: ["kasa"]` — the variant link survived, the
authority claim did not.

The duplicate-`ku` measurement above is **not** part of this defect. The two records are
homographs — `ku` "butt" (noun, from the Peace Corps source) and `ku` "and / with" (conjunction,
from the #171 patch) — and since `WordEntry` is keyed by `word` alone with no sense-disambiguation
field, two records is the only encoding the schema offers. The `unique_words: 3,195` versus 3,196
entries gap is that homograph, and is expected rather than drift.

It does, however, expose a latent hazard for the layers below: `apply_wordlist_additions()` builds
`by_word = {e.word: e for e in entries}`, which keeps only the last record. Any merge or precedence
mechanism keyed on the headword alone silently targets one arbitrary sense of a homograph. Spec 2's
concept layer has to carry sense identity, not just spelling.

The consequence #174 identifies still holds: of the 31 entries with variants, 17 point at an
`alupec_verified: false` canonical, so the natural gate for the variant-correction rule cannot yet
be built.

### The lexicon is one dictionary's dialect, not ALUPEC canon

The headword inventory is a single extraction, and it is systematically skewed:

```
verb headwords ending -i : 181
verb headwords ending -e :  10        18:1
```

Consequently the canonical pole of common alternations is simply **absent**, while the variant
is present: `skrebi` ✓ / `skrebe` ✗ (in the product named Skrebe), `podi` ✓ / `pode` ✗,
`prendi` ✓ / `prende` ✗, `komo` ✓ / `kumo` ✗, `funson` ✓ / `funsan` ✗, `melhor` ✓ / `midjor` ✗.

This has three knock-on effects:

1. **Wordlist-gated rules fail closed.** `J_TO_DJ_RULE` and `LI_TO_LH_RULE` fire only when the
   corrected form exists in the wordlist. Against a skewed inventory that is silent
   under-linting — no error, no signal.
2. **Garbage is shipped as vocabulary.** `melhor` is a headword with `origin: "portuguese"`,
   `confidence: 0.0`, and `english: "[GLOSS LEAKAGE] Bent"`. The cSpell dictionary is generated
   from this wordlist, and `melhor` is present at `packages/cspell-kea/kea.txt:1717` — so the
   Portuguese form is distributed to VS Code as known-good vocabulary.
3. **Drift is undetectable.** An exploratory fold of the wordlist against itself surfaced on the
   order of a dozen structural candidate classes, **none** `alupec_verified`. The figure is
   indicative only — it came from a throwaway normalization function that also produced at least
   one false merge (see _Author's Notes_) — but the shape of the result is the point: you cannot
   detect a variant pair when only one pole is in the lexicon.

### "Do not edit by hand" is asserted, not enforced

`packages/cspell-kea/kea.txt` opens with `Generated from @papia/text-core wordlist v2.0.0 — do
not edit by hand.` That artifact is currently **correct**: regenerating it via
`packages/text-core/scripts/build-cspell-dict.mjs` reproduces the checked-in file exactly. (Its
3,267 lines against a 3,196-entry source are not a discrepancy — the generator deliberately
flattens each entry's `dialect_variants` and `orthographic_variants` into standalone dictionary
lines, `build-cspell-dict.mjs:37-50`.)

The problem is that this is true by diligence rather than by construction. `build:cspell-dict` is
a package script that appears in **no** CI workflow, so a hand-edit or a stale regeneration would
ship undetected — the file's own header is the only thing defending it, and a comment is not an
enforcement mechanism. This is the weakest link in the current pipeline rather than an active
failure, and it is why Corollary 1 below is specified as _enforced_, not merely agreed.

### Enforcement is possible for one hop and not the other

The pipeline has two hops, and they differ in how enforceable they are:

| Hop                                            | Inputs                               | Reproducible in CI? |
| ---------------------------------------------- | ------------------------------------ | ------------------- |
| `alupec-wordlist.json` → `kea.txt`             | checked-in JSON only                 | **yes** — today     |
| PDF + curator sources → `alupec-wordlist.json` | `docs/english-kriolu-dictionary.pdf` | **no**              |

Two independent obstacles on the second hop:

1. **The source is not in version control.** The PDF is present locally (1.09 MB) but excluded by
   a blanket `*.gitignore` rule for `*.pdf`, and it is a third-party dictionary whose
   redistribution in a public repo has not been cleared. It stays out.
2. **Extraction is not deterministic even with the PDF.** `extract_dictionary.py:109` stamps
   `generated_at` from `datetime.now(UTC)`, so two runs over identical inputs differ.

Corollary 1 therefore attaches to a **frozen intermediate extraction artifact**, not to the PDF:
the raw extraction output is committed and becomes the versioned source-of-record, CI verifies
`wordlist = f(extraction-artifact, curator sources)` byte-for-byte, and re-extraction from the PDF
becomes a deliberate, reviewable bump of that artifact by whoever holds it. This gives the
guarantee that matters — no hand-edit of the wordlist survives CI — without depending on an
unredistributable input. Pinning `generated_at` (derive it from the input hash, or exclude it from
the comparison) is a prerequisite either way.

### External corroboration

`skola.dev` is the most demanding consumer of `papia`. Its `scripts/normalize.py` shells out to
`papia` as a verify gate — and is surrounded by ~3,900 lines of Python, of which 1,507
(the `apply_*.py` tiers, `fix_homoglyphs.py`, `variant_counter.py`) encode ALUPEC rule knowledge
directly; the remainder is pipeline, audit, and publishing infrastructure that is not our concern
here. Within that 1,507 sit: a
`CONCEPTS` → variants map (`variant_counter.py`) that is a hand-rolled version of the empty
`orthographic_variants` field; a tier model splitting rules into **auto** (context-free) versus
**REVIEW** (homograph-sensitive, preview-first); Cyrillic homoglyph repair, which `text-core`
has no notion of; and per-script re-implementations of prose-scoping, because `skip-mask.ts`
is documented as "Heuristic, not a CommonMark/MDX AST" and has no concept of a table cell.

Those scripts are a bug report about the missing layers below.

## Decision

Adopt one invariant and organise the ALUPEC stack into explicit layers beneath it.

> **Invariant.** Every normative claim about a Kriolu form has exactly one home, a declared
> authority level, and a provenance record. Rules and surfaces **query** it; they never restate it.

### Corollaries (each removes a defect class by construction)

1. **The generated wordlist is strictly a build output.** Never hand-edited; enforced by a CI
   reproducibility gate over a committed extraction artifact, not merely agreed. #173 stops being
   a hazard to remember and becomes impossible.
2. **Curation is a source, not a patch.** Curator decisions are an input layer with the highest
   authority, so precedence — not set-union — resolves conflicts, and a curator's scalar lands
   whether or not the headword already exists. This is what #174 needs, and it is a correction to
   `apply_wordlist_additions()` rather than a new idea.
3. **Canonicity is a stored decision with provenance**, never inferred at read time. This is what
   #175 needs.
4. **Rejections are durable data.** When a proposed merge is rejected, the rejection is stored and
   never re-proposed. Without this, "mine then approve" degrades into "mine then re-argue" on
   every run.
5. **Rules are mechanisms; the lexicon is content.** Rule ownership of a token becomes a lookup
   (which concept owns it), not a hardcoded `Set`.
6. **The skill queries.** `text-core` exports a machine-readable rule manifest and the CLI exposes
   structured output; the skill consumes those instead of paraphrasing. Prose drift becomes
   impossible rather than merely embarrassing.

### Layering

```
  Sources          ordered, each with declared authority + provenance
                   peace-corps extraction · mined candidates · curator decisions
                          ↓  pure build (deterministic, CI-verified)
  Lexicon          concepts · members · canonical · status · durable rejections
                          ↓  query
  Rules            detection + scoping mechanisms only; content comes from above
                          ↓
  Findings         one pipeline · one authority order (global canon → project glossary →
                   user vocabulary) · one suppression point · confidence class per finding
                          ↓
  Surfaces         Skrebe editor · VS Code · CLI · skill — thin projections
```

**Policy precedence is not a layer of its own.** An earlier draft placed it between the lexicon and
the rules, on the reasoning that "which claim wins" deserved its own home. That was wrong, and the
existing call sites say why: every query-time precedence decision in the repo today is already
expressed as a decision about a _finding_, taken at finding-construction time —

- `rules/c-elimination.ts:86` — rule-beats-rule (`RULE_OWNED_TOKENS`), as suppression
- `linter.ts:242-255` — glossary `prefer` beats `AND_CONSISTENCY`, as suppression
- `linter.ts:152` — user vocabulary beats a global rule, as suppression

Those are one mechanism (a higher-authority claim defeating a lower-authority finding) with three
implementations. The one case that is not suppression — a glossary `prefer` proposing `X→Y` while a
wordlist-gated rule proposes `X→Z` — is _fix-target_ resolution, and a finding carries a single
`data.expected`, so that is settled at the same moment. Precedence therefore belongs **inside the
findings pipeline**, as its policy input. See Spec 3.

The **confidence class** on a finding is what lets one rule set serve four surfaces with
different disambiguation powers. Homograph-sensitive rules (`bo`/`bu`, `e`-sense) are confident
about _where_ a problem is but not _which_ fix applies. skola resolves this by never
auto-applying; a squiggle cannot do that. Carrying the class explicitly lets the CLI preview it,
VS Code offer multiple quick-fixes, Skrebe route it to the LLM proofread path — `ruleHints`
already exists for this (`api/proofread/route.ts:114`) — and the skill reason about it.

### Program decomposition

This ADR establishes the invariant, the layering, and the order. It deliberately does **not**
decide the per-layer designs; each gets its own spec, and Specs 3–4 may warrant their own ADRs.

| #   | Spec                                      | Delivers                                                                                                                              | Closes                            |
| --- | ----------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------- |
| 1   | **Lexicon build pipeline**                | Ordered sources with authority + provenance; frozen extraction artifact; CI reproducibility gate                                      | #173, #174; makes #175 answerable |
| 2   | **Concept layer + miner**                 | Fold as _candidate generator_; durable approvals **and** rejections; missing-headword proposals                                       | #175; the 18:1 skew               |
| 3   | **Findings pipeline + policy precedence** | One authority order over canon / glossary `prefer` / vocabulary; one suppression point; one fix-target resolution; confidence classes | #172, `RULE_OWNED_TOKENS`         |
| 4   | **Surface projections**                   | Rule manifest + structured CLI output; skill queries; typed region map replaces the heuristic skip-mask                               | skill drift                       |

```
  1 ──→ 2 ──→ 3          2 introduces concepts; corollary 5's ownership-lookup needs them,
                         so 3 cannot precede 2
        4                largely independent; the typed region map has no upstream dependency
                         at all, the rule manifest needs 3's finding shape
```

**Spec 1 is a hard prerequisite for Specs 2 and 3** — it is what makes an approval durable, and
without it those specs produce decisions that regeneration discards. It is also the smallest, and
the one whose absence is actively generating bugs, which is why it leads. It is **not** a
prerequisite for Spec 4: the typed region map has no upstream dependency and could ship at any
point, including first. Beyond the edges above, sequencing is open.

Spec 1 is green-field in _structure_ but not in _substance_: `apply_wordlist_additions()` and its
6-entry `wordlist-additions.json` are the embryo of the curator source, and the spec should absorb
them (including their `_source_note` convention) rather than start beside them. The one piece with
no prior art in the repo is the authority model itself — the walk-up resolution in
`text-cli/src/config/` locates _which file_ to read and does not merge competing claims, so it is
not the precedent it looks like.

> **Spec 1 delivered the authority model as `SOURCES` / `MergePolicy` / `merge_source()`.** The
> curator-facing account of the resulting order — ranks, policies, the homograph limitation, and how
> to add an entry — is
> [Lexicon Build Sources](../skrebe/20-architecture/lexicon-sources.md), whose table is
> parity-tested against `SOURCES` so it cannot drift from the code. The measured consequence of the
> rank choice is in
> [`collision-set.md`](../../arkhe/specs/064-lexicon-build-pipeline/collision-set.md): 18 of the 36
> supplemental records are inert, which is why that source ranks _below_ extraction while
> `wordlist-additions.json` ranks above it.

Mining is a maintainer activity; the _shipped_ benefit is downstream. A trustworthy lexicon makes
lint, proofread, VS Code, and the CLI better **out of the box**, with no new plumbing and no new
opt-in flags.

## Alternatives considered

**Continue patching per symptom.** Cheapest per fix, and it is what produced the current state:
#171 patched the wordlist surgically _because_ it could not be regenerated (#173), which is a
defect compounding into a workaround. Rejected — the symptoms are not independent.

**Port the skola scripts into the repo as-is.** Fastest route to the missing capabilities
(homoglyphs, drift measurement, tier gating) and they are proven on a real corpus. Rejected as
the _primary_ move: they encode their knowledge in Python constants — a sixth home for the same
claim — and would deepen the defect this ADR names. They remain the best available specification
of _what_ the layers must support, and Spec 2 should mine them for content.

**One mega-refactor.** Coherent in principle, but it would be its own shortcut: no reviewable
increments, and Specs 3–4 depend on design questions that only become answerable once the data
layer is trustworthy. Rejected.

**Hand-curate the lexicon without a miner.** Safest per entry, and it is the status quo: it has
produced 7 verified entries and 6 real variant pairs. It cannot close an 18:1 inventory skew.
Rejected as insufficient, though curation remains the _authority_ — the miner only proposes.

**Adopt a general spellchecker/morphological analyser (Hunspell, `.aff`/`.dic`).** Mature tooling
and a solved variant model. Rejected for now: ALUPEC's normative questions are policy decisions
with provenance (which of `y`/`i`/`ku` per syntactic context), not morphological facts, and the
format has no slot for authority or rejection records. Worth revisiting for Spec 2's fold if the
equivalence machinery grows.

## Consequences

**Positive**

- The recurring defect classes (#173, #174, #175, rule-ownership, skill drift) become structurally
  impossible rather than individually remembered.
- All four surfaces improve from one change to the data layer, since three already consume
  `text-core` and the fourth is being pointed at a queryable interface.
- Homograph-sensitive rules (`bo`/`bu`, `e`-sense) become shippable, because a confidence class
  gives each surface a defensible behaviour instead of forcing one global severity.
- `alupec_verified` becomes a usable gate, which is the precondition #174 identifies for
  eliminating a whole class of bad autofix.
- Wordlist regeneration becomes safe, unblocking re-extraction to fix the inventory skew.

**Negative**

- Four specs of work before the program is complete, against a status quo that "mostly works".
- A provenance-carrying build pipeline is more machinery than a single JSON file, and adds a build
  step contributors must understand.
- **A committed extraction artifact is a second large generated file in the repo**, and the PDF
  that produces it stays outside version control — so re-extraction remains reproducible only for
  whoever holds the source. The CI gate proves the wordlist matches the artifact; it cannot prove
  the artifact matches the PDF.
- Curation becomes a standing obligation: the miner will surface more candidates than the current
  process ever has.
- Some existing rules must be rewritten from self-contained to lexicon-querying, which is churn in
  code that is currently passing tests.
- **Making regeneration safe makes re-extraction possible, and re-extraction is a breaking change.**
  Correcting an 18:1 inventory skew flips canonical/variant status across a large fraction of the
  lexicon. That cascades into the generated `kea.txt` and the cSpell dictionary bundled in
  `vscode-papia` (words that were known-good become unknown, and vice versa), into autofix
  suggestions that will now propose a different target, and into glossary entries authored against
  the old canon. The listed benefit and this migration burden are the same event; the program must
  budget a migration path (and probably a lexicon version bump) rather than treating re-extraction
  as a free win.

**Neutral**

- No user-visible behaviour changes on adoption of this ADR alone; it is an architectural
  commitment, not a feature.
- The `.papia.json` / `papia.config.json` / `papia.glossary.json` file contracts are unaffected;
  ADR-0025's three-file split stands, and this ADR explains how the third file's claims relate to
  the global lexicon.

## Author's Notes

- **Shortcut** — the "on the order of a dozen candidate classes" figure in _Context_ comes from a
  ~20-line throwaway fold written during this session, not from a designed normalization function.
  That fold stripped spaces and produced at least one false merge (`kremi` / `kré me`, i.e. "cream"
  vs "want me"). It demonstrates that the approach yields a tractable queue and nothing more; it is
  **not** a stable measurement, and Spec 2 must not treat it as a baseline.
- **Resolved (was an assumption)** — the cSpell dictionary _is_ generated from
  `alupec-wordlist.json`; verified via `packages/cspell-kea/kea.txt`'s own header and the presence
  of `melhor` at line 1717.
- **Corrected during review** — an earlier draft of this ADR claimed the 3,267-line `kea.txt` had
  drifted from its 3,196-entry source and presented it as the thesis in miniature. That was wrong:
  the gap is the generator flattening variant fields, and the artifact regenerates byte-identically.
  The claim was asserted from a line-count difference without reading `build-cspell-dict.mjs` — the
  precise failure mode this ADR exists to prevent, committed while writing it. The surviving point
  (the build is unenforced by CI) is real but considerably smaller, and is now stated as such.
- **Assumption** — `melhor`, `komo`, `skrebi` etc. are treated as unintended skew from a single
  source. They may be deliberate dialectal entries. The 18:1 verb-ending ratio makes systematic
  skew the more likely explanation, but no native-speaker review was done, and #176 already tracks
  open linguistic questions on variant data.
- **Resolved (was the largest open question)** — the old Spec 3 (policy precedence) is _not_
  separable, but it does not collapse into Spec 1 as the previous draft suspected. Build-time
  authority merges homogeneous `WordEntry` records into one artifact by field precedence;
  query-time precedence arbitrates heterogeneous claims (lexicon entry, `prefer` policy, vocabulary
  list) over a _finding_. Different inputs, different outputs, different questions. What settled it
  was reading the three existing call sites — all three are finding suppression, i.e. already the
  findings pipeline. Policy precedence is therefore Spec 3's policy input, and the program is four
  specs. This no longer blocks Spec 1.
- **Corrected on review (second instance)** — an earlier draft asserted that `alupec_verified`
  "cannot grow through the supported channel". It can, and did: 5 of the 7 verified entries arrived
  through `wordlist-additions.json`. The real defect is narrower — the _extension_ path (existing
  headword) drops scalars while the _append_ path (new headword) does not, and `kaza` is the single
  observed casualty. The overstatement came from reading #174's title rather than
  `apply_wordlist_additions()`; the same failure mode as the `kea.txt` error below, caught the same
  way. The narrower diagnosis is better news for Spec 1 — the fix is a merge-semantics change to an
  existing function, not a new subsystem.
- **Corrected on review (third instance)** — the same draft folded the duplicate `ku` into the #174
  story as "the same defect seen from the other side." It is not. The two records are homographs
  (noun "butt" / conjunction "and-with"), and with `WordEntry` keyed by `word` alone the schema
  offers no other encoding. Inferred from the confidence values (0.75 vs 1.0) without reading the
  `english` and `pos` fields — a third instance of asserting from a metric instead of the content,
  which is the failure mode this ADR is about. Caught during spec-064 discovery, where the proposed
  remediation would have deleted a legitimate entry. The real finding underneath is different and
  more useful: headword-keyed merging is lossy on homographs, which constrains Spec 2.
- **Discovered during spec-064 discovery, not present above** — `SUPPLEMENTAL_WORDS`
  (`extract_dictionary.py:512`) is a **sixth** home: 36 hardcoded `WordEntry` objects merged into
  the corpus at `:1153`. Same defect class as `wordlist-additions.json`, in Python rather than JSON,
  and predating it. The homes table counts five and should count six. It is also the proximate cause
  of the `kaza` casualty — `kaza` is in both sources, so the additions merge takes the extension
  path. Spec 064 folds it into the ordered-source model.
- **Discovered during spec-064 discovery** — `ku` and `y` exist in **neither** curator source; they
  live only in the generated file, written there by #171. The shipped wordlist is therefore not
  reproducible from its inputs _today_, and turning on Corollary 1's gate without first migrating
  them would delete them. #173 is not merely a hazard for future regenerations — it has already
  happened, and the repo is currently holding the damage in place by not regenerating.
- **Uncertainty** — the claim that Spec 1 is prerequisite is about _approvals sticking_, not about
  mining. A miner could emit candidates today; they simply could not be durably approved. If Spec 2
  is wanted first for motivation, that ordering is defensible.
- **Open** — whether the frozen extraction artifact should be the raw pre-normalization dump or the
  post-normalization entry list. The former is a truer source-of-record; the latter makes the CI
  diff readable. Spec 1 decides.
- **Unverified** — that `generated_at` is the _only_ nondeterminism in `extract_dictionary.py`. Only
  the timestamp was checked (line 109); dict iteration order, set serialization, and PDF-parser
  version sensitivity were not. Spec 1 must establish determinism empirically (two runs, byte
  compare) rather than assume it.
- **Not estimated** — no effort sizing was attempted for any of the four specs, and the
  decomposition has not been validated against the existing `arkhe/specs/` workflow.
