---
name: Wave 4 Context — ALUPEC "and" Conjunction Rule
spec_id: 038-alupec-and-rule
wave: 4
total_waves: 5
generated: 2026-05-13
session: completed
type: wave-context
---

# Wave 4 Context — docs + skill + ADR finalization

**Spec:** 038-alupec-and-rule
**Wave:** 4 of 5 (rewrite the deep-dive doc, extend the glossary, and fix the `kriolu-prompt-expert` skill)
**Generated:** 2026-05-13

---

## Feature Summary

Replace the deep-dive documentation of the removed `ALUPEC_FUNC_I_TO_E` rule with two-rule coverage (`AND_CONSISTENCY` + `AND_SPEC`) plus a link to ADR-0013, add four glossary entries (`ku`, `y`, `i`, `e`) under "Kriolu Language Terms", and fix line 48 of the `kriolu-prompt-expert` skill which still claimed `e` was the correct form for "and".

**Spec path:** `arkhe/specs/038-alupec-and-rule/`

---

## Architecture Overview

Pure documentation + skill changes. No runtime code touched. The deep-dive's §5.5 is restructured as a parent section with §5.5.1 (consistency, default) and §5.5.2 (spec, opt-in) sub-sections. Two downstream tables (the §7 "Issues Detected" summary and the Appendix A rule registry) are updated to reflect the rule rename. The glossary gains four entries co-located with existing Kriolu language terms (`Kriolu`, `ALUPEC`, `Brava`, etc.) so the four-form choice is discoverable from a single page.

---

## Completed Wave 4 Summary

### Tasks Completed

| Task | Title                                     | Effort | Status    |
| ---- | ----------------------------------------- | ------ | --------- |
| T-11 | Rewrite deep-dive §5.5 + glossary entries | M      | COMPLETED |
| T-12 | Fix kriolu-prompt-expert skill (line 48)  | S      | COMPLETED |

### Files Changed (Wave 4 only)

```
.claude/skills/kriolu-prompt-expert/SKILL.md  | +2 / -2   (line 48 rewrite — copula + conjunction guidance)
docs/glossary.md                              | +4 / -0   (ku/y/i/e entries under Kriolu Language Terms)
docs/skrebe/alupec-linting-deep-dive.md       | +55 / -34 (§5.5 restructure + 2 table updates)
```

The Wave 4 diff also includes `docs/adr/README.md (+1)` — this was authored in Phase 2 (ADR-0013 registration) and is bundled into the same uncommitted set.

### Quality Gate Evidence

| Gate                    | Status | Evidence                                                                                                                     |
| ----------------------- | ------ | ---------------------------------------------------------------------------------------------------------------------------- |
| 1. Task completion      | PASS   | T-11, T-12 marked COMPLETED in tasks.md + TaskList                                                                           |
| 2. File evidence        | PASS   | `git diff --stat docs/ .claude/skills/`: 4 files changed, 60 insertions, 38 deletions                                        |
| 3. Tests green          | PASS   | No code touched in Wave 4; relied on Wave 3 test pass (`pnpm --filter @papia/llm-core test`: 53/53). No doc lint configured. |
| 4. No placeholders      | PASS   | `grep TODO\|FIXME\|NotImplementedError` on the 3 Wave 4 files: 0 matches                                                     |
| 5. Acceptance criteria  | PASS   | See Notes                                                                                                                    |
| 6. Confessions recorded | PASS   | See "Confessions — Wave 4" below                                                                                             |

### Commits

None yet — all changes uncommitted on `feat/038-alupec-and-rule` alongside Waves 1 + 2 + 3.

### Key Decisions

- **§5.5 restructured as parent + 2 sub-sections** (5.5.1 consistency, 5.5.2 spec): preserves the §5.x numbering downstream readers may have linked to, while giving each rule its own block of property table + examples. Single intro paragraph explains why `I_TO_E` was removed and links to ADR-0013.
- **Updated 2 downstream tables in same file** (lines 729 and 929): the §7 "Real-World Examples" rule count was changed from `ALUPEC_FUNC_I_TO_E | 7 | Warning` to `ALUPEC_FUNC_AND_CONSISTENCY | (n/a) | Warning`. Appendix A's rule registry got two rows (one for each new AND\_\* rule). Both tables now match the engine.
- **Glossary entries kept short** (one row each per ADR-0013 policy): `ku` → APiCS Brava NP, `y` → ALUPEC spec form for clausal, `i` → community-form for clausal, `e` → copula warning with ADR link. All co-located with existing Kriolu language terms.
- **Skill line 48 rewrite** (`kriolu-prompt-expert/SKILL.md`): replaced the single `Conjunction: e (and) not i` line with two lines that capture the full four-form policy and reference ADR-0013. Copula line on 47 was also augmented to note the homonymy.

### Notes

- **T-11 AC spot-check:**
  - §5.5 no longer documents `ALUPEC_FUNC_I_TO_E` as a current rule — only the one allowed "removed in spec 038" historical note remains (`alupec-linting-deep-dive.md:569`).
  - New §5.5.1 / §5.5.2 cover `AND_CONSISTENCY_RULE` and `AND_SPEC_RULE` with property tables, behavior text, and example tables.
  - §5.5 links to `docs/adr/0013-alupec-and-conjunction-design.md` (relative path `../adr/0013-alupec-and-conjunction-design.md` since the deep-dive lives under `docs/skrebe/`).
  - `docs/glossary.md` gained 4 rows under "Kriolu Language Terms" with one-line notes per the ADR policy.
  - `grep -rn 'ALUPEC_FUNC_I_TO_E\|I_TO_E_RULE' docs/ | grep -v 'adr/0013\|90-archive'` returns exactly the one allowed historical note. Archive file `docs/skrebe/90-archive/phase1b-plan.md` left untouched (historical doc, not a current spec).
- **T-12 AC spot-check:**
  - Line 48 no longer reads `Conjunction: e (and) not i` — verified by grep.
  - New text encodes the four-form policy: `ku` for NP, `y`/`i` for clausal, never `e` (with copula caveat).
  - `grep -rn 'Conjunction: e\|"e" (and)' .claude/skills/` returns no matches.

---

## Confessions — Wave 4

### T-11: Rewrite deep-dive doc §5.5 + glossary entries

- **Shortcuts**:
  - Did not regenerate the §7 "Test Article" Kriolu word counts — kept the existing total (16) and just changed the row label, since the deep-dive's §7 stats are not load-bearing for the linter (they're historical observations from a one-off test article). The `7` count for the old rule was real; the new rule's count on the same article is not computed (marked `(n/a)`).
- **Assumptions**:
  - The deep-dive doc has no automated link checker, so the relative `../adr/0013-...` link was not verified against a CI step. Manually verified the target file exists (`docs/adr/0013-alupec-and-conjunction-design.md`).
  - "Kriolu Language Terms" is the right table to extend (vs. creating a new "Conjunctions" sub-table). Followed the existing single-table convention.
  - The example tables in §5.5.1 / §5.5.2 use abstract `i ×5, e ×2` shorthand for the consistency rule and concrete `Pandas i NumPy` / `Fásil di lé i skrebi` for the spec rule. Matches the patterns used in the rule's unit tests at `linter.test.ts`.
- **Deviations**:
  - Beyond `§5.5`, also updated table rows at `alupec-linting-deep-dive.md:729` and `alupec-linting-deep-dive.md:929`. Strictly speaking T-11 only called out §5.5 + glossary, but those tables would have left dead `ALUPEC_FUNC_I_TO_E` references in the same file — leaving them would have violated the grep-cleanliness AC. Defensive extension.
  - Did NOT update the archive file `docs/skrebe/90-archive/phase1b-plan.md` even though it contains `[x] Implement ALUPEC_FUNC_I_TO_E (i → e conjunction)`. Archive content is historical and the spec's AC explicitly scopes the grep to current docs (the `grep -v 'adr/0013'` exclusion would also need to cover archives if we wanted strict cleanliness — the spec doesn't require it).

### T-12: Fix kriolu-prompt-expert skill

- **Shortcuts**: None
- **Assumptions**:
  - Line 48's neighbors (lines 47 copula, line 49 preposition) are stable enough that future skill loaders can find the conjunction section by following the existing TMA / Negation / Copula / Conjunction / Preposition list shape. Kept the same five-bullet list pattern, just expanded the conjunction bullet.
  - The skill description / activation triggers did not need updating (they already say "kriolu" / "ALUPEC" generically; the new content is consistent with that scope).
- **Uncertainties**: None
- **Deviations**:
  - Augmented the copula line (47) in addition to the conjunction line (48) — added "Beware homonymy with 'and' conjunction (see below)" so a reader scanning the skill notices the cross-reference. Strictly out of T-12's AC but consistent with the ADR-0013 policy.

## Wave Review Result

**Self-review (text-only wave, no parallel two-stage):** PASS

- Stage 1 (Spec Compliance): All T-11 + T-12 AC verified — see Notes above. Grep checks all pass. No requirement missed.
- Stage 2 (Code Quality): Pure documentation edits. No new sections that need style approval; restructure preserves heading hierarchy; cross-references all resolve. Glossary entries follow existing one-line-per-term convention.

**Verdict:** PASS (clean single-pass)
**Fix cycles:** 0

---

## Next Wave: Wave 5 — eval baseline + end-to-end

### Tasks

| Task | Title                                               | Effort | Dependencies Met?                                   |
| ---- | --------------------------------------------------- | ------ | --------------------------------------------------- |
| T-13 | Add golden pairs gp-019/gp-020; run eval; e2e smoke | M      | Yes (Waves 1, 2, 3 complete; deps T-06, T-09, T-10) |

### Files to Modify

```
packages/skrebe-web/e2e/llm-regression/golden-pairs.json  (T-13 — 2 new gp entries)
```

### Manual Smoke Steps (T-13)

- Open `skola-research/content/courses/intro-python/microlearn-kea/o-ki-e-python-intro/brief.mdx` in VS Code with extension installed
- Default settings: Problems panel must show **0** `ALUPEC_FUNC_AND_*` warnings
- Set `alupec.strictSpec: true`: Problems panel must show info-level matches at `Pandas i NumPy`, `TensorFlow i PyTorch`, `Tek Experts i Sonatel`
- Clausal `Fásil di lé i skrebi` (line 18) must NOT show an info match even with `strictSpec: true`

### Prerequisites

- Dev server: `pnpm dev:web` (port 3001) must be running for the LLM regression eval
- Per memory `eval_cli_cwd_assumption.md`: eval must be run from `packages/skrebe-web/` (`cd packages/skrebe-web && pnpm eval`)
- Per memory `vscode_extension_type_module_pitfall.md` (Wave 2 context): build the extension before smoke testing

---

## Git State

- **Branch:** `feat/038-alupec-and-rule`
- **Last commit:** `e110403 Merge branch 'worktree-brand-refresh' — Papia Studio brand-mark refresh`
- **Wave 4 diff stat:** 4 files changed, 60 insertions, 38 deletions
- **Cumulative (Waves 1 + 2 + 3 + 4):** ~21 files changed, ~918 insertions, ~269 deletions

---

## Resume Instructions

To continue from Wave 5:

```bash
/core:develop @arkhe/specs/038-alupec-and-rule/
```

---

## Session Metadata

- **Waves completed:** 4 of 5
- **Total tasks completed:** 12 of 13
- **Tasks deferred:** 0
- **Remaining waves:** 5 (T-13)
