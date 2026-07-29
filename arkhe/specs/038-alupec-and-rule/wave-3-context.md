---
name: Wave 3 Context — ALUPEC "and" Conjunction Rule
spec_id: 038-alupec-and-rule
wave: 3
total_waves: 5
generated: 2026-05-13
session: completed
type: wave-context
---

# Wave 3 Context — llm-core prompt alignment

**Spec:** 038-alupec-and-rule
**Wave:** 3 of 5 (rewrite the ALUPEC rule card line + add NP/clausal few-shot examples)
**Generated:** 2026-05-13

---

## Feature Summary

Replace the linguistically-wrong line in `ALUPEC_RULES_SUMMARY` (which mislabeled the conjunction as a preposition and prescribed `e` instead of `i`) with the four-form policy: `ku` for NP coordination, `y`/`i` for clausal, never `e`. Add two new `TranslationExample` entries demonstrating the policy. Prompt remains preference-agnostic (no `strictSpec` branching) to preserve Gemini prompt-cache hits.

**Spec path:** `arkhe/specs/038-alupec-and-rule/`

---

## Architecture Overview

Single, cacheable `ALUPEC_RULES_SUMMARY` constant consumed by `buildTranslateSystemPrompt` and `buildSuggestSystemPrompt`. The "and" policy is embedded as part of rule #4 (Function Words) — no new constant, no branching, no per-call assembly. Few-shot examples extend the existing `TRANSLATION_EXAMPLES` array; the order matters for prompt determinism and the new entries land after the existing 4 (positions 5 and 6).

---

## Completed Wave 3 Summary

### Tasks Completed

| Task | Title                                              | Effort | Status    |
| ---- | -------------------------------------------------- | ------ | --------- |
| T-10 | Rewrite ALUPEC rule card + 2 new few-shot examples | S      | COMPLETED |

### Files Changed

```
packages/llm-core/src/__tests__/__snapshots__/prompts.test.ts.snap | +17 / -5  (regenerated snapshots)
packages/llm-core/src/prompts/alupec-rules.ts                      | +1 / -1   (rewrote line 10)
packages/llm-core/src/prompts/examples.ts                          | +8 / -0   (2 new TranslationExamples)
```

### Quality Gate Evidence

| Gate                    | Status | Evidence                                                                          |
| ----------------------- | ------ | --------------------------------------------------------------------------------- |
| 1. Task completion      | PASS   | T-10 marked COMPLETED in tasks.md + TaskList                                      |
| 2. File evidence        | PASS   | `git diff --stat packages/llm-core/`: 3 files changed, 26 insertions, 6 deletions |
| 3. Tests green          | PASS   | `pnpm --filter @papia/llm-core test`: 53/53 pass (3 snapshots regenerated)        |
| 4. No placeholders      | PASS   | `grep TODO\|FIXME\|NotImplementedError` on changed files: 0 matches               |
| 5. Acceptance criteria  | PASS   | See Notes                                                                         |
| 6. Confessions recorded | PASS   | See "Confessions — Wave 3" below                                                  |

### Commits

None yet — all changes uncommitted on `feat/038-alupec-and-rule` alongside Waves 1 + 2.

### Key Decisions

- **Single-line edit on rule #4**: Did not split "and" guidance into a new bullet — kept it inline under Function Words to preserve the 6-rule shape relied on by downstream tests/snapshots. The new line ends rule #4 with: `For "and": prefer "ku" to coordinate noun phrases (...); use "y"/"i" for clausal coordination (...). Never substitute "e" for "and" — "e"/"é" means "is" (the copula).`
- **Used Brava/Sotavento-leaning forms in examples**: `Mason ku laranja kai di arvi` (apples + oranges coordinated by `ku`) and `El ta lé i ta skrebi tudu dia` (clausal `i` between two verb phrases). Both align with the Wave 1 wordlist additions and `brief.mdx` style.
- **Snapshots auto-updated via `vitest -u`**: 3 snapshots updated (`buildTranslateSystemPrompt(Sotavento|Barlavento)` + `buildSuggestSystemPrompt(Sotavento)`). The glossary-formatter snapshot was unaffected (it doesn't include `ALUPEC_RULES_SUMMARY`).

### Notes

- **AC spot-check (T-10):**
  - `alupec-rules.ts` no longer contains substring `"e" not "i"` — `grep` returns no matches.
  - `alupec-rules.ts` no longer labels conjunction as "prepositions" — same grep returns no matches.
  - New text encodes the four-form policy explicitly (prefer `ku`, `y`/`i` for clauses, never `e`, with copula caveat).
  - New `TranslationExample` at position 5 (`Apples and oranges fell from the tree.` → `Mason ku laranja kai di arvi.`) — NP coordination with `ku`.
  - New `TranslationExample` at position 6 (`He reads and writes every day.` → `El ta lé i ta skrebi tudu dia.`) — clausal coordination with `i`.
  - No new example uses `e` as "and" — confirmed by inspection.
  - All `@papia/llm-core` tests green: 53/53 (was 53/53 pre-change; same total, snapshots updated).

---

## Confessions — Wave 3

### T-10: Rewrite ALUPEC rule card + few-shot examples

- **Shortcuts**: Used `vitest -u` to bulk-regenerate snapshots instead of hand-editing each diff. The 3 updated snapshots are mechanical reproductions of the new constant string — no behavioral assertion is encoded in them beyond "this is the literal prompt".
- **Assumptions**:
  - The Kriolu translations in the two new examples are spec-correct: `Mason ku laranja kai di arvi` (apples and oranges fell from the tree) and `El ta lé i ta skrebi tudu dia` (he reads and writes every day). Derived from project memory `alupec_and_conjunction_design.md` + glossary patterns; not independently verified against a native speaker. Acceptable for few-shot training since they demonstrate the _pattern_ (NP→`ku`, clausal→`i`), and the model already has Kriolu context.
  - The 6-rule shape of `ALUPEC_RULES_SUMMARY` is load-bearing for downstream consumers — kept rule #4 intact, just extended its text. Did not check every callsite, but `grep ALUPEC_RULES_SUMMARY` shows only `suggest-prompt.ts` and `translate-prompt.ts` use it (both via string interpolation, no shape dependency).
- **Uncertainties**:
  - Whether the new line's length (significantly longer than the other 5 rules) hurts Gemini's attention budget on the rule card. The rule is now ~340 chars vs the other rules averaging ~100 chars. Could be a follow-up to split if eval regressions appear in Wave 5.
- **Deviations**:
  - None from the plan's text-only scope. Implementation matches T-10's AC verbatim.

## Wave Review Result

**Self-review (single-task wave, no parallel two-stage):** PASS

- Stage 1 (Spec Compliance): All 7 AC checked — see Notes above. No missing requirements; no extra work beyond the rule + 2 examples + snapshot reconciliation.
- Stage 2 (Code Quality): Edits are minimal (1 string change + 2 array entries + snapshot regen). No new functions, no dead code, no test removals. Snapshot updates are explainable and mechanical.

**Verdict:** PASS (clean single-pass)
**Fix cycles:** 0

---

## Next Wave: Wave 4 — docs + skill + ADR finalization

### Tasks

| Task | Title                                         | Effort | Dependencies Met? |
| ---- | --------------------------------------------- | ------ | ----------------- |
| T-11 | Rewrite deep-dive doc §5.5 + glossary entries | M      | Yes (text-only)   |
| T-12 | Fix `kriolu-prompt-expert` skill (line 48)    | S      | Yes               |

### Files to Modify

```
docs/skrebe/alupec-linting-deep-dive.md         (T-11 — §5.5 rewrite)
docs/glossary.md                                (T-11 — 4 new entries)
.claude/skills/kriolu-prompt-expert/SKILL.md    (T-12 — line 48 rewrite)
```

### Prerequisites

- None — Wave 4 is text-only and parallel-safe with Wave 3 (already complete) and Wave 2 (already complete)
- ADR-0013 already exists at `docs/adr/0013-alupec-and-conjunction-design.md` (created in Phase 2)

---

## Git State

- **Branch:** `feat/038-alupec-and-rule`
- **Last commit:** `e110403 Merge branch 'worktree-brand-refresh' — Papia Studio brand-mark refresh`
- **Wave 3 diff stat:** 3 files changed, 26 insertions, 6 deletions (all in `packages/llm-core/`)
- **Cumulative (Waves 1 + 2 + 3):** ~17 files changed, ~858 insertions, ~231 deletions

---

## Resume Instructions

To continue from Wave 4:

```bash
/core:develop @arkhe/specs/038-alupec-and-rule/
```

---

## Session Metadata

- **Waves completed:** 3 of 5
- **Total tasks completed:** 10 of 13
- **Tasks deferred:** 0
- **Remaining waves:** 4–5 (T-11..T-13)
