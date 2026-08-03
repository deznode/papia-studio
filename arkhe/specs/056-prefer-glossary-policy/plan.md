# Prefer Glossary Policy Implementation Plan

**Spec:** 056-prefer-glossary-policy
**Status:** Architecture approved (2026-06-15)
**Created:** 2026-06-15

---

## Selected Approach

A **single, bounded pattern-extension** — `prefer` is added as a third dispatch branch in the
existing glossary machinery, reusing the per-policy patterns already proven by `must`/`should`/
`avoid`. No new subsystems. Two architecture forks decided at the Tier-1 gate (2026-06-15):

- **Fork 1 — Schema version: Option B** (keep `version: "1.0"`, widen the policy enum only).
  Rationale: adding `"prefer"` is purely additive; the version field gates _structural_ breaks
  (new/removed/changed fields), not enum growth. A `1.0` reader on an older package rejects
  unknown policies and degrades gracefully (no glossary) — acceptable since `prefer` entries can
  only be authored by an updated Skrebe. The "1.1" bump is saved for a genuine structural change.
- **Fork 2 — Token-collision suppression: Seam B** (post-filter at annotation aggregation).
  Drop the frequency `AND_CONSISTENCY` / `AND_NP_NUDGE` finding when a `GLOSSARY_PREFER_*`
  annotation covers the same span. This is the **only** seam that works uniformly across all four
  lint consumers — the editor (`useAnnotations.ts`) does not pass the glossary into the ALUPEC
  linter path, so a `RuleContext` approach (Seam A) cannot suppress in the editor without a
  public-surface refactor. Seam B is localized to two merge/dedup points, no API change.

## Technical Architecture

### Policy surface (5 enum sites — all additive)

1. `text-core/src/glossary.ts:13` — `GlossaryPolicy` union (re-exported via `text-core/src/index.ts`).
2. `text-core/src/config/papia-glossary-schema.ts:12` — `glossaryPolicySchema` Zod enum (version **unchanged**).
3. `text-core/schemas/glossary-entry.schema.json:80` — marketplace preset JSON-schema enum.
4. `llm-core/src/prompts/types.ts:10` — `GlossaryContext.policy`.
5. `skrebe-web/src/components/ui/PolicyChip.tsx:6` — UI `Policy` type + `POLICY_TOKEN` + `POLICY_LABEL`.

- **+ 6th surface (found in Phase 2):** `skrebe-web/src/lib/preset/preset-bundle-io.ts:78`
  `VALID_POLICIES` — must include `"prefer"` or bundle import silently drops prefer entries.

### Linter (FR-002/FR-003) — `text-core/src/qc/glossary.ts`

- New `checkPreferPolicy(entry, target)` mirroring `checkAvoidPolicy` (lines 78-118) but:
  matches `entry.source` against the **target/Kriolu** text via `unicodeWord(escapeRegex(...))`
  - `u` flag (import `../alupec/regex-utils.js` — relative, not public index; `escapeRegex` already
    in file). Severity `warning`; `rule_id GLOSSARY_PREFER_{id}`; `range.side 'target'`;
    `data.found` = matched span, `data.expected` = `targets[0]` (→ **`undefined` when targets empty**,
    so no fix is offered and nothing destructive is written). Message: `Prefer "{targets[0]}" over "{source}"`.
- Dispatch branch added in `checkEntry` (line 62). **Mode-agnostic by construction** — never reads `source` text.
- **Autofix is free:** `text-cli/src/core/diagnostic.ts:74-90` turns `data.expected`+`data.found`
  into `diagnostic.fix`; `linter.applyFix` + `fix.ts` already iterate all annotations. No fix-path change.

### Collision suppression (FR-006, Seam B) — two points

- `text-core/src/alupec/linter.ts:223-235` — extend the existing dedup pass: build span keys from
  `rule_id?.startsWith("GLOSSARY_PREFER_")` annotations, then drop `type:"alupec"` annotations on
  those spans. Covers `papia lint`/`papia fix`/vscode-papia (the linter folds GlossaryCheck).
- `skrebe-editor/src/hooks/useAnnotations.ts:134-137` — same post-filter at the editor merge step
  (editor runs pipeline + ALUPEC separately and concatenates). Covers the editor consumer.

### Prompt serialization (FR-004) — `llm-core/src/prompts/`

- `glossary-formatter.ts:12-29` — add `{key:"prefer", label:"PREFER (over alternative)"}` to
  `POLICY_LABELS` and `prefer: []` to `grouped`. `formatEntry` renders `- "y" → ku` naturally.
- `proofread-prompt.ts:83` + `translate-prompt.ts` — add a `prefer` clause to the LLM glossary-
  category contract (system-prompt evolution; ADR-0021 invariance protects the **user** XML envelope).
- **Invariance:** empty `prefer` → section omitted → byte-identical. RISK-7 (`translate-prompt.test.ts:169`)
  and `proofread-prompt.invariance.test.ts` **pass unchanged, no re-baselining**. Add positive +
  empty-companion tests in `glossary-formatter.test.ts`.

### UI (FR-005) — design handoff is canonical (`.claude-design/design_handoff_prefer_glossary_policy/`)

- `SegmentedPolicy.tsx:14-20` — `POLICY_VAR.prefer = "--primary"`; add to `DEFAULT_POLICIES`
  (order `must·should·avoid·prefer`). `grid-cols-4` already in the static class map.
- `GlossaryEntryModal.tsx` — introduce `FIELD_LABELS[policy]` lookup driving label / required /
  aside / placeholder / **mono-font** / helper / info-banner copy. `prefer` → "Disfavored form"
  (Kriolu, mono, required) + "Preferred form" (Kriolu, first wins, required). Existing `sourceValid`
  / `isValid` already correct for `prefer` (not `avoid` ⇒ both required) — only labels/font change.
- `PolicyChip` `PREFER` chip → `/glossary` list/detail inherit automatically.

## Implementation Phases (waves)

| Wave | Scope                                                     | Key files                                                                                                                        | Depends on             |
| ---- | --------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------- | ---------------------- |
| W1   | Foundation: 6 policy-surface sites + schema test          | glossary.ts, papia-glossary-schema.ts(+test), glossary-entry.schema.json, llm-core types.ts, PolicyChip.tsx, preset-bundle-io.ts | —                      |
| W2   | Linter + autofix (FR-002/003) + collision dedup in linter | qc/glossary.ts(+test), alupec/linter.ts(+test)                                                                                   | W1 (`pnpm build:core`) |
| W3   | Prompt serialization (FR-004) + invariance tests          | glossary-formatter.ts(+test), proofread-prompt.ts, translate-prompt.ts                                                           | W1                     |
| W4   | UI (FR-005)                                               | SegmentedPolicy.tsx, GlossaryEntryModal.tsx                                                                                      | W1                     |
| W5   | Editor collision suppression (FR-006)                     | skrebe-editor/useAnnotations.ts                                                                                                  | W2                     |
| W6   | ADR (amends ADR-0025) + docs + spec close-out             | docs/adr/00NN-\*, CLAUDE.md                                                                                                      | all                    |

Dependency edges: W1 unblocks W2/W3/W4 (all need the widened type, built via `pnpm build:core`).
W5 depends on W2 (the `GLOSSARY_PREFER_*` annotations must exist). W6 last.

## Design Assets

**Source:** Claude Design handoff (high-fidelity)
**Reference:** `.claude-design/design_handoff_prefer_glossary_policy/` — README.md + `GlossaryEntryModal.dc.html`
(clickable prototype) + design-prefer-modal.md. Condensed copy at
`arkhe/specs/056-prefer-glossary-policy/design-prefer-modal.md`.
**Notes:** Extension of locked spec-052 primitives; `--primary` token for `prefer`; use existing
theme tokens, not literal `oklch()`.
**Status:** Ready

## Risks

- **R1 — `\b` latent bug in existing branches.** `must`/`should`/`avoid` use JS `\b` (matches inside
  `saúdi`). `prefer` must use `unicodeWord`. Out of scope to fix the others, but don't replicate.
- **R2 — span-key shape for Seam B.** Existing dedup keys on `start:end:type:severity`; prefer
  (`glossary`) vs AND*CONSISTENCY (`alupec`) differ in type, so a dedicated `GLOSSARY_PREFER*`-prefix
  pass is required (the generic dedup won't catch it). Tested in `linter.test.ts`.
- **R3 — system-prompt cache-bust.** The `prefer` clause in proofread/translate system prompts busts
  the system-prompt cache (acceptable per ADR-0021; user-prompt invariance preserved). Document in PR.
- **R4 — overlap semantics.** Seam B suppresses on exact/contained span overlap; single-char tokens
  (`y`/`i`/`e`) at the same position are exact, so containment is sufficient.

## Architecture Decision Record

ADR amends/extends **ADR-0025** — glossary identity expands from "English→Kriolu translation map" to
"normative vocabulary/style store" governing monolingual Kriolu house-style. See `docs/adr/`.
