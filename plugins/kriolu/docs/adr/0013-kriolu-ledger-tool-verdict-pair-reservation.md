# ADR-0013: Kriolu ledger `(tool, verdict)` pair reservation

**Date:** 2026-05-21
**Status:** Accepted
**Deciders:** Joaquim Costa (with `/core:develop` synthesis)

## Context

The kriolu ledger (`.kriolu/ledger.jsonl`) is the single feed that fans out to `kriolu-audit`'s aggregator (`aggregate_ledger.py`) and onward into the canonical-promotion / contradicted-promotion analyzers in `propose_diffs.py`. Each row carries a `tool` field ("source of evidence") and a `verdict` field ("what happened"). Today the schema accommodates three writers:

- **papia** — the deterministic ALUPEC linter; emits `auto_fixed`, `skipped`, `suggestion`.
- **llm** — the LLM contextual pass; emits `llm_fixed`, `skipped`, `suggestion`.
- **other** — the open-namespace slot that `kriolu-audit/EXAMPLES.md` § Example 4 ("Portuguese linter emitting `tool: portu`") relies on. The aggregator's existing comment `"tool": "papia | llm | <other>"` is the portability promise these consumers depend on.

Spec 040 introduces a fourth writer:

- **human** — the `kriolu-proofread --fix` snapshot-comparison mechanism, which detects when a human reverted or modified a token that papia/llm previously wrote and emits `human_override` rows directly to the ledger (FR-002 / FR-003). The contradiction link is carried by `reason: "contradicts:<original-run-id>"`.

This creates a multi-writer namespace where the aggregator must cleanly identify "source of evidence" so that downstream analyzers (canonical promotion, contradicted promotion, foreign-rule audit) route on the right signal. Two design pressures conflict:

1. **Keep the namespace open** — closing the `tool` space entirely would break Example 4's portability claim and the existing aggregator comment that other tools (and tests) rely on. A future Portuguese / Spanish / English linter must remain free to plug in with its own `tool: <name>` and the existing pre-`human_override` verdicts.
2. **Lock down the load-bearing pairs** — `verdict: "human_override"` is the signal that triggers REVISE/REMOVE diff emission and the pair-scoped lockout (FR-007 / FR-008). If a future skill (or accidental mis-emission) writes `{"tool":"some-future-tool", "verdict":"human_override"}`, the aggregator would conflate machine-detected and human-detected demotions, undermining the audit's "humans-only demote" guarantee. Symmetrically, `tool: "human"` writing anything other than `human_override` (e.g. a row claiming a human emitted `auto_fixed`) would be semantically incoherent.

This ADR captures the contract-level decision: where the open contract holds, where the bidirectional reservation holds, and how the aggregator enforces it. It is the load-bearing sibling of ADR-0009: that ADR partitioned the **rule** namespace (papia rule IDs vs. LLM contextual rule IDs); this ADR partitions the **tool × verdict** namespace.

The drift mechanism worth calling out: any future tool that needs a new verdict beyond the five (`auto_fixed`, `llm_fixed`, `skipped`, `suggestion`, `human_override`) must amend this ADR rather than silently extending the aggregator's `KNOWN_VERDICTS` set. Bypassing the ADR would put rows in the ledger that one consumer accepts and another silently drops.

## Decision

### 1. The `tool` namespace stays open

Any string is acceptable as a `tool` value. The aggregator's existing comment (`"tool": "papia | llm | <other>"`) is the canonical promise; Example 4's `tool: "portu"` case must continue to work after this ADR ships. Spec 040 does not narrow the `tool` namespace.

### 2. Specific `(tool, verdict)` pairs are reserved bidirectionally

| `tool`      | Allowed `verdict` values                                                              |
| ----------- | ------------------------------------------------------------------------------------- |
| `human`     | `human_override` (only)                                                               |
| `papia`     | `auto_fixed`, `skipped`, `suggestion`                                                 |
| `llm`       | `llm_fixed`, `skipped`, `suggestion`                                                  |
| _any other_ | `auto_fixed`, `llm_fixed`, `skipped`, `suggestion` (open contract for future linters) |

**Bidirectional constraints:**

- `verdict: "human_override"` is reserved to `tool: "human"` only. No other tool may emit this verdict — it is the load-bearing signal for the contradicted-promotion path (FR-007).
- `tool: "human"` is reserved to `verdict: "human_override"` only. Humans don't emit `auto_fixed`, `llm_fixed`, `skipped`, or `suggestion` — those are mechanical verdicts a human action wouldn't produce, and accepting them would let mis-classified rows pollute the canonical-promotion signal.
- `tool: "papia"` and `tool: "llm"` are pinned to their respective verdict subsets. Papia doesn't emit `llm_fixed`; the LLM contextual pass doesn't emit `auto_fixed`. Cross-emission would create the appearance of contradictory evidence within a single tool's namespace.
- Unknown tools may emit any of the four pre-`human_override` verdicts (the Example 4 portability case). A `{"tool":"portu","verdict":"auto_fixed",...}` row from a future Portuguese linter aggregates normally.

### 3. The aggregator enforces the reservation; violators are dropped with a counter

`aggregate_ledger.py` gains a `validate_tool_verdict_pair(tool, verdict) -> bool` helper that checks each row against the table above. Rows that violate the rule are dropped and counted under a new `dropped_invalid_pair` key in the aggregator's `dropped{}` JSON output (alongside `unknown_verdict_rows` and `bad_rows`). The new `KNOWN_VERDICTS` set adds `"human_override"`.

The counter surfaces in the audit report writer, and the `DONE_WITH_CONCERNS` status logic fires when `dropped_invalid_pair > 0`. Stderr-only logging would be a silent-failure trap: a future skill emitting `{"tool":"future-linter","verdict":"human_override"}` would have all its rows dropped with no audit-report signal. The counter makes the silent failure visible at the same surface readers already check for `bad_rows`.

### 4. New verdicts require an ADR amendment

The five known verdicts (`auto_fixed`, `llm_fixed`, `skipped`, `suggestion`, `human_override`) are the closed set covered by this ADR. A future tool needing a new verdict (e.g. `auto_reverted`, `partial_fix`, `escalated`) must amend this ADR in the same change that updates the aggregator's `KNOWN_VERDICTS` set. The open `tool` namespace is the extensibility point; the verdict namespace is closed-by-ADR.

This is symmetric with ADR-0009's treatment of the LLM contextual rule namespace: rule IDs follow a closed four-prefix partition, but rule prefixes can be extended via ADR amendment.

## Considered Options

### Option 1: Lock both `tool` and `verdict` bidirectionally as described

**Pros:**

- Preserves Example 4's portability story (the open `tool` namespace stays open for unknown tools).
- Closes the load-bearing pairs that downstream analyzers depend on (`tool: "human"` ↔ `verdict: "human_override"`).
- `dropped_invalid_pair` counter surfaces silent-drop failures at the audit-report layer, not just stderr.
- Symmetric with ADR-0009's "closed rule prefix, open within-prefix" pattern.

**Cons:**

- Two-dimensional reservation is more complex to document than a single-axis namespace.
- A future tool that legitimately needs a new verdict requires an ADR amendment, not just a tool-side change.

### Option 2: Close the `tool` namespace entirely

Reject the open contract; enumerate the allowed tools (`papia`, `llm`, `human`) and drop everything else.

**Pros:**

- Single closed enum is simpler to reason about than the open contract.
- The aggregator's drop logic becomes a single set membership check.

**Cons:**

- **Breaks Example 4's portability story.** The existing comment `"tool": "papia | llm | <other>"` is the load-bearing promise other tools rely on. Closing it would invalidate the spec 035 / 031 portability claim.
- A future Portuguese / Spanish linter would require an ADR amendment to add a new closed-enum value before its first row could aggregate — high friction for a low-risk extension.
- Conflates two independent concerns: "is this a known source?" (open) vs "did this source emit a known verdict combination?" (closed).

**Rejected.** The open-`tool` contract is already in the wild; closing it is a breaking change for a portability story that hasn't shown any concrete signal-quality problems.

### Option 3: Single-axis reservation — close only `verdict`, leave `tool` ↔ `verdict` pairs unconstrained

Keep `KNOWN_VERDICTS` closed (with `human_override` added) but accept any `(tool, verdict)` pair from any source.

**Pros:**

- Simpler than Option 1: one closed set, no pair matrix.
- Maximally permissive on the `tool` axis.

**Cons:**

- **Breaks the load-bearing demotion signal.** A future skill (or accidental mis-emission) writing `{"tool":"some-future-tool","verdict":"human_override"}` would land in the contradicted-promotion pipeline alongside genuine human overrides, undermining the audit's "humans-only demote" guarantee.
- The token-pair + reason guards in the aggregator (which currently special-case `human_override`) would have to special-case every tool that ever emits `human_override` — the test surface explodes.
- Permits the inverse incoherence (`tool: "human"` emitting `auto_fixed`) — surfacing this anywhere downstream would surface a nonsensical row pattern.

**Rejected.** The bidirectional pair lock is the load-bearing constraint; relaxing it on either axis breaks the contradicted-promotion path.

### Option 4: Use a single `source` field combining tool+verdict (e.g. `source: "human:human_override"`)

Replace the two fields with a single composite string.

**Pros:**

- One field to validate.
- Pair membership is a single string-compare.

**Cons:**

- **Breaking schema change.** All existing ledger rows would need migration; all writers and readers would have to be updated in one PR.
- Loses the orthogonal-axis structure that token-pair guards and reason guards rely on (`verdict in {"auto_fixed","llm_fixed","human_override"}` becomes a substring match).
- Diverges from the existing aggregator comment and the Example 4 contract surface — both are about `tool` as a standalone field.

**Rejected.** The schema cost is disproportionate to the gain; the two-field structure is the load-bearing shape every consumer is built around.

## Consequences

### Positive

- **Demotion signal stays clean.** The contradicted-promotion path (FR-007) routes exclusively on `tool: "human"` ↔ `verdict: "human_override"`. No future tool can accidentally (or deliberately) write rows that look like human overrides; the aggregator drops the violators before they reach the analyzer.
- **Portability story preserved.** Example 4 in `kriolu-audit/EXAMPLES.md` (Portuguese linter emitting `tool: "portu"`, `verdict: "auto_fixed"`) continues to aggregate normally. No change required in the EXAMPLES.md surface for spec 040.
- **Silent failures surface at the audit report.** `dropped_invalid_pair` joins `unknown_verdict_rows` and `bad_rows` in the `dropped{}` JSON output. The `DONE_WITH_CONCERNS` logic fires when the counter is non-zero, ensuring a future skill that emits a mis-paired row is flagged at the same surface readers already check.
- **Symmetric with ADR-0009.** Two load-bearing namespaces in the kriolu space (rule prefixes for LLM contextual findings; tool ↔ verdict for ledger rows). Both follow the same pattern: closed-by-ADR with documented extensibility via amendment. Readers get a consistent mental model.
- **Single source of truth.** The reservation table lives in this ADR. `aggregate_ledger.py`'s validator references it (via the documented helper); `CLAUDE.md` Shared Contracts rows point at it. No competing documentation surface to drift.

### Negative

- **New verdicts require an ADR amendment.** A future tool needing `auto_reverted` or similar must amend ADR-0013 before its rows aggregate. This is deliberate — the verdict space is the load-bearing dimension that downstream analyzers route on. The friction is the feature, not a bug.
- **Two-dimensional matrix is harder to document than a flat list.** The table is small (4 rows × 5 verdict slots) but readers must understand both directions of the constraint. Mitigated by the bidirectional callouts under § Decision 2.
- **Validator drift risk.** `validate_tool_verdict_pair()` in `aggregate_ledger.py` and the table in this ADR are two surfaces that must stay in sync. Mitigated by the pair-validation tests (`test_contradiction_aggregation.py::test_pair_validation_both_directions`) which exercise both directions of the table and would fail if the validator diverges from this document.

### Drift risk and mitigation

The biggest drift vector is the `validate_tool_verdict_pair()` table in `aggregate_ledger.py` falling out of sync with this ADR's § Decision 2 table. Three mitigations:

1. **Unit test as a contract gate** — `test_pair_validation_both_directions` exercises representative rows from every row of the table (allowed and disallowed) and asserts the `dropped_invalid_pair` counter increments correctly. Any divergence between the ADR and the validator fails the test.
2. **`CLAUDE.md` Shared Contracts row** — explicitly names this ADR as the source of truth and the aggregator as the enforcer. The Shared Contracts row is the discoverability surface readers hit first.
3. **No second documentation copy.** The reservation table lives only in this ADR. `SKILL.md` for `kriolu-proofread` / `kriolu-audit` reference the ADR rather than re-stating the table — the test is the only other place that encodes the constraint (and only for the cases it exercises).

A secondary drift vector is a future spec amending the `KNOWN_VERDICTS` set without updating this ADR. Mitigated by adding a comment in `aggregate_ledger.py` next to the `KNOWN_VERDICTS` definition pointing at this ADR; any PR adding to the set is expected to amend the ADR in the same change.

## References

- Spec 040: `arkhe/specs/040-kriolu-human-override-detection/spec.md` (FR-005 aggregator validation; FR-009 this ADR)
- Plan: `arkhe/specs/040-kriolu-human-override-detection/plan.md`
- RFC: `docs/rfcs/0001-kriolu-human-override-detection.md` § ADR-0013 (proposed)
- Sibling load-bearing namespace contract: [ADR-0009](0009-llm-contextual-review-rule-namespace.md) (LLM contextual review rule namespace)
- Aggregator validator: `skola/skills/kriolu-audit/scripts/aggregate_ledger.py` (`validate_tool_verdict_pair`, `KNOWN_VERDICTS`, `dropped_invalid_pair` counter)
- Aggregator pair-validation test: `skola/skills/kriolu-audit/scripts/tests/test_contradiction_aggregation.py::test_pair_validation_both_directions`
- Portability case: `skola/skills/kriolu-audit/EXAMPLES.md` § Example 4 (open-`tool` portability — preserved by this ADR)
- Repo-root CLAUDE.md Shared Contracts row: `CLAUDE.md` § Shared Contracts → `(tool, verdict)` pair reservation
- Pipeline-app CLAUDE.md Shared Contracts row: `pipeline-app/CLAUDE.md` § Shared Contracts (informational mirror)
