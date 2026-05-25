# ADR-0009: LLM contextual review rule namespace + additive contract over `formatKriolueReport`

**Date:** 2026-05-15
**Status:** Accepted
**Deciders:** Joaquim Costa (with `/core:develop` synthesis)

## Context

The `kriolu-proofread` skill (`skola/skills/kriolu-proofread/`) emits a structured **superset** of pipeline-app's Gate 7 `kriolu-report.md`. The shape divergence has two surfaces:

1. **Papia version header line** — the canonical writer `formatKriolueReport` emits the line only if `opts.papiaVersion` is provided. `runPapiaJob` calls the writer without opts, so the cli-job omits it; the skill always knows the resolved papia version and emits the line. Both are conformant per the writer's documented schema.

2. **`## LLM contextual review` section** — appended after the per-file papia diagnostics by the skill only. The cli-job today does not emit this section. The skill's `SKILL.md` § "Report shape" describes the section's expected shape: an `### Warnings` subsection and an optional `### Suggestions` subsection, each listing diagnostics with rule IDs drawn from a reserved four-territory namespace.

Spec 035 ports the contextual layer into pipeline-app's review-stage tool surface, so both invocations produce the same superset. Once both surfaces emit `## LLM contextual review` sections, the rule namespace becomes a **cross-surface contract** — if the skill's prompt drifts from pipeline-app's prompt, two readers of the same `kriolu-report.md` (one produced by the skill in a topic dir, one produced by the review stage in the same topic dir) could disagree on what counts as a `TMA_*` finding vs a `STYLE_*` finding.

The decision in scope here is contract-level: locking the **rule namespace partition** between papia and the LLM, locking the **severity ceiling** for LLM findings, and locking the **additive contract** that says the canonical writer (`formatKriolueReport`) is never modified — the section is appended by a separate formatter. Tactical implementation details (which AI SDK model tier, where in `tools.ts` to register the new tool) do not need an ADR.

This ADR also addresses a drift mechanism: if the skill's `SKILL.md` § "Rule-space partition" table changes after this ADR ships, pipeline-app's prompt const must change in the same commit, and the in-tree `KRIOLU_CONTEXTUAL_PROMPT_VERSION` const must be bumped to mark the revision.

## Decision

### 1. The LLM contextual review rule namespace is exactly four territories

```
TMA_*       — TMA marker consistency, dialect mixing across TMA markers
KA_*        — ka-negation positioning, NPI ka-marker enforcement (beyond what papia catches)
DIALECT_*   — Sotavento/Barlavento consistency within a document
STYLE_*     — Naturalness, register shifts, idiomatic phrasing
```

These four prefixes are **canonical** and **disjoint** from papia's namespace. The LLM contextual pass must emit rule IDs using only these prefixes; the pipeline-app runner enforces this with a post-hoc filter that drops findings carrying any other prefix.

### 2. Papia's namespace is reserved and forbidden for LLM findings

```
ALUPEC_CHAR_*       — forbidden characters (cedilla, tilde, etc.)
ALUPEC_DIGRAPH_*    — digraph rules (TX, DJ, LH, NH)
CALQUE_*            — Portuguese borrowings (mas, porque, não)
FUNC_*              — function word rules (pra, n', k', d', i→e)
ALUPEC_NEGATION_*   — preverbal ka negation rules
```

If the LLM emits a finding in papia's namespace, the runner drops it (does not surface it in the report, logs it for observability). Surfacing papia-namespace IDs from the LLM would create the appearance of duplicate or contradictory diagnostics in the report. If the LLM detects something papia missed within papia's rule space, the prompt instructs it to surface that observation under `### Suggestions (papia rule-gap)` (a free-form sub-section, no rule ID required), so it can be routed back as an upstream papia bug — never as a `Warning` carrying a papia-namespace prefix.

### 3. LLM findings cap at `severity: "warning"` — never `"error"`

Errors are papia's exclusive territory: papia's diagnostics are deterministic rule violations that can be objectively verified against ALUPEC. LLM contextual findings are advisory judgment calls (TMA consistency, dialect mixing, register shifts, naturalness) — high-quality but inherently probabilistic. Surfacing an LLM finding as `error` would block Gate 7 PASS for content that no deterministic rule rejects.

The runner clamps any `error`-severity LLM output back to `warning` before formatting. The prompt instructs the LLM to use only `warning` or `suggestion`; the clamp is a defensive fallback.

### 4. The canonical writer `formatKriolueReport` is never modified

The `## LLM contextual review` section is produced by a separate pure function `formatLlmContextualSection(findings: ContextualFinding[]): string`, co-located in `pipeline-app/lib/cli-jobs/papia-report.ts`. The tool composes the final report by string concatenation (papia section + contextual section), not by passing findings into a single super-writer.

This preserves the **additive contract**: a reader of `formatKriolueReport`'s output must tolerate trailing sections but never see internal-section drift. Future readers of `kriolu-report.md` can rely on the papia section's byte-shape being identical whether or not the contextual section follows.

### 5. Same-commit invariant for skill ↔ pipeline-app prompt synchronization

If the skill's `SKILL.md` § "Rule-space partition" table changes (a new territory added, an existing territory's scope rewritten, a forbidden-namespace entry added), **the same commit** must update `pipeline-app/lib/cli-jobs/kriolu-contextual-prompt.ts`. The two surfaces ship as a single change.

To make drift detectable:

- A `KRIOLU_CONTEXTUAL_PROMPT_VERSION` const lives in `kriolu-contextual-prompt.ts`. Each time the prompt changes for a rule-namespace reason, the const is bumped.
- The skill's `SKILL.md` carries a matching version marker in its § "Rule-space partition" header.
- A future spec MAY add a CI check that compares the two markers and fails on mismatch; for now, the invariant is enforced by reviewer discipline + this ADR.

## Considered Options

### Option 1: Lock the four-territory namespace as described

**Pros:**

- Aligns with the skill's existing documentation, so no skill-side change is required.
- Single source-of-truth document set (the skill's `SKILL.md` + `references/`).
- Forbidden-namespace filter is a small, testable runner step.

**Cons:**

- Requires the same-commit invariant — a reviewer-discipline overhead, not enforced by tooling at spec 035 ship time.
- A new contextual territory (e.g. `PHONOLOGY_*`) requires updating both surfaces in one PR.

### Option 2: Use a single flat `LLM_*` prefix for all contextual findings

Drop the four-territory partition. All LLM findings become `LLM_TMA_DIALECT_MIX`, `LLM_KA_POSITION`, etc. — same content, different prefix scheme.

**Pros:**

- Single forbidden-list check at the runner.
- Visually distinct from any papia-namespace finding.

**Cons:**

- Diverges from the skill's existing documentation; would require simultaneously rewriting the skill's `SKILL.md` for no benefit.
- Loses semantic taxonomy (a future surface filtering only `TMA_*` findings would need a substring search instead of a prefix match).

**Rejected.** The four-territory partition exists in the skill's documentation as a load-bearing structural choice (TMA, KA, DIALECT, STYLE are recognized linguistic dimensions in Kriolu studies). Flattening discards that signal.

### Option 3: Allow LLM findings in papia's namespace as a fallback when papia missed something

Permit the LLM to emit `CALQUE_MAS` (for example) if it detects a `mas` calque that papia v0.1.1's POS-blind detector failed to catch. Treat such findings as advisory `Warning`-severity additions to the papia section, not as a separate contextual section entry.

**Pros:**

- Surfaces "papia missed this" findings in the same per-file diagnostic flow.
- Lets the LLM act as a quality-control pass on papia.

**Cons:**

- Blurs the deterministic ↔ advisory boundary that the rule-space partition is explicitly designed to enforce.
- Creates the appearance of contradictory diagnostics (two `CALQUE_MAS` rows for the same line, one from papia and one from LLM, with no visual disambiguation).
- A future papia release that fixes the POS-blind detector would cause the LLM's "papia-namespace fill-in" to vanish, surprising readers.

**Rejected.** The skill's existing `### Suggestions (papia rule-gap)` sub-section is the right surface for "papia missed this" observations — it has its own header, no rule ID requirement, and is clearly free-form prose. It also stays out of `formatKriolueReport`'s territory.

### Option 4: Modify `formatKriolueReport` to optionally emit the contextual section

Pass a `contextualSection?: string` parameter to `formatKriolueReport` so it can emit the trailing section in one writer call.

**Pros:**

- Single function call instead of string concatenation in the tool.
- One place to look for the report's full canonical shape.

**Cons:**

- Mutates the writer's API surface for a concern (LLM findings) that has nothing to do with papia diagnostics — couples two independent layers in one function signature.
- Existing tests that snapshot `formatKriolueReport`'s output would need to be rewritten or carry `contextualSection: undefined` everywhere.
- The "additive trailing sections" precedent is broken — readers can no longer assume the canonical writer's output ends after the per-file sections; they'd have to inspect the call site to know whether trailing content was passed.

**Rejected.** Co-locating two formatters in `papia-report.ts` while keeping their function signatures independent gives readers the same locality benefit (one module to read) without coupling. The tool's call-site composition makes the layering obvious.

## Consequences

### Positive

- **Both surfaces produce identical reports** (modulo timestamp + papia version line presence). A `kriolu-report.md` from a topic dir is now indistinguishable in structure whether the skill or the review stage produced it. Future tooling that parses the file does not need to know which surface wrote it.
- **Single source of truth for the rule-space partition.** The skill's `SKILL.md` § "Rule-space partition" is canonical; pipeline-app's prompt const tracks it. The same-commit invariant + version marker make drift detectable in code review.
- **Forbidden-namespace filter is a defensive layer** that survives prompt regressions. Even if a future prompt rewrite accidentally permits papia-namespace IDs, the runner drops them before they reach the report.
- **The `error` severity is preserved as a papia-only signal.** A reader scanning the report can trust that any `### Errors` subsection lists deterministic ALUPEC violations. LLM advisory output never inflates this category.
- **The additive contract on `formatKriolueReport`** keeps existing tests, existing CLI-skill snapshots, and existing parser expectations intact. The new section trails the canonical output as an additive append — never as an internal rewrite.

### Negative

- **One more reviewer-discipline invariant** (same-commit skill/pipeline-app prompt updates). Until a CI check enforces it, drift is possible if a contributor edits one surface without realizing the other exists. The version marker mitigates this by making drift visible at code-review time.
- **Two prompt copies on disk** — `skola/skills/kriolu-proofread/SKILL.md` § "Rule-space partition" and `pipeline-app/lib/cli-jobs/kriolu-contextual-prompt.ts`. Both must be read to know the canonical contract. Documentation in `pipeline-app/CLAUDE.md` and `skola-claude-plugins/CLAUDE.md` Shared Contracts rows points readers at both files.
- **A new contextual territory (e.g. `PHONOLOGY_*`)** requires a coordinated change: update skill's `SKILL.md`, update pipeline-app's prompt, update the runner's namespace allow-list, update the prompt-version constant. This is a deliberate trade-off — the partition is load-bearing enough to warrant the friction.

### Drift risk and mitigation

The biggest drift vector is the prompt const in `kriolu-contextual-prompt.ts` falling behind the skill's `SKILL.md`. Three mitigations:

1. **Version markers** — `KRIOLU_CONTEXTUAL_PROMPT_VERSION` const + matching marker in `SKILL.md` make divergence visible in any PR that touches the prompt.
2. **Pipeline-app CLAUDE.md Shared Contracts row** — explicitly names both files as joint sources for the contract and instructs the same-commit rule.
3. **Future CI guard (not in this spec)** — if drift becomes a recurring problem, add a tiny check that greps both files for the version marker and fails the build on mismatch. Out of scope for spec 035; tracked as a non-goal.

A secondary drift vector is the `formatLlmContextualSection` helper output shape diverging from the skill's documented "Report shape" in `SKILL.md`. The integration test (`contextual-integration.test.ts` per spec 035 FR-007) asserts the section shape end-to-end; the unit test snapshots `formatLlmContextualSection`'s deterministic output. Both must be updated together if the shape evolves.

## References

- Spec 035: `arkhe/specs/035-kriolu-contextual-integration/spec.md`
- Plan: `arkhe/specs/035-kriolu-contextual-integration/plan.md`
- Phase 0 reuse matrix: `arkhe/specs/035-kriolu-contextual-integration/reuse-matrix.md`
- Skill documentation: `skola/skills/kriolu-proofread/SKILL.md` § "Rule-space partition" + § "Report shape"
- Skill references: `skola/skills/kriolu-proofread/references/common-errors.md` + `references/alupec-rules.md`
- Predecessor spec 031 (Kriolu Proofread Integration): `arkhe/specs/031-kriolu-proofread-integration/spec.md`
- ADR-0007 (additive-collection precedent for cross-surface contracts): `docs/adr/0007-microlearn-published-content-shape.md`
- Memory: `kriolu-mas-vs-ma-semantics.md` (the false-friend trap the prompt must encode)
- Canonical writer: `pipeline-app/lib/cli-jobs/papia-report.ts::formatKriolueReport`
- Canonical superset: `skola/skills/kriolu-proofread/SKILL.md` § "Report shape"
- Pipeline-app CLAUDE.md Shared Contracts row: `pipeline-app/CLAUDE.md` § Shared Contracts → "`kriolu-report.md` markdown shape"
- Repo-root CLAUDE.md Shared Contracts row: `CLAUDE.md` § Shared Contracts → "`kriolu-report.md` markdown shape"
