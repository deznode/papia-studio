---
name: ALUPEC "and" Rule — Reuse Matrix
spec_id: 038-alupec-and-rule
type: reuse-matrix
created: 2026-05-13
---

# Reuse Matrix — Spec 038

Existing implementations analyzed across `packages/text-core`, `packages/llm-core`, `packages/vscode-papia`, `packages/skrebe-web`, `docs/`, and `.claude/skills/`.

## REUSE — Use as-is

| Component                                                               | File                                                       | Why it works                                                                                                                                                         |
| ----------------------------------------------------------------------- | ---------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `ALUPECRule` interface with optional `validate(text, dialect)` callback | `packages/text-core/src/alupec/types.ts:22-34`             | Supports document-level rules — exactly what `AND_CONSISTENCY_RULE` needs (count occurrences of `i`/`e`/`y` across the whole document, not just regex per location). |
| `ALUPECLinter.register` / `registerAll` / `clear`                       | `packages/text-core/src/alupec/linter.ts:106-122`          | Clean rule lifecycle. `createLinter({ strictSpec })` can conditionally `register(AND_SPEC_RULE)`.                                                                    |
| `createLinter()` factory                                                | `packages/text-core/src/alupec/linter.ts:281-283`          | Extension target — accept optional `{ strictSpec?: boolean }` parameter.                                                                                             |
| vscode-papia config loader precedence chain                             | `packages/vscode-papia/src/config/loader.ts:50-83`         | Already implements: override path → workspace papia.config.json → VS Code settings. Same pattern needed for `strictSpec`.                                            |
| `ResolvedConfig` type                                                   | `packages/vscode-papia/src/config/loader.ts:11-22`         | Extension target — add `strictSpec: boolean` field next to `dialect`.                                                                                                |
| `papiaConfigSchema` (Zod)                                               | `packages/text-core/src/config/schema.ts:35-43`            | Extension target — additive `.optional()` field; no version bump needed.                                                                                             |
| `TranslationExample` few-shot format                                    | `packages/llm-core/src/prompts/examples.ts:6-9, 17-34`     | 4 existing examples follow `{source, target}` shape. Add 2 more (NP→`ku`, clause→`y`/`i`).                                                                           |
| Golden-pair test format                                                 | `packages/skrebe-web/e2e/llm-regression/golden-pairs.json` | Shape: `{id, description, sourceText, expectedKeywords, forbiddenPatterns}`. Add `gp-019`, `gp-020`.                                                                 |

## ENHANCE — Extend existing

| Component                          | File                                                                              | Change                                                                                                                                     |
| ---------------------------------- | --------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------ |
| `computeExpected` switch           | `packages/text-core/src/alupec/linter.ts:95-96`                                   | **Delete** `case 'ALUPEC_FUNC_I_TO_E'`. No new cases added (both new rules have no autofix).                                               |
| `FUNCTION_WORD_RULES` array        | `packages/text-core/src/alupec/rules/function-words.ts:109-115`                   | Remove `I_TO_E_RULE`; add `AND_CONSISTENCY_RULE`. `AND_SPEC_RULE` not in the array (opt-in registration).                                  |
| `index.ts` exports                 | `packages/text-core/src/alupec/index.ts:54-60`                                    | Replace `I_TO_E_RULE` export with `AND_CONSISTENCY_RULE`, `AND_SPEC_RULE`.                                                                 |
| `ALL_ALUPEC_RULES` bundle          | `packages/text-core/src/alupec/index.ts:126-134`                                  | No structural change — `FUNCTION_WORD_RULES` swap is transparent here.                                                                     |
| `ALUPEC_RULES_SUMMARY` LLM prompt  | `packages/llm-core/src/prompts/alupec-rules.ts:10`                                | Rewrite line 10: replace `"e" not "i" (prepositions)` (wrong twice: not a preposition, wrong form) with the `ku`/`y`/`i`/never-`e` policy. |
| `papiaConfigSchema`                | `packages/text-core/src/config/schema.ts:35-43`                                   | Add `alupec: z.object({ strictSpec: z.boolean().optional() }).strict().optional()`.                                                        |
| `loadConfig`                       | `packages/vscode-papia/src/config/loader.ts:47-86`                                | Read `alupec.strictSpec` setting; prefer `config?.alupec?.strictSpec` when papia.config.json supplies one.                                 |
| `kriolu-prompt-expert` skill       | `.claude/skills/kriolu-prompt-expert/SKILL.md:48`                                 | Rewrite the line encoding `"Copula: e (is)" / "Conjunction: e (and)"` homonymy bug.                                                        |
| `alupec-linting-deep-dive.md §5.5` | `docs/skrebe/alupec-linting-deep-dive.md:567-612`                                 | Rewrite around the two new rules.                                                                                                          |
| `glossary.md`                      | `docs/glossary.md`                                                                | Add entries for `i`, `e`, `y`, `ku` with linguistic notes.                                                                                 |
| Linter tests                       | `packages/text-core/src/alupec/linter.test.ts:113-169, 179-211, 234-267, 632-696` | 6 blocks asserting i→e behavior — rewrite. New tests for consistency rule + spec rule.                                                     |

## CREATE — Build new

| Component                                                       | Why new                                                                                                                                                                                                                                                      |
| --------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ | ------------------------------------------- |
| `AND_CONSISTENCY_RULE` (new rule object in `function-words.ts`) | Document-level consistency check via `validate` callback; doesn't fit pattern-only rule shape. No precedent in repo for "minority-variant ≥2" logic.                                                                                                         |
| `AND_SPEC_RULE` (new rule object)                               | Opt-in via `strictSpec`; flags `e`-as-"and" hard, nudges toward `ku` for NP contexts. Pattern-based with contextual suggestion in `message` (no autofix).                                                                                                    |
| Consistency tokenizer helper                                    | Skip code spans (`` `...` ``), fenced blocks (` ``` `), sentence-initial Capital `I`/`É`, MDX frontmatter. No existing helper does this in text-core; adapter exists in vscode-papia but the linter must be runtime-agnostic.                                |
| `vscode-papia` `alupec.strictSpec` setting                      | New config surface in `package.json` contributes block.                                                                                                                                                                                                      |
| `ADR-0013` (next ADR number)                                    | Captures the linguistic rationale + the cross-module decision; sources `papia.config.json` `alupec.strictSpec` as canonical.                                                                                                                                 |
| Wordlist entries for `ku`, `y`, `i` (3 new `pos: conj` entries) | Discovery confirmed: "and" is **missing** from current 3 conjunction entries (`konformi`, `mas`, `pamódi`). Adding the missing forms enables dictionary-aware suggestions downstream. `e` deliberately NOT added — would legitimize Portuguese interference. |
| Golden pairs `gp-019` (NP→`ku`) and `gp-020` (clausal→`i`       | `y`)                                                                                                                                                                                                                                                         | New regression tests for LLM prompt policy. |

## Out of scope (deferred to follow-up specs)

- Existing wordlist inconsistencies discovered during audit: `mas` listed as `pos: conj` while `MAS_RULE` flags it as a calque; `pamódi` stored with diacritic while `computeExpected` strips it. File as separate cleanup.
- MDX AST awareness, foreign-token allowlist, frontmatter scoping for _other_ rules.
- `cspell-kea` npm publish ceremony.
- Dialect-aware "and" preference (per Sotavento/Barlavento).

## Key files for Phase 2 architecture

1. `packages/text-core/src/alupec/types.ts` — rule contract (already supports `validate`)
2. `packages/text-core/src/alupec/linter.ts` — register API and computeExpected
3. `packages/text-core/src/config/schema.ts` — Zod schema
4. `packages/vscode-papia/src/config/loader.ts` — precedence chain to extend
5. `packages/llm-core/src/prompts/alupec-rules.ts` — LLM prompt card
