# Reuse Matrix — 046-alupec-ortho-rules

**Created:** 2026-05-24

## Classifications

| Area                             | File                                                  | Decision                                      | Justification                                                                                                                                                                                                                                                               |
| -------------------------------- | ----------------------------------------------------- | --------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `c→k` / `q→k` rule               | `rules/digraphs.ts` (or new `rules/c-to-k.ts`)        | **CREATE** (pattern rule, NOT wordlist-gated) | Discovery finding: wordlist is already 100% k-spelled with no c-form variants, so the DJ/LH/NH wordlist-gate has nothing to confirm against. Model on `CH_TO_TX_RULE` instead — a high-confidence `validate()` rule with regex + `skipMask` + proper-noun/gloss carve-outs. |
| `ñ` forbidden char               | `rules/forbidden-chars.ts`                            | **ENHANCE**                                   | Add a 4th rule object to `FORBIDDEN_CHAR_RULES`; add `computeExpected` case `ñ→nh` in `linter.ts`. Same shape as `CEDILLA_RULE`.                                                                                                                                            |
| Circumflex/grave (`â ê î ô û à`) | `rules/forbidden-chars.ts`                            | **ENHANCE**                                   | Add warning-only rule(s) with NO `computeExpected` case — mirrors `TILDE_A_RULE` precedent (contextual, no autofix).                                                                                                                                                        |
| Rule → CLI surface               | `text-cli/src/commands/{lint,fix,suggest}.ts`         | **REUSE**                                     | New rules in `ALL_ALUPEC_RULES` auto-surface in CLI/VS Code. Zero CLI changes.                                                                                                                                                                                              |
| Autofix wiring                   | `linter.ts::computeExpected` + `applyFix`             | **REUSE/ENHANCE**                             | Single chokepoint; add switch cases only for deterministic fixes (ñ, c→k).                                                                                                                                                                                                  |
| Tests                            | `*.test.ts` co-located in `alupec/`                   | **REUSE**                                     | Vitest, inline strings, filter by `rule_id`, always test negatives + skipMask suppression.                                                                                                                                                                                  |
| `kriolu-audit` skill drift       | `.claude/skills/kriolu-audit/SKILL.md` lines 8, 41–43 | **ENHANCE**                                   | Doc fix — but the drift is RESOLVED once the ñ rule lands (skill claim becomes true).                                                                                                                                                                                       |

## Discovery findings that change the original brief

1. **`c→k` is NOT wordlist-gated.** Original request assumed DJ/LH/NH-style gating. Discovery: wordlist has no c-form variants to confirm against; correct model is the high-confidence `CH_TO_TX_RULE` pattern (deterministic substitution `ca/co/cu→ka/ko/ku`, `qu→k`). Open design question: how to avoid false positives on loanwords/proper nouns/already-correct text.

2. **`strictSpec` rules are NOT dead.** `AND_COPULA_RULE` / `AND_NP_NUDGE_RULE` are live in **vscode-papia** via `papia.alupec.strictSpec` setting + `papia.config.json`. They are only inert in the CLI, eval scorer, and skrebe-web web UI. So "fix dead rules" reframes to an **optional UX question**: should skrebe-web expose a strictSpec toggle too? (Not cleanup of dead code.)

## Integration points

- `ALL_ALUPEC_RULES` (index.ts:129) — single assembly point; all consumers read from it.
- `computeExpected` (linter.ts:60-92) — autofix chokepoint.
- `WORDLIST_RULE_IDS` (linter.ts:31) / `validateDigraphMatch` (digraphs.ts:171) — only touch if a rule is wordlist-gated (c→k is NOT).
- `@papia/text-cli` currently at `0.2.0`; this work will warrant a minor/patch bump and a re-publish (downstream kriolu-proofread pins ≥0.2.0).
