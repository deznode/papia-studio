# Prefer Glossary Policy Specification

**Spec ID:** 056-prefer-glossary-policy
**Status:** Complete (2026-06-15) — merged to `main` via PR [#146](https://github.com/deznode/papia-studio/pull/146) (`3d41a5c`); ADR-0028 Accepted
**Created:** 2026-06-15

---

## Summary

Add a first-class Kriolu→Kriolu `"prefer"` policy to the glossary so the glossary is no
longer inert in monolingual proofread mode. A `prefer` entry names a **disfavored Kriolu
form** (`source`) and a **preferred Kriolu replacement** (`targets[0]`). It is:

1. **flagged by the linter** against the Kriolu/target text (like `avoid`, but with a
   replacement slot),
2. **autofixable** — the existing `data.found` + `data.expected` → `linter.applyFix`
   pipeline replaces the disfavored form with `targets[0]` (`papia fix` + editor quick-fix),
3. **serialized into both the translate and proofread LLM prompts** as a "PREFER X over Y"
   line, with empty→byte-identical prompt-cache invariance (ADR-0021),
4. **editable in `GlossaryEntryModal`** with per-policy field relabeling so the curator sees
   "disfavored form → preferred form" (both Kriolu), never a bare English `source` box.

Source decision: `docs/skrebe/30-research/editor-unification-exploration-2026-06-15.md`
("Standalone initiative scope (ready to become a spec)", 2026-06-15) — the **standalone
Thread 2**, independent of the proposal/approval unification (Steps 1–2) and the feedback
loop (Step 3). Per spec author + user (2026-06-15), **autofix is in scope** for this MVP
(the research doc's lint-only recommendation is superseded).

### Problem it solves

`must`/`should` glossary entries match the **English `source`** against the **source text**.
In monolingual mode there is no source text → `must`/`should` are inert, so a proofreader's
glossary is mostly dead weight. `avoid` is already Kriolu-keyed (matches `targets` against the
Kriolu text) but is negative-only (no "prefer X instead" slot). `prefer` closes the gap:
Kriolu-keyed, positive, and reaching **both** the linter and the LLM in **both** modes.

---

## Functional Requirements

### FR-001: `prefer` is a first-class GlossaryPolicy value

**Description:** Add `"prefer"` to the policy union everywhere it is enumerated (5 sites
identified in Phase 0), as an additive, backward-compatible change.
**Acceptance Criteria:**

- [ ] `GlossaryPolicy` (`text-core/src/glossary.ts`) includes `"prefer"` with a doc comment.
- [ ] Zod `glossaryPolicySchema` (`papia-glossary-schema.ts`) accepts `"prefer"`; a `prefer`
      entry round-trips through `parsePapiaGlossary` and the schema still rejects unknown
      policies (`.strict()` preserved).
- [ ] JSON Schema `glossary-entry.schema.json` policy enum includes `"prefer"`.
- [ ] `llm-core/src/prompts/types.ts` `GlossaryContext.policy` includes `"prefer"`.
- [ ] UI `Policy` type (`PolicyChip.tsx`) and `SegmentedPolicy` `POLICY_VAR`/`DEFAULT_POLICIES`
      include `"prefer"`.

### FR-002: Linter flags the disfavored Kriolu form

**Description:** Add a 3rd dispatch branch in `GlossaryCheck.checkEntry` for `prefer`: match
`entry.source` against the **target/Kriolu** text and emit a warning annotation suggesting
`targets[0]`, span-anchored to each match.
**Acceptance Criteria:**

- [ ] `prefer` dispatches to a new `checkPreferPolicy(entry, target)` (parallel to `checkAvoidPolicy`).
- [ ] Matching uses `unicodeWord` (`alupec/regex-utils.ts`) — **NOT** JS `\b` (avoids `\bsa\b`
      matching inside `saúdi`); regex built with the `u` flag.
- [ ] Annotation: `severity: 'warning'`, `type: 'glossary'`, `rule_id: GLOSSARY_PREFER_{id}`,
      `range.side: 'target'`, message reads "Prefer \"{targets[0]}\" over \"{source}\"".
- [ ] No `source` text dependency → fires in both monolingual and bilingual (target pane).
- [ ] No annotation when `entry.source` does not appear in the Kriolu text.

### FR-003: `prefer` violations are autofixable

**Description:** A `prefer` annotation carries the data needed for the existing autofix
pipeline so the disfavored form is replaced by `targets[0]`.
**Acceptance Criteria:**

- [ ] Annotation `data.found` = the matched disfavored span; `data.expected` = `targets[0]`.
- [ ] `papia fix` (`text-cli`) replaces the span with `targets[0]` via `linter.applyFix`.
- [ ] Replacement is span-scoped (only the matched word), preserving surrounding text.
- [ ] When `targets[0]` is absent/empty the annotation still flags but carries no `expected`
      (no fix offered) — never produces an empty/destructive replacement.

### FR-004: `prefer` serialized into translate + proofread prompts (invariance-safe)

**Description:** The glossary formatter emits a `PREFER`-labeled section into both prompts.
Empty `prefer` set → byte-identical to today's prompt.
**Acceptance Criteria:**

- [ ] `glossary-formatter.ts` `POLICY_LABELS` + `grouped` include `prefer` (label phrasing
      conveys "PREFER X over Y").
- [ ] Entries alpha-sorted by `source` within the section (prompt-cache stability).
- [ ] An invariance test proves: glossary with **no** `prefer` entries → byte-identical
      output to pre-spec-056 (extends existing proofread + translate invariance tests).
- [ ] A positive test proves a `prefer` entry renders the "PREFER" line in both prompts.

### FR-005: GlossaryEntryModal supports `prefer` with field relabeling

**Description:** Extend the existing modal (spec-052 design system) to a 4-option policy and
relabel the two text fields per-policy so a `prefer` curator never sees a bare English
"source" box.
**Acceptance Criteria:**

- [ ] `SegmentedPolicy` shows 4 options in order `must · should · avoid · prefer`; `prefer` tinted `--primary`.
- [ ] Per-policy presentation driven by a single `FIELD_LABELS[policy]` lookup (label / required /
      aside / placeholder / mono / helper / banner copy) — no scattered `policy === …` ternaries.
- [ ] When `policy === 'prefer'`: `source` label = **"Disfavored form"** (aside "Kriolu", required,
      **mono font**); targets label = **"Preferred form"** (aside "Kriolu · first wins", required).
- [ ] `must`/`should`/`avoid` labels + the `avoid`-optional-source logic are unchanged.
- [ ] Validation: `prefer` requires both a disfavored form and ≥1 preferred form.
- [ ] Info-banner copy switches to the `prefer` variant (mentions auto-fixable).
- [ ] `PolicyChip` renders a `PREFER` chip (`--primary` tint) in `EntryDetail`/list/`/glossary` after save.
- [ ] Matches the high-fidelity handoff (`GlossaryEntryModal.dc.html`); uses existing theme tokens.

### FR-006: Token-collision ownership over the frequency `and` rules

**Description:** A `prefer` entry whose `source` token overlaps `AND_CONSISTENCY_RULE` /
`AND_NP_NUDGE` (tokens like `y`/`i`/`e`) must take precedence — the explicit user decision
suppresses the frequency-driven consistency rule on that token (spec-046 RULE_OWNED_TOKENS
pattern).
**Acceptance Criteria:**

- [ ] A `prefer "y"→"ku"` entry does not produce a duplicate finding alongside the `and`
      consistency rule on the same `y` span.
- [ ] Tokens with no matching `prefer` entry keep the existing consistency-rule behavior.
- [ ] A test documents the suppression contract.

### FR-007: Schema version + ADR

**Description:** Treat the policy-enum extension as a versioned, documented change to the
glossary's identity.
**Acceptance Criteria:**

- [ ] Glossary schema version handling accepts existing `1.0` files **and** `prefer`-bearing
      files without breaking older readers' round-trip (exact version strategy decided in Phase 2).
- [ ] An ADR (amending/extending ADR-0025) records the glossary's identity expanding from
      "English→Kriolu translation map" to "normative vocabulary/style store" governing
      monolingual Kriolu house-style.

---

## Constraints & Assumptions

- **ADR-0021 prompt-cache invariance:** empty `prefer` section must serialize byte-identical;
  the most sensitive gate is `translate-prompt.test.ts` RISK-7 frozen baseline.
- **ADR-0025 schema lock:** the glossary schema is locked v1.0; this spec amends it (FR-007).
- **Unicode boundaries:** the new branch uses `unicodeWord`. (Note: existing `must`/`should`/
  `avoid` branches still use JS `\b` — a pre-existing latent bug; out of scope to fix here,
  but the `prefer` branch must not replicate it.)
- **Design-system conformance:** UI changes extend the locked spec-052 modal primitives; no new
  visual language. See `design-prefer-modal.md`.
- **Direction-neutral matching:** `prefer` matches Kriolu/target text only — it does not read the
  English source, so it is mode-agnostic by construction.

## Out of Scope

- Feedback loop / recurrence-gated suggest-to-save (research doc Step 3 — later auto-writes into `prefer`).
- Proposal/approval interaction unification (Steps 1–2).
- Fixing the pre-existing `\b` bug in the `must`/`should`/`avoid` branches.
- A Kriolu-direction enforcement for `must`/`should` (they remain English-keyed/inert in monolingual).

## UI Work Detection

UI keywords present (`modal`, `component`, `form`, `chip`, `color`). Design route chosen by user:
**design document** (the constrained, design-system-bound nature of the change makes a divergent
prototype gallery counterproductive). See `## Visual Direction`.

## Visual Direction

- **Route:** Design handoff (high-fidelity) — canonical source:
  `.claude-design/design_handoff_prefer_glossary_policy/` (README.md + `GlossaryEntryModal.dc.html`
  clickable prototype + design-prefer-modal.md). A condensed copy lives at
  `arkhe/specs/056-prefer-glossary-policy/design-prefer-modal.md`.
- **Decided treatment (from handoff, supersedes the earlier internal doc where they differ):**
  - `prefer` semantic token = **`--primary`** (Obsidian-Light blue) — a constructive nudge,
    distinct from must/green, should/amber, avoid/red. Only unused semantic token.
  - Segment order `must · should · avoid · prefer`; `SegmentedPolicy` already supports `grid-cols-4`.
  - **Per-policy `FIELD_LABELS` lookup** drives field label / required-state / aside / placeholder /
    helper / **mono-font** + info-banner copy from `policy` alone — no scattered ternaries.
  - `prefer` fields: **"Disfavored form"** (Kriolu, required, **mono**) → **"Preferred form"**
    (Kriolu, required, first wins); both required. `avoid`-optional-source logic unchanged.
  - Info banner (`prefer` copy): "Saves to the global glossary — the editor and linter pick it up
    immediately, and the disfavored form becomes auto-fixable. The dictionary entry is unchanged."
  - `PolicyChip` gains a `PREFER` chip (`--primary` tint); `/glossary` list/detail inherit it.
  - **It is an extension, not a redesign:** no new icons/animation/visual language; use existing
    Tailwind theme tokens (not literal `oklch()` strings).
- **Rationale:** The change is a constrained extension of the locked spec-052 modal primitives.
