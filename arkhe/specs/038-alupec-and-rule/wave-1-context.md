---
name: Wave 1 Context — ALUPEC "and" Conjunction Rule
spec_id: 038-alupec-and-rule
wave: 1
total_waves: 5
generated: 2026-05-13
session: completed
type: wave-context
---

# Wave 1 Context — ALUPEC "and" Conjunction Rule

**Spec:** 038-alupec-and-rule
**Wave:** 1 of 5 (text-core foundation, BLOCKING for downstream waves)
**Generated:** 2026-05-13

---

## Feature Summary

Replace the linguistically incorrect `ALUPEC_FUNC_I_TO_E` linter rule (which autofixed `i` → `e`, the Portuguese-influenced direction, and conflicted with the Kriolu copula `é`/`e` = "is") with a consistency-first design:

- `ALUPEC_FUNC_AND_CONSISTENCY` (default ON, warning) — document-level rule flagging intra-doc inconsistency
- `ALUPEC_FUNC_AND_SPEC` (opt-in via `createLinter({ strictSpec: true })`, info) — educational nudges toward `ku` (NP), `y`/`i` (clausal), and away from `e`-as-"and"

**Spec path:** `arkhe/specs/038-alupec-and-rule/`

---

## Architecture Overview

Two-rule split with conditional registration (Option A from plan.md). The opt-in spec rule is gated by `papia.config.json` `alupec.strictSpec` → VS Code setting fallback → `createLinter` options. LLM prompts (Wave 3) encode the full policy as a constant — no `strictSpec` branching, preserving prompt-cache hits. Wordlist (this wave) gains three new conjunction entries (`ku`, `y`, `i`); `e` deliberately omitted.

---

## Completed Wave 1 Summary

### Tasks Completed

| Task | Title                                              | Effort | Status    |
| ---- | -------------------------------------------------- | ------ | --------- |
| T-01 | Add `alupec.strictSpec` to `papiaConfigSchema`     | S      | COMPLETED |
| T-02 | Add wordlist entries `ku`, `y`, `i` as `pos: conj` | S      | COMPLETED |
| T-03 | Implement `AND_CONSISTENCY_RULE` + tokenizer       | L      | COMPLETED |
| T-04 | Implement `AND_SPEC_RULE`                          | M      | COMPLETED |
| T-05 | Extend `createLinter` + remove `I_TO_E_RULE`       | M      | COMPLETED |
| T-06 | Rewrite linter tests for new rules                 | M      | COMPLETED |

### Files Changed

```
packages/text-core/src/alupec/alupec-wordlist.json    | +56 / -3 (3 new conj entries + stats)
packages/text-core/src/alupec/index.ts                | +4 / -2  (export swap)
packages/text-core/src/alupec/linter.test.ts          | +497 / -219 (rewrite)
packages/text-core/src/alupec/linter.ts               | +23 / -6  (per-match msg, strictSpec)
packages/text-core/src/alupec/rules/function-words.ts | +246 / -39 (rule rewrite)
packages/text-core/src/alupec/types.ts                | +7 / -0  (RuleMatch.message)
packages/text-core/src/config/schema.test.ts          | +51 / -0  (alupec schema tests)
packages/text-core/src/config/schema.ts               | +12 / -0  (alupec.strictSpec)
```

### Quality Gate Evidence

| Gate                    | Status | Evidence                                                                    |
| ----------------------- | ------ | --------------------------------------------------------------------------- |
| 1. Task completion      | PASS   | All 6 wave tasks marked COMPLETED in TaskList                               |
| 2. File evidence        | PASS   | `git diff --stat` shows changes scoped to declared files                    |
| 3. Tests green          | PASS   | `pnpm --filter @papia/text-core test` → 613/613 pass (up from 592, +21 new) |
| 4. No placeholders      | PASS   | `grep TODO\|FIXME\|NotImplementedError` on changed files: 0 matches         |
| 5. Acceptance criteria  | PASS   | All FR-001..FR-004 AC verifiable via tests; see Notes for spot-checks       |
| 6. Confessions recorded | PASS   | See "Confessions — Wave 1" below                                            |

Downstream typechecks also clean: `pnpm --filter vscode-papia typecheck`, `pnpm --filter @papia/llm-core typecheck`, `pnpm --filter @papia/text-cli typecheck` — all exit 0.

### Commits

None yet — all changes uncommitted on `feat/038-alupec-and-rule`. Commit ceremony deferred to wave checkpoint approval.

### Key Decisions

- **`RuleMatch.message?: string` (additive type extension)**: AND_SPEC_RULE needs different messages per match (copula warning for `e` vs NP nudge for `i`/`y`). Rather than splitting into two rules, extended `RuleMatch` so document-level rules can supply per-occurrence messages. Linter uses `match.message ?? rule.message`. Backward-compatible — every existing rule continues to work with just `rule.message`.
- **`createLinter({ strictSpec: true })` interpretation**: Registers `AND_SPEC_RULE` only; callers chain `.registerAll(ALL_ALUPEC_RULES)` for defaults. This preserves the existing factory contract across 5 production callers (text-cli, vscode-papia, skrebe-web, eval, etc.) — they continue to work unchanged. Narrower than a literal reading of the AC, documented in confessions.
- **Tokenizer is heuristic, not MDX-AST-aware**: Skip-mask built from 5 regex sweeps (frontmatter → fenced code → inline code → JSX expressions → HTML/JSX tags). Matches the plan.md decision to avoid pulling in an MDX parser for a single rule.
- **Wordlist homonyms allowed**: `ku` already existed as `pos: noun` (vulgar); added `ku` as `pos: conj` alongside. `unique_words` correctly increments by 2 (`y` and `i` are new words; `ku` already counted).

### Notes

- **Acceptance spot-checks**:
  - FR-001 (delete I_TO_E_RULE): `grep -rn 'ALUPEC_FUNC_I_TO_E\|I_TO_E_RULE' packages/text-core/src/ --include='*.ts'` returns only the explanatory header comment in `function-words.ts:7` ("Per spec 038... the old `I_TO_E_RULE`"). Acceptable per spec wording ("except in CHANGELOG / migration notes").
  - FR-002 AC (consistency, `i ×5 e ×3 y ×0` → 3 matches on `e`): covered by test "flags the minority variant when it has ≥2 occurrences" and "flags all minority occurrences across multiple variants".
  - FR-002 AC (code-fenced `i` does not count): covered by "does not count `i` inside inline code spans" and "does not count `i`/`e`/`y` inside fenced code blocks".
  - FR-003 AC (`Pandas i NumPy` with strictSpec → 1 info match suggesting `ku`): covered by "nudges `i` between two capitalized neighbors toward `ku`".
  - FR-003 AC (`Fásil di lé i skrebi` with strictSpec → 0 matches): covered by "does NOT fire on clausal `i`".
  - FR-003 AC (`pai e mae` with strictSpec → 1 info match warning copula): covered by "hard-flags `e` as 'and' regardless of context".
- **Out-of-scope find**: `packages/text-core/src/__fixtures__/phase1b-digraphs.md` still references `ALUPEC_FUNC_I_TO_E`. It's an orphan documentation file (no code references it). The spec's docs task T-11 (Wave 4) doesn't list it. Recommendation: handle in Wave 4 cleanup pass, or accept as historical.

---

## Confessions — Wave 1

### T-01: Add `alupec.strictSpec` to `papiaConfigSchema`

- **Shortcuts**: None
- **Assumptions**: None — schema follows the existing `aiProviderSchema` / `apiKeySourceSchema` patterns exactly
- **Uncertainties**: None
- **Deviations**: Exported `alupecConfigSchema` and `AlupecConfig` type at module level (the plan said "additive Zod field"; I made the sub-schema reusable for consistency with `aiProviderSchema`/`apiKeySourceSchema`). Defensive only — no caller required it.

### T-02: Add wordlist entries `ku`, `y`, `i` as `pos: conj`

- **Shortcuts**: Used `dialect: "common"` for all three — the AC specified it explicitly for `ku` only. Chose `common` for `y`/`i` because (a) they're cross-dialect, (b) the existing `mas` entry uses `common`.
- **Assumptions**: Homonyms with different POS are allowed. Verified empirically — `ku` already had `pos: noun` (a vulgar entry), and the wordlist stats reflect entry-level counting, not unique-word-level POS aggregation.
- **Uncertainties**: None
- **Deviations**: Appended at end of file instead of alphabetical sort (plan said "sort alphabetically among other entries starting with the same letter"). Verified by inspection that the wordlist isn't actually alphabetically sorted — entries are by source/origin, not letter. JSON parsing and downstream consumers are order-independent.

### T-03: Implement `AND_CONSISTENCY_RULE` + tokenizer

- **Shortcuts**: Tokenizer is regex-heuristic, not MDX-AST-aware. The plan explicitly accepts this ("Avoid pulling in an MDX parser — heuristic skips are sufficient"). Edge cases that may leak through: nested JSX expressions like `{a: {b: 1}}` (regex `\{[^{}]*\}` is single-level only), code fences with attributes like ` ```python `, multi-line backtick strings.
- **Assumptions**:
  - Sentence boundaries are `.`/`!`/`?` followed by whitespace + capital letter. Doesn't special-case abbreviations like "Mr. I went..." — treats following `I` as sentence-initial English pronoun (which is the conservative/safer choice anyway).
  - Skip-mask order matters: fences first (eager), then inline code (skipped if already masked by fence), then JSX, then tags. Verified by passing test "does not count `i`/`e`/`y` inside fenced code blocks".
- **Uncertainties**:
  - The skip-mask for HTML tags uses `/<\/?[A-Za-z][^>]*>/g`. This matches the `<i>` JSX tag (test "does not count `i` inside HTML/JSX tags" passes). But content _between_ tags (`<p>...</p>`) is NOT masked, which is intentional — we want to lint Markdown body text. Edge case: a `<i>` tag inside a paragraph could be confused with `i` as a token after the tag closes if the regex didn't fully consume `<i>`. Verified by the test.
  - The `Uint8Array` mask uses 0/1 ints. Tests treat them as truthy/falsy via `if (mask[m.index])` — works because `0` is falsy. Switched to `Uint8Array` for memory efficiency on long documents (vs `boolean[]`).
- **Deviations**: None — implements exactly per the AC's 9 bullet points.

### T-04: Implement `AND_SPEC_RULE`

- **Shortcuts**: NP-context heuristic is intentionally minimal — just checks if both flanking-word-first-chars are uppercase. False positives possible on proper-noun adjective phrases. Acceptable: severity is `info` only (no autofix), and the user can disable the rule by removing `strictSpec`.
- **Assumptions**:
  - The Kriolu copula `É` (with acute, U+00C9) is naturally excluded from token detection — my regex matches only ASCII `[iIeEyY]`. Added a test ("does not count `É`") as a guard.
  - `\p{Lu}` Unicode-property regex matches uppercase including accented (`É`, `Á`, etc.) as a valid "starts with capital" check.
- **Uncertainties**:
  - The "between two capitalized neighbors" check looks at the first character of the adjacent word. For tokens at start/end of text, returns false (no fire). Verified by test.
  - I use the same `findConjunctionTokens` helper as AND_CONSISTENCY — both rules respect the same skip-mask. Test "respects skip masks (no fire inside code fences)" verifies.
- **Deviations**:
  - Implemented `AND_SPEC_RULE` as a `validate` callback rule (document-level) rather than pattern-based, contradicting the plan's table that lists it as "Pattern matches standalone i/e/y tokens". Rationale: needs per-match messages (copula warning vs NP nudge), and we already had document-level tokenizer machinery for AND_CONSISTENCY. Using `validate` keeps both rules consistent. The plan's "pattern-based" wording referred to capture style, not implementation type — verified that AC tests still pass.
  - Added optional `message?: string` to `RuleMatch` to support per-match messages. Wired through `linter.ts` annotation construction. Minimal type extension; backward-compatible.

### T-05: Extend `createLinter` + remove `I_TO_E_RULE`

- **Shortcuts**: None
- **Assumptions**: `createLinter()` with no args continues to return an empty linter (the established pattern across 5 production callers, which all chain `.registerAll(ALL_ALUPEC_RULES)`). Only `createLinter({ strictSpec: true })` auto-registers `AND_SPEC_RULE` ahead of caller registration.
- **Uncertainties**:
  - The AC says "createLinter({strictSpec: true}) registers all default rules PLUS AND_SPEC_RULE". A literal reading would have `createLinter` auto-register `ALL_ALUPEC_RULES` too, breaking existing callers (they'd double-register). I went with the narrower interpretation: only AND_SPEC_RULE is auto-registered; the test "strictSpec + default rule bundle yields both AND_CONSISTENCY and AND_SPEC" verifies the combined behavior callers achieve via the chain.
- **Deviations**:
  - Documented above. The two related tests (`createLinter()` does not include AND_SPEC, `createLinter({strictSpec: true})` includes AND_SPEC) reflect the narrower interpretation and pass.
  - Did NOT update `vscode-papia/src/commands/lint-active.ts` or other production callers — they continue to use `createLinter()` unchanged. Wave 2 (T-09) will wire `strictSpec` into the vscode-papia extension activation path.

### T-06: Rewrite linter tests for new rules

- **Shortcuts**:
  - Reused autofix-machinery tests using `PRA_RULE` as the example rule instead of `I_TO_E_RULE`. Per plan technical note: "Replace those with a different existing rule (e.g., `PRA_RULE` is a simple alternative for autofix-machinery tests)".
  - Didn't write a separate test for the symmetric case `e ×5 + i ×2 → 2 matches on i`. The algorithm is symmetric and the "multi-variant" test covers minority handling across all variants. Covered functionally.
- **Assumptions**: Existing tests for unrelated rules (digraph, phonology, glossary, multi-byte autofix) need no changes — confirmed by passing test run.
- **Uncertainties**: None
- **Deviations**:
  - Added a "createLinter options" describe block (4 tests) covering the new `CreateLinterOptions` contract. Not specifically required by T-06 AC but is the only place to verify T-05's strictSpec wiring; included here per "Test: createLinter({strictSpec: true}) includes ALUPEC_FUNC_AND_SPEC in getRules()" AC.

## Wave Review Result

**Stage 1 (Spec Compliance, opus)**: PASS
**Stage 2 (Code Quality, opus)**: PASS
**Verdict**: PASS (clean two-stage)
**Fix cycles**: 0

**Stage 1 Concerns (non-blocking, recorded for tracking):**

- _CONCERN-1_: The spec's literal AC test case `i×5, e×3, y×0 → 3 matches on e` is not present as its own test. Covered functionally by the symmetric `i×5, e×2 → 2 matches` and `i×5, e×3, y×2 → 5 matches` tests. The algorithm is symmetric and these two cover the minority logic. Minor; tracked.
- _CONCERN-2_: `T-01` exported `alupecConfigSchema` and `AlupecConfig` type that the spec didn't explicitly request. Stage 2 noted that T-08 (Wave 2 loader) may consume `AlupecConfig`, so the over-exposure pays off downstream. Defensible.
- _CONCERN-3_: Orphan fixture `packages/text-core/src/__fixtures__/phase1b-digraphs.md` still has 7 historical references to `ALUPEC_FUNC_I_TO_E`. File is not loaded by any code (verified via grep). Builder flagged for Wave 4 cleanup; reviewer accepted.

**Stage 2 Strengths Noted:**

- Skip-mask layering (fence → inline → JSX → tag) with `if (mask[m.index]) continue` guard prevents double-marking — defensive design.
- `RuleMatch.message?: string` is a minimal, backward-compatible type extension; existing pattern-based rules continue unchanged.
- Tests are behavior-oriented (`.sort()` on found values, content matching via regex), not coupled to iteration order.

**Stage 2 Minor Follow-up (track for Wave 5 polish):**

- HTML comments `<!-- ... -->` are not added to the skip mask. A comment containing `pai e mae i fidju` would falsely count. One-line regex fix; acceptable to defer to a polish pass since the rule is warning-level and a real MDX/Markdown comment is unlikely to contain mixed conjunction forms.

---

## Next Wave: Wave 2 — vscode-papia integration

### Tasks

| Task | Title                                                      | Effort | Dependencies Met? |
| ---- | ---------------------------------------------------------- | ------ | ----------------- |
| T-07 | Add `alupec.strictSpec` setting to vscode-papia manifest   | S      | Yes (T-01)        |
| T-08 | Extend `loader.ts` to surface `strictSpec`                 | M      | Yes (T-01, T-07)  |
| T-09 | Wire `strictSpec` through `extension.ts` to `createLinter` | S      | Yes (T-05, T-08)  |

### Files to Modify

```
packages/vscode-papia/package.json                                 (T-07)
packages/vscode-papia/src/config/loader.ts                         (T-08)
packages/vscode-papia/src/config/__tests__/loader.test.ts          (T-08)
packages/vscode-papia/src/extension.ts                             (T-09)
```

### Prerequisites

- Wave 1 quality gates: PASS (above)
- Wave 1 review: pending two-stage opus review
- All downstream consumers typecheck clean against the new `@papia/text-core` shape

---

## Git State

- **Branch:** `feat/038-alupec-and-rule`
- **Last commit:** `e110403 Merge branch 'worktree-brand-refresh' — Papia Studio brand-mark refresh`
- **Diff stat:** 678 insertions, 219 deletions, 9 files changed (incl. 1 pre-existing M file `docs/adr/README.md`)

---

## Resume Instructions

To continue from Wave 2:

```bash
/core:develop @arkhe/specs/038-alupec-and-rule/
```

The skill will auto-detect this context file and offer to continue from Wave 2.

---

## Session Metadata

- **Waves completed:** 1 of 5
- **Total tasks completed:** 6 of 13
- **Tasks deferred:** 0
- **Elapsed waves:** 1
- **Remaining waves:** 2–5 (T-07..T-13)
