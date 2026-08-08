# Proofread Eval Gates Specification

**Spec ID:** 067-proofread-eval-gates
**Status:** Complete
**Created:** 2026-08-07
**Completed:** 2026-08-07
**Supersedes scoring rules in:** [050-monolingual-proofread](../050-monolingual-proofread/) FR-008
**Related:** [ADR-0022](../../../docs/adr/0022-monolingual-proofread.md) ·
[ADR-0032](../../../docs/adr/0032-one-normative-home-per-kriolu-claim.md)

---

## Summary

The proofread eval harness (spec 050 FR-008) could tell you a pair failed but not why. Every
failure rendered as a bare `✗`, so "the proofreader corrupted the text" and "the proofreader was
right but tagged its fix oddly" were indistinguishable without opening the JSON by hand. That made
the harness useless for the thing it exists to do — decide whether a prompt change helped.

This spec makes every failure nameable, fixes two scoring bugs found while doing it, moves two
business rules off the LLM wire boundary where they could destroy a whole response, hardens the
prompt against four failure modes the eval surfaced, and commits the first proofread baseline.

**The committed baseline is red: 5 of 12 pairs pass.** That is a deliberate, documented floor, not
a regression — see [Baseline disclosure](#baseline-disclosure). Raising it is out of scope here.

---

## Motivation

Running the harness on `gemini-3.1-flash-lite` produced failures that the harness itself could not
explain, and two of them turned out to be the harness's fault rather than the model's:

1. Three pairs whose `after` was byte-identical to an expected revision still failed, because
   per-category precision scored an unclaimed category as `0`.
2. Under `--repeat=N`, `aggregateAttempts` computed `pass` and `alupecDelta` as aggregates but
   inherited `failedGates` from a single representative attempt, so a run could report a passing
   pair alongside the gate it supposedly tripped.

Separately, one observed model response — a no-op proposal expressing "this paragraph is already
clean" — returned HTTP 500 for the entire batch, because the wire schema enforced
`categories.min(1)`. A single malformed proposal took every good proposal down with it.

---

## Functional Requirements

### FR-001: Name the gate that failed

Every pair result carries `failedGates: ProofreadFailedGate[]`, empty when the pair passed. The
runner prints the names next to the `✗`.

**Acceptance Criteria**

- [x] `ProofreadFailedGate` is `"precision" | "coverage" | "forbidden" | "alupec-regression"`
- [x] `scoreProofreadPair` populates `failedGates` and derives `pass` from it
      (`pass === failedGates.length === 0`), rather than computing the two independently
- [x] Runner output appends the joined gate names to a failing line
- [x] A passing pair reports an empty array, never a stale one

**Why these four.** `alupec-regression` is the worst outcome in the set — the proofreader made the
text less compliant than it found it — and it must never be confused with a category-tagging
disagreement. Naming them is what lets a reader triage a red run in seconds.

### FR-002: An unclaimed category is unscored, not zero

`computePerCategoryPrecision` returns `Partial<Record<ProofreadCategory, number>>`. A category the
pair declares but no proposal claims is **absent from the record**, not `0`.

**Acceptance Criteria**

- [x] Return type is `Partial<...>`; unclaimed categories are omitted
- [x] `precisionPass` treats `undefined` as "no claim made", not as a failure
- [x] The empty-response case is still caught — by `coverage`, not by precision

**Rationale.** Precision over an empty set is undefined, not zero: a category nobody claimed is not
a category someone got wrong. A pair declaring `["glossary", "orthography"]` describes what the
single edit `casa` → `kaza` addresses; it is not a demand for one proposal per tag. The old
`0`-for-unclaimed reading existed solely to stop an empty response passing trivially, and it failed
three pairs that had produced exactly the expected revision.

### FR-003: A `coverage` gate carries the empty-response load

**Acceptance Criteria**

- [x] `coverage` passes when at least one proposal's `after` matches an acceptable revision
- [x] A pair declaring no acceptable revisions passes `coverage` vacuously
- [x] An empty or wholly irrelevant response fails `coverage`

This is both stricter than the rule it replaces and easier to explain: it asks whether the fix
landed, not whether the tags were arranged correctly.

### FR-004: Aggregate verdicts and aggregate gates must agree

`aggregateAttempts` reconciles both directions.

**Acceptance Criteria**

- [x] A passing aggregate reports no failed gates
- [x] `alupec-regression` is re-derived from the **median** delta, not inherited from the
      representative attempt
- [x] Non-ALUPEC gates are still inherited from the representative

### FR-005: Business rules move off the `generateObject` boundary

`proofreadProposalSchema` no longer enforces `rationale.max(200)` or `categories.min(1)`. Both are
applied in the route's `filterProposals`.

**Acceptance Criteria**

- [x] `rationale` is truncated to 200 chars in `filterProposals`, not rejected
- [x] Proposals with zero surviving categories are dropped, not rejected
- [x] A no-op proposal in a batch does not take the batch down: sibling proposals still return, and
      the response is HTTP 200 with the good proposals intact
- [x] The api-contract.md caps are still honoured on the wire

**Rationale.** The schema is the boundary for `generateObject`, where the only available failure
mode is rejecting the _entire_ response. Parse shape there; enforce business rules one layer down,
where the blast radius is a single proposal.

### FR-006: Prompt hardening for four observed failure modes

Each rule added to `buildProofreadSystemPrompt` corresponds to a failure the eval actually produced,
and each has a test asserting the rule is present.

| Observed                                                                | Rule added                                                                                    |
| ----------------------------------------------------------------------- | --------------------------------------------------------------------------------------------- |
| `amanha` → `amanhã` — injected a forbidden diacritic into clean text    | Never emit any ALUPEC-forbidden char in `after`; emit no proposal instead                     |
| `djogá` → `djoga` — stripped a valid acute while obeying the rule above | Acutes `á é í ó ú` are valid ALUPEC and must be preserved; only circumflex/grave are stripped |
| `Mas kel kaza é grandi.` — fixed one of two independent errors          | Fix every issue in the paragraph; a half-corrected paragraph reads as "checked and fine"      |
| `chuva` → `txuba` — correct `ch`→`tx`, invented `v`→`b`                 | `after` must be character-identical to `before` wherever no rule applies                      |

**Acceptance Criteria**

- [x] All four rules present in the prompt, each covered by a test in `proofread-prompt.test.ts`
- [x] The forbidden set matches text-core `rules/forbidden-chars.ts`, including the
      circumflex/grave family the category contract omitted
- [x] Prompt-cache invariance is unaffected — these are static system-prompt lines

**Measured effect: none.** Pass count across three runs went 6 → 5 → 5. The model still emits
`txuba` despite the prompt naming that exact anti-example. Recorded here so the next attempt does
not re-run this experiment: more prompt rules are not the lever.

### FR-007: Corpus corrections carry their evidence

Pairs were corrected against the ALUPEC wordlist, per ADR-0032 (one normative home per claim), with
the source cited inline in each `description`.

**Acceptance Criteria**

- [x] `pp-orth-mas-conj` and `pp-gloss-must-house` use canonical `kaza`, not `kasa` (PR #171 found
      the pair shipped inverted; ALUPEC is phonemic and the lexeme is /'kaza/)
- [x] `pp-orth-j-digraph` expects verb `djuga` and noun `djogu`, cited to `djuga forsa` (0.95) and
      `kampu di djogu` (0.95) — `djogá`/`djogo` are not Kriolu words
- [x] Every correction names its source in the pair `description`, so the corpus cannot silently
      drift from the lexicon it derives from

The `pp-orth-mas-conj` carrier noun change is load-bearing in a second way: with `kasa` in the
input, the pair would begin failing the day the model learned `kaza`, for reasons unrelated to the
`mas`/`é` rules it exists to test.

---

## Baseline disclosure

`arkhe/eval/proofread-gemini-3.1-flash-lite-baseline.json` is committed at **5/12** against commit
`e7b6dfb`. It is a floor to measure from, not a bar that was cleared.

Six of the seven failures are genuine model failures. One is an open question:

| Pair                   | Gates                          | Diagnosis                                                                                                                                                                                                                                                                                                                                                        |
| ---------------------- | ------------------------------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `pp-orth-mas-conj`     | precision, coverage, forbidden | Fixed `é`→`e`, left `Mas`. Half-correction                                                                                                                                                                                                                                                                                                                       |
| `pp-orth-ch-digraph`   | precision, coverage            | Emitted `txuba`; `txuva` is in the wordlist at 1.0 and `txuba` is absent. Collateral corruption                                                                                                                                                                                                                                                                  |
| `pp-orth-j-digraph`    | precision, coverage            | Emitted `djogá`/`djogo`, neither a Kriolu word                                                                                                                                                                                                                                                                                                                   |
| `pp-register-informal` | precision, coverage, forbidden | Truncated `amanha` → `amanh` and ignored the register change                                                                                                                                                                                                                                                                                                     |
| `pp-style-clarity`     | coverage                       | Zero proposals — declined                                                                                                                                                                                                                                                                                                                                        |
| `pp-register-formal`   | coverage                       | Zero proposals — declined. Register wiring verified correct (`runner-proofread.ts:313`), so this is a real decline, not a harness bug                                                                                                                                                                                                                            |
| `pp-style-redundant`   | coverage                       | **Open — #190.** Model tagged it `orthography` and made an orthography fix. Whether the expected full rewrite (`mé grandi` → `mutu grandi`, `kabésa di djenti` → `txeu djenti`) is the right bar for a style pair is a linguistic question. Its output is wrong on its own terms regardless: `mé` → `ma` degrades the sentence under either reading of that word |

---

## Out of scope

- **Raising the pass rate.** Deliberately deferred. The evidence in FR-006 suggests the next lever
  is a model comparison rather than prompt work: the current `gemini-3.1-flash-lite` default was
  selected on the **translate** eval, never on proofread.
- **Resolving `pp-style-redundant`.** Needs a Kriolu judgment call, tracked as #190. Three doubts
  surfaced while writing it up: `mé` is glossed _Really_ (0.95), so the input may be an idiomatic
  intensifier rather than an error; the expected revision leans on `mutu`, a confidence-0
  gloss-leakage entry that spec 065 hides from users; and `kabésa di djenti` may be an idiom. #190
  is blocked on #189.
- **Resolving the `mas` / `ma` contradiction (#189).** Triaging this baseline surfaced a claim
  asserted twice with opposite content: `MAS_RULE` (`calques.ts`) says Kriolu `mas` = "more" and
  `ma` = "but", while the wordlist has `mas` = _But_ (conj, 1.0) and `ma` = _Bad_ (adj, 0.95). Same
  shape as the `kaza`/`kasa` inversion (#171) and a direct ADR-0032 violation. The autofix is
  already defused, but the rule **message** reaches the linter UI, `vscode-papia`, the
  `kriolu-proofread` skill, and — via `ProofreadRuleHint.message` — the proofread prompt itself.
  Out of scope here because it needs a speaker's judgment, not a code change.
- **Wiring the proofread eval into CI.** It calls a live model; it stays operator-run, consistent
  with the translate eval.

---

## Verification

| Suite                                                                        | Result                         |
| ---------------------------------------------------------------------------- | ------------------------------ |
| `pnpm -C packages/llm-core test`                                             | 133 passed (11 files)          |
| `pnpm -C packages/skrebe-web vitest run src/app/api/proofread/route.test.ts` | 37 passed                      |
| `pnpm -C packages/skrebe-web test:eval`                                      | 62 passed, 2 skipped (5 files) |
| `pnpm -C packages/skrebe-web eval:proofread`                                 | 5/12 — the committed baseline  |
