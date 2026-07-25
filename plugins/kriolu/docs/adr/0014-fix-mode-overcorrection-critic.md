# ADR-0014: Fix-mode overcorrection critic + the narrow exception to "papia is the deterministic source of truth"

**Date:** 2026-06-24
**Status:** Accepted
**Deciders:** Joaquim Costa (with `/core:discuss` synthesis)

## Context

`kriolu-proofread` is a two-layer proofreader: the `papia` CLI owns deterministic ALUPEC rules, and the LLM owns the contextual layer (TMA consistency, dialect mixing, ka-negation positioning, naturalness, register). [ADR-0009](0009-llm-contextual-review-rule-namespace.md) locked the **rule-namespace partition** between the two — and, in its rejected Option 3, established the standing rule that _the LLM never reaches into papia's namespace_. The skill's own framing was absolute: "papia is always the deterministic source of truth."

That invariant is about the **report**: which layer is allowed to emit which rule IDs. This ADR is about a different surface — **fix-mode mutation**, where `--fix` actually edits the file on disk. Two facts force the question open here:

1. **The only judgment-based edits in the whole skill live in fix-mode step 4** (the LLM disambiguation pass). A papia diagnostic is a rule violation; a disambiguation edit is a _judgment call_. Judgment is exactly where the cardinal sin of Kriolu proofreading lives: **overcorrection toward Portuguese** — "correcting" valid Kriolu (`pamodi`, `txeu`, the comparative `mas faxi`) to its Portuguese-looking neighbor. An overcorrection is often invisible until a native speaker reads it, and a wrongly-rewritten word is not recoverable the way an unfixed warning is.

2. **papia itself overreaches in fix mode, because it has no POS tagging.** Through at least 0.4.1, `papia fix` blindly rewrites _every_ `mas`→`ma` — including the valid comparative "more" (`mas faxi` = "easier"), the single most-cited overcorrection example in `references/common-errors.md`. The same blindness turns `chocolate`→`txocolate` via `CH_TO_TX_RULE` (correct only when the `tx`-form is a real Kriolu word, e.g. `cheu`→`txeu`; a loanword whose `tx`-form is not a word gets mangled). These are autofixes papia has _already written to disk_ — and they are judgment calls papia's regex provably cannot make.

So fix mode has two distinct risk sources that both reduce to "a judgment call was made by something that shouldn't be trusted to make it alone": the LLM Actor proposing its own edits, and papia autofixing a token its regex can't reason about. The decision in scope is contract-level: **who is allowed to mutate the file, under what check, and how narrowly the "papia is the source of truth" invariant may be pierced to let a judgment-aware layer roll back a provably-blind papia autofix** — without re-opening ADR-0009's rejected Option 3 in general.

Tactical details (which subagent registry, the exact prompt wording, model tier) do not need an ADR.

## Decision

### 1. Fix-mode step 4 splits into Actor → Critic → Verifier

The disambiguation pass is decomposed into three roles with a hard ordering:

- **Actor (§6a)** — reads context, applies `learned-corrections.md` + `common-errors.md`, and builds a **proposed-edit list** with a per-edit confidence and a short confession of assumptions. It **writes nothing.** Ambiguous cases are left off the list (the diagnostic stays a Warning).
- **Critic (§6b)** — the `kriolu-overcorrection-critic` subagent, dispatched in **isolated context** so it cannot inherit the Actor's reasoning. Returns `APPROVE` / `REJECT` / `DOWNGRADE` per item, with cited evidence.
- **Verifier (§6c)** — applies only survivors, rolls back rejected papia autofixes, then runs the papia lint #3 regression gate.

The Critic (4b) MUST run before the Verifier (4c) applies anything. The whole point is that **no judgment-based edit reaches disk without an independent pass.** Self-review does not satisfy this: the mind that decided "this `mas` is the conjunction" is the same mind being asked "are you sure?" — it agrees with itself. The critic inherits none of that context, which is what gives its REJECT teeth.

### 2. The critic reviews two input classes; a REJECT means different things for each

| Class                   | Label                             | On disk yet? | `REJECT` action                                                  |
| ----------------------- | --------------------------------- | ------------ | ---------------------------------------------------------------- |
| **Proposed edits**      | _proposed — not yet applied_      | No           | Don't write it; the papia diagnostic stays a Warning.            |
| **papia autofix flags** | _papia autofix — already applied_ | Yes          | **Roll back** to restore `before` (e.g. `ma faxi` → `mas faxi`). |

The second class is the load-bearing one. The §4 safety-net diff compares pre/post `papia fix` and flags a small set of suspicious autofixes (currently: comparative `mas`→`ma` before an adjective/adverb, and `ch`→`tx` on a loanword whose result is not a real Kriolu word). Those flags become the critic's second input; a `REJECT` rolls the autofix back.

### 3. The narrow, audited exception to "papia is the deterministic source of truth"

The critic may overturn a papia edit **only** under all of these constraints:

1. **Fix-mode mutation only.** This exception governs what gets written to disk in `--fix`. It does **not** touch ADR-0009: the LLM still never emits a papia-namespace rule ID in the _report_. ADR-0009's partition holds unchanged.
2. **Only the safety-net-flagged subset.** The critic sees only the autofixes the §4 diff explicitly flagged as overreach. papia's un-flagged autofixes in its own territory are out of scope and are never second-guessed.
3. **Never papia's lint diagnostics.** A papia _diagnostic_ (the deterministic rule violation) is never overturned. Only a papia _autofix_ (a mutation papia chose to apply) is in scope, and only the flagged subset of those.
4. **Default to caution.** The critic defaults to REJECT on genuine uncertainty for proposed edits, and the burden is on a flagged papia autofix to _prove it is right_ (it was handed over precisely because it looked like overreach). A surviving warning is cheap; a wrong rewrite is expensive and often invisible.

This is deliberately the inverse of ADR-0009's rejected Option 3. Option 3 wanted the LLM to _add_ papia-namespace findings to the report (blurring the deterministic↔advisory boundary in the reader's view). This exception instead lets a judgment-aware layer _subtract_ a provably-blind papia autofix from the file — narrowly, audited in the sidecar, and only where papia's lack of POS tagging made it reach into a carveout the skill already reserves for LLM reasoning.

### 4. Review mode gets a read-only false-positive advisory, never a mutation

Review mode has no disambiguation pass and mutates nothing, so the comparative `mas` would otherwise reach the reader as an unqualified papia warning. When the LLM judges a papia `CALQUE_MAS` warning to be the valid comparative, it adds a `### Suggestions (papia false-positive)` advisory line — **prose only, no rule ID, no mutation**. This is the read-only echo of the fix-mode carveout, and it is the inverse sibling of ADR-0009's sanctioned `### Suggestions (papia rule-gap)` subsection (rule-gap = "papia missed one"; false-positive = "papia over-flagged one"). Both are additive trailing sections; re-parsers of the canonical report shape must tolerate them.

### 5. The critic dispatch is skipped when there is nothing to review; an unavailable critic degrades toward caution

- **Fast no-op:** if the Actor proposed nothing _and_ the §4 safety-net flagged nothing, the subagent is **not** dispatched. The common "papia handled everything cleanly" case stays cost-free.
- **Degraded path:** if the dispatch fails outright, the Verifier does **not** silently apply proposed edits. It applies only `learned-corrections`-sourced proposals (already human-vetted), leaves papia's autofixes untouched (papia remains the deterministic default when no critic can second-guess it), and reports `NEEDS_CONTEXT`. A missing critic degrades toward caution, never toward unchecked new edits.

## Considered Options

### Option 1: Independent isolated-context critic gating both proposed edits and safety-net-flagged autofixes (chosen)

**Pros:**

- Catches overcorrection _before_ it reaches disk, which is the only point at which it is cheaply recoverable.
- The isolated context is what makes the check real — the critic cannot rationalize its way into agreeing with an Actor whose reasoning it never saw.
- Folds papia's two known fix-mode overreaches (comparative `mas`, loanword `ch`→`tx`) into the same review surface instead of a second ad-hoc mechanism.
- The exception to the source-of-truth invariant is bounded by construction (only safety-net-flagged autofixes are even visible to the critic) and fully audited in the sidecar.

**Cons:**

- A subagent dispatch adds latency and token cost to any fix-mode run that has something to review (mitigated by the §5 fast no-op for the clean case).
- "Narrow exception to an absolute invariant" is a foothold that must be policed so it does not quietly widen over time.

### Option 2: Actor self-reviews — no separate agent

Keep the disambiguation pass single-role, but instruct the Actor to double-check its own edits against the overcorrection guards before writing.

**Pros:**

- Zero extra dispatch; simplest control flow.
- No new agent file to maintain.

**Cons:**

- **Structurally unreliable for exactly this failure mode.** The Actor that concluded "this `mas` is the conjunction" is the same context being asked to doubt it; confident self-reports are precisely what overcorrection produces. Self-review checks for _obvious_ mistakes, not for the confident-but-wrong judgment call that ships an overcorrection.
- Provides no mechanism at all for the papia-autofix rollback class — papia's overreach would still reach the reader unchallenged.

**Rejected.** The entire value of the check is independence from the reasoning that produced the edit. Self-review discards it.

### Option 3: Keep the invariant absolute — never let the LLM touch a papia autofix

Honor "papia is always the deterministic source of truth" with no exception. The LLM may propose its own edits (still critic-gated, if we want), but papia's autofixes are final.

**Pros:**

- The invariant stays clean and absolute; no foothold to police.
- One less authority writing to the file.

**Cons:**

- **Ships a known overcorrection toward Portuguese on every comparative `mas` and every loanword `ch`.** `mas faxi`→`ma faxi` and `chocolate`→`txocolate` are the cardinal sin, applied deterministically and silently. Honoring the invariant here means knowingly shipping the exact failure the whole skill exists to prevent.
- papia's regex _provably cannot_ make the POS judgment ("is `faxi` an adjective?") or the lexical judgment ("is `txocolate` a real Kriolu word?"). Leaving the autofix final assigns the decision to the layer that is structurally incapable of making it.

**Rejected.** An absolute invariant that forces shipping the cardinal sin is the wrong invariant. The exception is narrowed (Decision 3) rather than refused.

### Option 4: Fix papia upstream instead of carving out an LLM exception

Add POS tagging and a loanword allowlist to papia so it stops overreaching, and keep the LLM out of papia's autofixes entirely.

**Pros:**

- Solves the root cause in the deterministic layer; the carveout would become unnecessary.
- Preserves the invariant with no exception.

**Cons:**

- POS tagging in a deterministic linter is a large, open-ended effort; the loanword set is unbounded (every new foreign common noun is a potential `ch`→`tx` mangle). This is years of linter work standing between today and a safe `papia fix`.
- The carveout belongs where the capability already exists. "Is this an adjective?" and "is this a real word?" are questions the LLM answers reliably _now_.

**Deferred, not rejected outright.** This is the right _long-term_ direction, and the design is forward-compatible with it: when papia gains POS tagging / a loanword allowlist and stops emitting the flagged autofixes, the §4 safety-net simply stops flagging, the critic no-ops on that class, and the exception goes dormant without any contract change. Until then, the carveout lives where the capability is.

## Consequences

### Positive

- **Overcorrection is caught at the only cheap point.** A proposed overcorrection never reaches disk; a papia overreach is rolled back in the same run. The expensive, often-invisible failure mode is intercepted before a native speaker has to notice it.
- **The invariant's exception is narrow, audited, and visible.** It is bounded by construction (only safety-net-flagged autofixes are reviewable), recorded in `kriolu-fix-summary.md` (the "Critic verdicts" / "Rollbacks" / "Safety-net warnings" sections), and reflected in the run status (`NEEDS_CONTEXT` when a flag is left unreviewed). No silent demotion of papia's authority.
- **ADR-0009 is untouched.** The report-namespace partition still holds: the LLM emits no papia-namespace rule IDs. This ADR governs disk mutation, a strictly separate surface, and says so explicitly.
- **The clean case stays free.** The §5 fast no-op means runs where papia handled everything and the Actor proposed nothing pay no critic cost.
- **Forward-compatible with fixing papia upstream.** When papia stops overreaching, the exception goes dormant with zero contract change.

### Negative

- **Added latency/cost on non-trivial fix runs.** Any run with ≥1 proposed edit or ≥1 safety-net flag dispatches a subagent. Accepted as the price of not shipping overcorrections; bounded by the fast no-op.
- **Two writers now author the file in fix mode** (papia autofix + Verifier rollback). The regression gate (papia lint #3) must account for _intentional_ rollbacks — a restored comparative re-adds a warning by design — so the verify step computes an expected delta (`step-5 total + rollback_count`) rather than demanding a strict non-increase. This accounting is load-bearing; getting it wrong would either mask a real regression or falsely BLOCK a correct rollback.
- **A policed foothold.** "Narrow exception" only stays narrow if future changes keep the safety-net flag list and the critic's scope tight. Widening either (e.g. handing the critic papia's un-flagged autofixes, or letting it overturn lint _diagnostics_) re-opens the boundary ADR-0009 drew and must amend this ADR.

### Drift risk and mitigation

The biggest drift vector is the **§4 safety-net flag patterns (WORKFLOW.md patterns 6–7) diverging from the critic's attack checks (agent §A–E).** They are two encodings of the same carveout: the safety-net decides _what to flag_, the critic decides _whether to reject_. If a new overreach class is added to one without the other, autofixes either get flagged with no reviewer rule, or a rule fires with nothing routed to it. Mitigations:

1. **The eval suite is the contract gate.** `evals/evals.json` cases #4 (comparative-`mas` rollback), #5 (fast no-op skip), #7 (copula trap), and #9 (loanword-digraph rollback) exercise both ends of the carveout end-to-end against a live model. A divergence between the safety-net and the critic shows up as an eval failure.
2. **Single prose source per concern.** The carveout rationale lives in SKILL.md § "Why fix mode has an independent critic"; WORKFLOW.md and the agent file reference it rather than restating it. The agent's contract is the single source for the critic's verdict semantics.
3. **This ADR is the amendment gate.** Any change that adds a new safety-net flag class, hands the critic a new input class, or widens what a `REJECT` may overturn must amend ADR-0014 in the same change — the same closed-by-ADR / open-by-amendment discipline ADR-0009 and ADR-0013 use.

A secondary drift vector is the regression-gate rollback accounting (WORKFLOW.md §6c) falling out of step with the rollback path: if the expected-delta computation stops matching the number of authorized rollbacks, correct runs BLOCK or real regressions slip through. The fix-mode evals that assert a preserved comparative (`#4`) cover the common case end-to-end.

## References

- Agent contract: [`agents/kriolu-overcorrection-critic.md`](../../agents/kriolu-overcorrection-critic.md) — the critic's full attack checks (§A–E), verdict semantics, and output format
- Skill: [`skills/kriolu-proofread/SKILL.md`](../../skills/kriolu-proofread/SKILL.md) § "Fix mode" (Actor → Critic → Verifier) + § "Why fix mode has an independent critic" (the carveout rationale + guard table)
- Workflow: [`skills/kriolu-proofread/WORKFLOW.md`](../../skills/kriolu-proofread/WORKFLOW.md) §4 (safety-net flag patterns 6–7), §6a/6b/6c (Actor / Critic / Verifier), §7 (review-mode false-positive advisory)
- Evals: [`skills/kriolu-proofread/evals/evals.json`](../../skills/kriolu-proofread/evals/evals.json) — cases #4, #5, #7, #8, #9 cover the carveout
- Sibling load-bearing contract this ADR explicitly does **not** modify: [ADR-0009](0009-llm-contextual-review-rule-namespace.md) (LLM contextual review rule namespace — its rejected Option 3 is the inverse of this ADR's Decision 3)
- Sibling namespace-partition ADR (same closed-by-ADR / open-by-amendment discipline): [ADR-0013](0013-kriolu-ledger-tool-verdict-pair-reservation.md)
- The false-friend trap the carveout encodes: `references/common-errors.md` § comparative `mas` vs conjunction `ma`; memory `alupec_mas_vs_ma.md`
