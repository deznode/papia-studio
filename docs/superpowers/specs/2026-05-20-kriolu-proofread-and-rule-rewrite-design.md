# Kriolu Proofread Skill — AND-Rule Drift Rewrite (PR1) — Design

**Date:** 2026-05-20
**Status:** Draft — pending user spec review
**Related ADRs:** [ADR-0013](../../adr/0013-alupec-and-conjunction-design.md) (ALUPEC and-conjunction policy)
**Related specs:** [`arkhe/specs/038-alupec-and-rule/`](../../../arkhe/specs/038-alupec-and-rule/), [`arkhe/specs/042-papia-tma-autofix-safety/`](../../../arkhe/specs/042-papia-tma-autofix-safety/) (FR-009)
**Memory:** `alupec_and_conjunction_design`, `042_defuse_first_linter_safety`
**Scope:** Cross-repo. Spec lives in `papia-studio`; implemented in `skola.dev/skola-claude-plugins/skola/skills/kriolu-proofread/`. Carve-out of T-14 follow-up from spec 042.
**Companion PR (NOT in this spec):** PR2 — `pipeline-app` consumer bump to `@papia/text-cli@^0.2.0` with `PapiaDiagnostic` type-mirror extension. Tracked separately.

---

## Context

The `kriolu-proofread` skill (skola.dev/skola-claude-plugins/skola/skills/kriolu-proofread/) instructs Claude to act as an ALUPEC proofreader. Two consecutive spec ships in papia-studio left the skill drifted:

1. **Spec 038 (closed 2026-05-13, ADR-0013).** Replaced `ALUPEC_FUNC_I_TO_E` (an autofix `i → e` for "and") with `ALUPEC_FUNC_AND_CONSISTENCY` (default-on, no autofix) + `ALUPEC_FUNC_AND_SPEC` (opt-in via `papia.config.json` `alupec.strictSpec: true`). The original rule was wrong on three axes — spec-wrong, direction-wrong, and semantically harmful via copula homonymy (`e` / `é` is the 3rd-person copula "is").
2. **Spec 042 FR-009 (closed 2026-05-18, `@papia/text-cli@0.2.0`).** Consolidated `ALUPEC_FUNC_AND_CONSISTENCY` from N diagnostics per document to **one** at the first non-dominant occurrence, with the count summary encoded in the message (`"Mixed 'and' forms (i: 4, y: 2, ku: 1). …"`) and subsequent positions in optional `data.related_positions` (byte offsets).

The skill prose still cites the deleted `FUNC_I_TO_E` rule across five files and asserts `e` as the ALUPEC conjunction. The eval baselines in `skola/skills/kriolu-proofread-workspace/iteration-1/` have memorialized at least four wrong `i → e` substitutions as gold, and `benchmark.json` cites these wrong fixes as a `+40.7pp` improvement over baseline — making the false claim that the with-skill configuration outperforms the baseline partly because of the (now-deleted) wrong substitution rule firing.

### Smoking-gun evidence (from `iteration-1/eval-1-tech-tutorial-mixed-errors/with_skill/outputs/review-report.md:18-21`)

| Line | Source             | "Fix" applied      | Rule cited    | ADR-0013 verdict                                                                             |
| ---- | ------------------ | ------------------ | ------------- | -------------------------------------------------------------------------------------------- |
| 18   | `JDBC i manera`    | `JDBC e manera`    | `FUNC_I_TO_E` | Wrong — `e` introduces copula homonymy                                                       |
| 19   | `le i skrebe`      | `le e skrebe`      | `FUNC_I_TO_E` | **Exact ADR-0013 anti-example** — flips meaning from "read and write" to "read **is** write" |
| 20   | `aplikason i bazi` | `aplikason e bazi` | `FUNC_I_TO_E` | Wrong — NP coordination should use `ku` or leave as `i`, never `e`                           |
| 21   | `Java i kualker`   | `Java e kualker`   | `FUNC_I_TO_E` | Wrong — same as line 20                                                                      |

Without-skill outputs from the same eval **preserved** `JDBC i manera` and `Java i kualker` correctly (lines 62, 66) — i.e., base Claude without the skill prose got the AND case right, and the skill made it worse.

### Compounding linguistic drift (discovered during this brainstorming session)

While auditing the surface, three further claims in `references/common-errors.md` lack support in papia-studio's canonical sources:

- Line 50: claims `i` is a Kriolu pronoun meaning "he/she/it". Contradicted by the canonical wordlist (`packages/text-core/src/alupec/alupec-wordlist.json`) which enumerates 13 pronoun entries — none of them `i`. Also contradicted by ADR-0013, whose linter skip list names only "sentence-initial English `I`" and "sentence-initial Kriolu `É`".
- Line 50: claims `-i` is an object clitic. Not supported by the wordlist; the documented clitic in `docs/research/kriolu-alupec-orthography-dialects.md:219` is `n-el` / `nel` ("I + him/her"), not `-i`.
- Lines 55–59: a "disambiguation table" that propped up the pronoun reading with a constructed example (`el ta bai i N sta kai`) — semantically odd ("he goes and I am falling") and not a real ambiguity case (`i` between two clauses is unambiguously the conjunction).

These drifts are part of the same defect cluster — they encode the wrong pronoun reading that supported the (deleted) `i → e` fix. They are folded into this PR.

## Outcome

After this spec ships:

- The skill no longer instructs Claude to substitute `i → e` for "and" — neither directly nor through inherited claims about `i` being a pronoun.
- `references/alupec-rules.md` gains a single canonical "AND Rule" section that documents the 4-form landscape, the new consolidated diagnostic shape, and the hybrid stance (linter enforces consistency; skill teaches spec-aligned forms).
- Other skill files cite the canonical section instead of duplicating the policy.
- The `iteration-1/` directory and its false `+40.7pp` benchmark claim are deleted — git history preserves the record; a future `iteration-2/` would regenerate against the corrected skill.
- The skill is structurally easier to keep in sync with papia-studio: each derivative claim now carries a version-stamp reference.

## Decision

Approach B (selected from a 3-option set): **surgical edits across the five affected files + one new canonical AND-rule reference section + delete `iteration-1/` entirely**.

- Approach A (pure surgical edits, no new section) was rejected: removing the wrong substitution rule without adding a positive policy leaves the AI without guidance on what to do instead, making re-drift likely.
- Approach C (broader staleness audit of `common-errors.md`, `EXAMPLES.md`, and the rules table beyond the AND-rule cluster) was rejected as scope creep on a hotfix. Cluster-adjacent drift discovered during this brainstorm (false `i`-pronoun / `-i`-clitic claims) is folded in because it's part of the same defect; broader audit of unrelated drift is captured under "Out of scope".

### Stance for the new canonical section

Hybrid — explain both linter rules, default to opinionated for skill behavior:

- Document `ALUPEC_FUNC_AND_CONSISTENCY` (default-on consistency-first rule) and `ALUPEC_FUNC_AND_SPEC` (opt-in spec-strict rule) so Claude understands what config produces what diagnostic.
- The skill's default recommendation when reviewing a document with an AND_CONSISTENCY diagnostic: pick one of `ku`/`y`/`i` and apply throughout; lean spec-aligned (`ku` for NP, `y`/`i` for clausal) if the author asks; **never `e`**.

This mirrors `packages/llm-core/src/prompts/alupec-rules.ts:10` (the papia-studio LLM prompt). Both surfaces ship the same fixed policy text so the AI proofreader and the in-editor LLM translator agree.

### Verification approach

Self-review + native-speaker review (user, cited as the decider on ADR-0013). No eval re-run in this PR. Justification:

- The spec changes are prose; correctness is determined by alignment with ADR-0013 + the wordlist, both of which are canonical and inspectable.
- Re-running the evals against the rewritten skill would introduce LLM nondeterminism and add ~15 min of token-spend per iteration with limited additional confidence beyond a careful linguistic read.
- Future `iteration-2/` eval regen is captured as a follow-up.

## Scope

**Modified files (skola.dev/skola-claude-plugins/skola/skills/kriolu-proofread/):**

1. `SKILL.md` — one cell change in the rule-routing table at line 17.
2. `WORKFLOW.md` — one line change in the disambiguation note at line 124.
3. `EXAMPLES.md` — three worked-example rewrites at lines 50, 80, 135.
4. `references/alupec-rules.md` — delete the `FUNC_I_TO_E` row + caution paragraph at lines 86–89; insert a new "5. AND Rule (Consistency-First)" section (the canonical source-of-truth — full content below); renumber the existing "5. RR Rule" section to "6".
5. `references/common-errors.md` — rewrites at line 21 (high-level table), the entire `#### i / e` subsection (lines 46–59), line 144 (function-words list), and line 194 (numbered list item).

**Deleted directory:** `skola/skills/kriolu-proofread-workspace/iteration-1/` (24 files including `benchmark.json`, per-eval `grading.json` rubrics, `timing.json` files, and the `with_skill/` + `without_skill/` outputs).

**Untouched:** `references/learned-corrections.md` (clean — no AND-rule references), `references/alupec-rules.md` sections outside the AND-rule area, all of `EXAMPLES.md` outside the three affected examples, `TROUBLESHOOTING.md`.

## Per-file edit map

### `SKILL.md`

- **Line 17 (rule-routing table cell):** "function words (pra/n'/k'/d'/`i→e`)" → "function words (pra/n'/k'/d'/, and-conjunction consistency)". Rule list: replace `FUNC_I_TO_E` with `ALUPEC_FUNC_AND_CONSISTENCY`.

### `WORKFLOW.md`

- **Line 124 (Step-4 disambiguation note):** Replace

  > `FUNC_I_TO_E` — "i" left in place because it might be a pronoun, not the conjunction.

  With

  > `ALUPEC_FUNC_AND_CONSISTENCY` — emits one diagnostic per document at the first non-dominant occurrence; the message carries the count summary `Mixed 'and' forms (i: N, y: M, ku: K)`. **Never substitute `e` — that's the copula "is".** See `references/alupec-rules.md` § AND rule.

### `EXAMPLES.md`

- **Line 50** (example diagnostic bullet): Replace the `[FUNC_I_TO_E]` example with one demonstrating the new `[ALUPEC_FUNC_AND_CONSISTENCY]` diagnostic shape (count summary in message + `data.related_positions`).
- **Line 80** (narrative): Strike `i→e` from the "Papia applied:" list. The narrative should reflect that papia no longer rewrites `i` and that the AND_CONSISTENCY diagnostic is a leave-as-is / discuss-with-author case.
- **Line 135** (per-file fix summary): Remove the `FUNC_I_TO_E (x1)` entry.

### `references/alupec-rules.md`

- **Lines 86–89:** Delete the `FUNC_I_TO_E` table row + the "Caution with `i`" paragraph below it.
- **New section inserted before the existing "5. RR Rule":** the canonical "5. AND Rule (Consistency-First)" section — content in the next subsection.
- The existing "5. RR Rule" section renumbers to "6. RR Rule".

### `references/common-errors.md`

- **Line 21** (high-level table row for `e / i`): Replace

  > `e / i` | `e` | Function word | "and" — ALUPEC uses "e" **only when "i" is the conjunction; pronoun/clitic `i` is valid Kriolu.**

  With

  > `i / y / ku` | (no autofix) | Function word | "and" — papia ≥0.2.0 emits one document-level `ALUPEC_FUNC_AND_CONSISTENCY` diagnostic when forms are mixed. Pick one consistently. **Never `e`** (that's the copula "is"). See `references/alupec-rules.md` § AND rule.

- **Lines 46–59 (`#### i / e` subsection):**
  - Line 48–51 table: drop the "Kriolu pronoun ('he/she/it')" + "`-i` clitic" claims from the `i` column. Replace the row with: Kriolu `i` = conjunction "and" (clausal, common); not a pronoun. Portuguese `e` = "and" (conjunction); Kriolu `e` / `é` = 3rd-person copula "is".
  - Line 55–59 disambiguation table:
    - Cut line 57's row (`pai i mae → "Fix to e"`) — deleted rule.
    - Cut line 58's row (`N ta ve-i` clitic) — not supported by canonical wordlist.
    - Cut line 59's row (`el ta bai i N sta kai` ambiguous) — not actually ambiguous; semantically odd constructed example.
  - The remaining content: a short note that `i` between nouns or clauses is the conjunction; consult `references/alupec-rules.md` § AND rule for the policy.

- **Line 144** (function-words correct list): Drop `'e' (and)`. Add `'ku' (and / with), 'y' / 'i' (and, clausal)`. Resulting list: `'ku' (and / with)`, `'y' / 'i' (and, clausal)`, `'di' (of)`, `'pa' (for)`.

- **Line 194** (numbered list item under structural calques): Replace

  > "i" as conjunction (and) → should be "e"

  With

  > "i" / "y" / "ku" for "and" — pick one consistently; never `e` (the copula). See `references/alupec-rules.md` § AND rule.

## New canonical AND-rule section content

Inserted as a new section in `references/alupec-rules.md`, before the renumbered "6. RR Rule". The section is the single source of truth in the skill for the AND-conjunction policy; other files point at it.

````markdown
### 5. AND Rule (Consistency-First)

> _This section mirrors [ADR-0013](https://github.com/deznode/papia-studio/blob/main/docs/adr/0013-alupec-and-conjunction-design.md) (papia-studio) and FR-009 of spec 042. Sync convention: refresh on `@papia/text-cli` minor bumps._

**The 4-form landscape for Kriolu "and":**

| Form | When it's right                                                             | Notes                                                                                                                                                 |
| ---- | --------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------- |
| `ku` | Coordinating noun phrases (`pai ku mai`, `Pandas ku NumPy`, `Java ku JDBC`) | APiCS Survey 31 (Brava); spec-recommended for NP                                                                                                      |
| `y`  | Spec-correct clausal coordination                                           | Decreto-Lei 8/2009; "for further study" letter                                                                                                        |
| `i`  | Common clausal coordination; widely accepted for NP in casual register      | Real-world dominant form                                                                                                                              |
| `e`  | **NEVER correct for "and"**                                                 | `e` / `é` is the 3rd-person copula ("is"). Substituting `i → e` flips meaning: `lé i skrebi` ("read and write") → `lé e skrebi` ("read **is** write") |

**Why this matters:** Earlier versions of papia and this skill autofixed `i → e` for "and". That was wrong on three independent axes — spec-wrong (the spec form is `y`, not `e`), direction-wrong (Portuguese uses `e`, so the fix produced _more_ Portuguese-influenced text), and semantically harmful (it flipped meaning via copula homonymy). The rule and its autofix were deleted in `@papia/text-cli@0.2.0` (spec 038).

**Diagnostic shape (papia ≥0.2.0):**

`ALUPEC_FUNC_AND_CONSISTENCY` is a **document-level** rule. When a document mixes `i`/`y`/`ku` for "and" (≥2 variants, minority variant ≥2 occurrences), papia emits **one diagnostic** at the first non-dominant occurrence:

```json
{
  "ruleId": "ALUPEC_FUNC_AND_CONSISTENCY",
  "severity": "warning",
  "message": "Mixed 'and' forms (i: 4, y: 2, ku: 1). Pick one and apply consistently throughout the document.",
  "line": 12,
  "column": 8,
  "data": {
    "related_positions": [
      { "start": 184, "end": 185 },
      { "start": 302, "end": 303 }
    ]
  }
}
```

**Read the message, not the count.** A single AND*CONSISTENCY diagnostic in `kriolu-report.md` represents \_N* underlying occurrences — `N` is encoded in the message (`i: 4, y: 2, ku: 1` = 7 occurrences total). Don't conclude "1 inconsistency" from a single bullet point.

**Two rules, one config knob:**

- **`ALUPEC_FUNC_AND_CONSISTENCY`** — default ON, `warning`, no autofix. Enforces self-consistency only; picks no winner.
- **`ALUPEC_FUNC_AND_SPEC`** — default OFF, opt-in via `papia.config.json` `alupec.strictSpec: true`, `info`, no autofix. Nudges toward `ku` for NP coordination and hard-flags `e` if used as "and".

**Skill default behavior:** When you see an AND_CONSISTENCY diagnostic during review, recommend the author **pick one** of `ku`/`y`/`i` and apply throughout. If they ask which to pick, lean toward the spec policy: `ku` for noun coordination, `y` or `i` for clauses, **never `e`**. If the document is mostly consistent with one form and mixed only by typo, recommend the dominant form.

**Disambiguation cases (do NOT flag — leave as-is):**

- Sentence-initial English `I` (in code samples, English headings).
- Sentence-initial Kriolu `É` (the copula with diacritic — different word).
- `i` / `e` / `y` inside code fences, inline code, frontmatter, JSX expressions — the linter already skips these.

**Wrong fixes to NEVER apply (anti-examples, verbatim from the deprecated rule):**

| Original           | Wrong fix          | Why it's wrong                                           |
| ------------------ | ------------------ | -------------------------------------------------------- |
| `lé i skrebi`      | `lé e skrebi`      | Flips meaning to "read **is** write" via copula homonymy |
| `aplikason i bazi` | `aplikason e bazi` | NP coordination — use `ku` or leave as `i`; never `e`    |
| `Java i kualker`   | `Java e kualker`   | NP coordination — use `ku` or leave as `i`; never `e`    |
| `JDBC i manera`    | `JDBC e manera`    | Same — `e` introduces copula homonymy                    |
````

## Iteration-1 eval baseline deletion

`git rm -r skola/skills/kriolu-proofread-workspace/iteration-1/` removes 24 files:

- 3 paired eval directories (`eval-1-tech-tutorial-mixed-errors/`, `eval-2-fix-mode-portuguese-interference/`, `eval-3-barlavento-dialect-detection/`), each containing `eval_metadata.json` + `with_skill/{grading.json, timing.json, outputs/*}` + `without_skill/{grading.json, timing.json, outputs/*}`.
- Root `benchmark.json` summarizing pass-rates and the `+40.7pp` improvement claim.

Justification — three layers of encoded bug:

1. **`with_skill/outputs/*` files** encode wrong `i → e` substitutions as the skill's "correct" outputs (4 examples in eval-1 alone).
2. **Per-eval `grading.json` files** encode the deleted rule as a pass criterion. E.g., `eval-1/with_skill/grading.json` has the assertion `{"text": "Flags at least 3 instances of standalone 'i' that should be 'e'", "passed": true, "evidence": "Lines 18-21: 4 instances flagged ..."}` — the test rubric _requires_ the deleted rule to fire for the eval to pass.
3. **`benchmark.json`** rolls up the false pass-rate to a `+40.7pp` headline claim, with analysis explicitly citing `"Baseline completely misses the i→e function word rule (0/4 instances caught in eval 1)"` as a primary win.

Partial deletion (keeping `without_skill/` baselines) is rejected: the `grading.json` rubrics that judge them are wrong, so the without-skill comparison is also unsound. Cleaner to drop the entire iteration and regen from scratch.

Git history preserves the pre-deletion record. A future `iteration-2/` regen against the corrected skill is tracked as a follow-up (out of scope for PR1).

## PR housekeeping

**Branch:** `fix/kriolu-proofread-and-rule-drift` in `skola.dev/skola-claude-plugins`.

**Commit structure (two commits, single PR):**

1. `fix(kriolu-proofread): align skill prose with ADR-0013 + spec 042 FR-009`
   - All 5 file edits (SKILL.md, WORKFLOW.md, EXAMPLES.md, references/alupec-rules.md, references/common-errors.md).
   - Includes the new canonical AND-rule section.
2. `chore(kriolu-proofread-workspace): drop iteration-1 — encodes deleted rule as gold`
   - `git rm -r` on the directory.
   - Commit body quotes the false `benchmark.json` claim verbatim.

Two commits keep the rewrite reviewable independently from the deletion. A reviewer can `git checkout <commit-1>` and read prose changes without `git rm` noise in the diff.

**PR title:** `fix(kriolu-proofread): align skill prose with ADR-0013 + spec 042`

**PR body shape:**

- One-paragraph summary: production AI was substituting `i → e` for "and" per a deleted linter rule; rewrite aligns skill with ADR-0013's 4-form policy + spec 042's consolidated diagnostic shape.
- Evidence link: cite `iteration-1/eval-1-tech-tutorial-mixed-errors/with_skill/outputs/review-report.md:18-21` as the smoking gun (4 wrong fixes recorded as gold).
- Cross-refs: papia-studio ADR-0013, spec 042 FR-009.
- Test plan: native-speaker review (author) + cross-check against `papia-studio/docs/adr/0013-alupec-and-conjunction-design.md` line-by-line.
- Companion PR: `pipeline-app` consumer bump to `@papia/text-cli@^0.2.0` (separate PR, separate session).
- Note that `iteration-1/` deletion is intentional and explain the false-benchmark reason.

## Out of scope (deferred)

Captured here so future readers know what was _not_ in PR1:

1. **`pipeline-app` consumer bump to `@papia/text-cli@^0.2.0`.** Mechanical version bump, extend `PapiaDiagnostic` type mirror with optional `data` field, smoke-test against a mixed-`i`/`y` fixture. Separate PR (PR2) in skola.dev. ~45 min.
2. **`iteration-2/` eval regen.** Re-run the 3 evals (or a new set) against the corrected skill so the benchmark stops citing the deleted rule as a win. Adds Claude nondeterminism + ~15 min per eval. Separate session.
3. **Wordlist audit — missing subject pronouns.** The canonical `alupec-wordlist.json` enumerates 13 pronouns but is missing the everyday subject pronouns `n'` (1sg, e.g., `n' sta bai`) and `el` (3sg, e.g., `el ta djuga`). Only the emphatic form `a-mi` is listed for 1sg. Separate audit; touches papia-studio wordlist + LLM prompt + glossary.
4. **`common-errors.md` broader audit.** Drift outside the `#### i / e` subsection may exist (the `mas` row already version-stamps "as of v0.2.0", suggesting other rows have stale version notes). Scoped out per "no scope creep" decision; revisit in a follow-up session.
5. **ADR-0013 skip-list verification.** Confirm the stated skip cases ("sentence-initial English `I`", "sentence-initial Kriolu `É`") match what `packages/text-core/src/alupec/rules/function-words.ts` actually implements. Low risk; verify when next touching that file.

## References

- ADR-0013 — ALUPEC and-conjunction consistency-first design: [`docs/adr/0013-alupec-and-conjunction-design.md`](../../adr/0013-alupec-and-conjunction-design.md)
- Spec 038 — ALUPEC and-rule: [`arkhe/specs/038-alupec-and-rule/`](../../../arkhe/specs/038-alupec-and-rule/)
- Spec 042 — TMA autofix safety (FR-009 consolidation): [`arkhe/specs/042-papia-tma-autofix-safety/spec.md:182-191`](../../../arkhe/specs/042-papia-tma-autofix-safety/spec.md)
- Canonical wordlist: [`packages/text-core/src/alupec/alupec-wordlist.json`](../../../packages/text-core/src/alupec/alupec-wordlist.json)
- LLM prompt that mirrors the policy: `packages/llm-core/src/prompts/alupec-rules.ts:10`
- Skill files (cross-repo): `skola.dev/skola-claude-plugins/skola/skills/kriolu-proofread/` (this PR1)
- Pipeline-app consumer (PR2 target): `skola.dev/skola-claude-plugins/pipeline-app/lib/cli-jobs/{papia.ts,papia-report.ts}`
- Memory: `alupec_and_conjunction_design`, `042_defuse_first_linter_safety`
