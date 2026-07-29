---
name: ALUPEC "and" Conjunction Rule
spec_id: 038-alupec-and-rule
status: Complete
created: 2026-05-13
completed: 2026-05-13
type: spec
---

# ALUPEC "and" Conjunction Rule

**ID:** 038-alupec-and-rule
**Created:** 2026-05-13
**Completed:** 2026-05-13
**Status:** Complete

---

## Overview

Replace the linguistically incorrect `ALUPEC_FUNC_I_TO_E` linter rule with a consistency-first design (`ALUPEC_FUNC_AND_CONSISTENCY` default + `ALUPEC_FUNC_AND_SPEC` opt-in), and align LLM prompts, skills, docs, and the wordlist around the linguistic model `ku` (NP coordination, preferred) / `y`|`i` (clausal coordination) / **never `e`** for "and".

---

## Background

The current `ALUPEC_FUNC_I_TO_E` rule autofixes Kriolu `i` → `e` for the "and" conjunction. This is wrong on three axes:

- **Spec-wrong**: Official ALUPEC (Decreto-Lei n.º 67/98, institutionalized by n.º 8/2009) reserves the letter `y` for the copulative conjunction, not `e`.
- **Direction-wrong**: Portuguese (the influence we're avoiding) uses `e` for "and"; the rule's autofix produces _more_ Portuguese-influenced text, not less.
- **Semantically harmful**: `e`/`é` is the Kriolu copula ("is"). Replacing `i` with `e` flips meaning in casual writing — e.g. `Fásil di lé i skrebi` ("easy to read AND write") → `Fásil di lé e skrebi` ("easy to read IS write").

Additional grammatical context: per APiCS Survey 31 (Brava — the dialect of primary interest), `ku` is the preferred form for **noun-phrase coordination** (`pai ku mai`, `Pandas ku NumPy`); `y`/`i` are for **clausal coordination**.

See ADR-0013 (to be created in Phase 2) and project memory `alupec_and_conjunction_design.md` for the full linguistic rationale.

---

## Requirements

### FR-001: Delete the `ALUPEC_FUNC_I_TO_E` rule

**Description:** Remove the rule definition, its export, its `computeExpected` case, and its references from default rule bundles. The autofix `i → e` is linguistically incorrect and must not ship in any form.

**Acceptance Criteria:**

- [ ] `I_TO_E_RULE` is deleted from `packages/text-core/src/alupec/rules/function-words.ts`
- [ ] `I_TO_E_RULE` is removed from `FUNCTION_WORD_RULES` array
- [ ] `case 'ALUPEC_FUNC_I_TO_E':` is removed from `computeExpected` in `linter.ts`
- [ ] Export `I_TO_E_RULE` is removed from `packages/text-core/src/alupec/index.ts`
- [ ] grep across the repo finds zero remaining `ALUPEC_FUNC_I_TO_E` references except in CHANGELOG / migration notes

---

### FR-002: Add `ALUPEC_FUNC_AND_CONSISTENCY` rule (default ON)

**Description:** A document-level rule that flags intra-document inconsistency in the choice of "and" conjunction. Fires when at least two of `{i, e, y}` appear as standalone "and" tokens **and the minority variant has ≥2 occurrences**. Tolerates a single typo. No autofix.

**Acceptance Criteria:**

- [ ] Rule `id: 'ALUPEC_FUNC_AND_CONSISTENCY'`, `category: 'function-word'`, `severity: 'warning'`, no autofix (no `computeExpected` case)
- [ ] Implemented via `validate(text, dialect)` callback (document-level, not pattern-based)
- [ ] Tokenizer skips: fenced code blocks (` `...` `), inline code spans (`` `...` ``), YAML/MDX frontmatter, sentence-initial capital `I` (English pronoun), sentence-initial `É` (copula with diacritic)
- [ ] Counts standalone `i`/`e`/`y` tokens (surrounded by whitespace or punctuation, case-insensitive but excluding the skip cases above)
- [ ] Fires when ≥2 variants are present AND the minority variant ≥2 occurrences; produces one `RuleMatch` per minority-variant token (so the user sees each instance highlighted)
- [ ] Included in `FUNCTION_WORD_RULES` and `ALL_ALUPEC_RULES`
- [ ] Test: `i ×5, e ×3, y ×0` → 3 matches on the `e` tokens
- [ ] Test: `i ×5, e ×1, y ×0` → 0 matches (single `e` tolerated)
- [ ] Test: `i ×10, e ×0, y ×0` → 0 matches (consistent doc)
- [ ] Test: code-fenced `i` does not count; sentence-initial `É bon` does not count

---

### FR-003: Add `ALUPEC_FUNC_AND_SPEC` rule (default OFF, opt-in)

**Description:** Educational rule, registered only when `alupec.strictSpec: true`. Nudges toward spec-correct forms: `ku` for noun-phrase coordination (preferred), `y`/`i` for clausal coordination. Hard-flags `e` as "and". No autofix.

**Acceptance Criteria:**

- [ ] Rule `id: 'ALUPEC_FUNC_AND_SPEC'`, `category: 'function-word'`, `severity: 'info'`, no autofix
- [ ] **Not** included in `FUNCTION_WORD_RULES` (opt-in only)
- [ ] `createLinter(options?: { strictSpec?: boolean })` registers `AND_SPEC_RULE` only when `strictSpec === true`
- [ ] Pattern matches standalone `i`/`e`/`y` tokens with educational messages:
  - `i`/`y` between two noun-like tokens → suggest `ku`
  - `e` standalone (likely as "and") → message: "Use `ku` (NP) or `y`/`i` (clause) — `e` is the copula 'is'"
- [ ] Heuristic for NP detection: both neighbors start with capital letter OR both are wordlist nouns (best-effort, may overlap with clausal cases — message is informational, not prescriptive)
- [ ] Test: `Pandas i NumPy` with `strictSpec: true` → 1 info-level match on `i`, message suggests `ku`
- [ ] Test: `Fásil di lé i skrebi` with `strictSpec: true` → 0 matches (clausal context — `i` is fine)
- [ ] Test: `pai e mae` with `strictSpec: true` → 1 info-level match on `e`, message warns about copula confusion

---

### FR-004: Wire `strictSpec` config through `papia.config.json` and VS Code setting

**Description:** New configuration knob `alupec.strictSpec: boolean` (default `false`). `papia.config.json` is canonical; VS Code setting `alupec.strictSpec` is fallback when no config file is present. Only `@papia/text-core` linter reads this — LLM prompts do not branch on it.

**Acceptance Criteria:**

- [ ] `packages/text-core/src/config/schema.ts` adds `alupec: z.object({ strictSpec: z.boolean().optional() }).strict().optional()` to `papiaConfigSchema`
- [ ] No `version` bump (additive change, still `version: 1`)
- [ ] `parsePapiaConfig` accepts both `{ version: 1 }` (no `alupec` key) and `{ version: 1, alupec: { strictSpec: true } }`
- [ ] `packages/vscode-papia/package.json` adds `alupec.strictSpec` boolean setting (default `false`) in the `contributes.configuration.properties` block
- [ ] `packages/vscode-papia/src/config/loader.ts` `ResolvedConfig` gains `strictSpec: boolean` field
- [ ] `loadConfig` prefers `config?.alupec?.strictSpec` when present; falls back to VS Code setting; default `false`
- [ ] `createLinter({ strictSpec })` is wired from `loader.ts` through to `extension.ts` linter setup
- [ ] Test: config-file `{version:1, alupec:{strictSpec:true}}` + VS Code setting `false` → resolved `true`
- [ ] Test: no config file + VS Code setting `true` → resolved `true`
- [ ] Test: no config file + no setting → resolved `false`

---

### FR-005: Update LLM prompt rule card

**Description:** Replace the wrong line in `alupec-rules.ts` (currently says `"e" not "i" (prepositions)` — wrong twice) with policy-correct text. Prompt remains preference-agnostic (no `strictSpec` branching) to preserve prompt-caching.

**Acceptance Criteria:**

- [ ] `packages/llm-core/src/prompts/alupec-rules.ts:10` no longer contains `"e" not "i"` substring
- [ ] New text reads (approximately): _"For 'and': prefer `ku` to coordinate noun phrases (`pai ku mai`, `Pandas ku NumPy`); `y`/`i` for clausal coordination. Never substitute `e` for 'and' — `e`/`é` means 'is'."_
- [ ] Conjunction is no longer mislabeled as preposition
- [ ] Snapshot/unit test on `ALUPEC_RULES_SUMMARY` updated if one exists

---

### FR-006: Add few-shot examples for "and" handling

**Description:** Two new `TranslationExample` entries in `examples.ts` demonstrate the policy: one NP-coordination case using `ku`, one clausal-coordination case using `i` or `y`.

**Acceptance Criteria:**

- [ ] At least one example contains NP coordination with `ku` (e.g., source: "Apples and oranges fell from the tree." → target uses `ku`)
- [ ] At least one example contains clausal coordination with `i` or `y` (e.g., source: "He reads and writes every day." → target uses `i` or `y`)
- [ ] Neither new example uses `e` for "and"

---

### FR-007: Audit and extend wordlist conjunctions

**Description:** Add the missing "and" forms to `alupec-wordlist.json`. The audit confirmed only `konformi`, `mas`, `pamódi` exist as `pos: conj` today; `ku`, `y`, `i` are missing. Add them with appropriate dialect and `alupec_verified` flags. **Do not** add `e` as a conjunction — it would legitimize Portuguese interference.

**Acceptance Criteria:**

- [ ] `ku` added as `pos: conj` with `english: "and / with"`, `dialect: "common"`, `alupec_verified: true`
- [ ] `y` added as `pos: conj` with `english: "and"`, `dialect: "common"`, `alupec_verified: true`, note that this is the spec form
- [ ] `i` added as `pos: conj` with `english: "and"`, `dialect: "common"`, `alupec_verified: false` (widely used but not spec)
- [ ] `e` is NOT added as `pos: conj`
- [ ] Wordlist `stats.total_entries` and `stats.by_pos.conj` regenerated correctly
- [ ] Existing entries `konformi`, `mas`, `pamódi` are unchanged in this PR (see Follow-ups)

---

### FR-008: Fix the `kriolu-prompt-expert` skill

**Description:** Line 48 of `.claude/skills/kriolu-prompt-expert/SKILL.md` literally encodes both `"Copula: e (is)"` and `"Conjunction: e (and)"`. The conjunction line must be rewritten to match the new policy.

**Acceptance Criteria:**

- [ ] Skill no longer asserts that `e` is the correct form for "and"
- [ ] Skill mentions `ku` (NP), `y`/`i` (clause), and the homonymy risk with `e` (copula)
- [ ] grep for `"e" (and)` or `Conjunction: e` returns no results in `.claude/skills/`

---

### FR-009: Update documentation

**Description:** Rewrite the deep-dive section for the old rule and add a glossary section explaining the four-way choice.

**Acceptance Criteria:**

- [ ] `docs/skrebe/alupec-linting-deep-dive.md` §5.5 is rewritten around `AND_CONSISTENCY_RULE` and `AND_SPEC_RULE` (no references to `I_TO_E_RULE` remain except possibly in a "removed in spec 038" note)
- [ ] `docs/glossary.md` gains entries for `i`, `e`, `y`, `ku` under "Kriolu Language Terms", each with a one-line note about what they mean and when they're used
- [ ] ADR-0013 created under `docs/adr/` capturing the linguistic rationale, the four forms, the consistency-first rule design, the source-of-truth decision (`papia.config.json`), and links to APiCS Survey 31 + Wikipedia ALUPEC

---

### FR-010: Add LLM regression golden pairs

**Description:** Two new test cases in `golden-pairs.json` exercise the new policy: one NP coordination, one clausal.

**Acceptance Criteria:**

- [ ] `gp-019` tests NP coordination — `expectedKeywords` includes `ku`; `forbiddenPatterns` includes `e` between the two NPs and a Portuguese-style coordination
- [ ] `gp-020` tests clausal coordination — `expectedKeywords` includes `i` OR `y` (either acceptable); `forbiddenPatterns` excludes `e` as "and"
- [ ] Both pairs pass the LLM regression harness (validated in Phase 4 implementation gate)

---

### FR-011: End-to-end acceptance against `brief.mdx`

**Description:** The file that triggered this work must show 0 conjunction warnings under default settings and produce useful nudges under `strictSpec: true`.

**Acceptance Criteria:**

- [ ] `skola-research/content/courses/intro-python/microlearn-kea/o-ki-e-python-intro/brief.mdx` produces **0** warnings from `AND_CONSISTENCY_RULE` and **0** matches from `AND_SPEC_RULE` (default)
- [ ] With `alupec.strictSpec: true`, the same file produces info-level matches at `Pandas i NumPy`, `TensorFlow i PyTorch`, and `Tek Experts i Sonatel`, each suggesting `ku` (NP-coordination case)
- [ ] Clausal `i` cases in the file (e.g. `Fásil di lé i skrebi` line 18) produce **0** matches even under `strictSpec: true`

---

## Constraints

### Performance

- Document-level `validate` callback in `AND_CONSISTENCY_RULE` must remain O(n) over the document; single linear pass through tokens
- No additional dependencies (no new npm packages)
- LLM prompt remains preference-agnostic to preserve prompt-cache hits (no `strictSpec` branching in prompt construction)

### Security

- `alupec.strictSpec` is a boolean — no string-input pathways, no risk of injection
- `papia.config.json` consumed via existing `parsePapiaConfig` (Zod-validated) — no new attack surface
- Untrusted workspace handling: `alupec.strictSpec` is safe to set from workspace config (boolean only, no executable side-effect)

### Compatibility

- Additive change to `papiaConfigSchema` — no `version` bump; existing `papia.config.json` files without an `alupec` key continue to parse successfully
- Existing source MDX/MD files do not require migration
- Translation Memory entries do not require migration
- Existing golden-pair tests (gp-001 through gp-018) continue to pass unchanged
- VS Code extension version: add `alupec.strictSpec` setting; no breaking changes to existing settings

### Dependencies

- `@papia/text-core` (existing) — adds `alupec.strictSpec` to schema and `createLinter` signature
- `@papia/vscode-papia` (existing) — extends `loader.ts` and `package.json` contributes block
- `@papia/llm-core` (existing) — edits two prompt files
- `@papia/skrebe-web` (existing, eval only) — adds 2 golden pairs
- No external dependencies added

---

## Out of Scope

- MDX AST awareness, foreign-token allowlist, frontmatter language scoping, code-fence skipping for _other_ rules (separate spec for broader linter UX)
- `cspell-kea` npm publish ceremony (separate spec)
- Dialect-aware "and" preference (Sotavento vs Barlavento) — single `strictSpec` knob only
- Re-prompting existing LLM-generated content that may currently contain `e` as "and" — new prompt fixes future generations; the consistency rule surfaces the legacy via warnings, but no codemod

## Follow-up tickets (filed separately, not in this PR)

These were discovered during Phase 0 audit and deserve their own spec/decision cycle:

1. **`mas` wordlist vs `MAS_RULE` calque inconsistency** — `alupec-wordlist.json` lists `mas` as `pos: conj` ("But") but the linter's calque rule autofixes it to `ma`. Two sources of truth disagree. Needs the same decision pattern as "and" (research + ADR).
2. **`pamódi` diacritic vs autofix to `pamodi`** — wordlist canonical has acute on `ó`; calque autofix strips it. Needs orthographic-rule decision.

---

## Acceptance test summary

A single shell session demonstrates all criteria green:

```bash
# 1. Default behavior on brief.mdx
pnpm --filter @papia/text-core test  # FR-001, FR-002, FR-007 (unit)

# 2. Opt-in behavior
ALUPEC_STRICT_SPEC=1 pnpm test ...   # FR-003

# 3. End-to-end on brief.mdx
pnpm --filter vscode-papia run e2e   # FR-004, FR-011

# 4. LLM regression
pnpm --filter @papia/skrebe-web eval # FR-005, FR-006, FR-010

# 5. Grep cleanliness
grep -r 'ALUPEC_FUNC_I_TO_E\|"e" not "i"\|Conjunction: e' .  # exits non-zero (no matches)
```

---

## UI work

**None.** This feature touches linter rules, LLM prompts, configuration schema, wordlist data, documentation, and one Claude skill — no user-visible UI changes.
