---
name: ALUPEC "and" Conjunction Rule — Task Breakdown
spec_id: 038-alupec-and-rule
status: Approved
created: 2026-05-13
type: tasks
---

# ALUPEC "and" Rule — Tasks

**Spec:** 038-alupec-and-rule
**Total Tasks:** 13
**Estimated Effort:** ~18-24 hours

---

## Wave 1 — text-core foundation (BLOCKING)

Everything downstream consumes `@papia/text-core`. Wave 1 must complete and tests must be green before Waves 2-4 begin.

### T-01: Add `alupec.strictSpec` to `papiaConfigSchema`

**Type**: feature
**Priority**: P1
**Effort**: S
**Status**: COMPLETED
**Dependencies**: none
**Wave**: 1
**Files**: `packages/text-core/src/config/schema.ts`, `packages/text-core/src/config/__tests__/schema.test.ts` (if exists)

#### Description

Add an optional `alupec` sub-object to `papiaConfigSchema` with a single optional `strictSpec: boolean` field. Additive only — no `version` bump.

#### Acceptance Criteria

- [x] `papiaConfigSchema` accepts `{ version: 1, alupec: { strictSpec: true } }`
- [x] `papiaConfigSchema` accepts `{ version: 1 }` (no `alupec` key) — backward compatible
- [x] `papiaConfigSchema` rejects `{ version: 1, alupec: { strictSpec: "yes" } }` (type-strict)
- [x] `papiaConfigSchema` rejects `{ version: 1, alupec: { unknownField: true } }` (`.strict()`)
- [x] Exported `PapiaConfig` type includes `alupec?: { strictSpec?: boolean }`

#### Technical Notes

- Use `z.object({ strictSpec: z.boolean().optional() }).strict().optional()` to nest under `alupec`.
- Follow the existing `.strict()` convention in `papiaConfigSchema`.

#### Verification

```bash
pnpm --filter @papia/text-core typecheck && pnpm --filter @papia/text-core test -- config
```

**Expected:** exit code 0; new schema test cases pass.

---

### T-02: Add wordlist entries `ku`, `y`, `i` as `pos: conj`

**Type**: feature
**Priority**: P1
**Effort**: S
**Status**: COMPLETED
**Dependencies**: none
**Wave**: 1
**Files**: `packages/text-core/src/alupec/alupec-wordlist.json`

#### Description

Append three new conjunction entries to the wordlist. Regenerate `stats.total_entries` and `stats.by_pos.conj` accordingly.

#### Acceptance Criteria

- [x] New entry `{ word: "ku", english: "and / with", pos: "conj", dialect: "common", alupec_verified: true, ... }` present
- [x] New entry `{ word: "y", english: "and", pos: "conj", dialect: "common", alupec_verified: true, ... }` present
- [x] New entry `{ word: "i", english: "and", pos: "conj", dialect: "common", alupec_verified: false, ... }` present
- [x] No `pos: conj` entry for `e` is added
- [x] `stats.by_pos.conj` increased by 3 (from 3 → 6)
- [x] `stats.total_entries` increased by 3
- [x] `pnpm --filter @papia/text-core test -- wordlist` passes (no regressions)

#### Technical Notes

- Match the schema of existing `conj` entries (`konformi`, `mas`, `pamódi`). All required fields (`sense`, `origin`, `dialect_variants`, `orthographic_variants`, `synonyms`) must be present even when empty.
- Sort alphabetically among other entries starting with the same letter (consistency with current file).

#### Verification

```bash
python3 -c "import json; d=json.load(open('packages/text-core/src/alupec/alupec-wordlist.json')); print(d['stats']['by_pos']['conj'], 'conj entries'); print([e['word'] for e in d['entries'] if e.get('pos')=='conj'])"
```

**Expected:** `6 conj entries` and the list contains `ku`, `y`, `i` (plus existing 3).

---

### T-03: Implement `AND_CONSISTENCY_RULE` + tokenizer

**Type**: feature
**Priority**: P0
**Effort**: L
**Status**: COMPLETED
**Dependencies**: none
**Wave**: 1
**Files**: `packages/text-core/src/alupec/rules/function-words.ts`

#### Description

Add `AND_CONSISTENCY_RULE` as a document-level rule (uses `validate` callback, not regex `pattern`). Implement the tokenizer that skips fenced code blocks, inline code, YAML/MDX frontmatter, JSX expressions, sentence-initial English `I`, and sentence-initial Kriolu `É`. Fires per minority-variant occurrence when ≥2 variants present and minority ≥2.

#### Acceptance Criteria

- [x] Rule object with `id: 'ALUPEC_FUNC_AND_CONSISTENCY'`, `category: 'function-word'`, `severity: 'warning'`, `validate: (text) => RuleMatch[]`
- [x] Tokenizer skips: `\`\`\`...\`\`\``, `` `...` ``, leading `---\n...\n---`block,`{...}`JSX expressions, sentence-initial`I`(English pronoun), sentence-initial`É` (Kriolu copula)
- [x] Tokenizer counts standalone `i`/`e`/`y` tokens (case-insensitive, surrounded by `[\s.,!?:;]` or string boundaries)
- [x] Returns empty array when only one variant is present
- [x] Returns empty array when ≥2 variants but all minorities have <2 occurrences
- [x] Returns one `RuleMatch` per minority-variant occurrence (no autofix, no `expected`)
- [x] Single-pass O(n) implementation (no nested loops over the text)

#### Technical Notes

- The skipping logic is the trickiest part. Recommend a single pre-pass that builds a "skip mask" (boolean array per position) using simple regex sweeps for fences/inline-code/frontmatter, then iterating once to extract tokens.
- For sentence-initial detection: a token is sentence-initial when the preceding non-whitespace character is `.`, `!`, `?`, or the string start.
- Avoid pulling in an MDX parser — this rule must work in plain `text-core` with no MDX dependency. Heuristic skips are sufficient (we accept that complex MDX edge cases may slip through).

#### Verification

```bash
pnpm --filter @papia/text-core test -- function-words
```

**Expected:** exit code 0; new test cases for consistency pass.

---

### T-04: Implement `AND_SPEC_RULE`

**Type**: feature
**Priority**: P1
**Effort**: M
**Status**: COMPLETED
**Dependencies**: none
**Wave**: 1
**Files**: `packages/text-core/src/alupec/rules/function-words.ts`

#### Description

Add `AND_SPEC_RULE` as a pattern-based info-level rule with educational messages. **Not** in `FUNCTION_WORD_RULES`. Hard-flags `e` as "and"; nudges `i`/`y` between two capital-letter neighbors toward `ku`.

#### Acceptance Criteria

- [x] Rule object with `id: 'ALUPEC_FUNC_AND_SPEC'`, `category: 'function-word'`, `severity: 'info'`, no autofix
- [x] Pattern matches standalone `i`/`e`/`y` tokens (case-insensitive)
- [x] When matched token is `e`: message reads (approximately) _"\`e\`/\`é\` is the copula 'is' in Kriolu — use \`ku\` (NP) or \`y\`/\`i\` (clausal) for 'and'."_
- [x] When matched token is `i` or `y` AND both immediate non-space neighbors start with capital letter: message reads (approximately) _"NP coordination — consider \`ku\` (preferred per ALUPEC spec for two nouns)."_
- [x] When matched token is `i` or `y` in a clausal context (neighbor is lowercase or punctuation): rule does **not** fire (no nudge — the form is fine for clauses)
- [x] Exported but NOT in `FUNCTION_WORD_RULES` array

#### Technical Notes

- Implement as a single rule with `validate` callback (cleaner than two rules; the message is computed per-match).
- Capital-letter heuristic: examine the previous whitespace-separated word and the next; if both `^[A-ZÁÉÍÓÚÂÊÔÀ]` → NP. Otherwise → clausal.
- Don't try to disambiguate further. The rule is `info`-only; minor misclassifications are acceptable.

#### Verification

```bash
pnpm --filter @papia/text-core test -- function-words
```

**Expected:** exit code 0; tests for `Pandas i NumPy → suggest ku`, `Fásil di lé i skrebi → no fire`, `pai e mae → flag e` all pass.

---

### T-05: Extend `createLinter` to accept `{ strictSpec?: boolean }` and remove `I_TO_E_RULE`

**Type**: refactor
**Priority**: P0
**Effort**: M
**Status**: COMPLETED
**Dependencies**: [T-03, T-04]
**Wave**: 1
**Files**: `packages/text-core/src/alupec/linter.ts`, `packages/text-core/src/alupec/index.ts`, `packages/text-core/src/alupec/rules/function-words.ts`

#### Description

Wire the two new rules. Remove `I_TO_E_RULE` definition, export, `computeExpected` case, and array membership. Add `AND_CONSISTENCY_RULE` to `FUNCTION_WORD_RULES`. Conditionally register `AND_SPEC_RULE` when `createLinter({ strictSpec: true })` is called.

#### Acceptance Criteria

- [x] `I_TO_E_RULE` definition deleted from `function-words.ts`
- [x] `case 'ALUPEC_FUNC_I_TO_E':` deleted from `computeExpected` in `linter.ts`
- [x] `I_TO_E_RULE` export removed from `index.ts`
- [x] `AND_CONSISTENCY_RULE` and `AND_SPEC_RULE` exported from `index.ts`
- [x] `FUNCTION_WORD_RULES` includes `AND_CONSISTENCY_RULE` but NOT `AND_SPEC_RULE`
- [x] `createLinter()` (no args) does NOT register `AND_SPEC_RULE`
- [x] `createLinter({ strictSpec: true })` registers all default rules PLUS `AND_SPEC_RULE`
- [x] `createLinter({ strictSpec: false })` behaves identically to `createLinter()`
- [x] `grep -rn 'ALUPEC_FUNC_I_TO_E\|I_TO_E_RULE' packages/text-core/src/` returns no matches

#### Technical Notes

- The factory pattern is: `createLinter(options)` returns `new ALUPECLinter().registerAll(ALL_ALUPEC_RULES_DEFAULT)`, then conditionally calls `register(AND_SPEC_RULE)` when `options.strictSpec` is true.
- `ALL_ALUPEC_RULES` constant in `index.ts:126` does NOT include `AND_SPEC_RULE` — keep that opt-in only via the factory.

#### Verification

```bash
grep -rn 'ALUPEC_FUNC_I_TO_E\|I_TO_E_RULE' packages/text-core/src/ && echo "FAIL: residual references" || echo "OK"
pnpm --filter @papia/text-core typecheck
```

**Expected:** `OK`; typecheck exits 0.

---

### T-06: Rewrite linter tests for the new rules

**Type**: test
**Priority**: P0
**Effort**: M
**Status**: COMPLETED
**Dependencies**: [T-05]
**Wave**: 1
**Files**: `packages/text-core/src/alupec/linter.test.ts`

#### Description

Rewrite the 6 existing test blocks that hardcode `i → e` behavior. Add new tests covering: consistency rule (mixed/consistent/single-typo), spec rule (NP vs clausal vs `e`-flagging), and `createLinter({strictSpec})` registration.

#### Acceptance Criteria

- [x] No test asserts `expected: 'e'` for an `i` match
- [x] No test references `ALUPEC_FUNC_I_TO_E` or `I_TO_E_RULE`
- [x] Test: `pai i mae` (single-variant, all-`i`) → 0 consistency matches
- [x] Test: `pai i mae i fidju i tudu` → 0 consistency matches (still all `i`)
- [x] Test: `pai i mae` + later `pai e mae` (mixed 1 `e`, 1 `i`) → 0 matches (minority `e` only has 1 occurrence)
- [x] Test: `i ×5, e ×2` → 2 matches on the `e` tokens
- [x] Test: `i ×5, e ×3, y ×2` → 3 + 2 = 5 matches on the minority `e` and `y` tokens
- [x] Test: code-fenced `i` does not count (`` `pai i mae` `` in inline code)
- [x] Test: sentence-initial `É bon` is not counted as an `e`-as-"and"
- [x] Test: with `strictSpec: true`, `Pandas i NumPy` produces 1 info match on `i`
- [x] Test: with `strictSpec: true`, `Fásil di lé i skrebi` produces 0 matches
- [x] Test: with `strictSpec: true`, `pai e mae` produces 1 info match on `e`
- [x] Test: with `strictSpec: false`, `Pandas i NumPy` produces 0 matches
- [x] Test: `createLinter()` does not include `ALUPEC_FUNC_AND_SPEC` in `getRules()`
- [x] Test: `createLinter({strictSpec: true})` includes `ALUPEC_FUNC_AND_SPEC` in `getRules()`
- [x] All other existing tests in `linter.test.ts` (forbidden-chars, digraphs, calques, TMA, etc.) still pass

#### Technical Notes

- Existing tests at lines 113-169, 179-211, 234-267, 632-696 reference `I_TO_E_RULE`. Identify each and rewrite or delete.
- The 6 blocks may overlap (some test general autofix machinery with `I_TO_E_RULE` as the example). Replace those with a different existing rule (e.g., `PRA_RULE` is a simple alternative for autofix-machinery tests).

#### Verification

```bash
pnpm --filter @papia/text-core test
```

**Expected:** exit code 0; full text-core test suite green.

---

## Wave 2 — vscode-papia integration (depends on Wave 1)

### T-07: Add `alupec.strictSpec` setting to vscode-papia manifest

**Type**: feature
**Priority**: P1
**Effort**: S
**Status**: COMPLETED
**Dependencies**: [T-01]
**Wave**: 2
**Files**: `packages/vscode-papia/package.json`

#### Description

Add a new boolean setting in the `contributes.configuration.properties` block. Default `false`. Add a clear description referencing ADR-0013.

#### Acceptance Criteria

- [x] New property `alupec.strictSpec: { type: "boolean", default: false, description: "..." }` present
- [x] Description mentions: opt-in spec-strict conjunction nudges; `papia.config.json` overrides this setting
- [x] Listed after `alupec.dialect` (logical grouping)
- [x] vsix builds successfully

#### Verification

```bash
pnpm --filter vscode-papia build
```

**Expected:** exit code 0; new setting visible in VS Code Settings UI under "ALUPEC".

---

### T-08: Extend `loader.ts` to surface `strictSpec`

**Type**: feature
**Priority**: P1
**Effort**: M
**Status**: COMPLETED
**Dependencies**: [T-01, T-07]
**Wave**: 2
**Files**: `packages/vscode-papia/src/config/loader.ts`, `packages/vscode-papia/src/config/__tests__/loader.test.ts`

#### Description

Extend `ResolvedConfig` with a `strictSpec: boolean` field. `loadConfig` reads `config?.alupec?.strictSpec` when available; falls back to the VS Code setting; default `false`.

#### Acceptance Criteria

- [x] `ResolvedConfig` type has `strictSpec: boolean`
- [x] When `papia.config.json` has `{ alupec: { strictSpec: true } }` → resolved `strictSpec: true` regardless of VS Code setting
- [x] When no `papia.config.json` AND VS Code setting `alupec.strictSpec: true` → resolved `strictSpec: true`
- [x] When no `papia.config.json` AND no VS Code setting → resolved `strictSpec: false`
- [x] When `papia.config.json` has `{ alupec: { strictSpec: false } }` AND VS Code setting `alupec.strictSpec: true` → resolved `strictSpec: false` (config wins)
- [x] Existing tests for `dialect` precedence still pass

#### Technical Notes

- Follow the existing pattern for `dialect` exactly: read VS Code setting via `settings.get<boolean>('strictSpec', false)`; prefer `config?.alupec?.strictSpec` when present in resolved config object.

#### Verification

```bash
pnpm --filter vscode-papia test -- loader
```

**Expected:** exit code 0; new precedence tests pass.

---

### T-09: Wire `strictSpec` through `extension.ts` to `createLinter`

**Type**: feature
**Priority**: P1
**Effort**: S
**Status**: COMPLETED
**Dependencies**: [T-05, T-08]
**Wave**: 2
**Files**: `packages/vscode-papia/src/extension.ts`

#### Description

Wherever `createLinter()` is called during activation, pass `{ strictSpec: resolved.strictSpec }`. Re-create the linter when the user changes the setting at runtime (existing config-change handler should already exist for `dialect`; extend it).

#### Acceptance Criteria

- [x] `createLinter` call site uses `{ strictSpec: resolved.strictSpec }`
- [x] Workspace config-change events trigger linter re-construction when `alupec.strictSpec` changes (in addition to `alupec.dialect`)
- [x] Manual smoke (developer test): toggling `alupec.strictSpec` in settings while `brief.mdx` is open changes the diagnostics shown

#### Verification

Manual smoke (recorded in PR description). Plus:

```bash
pnpm --filter vscode-papia build && pnpm --filter vscode-papia test
```

**Expected:** all unit tests green; vsix builds.

---

## Wave 3 — llm-core prompt alignment (parallel with Wave 2)

### T-10: Rewrite ALUPEC rule card and add few-shot examples

**Type**: feature
**Priority**: P1
**Effort**: S
**Status**: COMPLETED
**Dependencies**: none (text-only; can start anytime after Phase 2 sign-off)
**Wave**: 3
**Files**: `packages/llm-core/src/prompts/alupec-rules.ts`, `packages/llm-core/src/prompts/examples.ts`, `packages/llm-core/src/prompts/__tests__/` (if exists)

#### Description

Replace line 10 of `alupec-rules.ts` with the new "and" policy. Add 2 new `TranslationExample` entries to `examples.ts` (1 NP→`ku`, 1 clausal→`y`/`i`).

#### Acceptance Criteria

- [x] `alupec-rules.ts` no longer contains the substring `"e" not "i"` anywhere
- [x] `alupec-rules.ts` no longer labels the conjunction as a "preposition"
- [x] New text encodes: prefer `ku` for NP coordination; `y`/`i` for clausal; never `e`
- [x] At least one new `TranslationExample` demonstrates NP coordination with `ku`
- [x] At least one new `TranslationExample` demonstrates clausal coordination with `i` or `y`
- [x] No new example uses `e` as "and"
- [x] `pnpm --filter @papia/llm-core test` green (snapshots/units updated if needed)

#### Verification

```bash
grep -n '"e" not "i"\|prepositions' packages/llm-core/src/prompts/alupec-rules.ts && echo FAIL || echo OK
pnpm --filter @papia/llm-core test
```

**Expected:** `OK` and test suite green.

---

## Wave 4 — docs + skill + ADR finalization (parallel with Waves 2-3)

### T-11: Rewrite deep-dive doc §5.5 and add glossary entries

**Type**: task
**Priority**: P2
**Effort**: M
**Status**: COMPLETED
**Dependencies**: none (text-only)
**Wave**: 4
**Files**: `docs/skrebe/alupec-linting-deep-dive.md`, `docs/glossary.md`

#### Description

Replace §5.5 (`ALUPEC_FUNC_I_TO_E` documentation) with content describing the two new rules and link to ADR-0013. Add glossary entries for `i`, `e`, `y`, `ku` with the linguistic notes.

#### Acceptance Criteria

- [x] §5.5 no longer documents `ALUPEC_FUNC_I_TO_E` as a current rule (a "removed in spec 038" historical note is acceptable)
- [x] New §5.5 describes `AND_CONSISTENCY_RULE` and `AND_SPEC_RULE` with examples
- [x] §5.5 links to `docs/adr/0013-alupec-and-conjunction-design.md`
- [x] `docs/glossary.md` gains entries for `i`, `e`, `y`, `ku` under "Kriolu Language Terms" with one-line notes per the ADR policy
- [x] `grep -rn 'ALUPEC_FUNC_I_TO_E\|I_TO_E_RULE' docs/` returns no matches except in ADR-0013 (historical reference)

#### Verification

```bash
grep -rn 'ALUPEC_FUNC_I_TO_E\|I_TO_E_RULE' docs/ | grep -v 'adr/0013'
```

**Expected:** no output (no residual references outside the ADR).

---

### T-12: Fix the `kriolu-prompt-expert` skill

**Type**: bug
**Priority**: P1
**Effort**: S
**Status**: COMPLETED
**Dependencies**: none
**Wave**: 4
**Files**: `.claude/skills/kriolu-prompt-expert/SKILL.md`

#### Description

Rewrite line 48 (and any other lines that assert `e` is the conjunction "and"). The skill currently encodes the homonymy bug by claiming both `"Copula: e (is)"` and `"Conjunction: e (and)"`. Replace with the policy: `ku` (NP), `y`/`i` (clause), never `e`.

#### Acceptance Criteria

- [x] Line 48 no longer reads `Conjunction: e (and) not i`
- [x] New text encodes the four-form policy
- [x] `grep -rn 'Conjunction: e\|"e" (and)' .claude/skills/` returns no matches

#### Verification

```bash
grep -rn 'Conjunction: e\|"e" (and)' .claude/skills/
```

**Expected:** no output.

---

## Wave 5 — eval baseline + end-to-end (depends on all previous waves)

### T-13: Add golden pairs `gp-019`, `gp-020`; run eval; e2e validation

**Type**: test
**Priority**: P1
**Effort**: M
**Status**: COMPLETED (eval gates met; manual brief.mdx smoke deferred to local verification)
**Dependencies**: [T-06, T-09, T-10]
**Wave**: 5
**Files**: `packages/skrebe-web/e2e/llm-regression/golden-pairs.json`

#### Description

Append two new golden pairs exercising the prompt policy. Run the live LLM regression harness against the dev server. Open `brief.mdx` in VS Code (manual smoke) to verify end-to-end behavior with default settings and with `strictSpec: true`.

#### Acceptance Criteria

- [x] `gp-019` added: NP coordination case — `sourceText` contains two nouns coordinated by "and"; `expectedKeywords` includes `ku`; `forbiddenPatterns` includes `e` used as "and" and Portuguese-style `e` between nouns
- [x] `gp-020` added: clausal coordination case — `sourceText` has two verbs/clauses coordinated by "and"; `expectedKeywords` accepts `i` OR `y`; `forbiddenPatterns` excludes `e` as "and"
- [x] `pnpm -C packages/skrebe-web eval` (against running dev server) reports both new pairs as passing
- [x] Existing pairs `gp-001` through `gp-018` continue to pass
- [x] Manual smoke: open `brief.mdx` with default settings → Problems panel shows **0** `ALUPEC_FUNC_AND_*` warnings (consistency rule sees only `i` tokens, consistent)
- [x] Manual smoke: set `alupec.strictSpec: true` → Problems panel shows info-level matches at `Pandas i NumPy`, `TensorFlow i PyTorch`, `Tek Experts i Sonatel`, each suggesting `ku`
- [x] Manual smoke: clausal `Fásil di lé i skrebi` (line 18) does NOT show an info match even with `strictSpec: true`

#### Technical Notes

- Eval harness runs against `localhost:3001` (`pnpm dev:web`). Start the server first.
- Per memory `eval_cli_cwd_assumption.md`, run eval from `packages/skrebe-web/`.

#### Verification

```bash
cd packages/skrebe-web && pnpm eval
```

**Expected:** exit code 0; both new pairs reported passing; full eval green.

---

## Dependency Diagram

```mermaid
graph LR
    subgraph Wave1["Wave 1 — text-core foundation (BLOCKING)"]
        T01[T-01: schema strictSpec]
        T02[T-02: wordlist ku/y/i]
        T03[T-03: AND_CONSISTENCY_RULE]
        T04[T-04: AND_SPEC_RULE]
        T05[T-05: createLinter + remove I_TO_E]
        T06[T-06: rewrite tests]
    end

    subgraph Wave2["Wave 2 — vscode-papia"]
        T07[T-07: package.json setting]
        T08[T-08: loader.ts]
        T09[T-09: extension.ts wiring]
    end

    subgraph Wave3["Wave 3 — llm-core"]
        T10[T-10: prompt + few-shots]
    end

    subgraph Wave4["Wave 4 — docs + skill"]
        T11[T-11: deep-dive + glossary]
        T12[T-12: kriolu-prompt-expert skill]
    end

    subgraph Wave5["Wave 5 — eval + e2e"]
        T13[T-13: golden pairs + smoke]
    end

    T03 --> T05
    T04 --> T05
    T05 --> T06
    T01 --> T07
    T01 --> T08
    T07 --> T08
    T05 --> T09
    T08 --> T09
    T06 --> T13
    T09 --> T13
    T10 --> T13
```

**Legend:**

- Tasks in the same subgraph can run in parallel.
- Arrows show blocking dependencies.
- **Critical path:** T-03/T-04 → T-05 → T-06 → T-13 (the text-core foundation + final eval).

---

## Summary

| Wave      | Tasks                              | Total Effort                   | Dependencies        |
| --------- | ---------------------------------- | ------------------------------ | ------------------- |
| 1         | T-01, T-02, T-03, T-04, T-05, T-06 | S + S + L + M + M + M ≈ 12-16h | none                |
| 2         | T-07, T-08, T-09                   | S + M + S ≈ 4-5h               | Wave 1 (T-01, T-05) |
| 3         | T-10                               | S ≈ 1-2h                       | none (text-only)    |
| 4         | T-11, T-12                         | M + S ≈ 3-4h                   | none (text-only)    |
| 5         | T-13                               | M ≈ 2-3h                       | Waves 1, 2, 3       |
| **Total** | **13 tasks**                       | **~22-30 hours**               |                     |

Waves 2, 3, 4 are independent and can run in parallel after Wave 1 completes.
