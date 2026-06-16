# Reuse Matrix — 056-prefer-glossary-policy

**Created:** 2026-06-15 (Phase 0 discovery via code-explorer agent)

The `prefer` policy is overwhelmingly an **ENHANCE** of existing per-policy dispatch
machinery — no new subsystems. The only genuinely new code is one linter branch and one
per-policy field-relabel hook in the modal.

| #   | Area                           | Classification                 | Key Work                                                                                                                                                                      | Primary Files (file:line)                                                                                                                                                                                                  |
| --- | ------------------------------ | ------------------------------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 1   | `GlossaryPolicy` type + schema | **ENHANCE**                    | Add `"prefer"` to the union in **5** locations (TS type, Zod schema, JSON schema, llm-core prompt type, UI chip type). v1.0→v1.1 additive.                                    | `text-core/src/glossary.ts:13`, `text-core/src/config/papia-glossary-schema.ts:12`, `text-core/schemas/glossary-entry.schema.json:80`, `llm-core/src/prompts/types.ts:10`, `skrebe-web/src/components/ui/PolicyChip.tsx:6` |
| 2   | Linter enforcement             | **ENHANCE** (new 3rd branch)   | Add `prefer` branch to per-policy dispatch in `checkEntry`: match `source` against **target/Kriolu** text, suggest `targets[0]`.                                              | `text-core/src/qc/glossary.ts:62-72`                                                                                                                                                                                       |
| 3   | Unicode word boundary          | **REUSE**                      | Import `unicodeWord` from `alupec/regex-utils.ts` (relative import — not in public index). Do **NOT** use JS `\b`.                                                            | `text-core/src/alupec/regex-utils.ts:49-51`                                                                                                                                                                                |
| 4   | Prompt serialization           | **ENHANCE**                    | Add `prefer` to `POLICY_LABELS` + `grouped` init in formatter; add prose to proofread + translate system prompts. Empty `prefer` → byte-identical (ADR-0021).                 | `llm-core/src/prompts/glossary-formatter.ts:12-29`, `llm-core/src/prompts/proofread-prompt.ts:83`                                                                                                                          |
| 5   | GlossaryEntryModal             | **ENHANCE** + new relabel hook | Expand `SegmentedPolicy` to 4 options; per-policy field relabeling so curator sees "disfavored form → preferred form" (both Kriolu), never a bare `source` box.               | `skrebe-web/src/components/Dictionary/GlossaryEntryModal.tsx:362-432,152`, `skrebe-web/src/components/ui/SegmentedPolicy.tsx:14-20`                                                                                        |
| 6   | Token-collision risk           | **REUSE** (design note)        | Document/handle double-fire with `AND_CONSISTENCY_RULE` + `AND_NP_NUDGE` on tokens `y`/`i`/`e`. Ownership rule: a `prefer` entry suppresses the frequency rule on that token. | `text-core/src/alupec/rules/function-words.ts:82-304`, spec-046 RULE_OWNED_TOKENS                                                                                                                                          |

## Invariance gates to protect (ADR-0021)

- `llm-core/src/prompts/__tests__/proofread-prompt.invariance.test.ts` — empty-section byte-identity
- `llm-core/src/prompts/__tests__/translate-prompt.test.ts:175` — RISK 7 frozen baseline (most sensitive)
- `text-core/src/config/papia-glossary-schema.test.ts:82-95` — unknown-policy rejection (needs a `prefer` acceptance companion)

## Integration points

- Linter `prefer` branch is the only place where `source` is matched against **Kriolu**
  text (existing branches: `must`/`should` → source/English; `avoid` → targets/Kriolu).
  `prefer` = match `source` against Kriolu/target text + suggest `targets[0]`.
- Prompt: `prefer` lands in **both** translate and proofread prompts (unlike must/should
  which are inert in monolingual). This is the gap being closed.

## Out of scope (per research doc)

- Feedback loop / recurrence-gated suggest-to-save (Step 3 — later auto-writes into `prefer`)
- Proposal/approval unification (Steps 1–2)
- Autofix (ship lint + suggestion only; MVP is lint-only)
