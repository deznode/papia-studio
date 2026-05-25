# Kriolu Proofread Troubleshooting

Edge cases for the two-layer flow. Most rule-level edge cases now live inside papia. The skill is only responsible for the LLM rule-space (TMA, dialect, naturalness) and for plumbing papia.

---

## Binary resolution issues

### Papia not on PATH and `npx` fetch fails

Symptom: `papia: command not found` and `npx -y @papia/text-cli@^0.2.0` errors out.

Cause: User is offline, or npm cache is empty and the registry isn't reachable.

Action: Surface the missing-binary exit message verbatim (see WORKFLOW.md §1). Status = `BLOCKED`. Do **not** fall back to pure-prompt reasoning over `references/alupec-rules.md` — that silently drifts from Gate 7 and was the failure mode this rewrite eliminated.

### Old papia on PATH (`< 0.2.0`)

Symptom: `papia --version` returns `0.1.x` or earlier.

Cause: User installed papia before v0.2.0 added TMA autofix safety, capitalization preservation, and the `ALUPEC_NEGATION_NAU_CROSSOVER` rule. Running `papia fix` against an `0.1.x` binary risks the regression classes documented in the 2026-05 intro-Python field retrospective (e.g., `sta na X` → `ta X` collapsing the locative preposition).

Action: Emit the one-line stderr warning and use `npx -y @papia/text-cli@^0.2.0` for the session:

```
papia 0.1.x on PATH lacks fix-mode safety; using npx @papia/text-cli@^0.2.0 instead. Upgrade with: npm install -g @papia/text-cli@latest
```

Confession should include `NEEDS_CONTEXT` so the user knows to upgrade.

### Papia spawn returns exit code 2

Cause: Runtime error (file not found, malformed config, etc.). Stderr will have detail.

Action: Stop the spawn loop, emit the partial report with whatever was already gathered, status = `NEEDS_CONTEXT` with the stderr tail in the confession.

### Papia stdout isn't valid JSON

Cause: Likely a binary version mismatch — the reporter schema is stable from 0.1.1, so this should only happen with `< 0.1.1`. Recommend upgrading directly to `>= 0.2.0` for fix-mode safety.

Action: Same as exit code 2 — surface the parse error in the confession, status = `NEEDS_CONTEXT`.

---

## Rule territory confusion

### "Should I flag this calque?"

No. `mas`, `não`, `porque`, `pra`, `n'`, etc. are all in papia's territory. If papia didn't flag them, do not flag them. If you think papia should have flagged something:

- Put it under `## LLM contextual review > ### Suggestions (papia rule-gap)` in the report.
- Phrase it explicitly: `Line N: possible <ruleId> miss — papia did not flag; may be a papia rule gap.`
- Never elevate to Warning. Never use papia-namespaced rule IDs (`CALQUE_*`, `DIGRAPH_*`, `FUNC_*`, `ALUPEC_CHAR_*`) for LLM findings.

### "But I noticed the author wrote `çefe` and papia missed it"

Papia (since v0.1.1) catches forbidden chars including `ç`. If it didn't flag, double-check the binary version. If genuinely missed, log it as a `papia rule-gap` Suggestion.

---

## LLM rule-space edge cases

These are findings the skill itself owns (papia doesn't touch them).

### "mas" as comparative (papia residual warning)

Kriolu has both `mas` ("more", comparative) and `ma` ("but", conjunction) as valid words. The calque source is **Portuguese** `mas` (= "but"), which Portuguese-speakers reach for when writing Kriolu where the correct word is `ma`. **Portuguese `mais` (= "more") and Kriolu `mas` (= "more") are not the same word** — Kriolu `mas` stays.

Papia (as of v0.2.0) has no POS tagging and flags every `mas` as `CALQUE_MAS`. The LLM disambiguation pass (step 4) decides:

| Context                                                             | Example                      | Reading                               | Action in step 4                                    |
| ------------------------------------------------------------------- | ---------------------------- | ------------------------------------- | --------------------------------------------------- |
| `mas` between clauses (often after a comma, or starting a contrast) | "N kre bai, mas N ka podi"   | Conjunction "but" — Portuguese calque | Apply Edit: `mas → ma`                              |
| `mas` followed by adjective or adverb                               | "É mas grandi" (it's bigger) | Comparative "more" — valid Kriolu     | Leave alone. Note in sidecar "Skipped" with reason. |
| Ambiguous (no clear adjective and clauses unclear)                  | —                            | —                                     | Leave alone, flag in sidecar                        |

How to distinguish: if `mas` is followed by an adjective or adverb, it's comparative (valid Kriolu — leave it). If between clauses (separated by comma or with subject re-stated and a contrastive meaning), it's a conjunction (Portuguese calque — fix it).

Planned upstream fix: a future papia release will encode this comparative-vs-conjunction rule directly. When it ships, `CALQUE_MAS` will narrow to only the conjunction case and the skill's appeals docket here will shrink to near-zero. Track via the `references/common-errors.md` "Cross-language false friends" section, which is the canonical disambiguation reference for the LLM.

### "and" forms (`i` / `y` / `ku`) — `ALUPEC_FUNC_AND_CONSISTENCY`

`i` is the conjunction "and" — it is **not** a Kriolu pronoun (the canonical wordlist enumerates 13 pronouns; none is `i`). papia ≥0.2.0 does **not** autofix "and"; it emits **one** document-level `ALUPEC_FUNC_AND_CONSISTENCY` warning when a document mixes `i`/`y`/`ku`.

| Context                                   | Example                          | Action in step 4                                                                                                |
| ----------------------------------------- | -------------------------------- | --------------------------------------------------------------------------------------------------------------- |
| Document mixes `i` / `y` / `ku` for "and" | "pai i mae … Pandas ku NumPy"    | No mechanical fix. Recommend the author **pick one** form (lean `ku` for NP coordination, `y`/`i` for clauses). |
| Single consistent form                    | "Java i JDBC … aplikason i bazi" | No diagnostic — leave as-is.                                                                                    |

**Never apply `i → e`.** `e` / `é` is the copula "is"; substituting it flips meaning (`lé i skrebi` "read and write" → `lé e skrebi` "read _is_ write"). See [references/alupec-rules.md](references/alupec-rules.md) § AND rule.

### TMA marker mixing (LLM-owned)

| Scenario                                                             | Severity                      |
| -------------------------------------------------------------------- | ----------------------------- |
| Mix of `sta ta` / `ti ta` within the same sentence                   | `TMA_DIALECT_MIX` Warning     |
| Different markers across paragraphs (deliberate code-switching)      | `TMA_INCONSISTENT` Suggestion |
| Consistent throughout, but not the dialect requested via `--dialect` | `DIALECT_CROSSOVER` Warning   |

Do not auto-fix. The author may be code-switching intentionally.

### First-person pronoun variation

| Dialect    | Written form |
| ---------- | ------------ |
| Sotavento  | N            |
| Barlavento | M            |

Both are correct. Never flag one as needing correction toward the other unless `--dialect` is explicitly set and the form is from the wrong dialect.

### Brava-specific forms

Brava has micro-dialect features that differ from mainland Sotavento. Treat Brava-specific forms as valid Sotavento unless told otherwise. Don't flag them.

---

## Overcorrection guards (still apply in step 4)

### Portuguese-ifying valid Kriolu

These are all valid Kriolu — never Edit them in step 4 even if a diagnostic appears near them:

| Word     | Not a misspelling of |
| -------- | -------------------- |
| `txeu`   | `cheu`               |
| `djanta` | `janta`              |
| `pamodi` | `porque`             |
| `kasa`   | `casa`               |

Papia should not be flagging these, but if it does, treat it as a rule-gap report, not an Edit target.

### Paraphrasing instead of minimal Edits

In step 4, when the LLM applies a disambiguation Edit, change **only the span the diagnostic targets**. Never rewrite or restructure the sentence.

Bad Edit:

- Input: `N ta bai pra kaza ku nha irmã`
- Bad: `N ta bai pa kaza ku nha irman` (changed `pra` AND `ã` — but only one is being addressed)
- Good: `N ta bai pa kaza ku nha irmã` (only the diagnostic span)

If two diagnostics on the same line need fixing, run two Edits — don't batch them mentally.

---

## Pipeline-mode edge cases

### Topic language is not `kea`

Exit cleanly: `Topic language is <lang>; kriolu-proofread only operates on kea content.` Don't write a report.

### `content.json` says `kea` but text reads like Portuguese

Sometimes upstream tagging is wrong. If papia's lint produces an extremely high error density (e.g., >20 errors in a short file), and the LLM rule-space pass shows zero recognizable Kriolu TMA markers, surface status `NEEDS_CONTEXT`:

```
content.json#language is kea but drafts/<file> reads as Portuguese/English. Verify topic language metadata.
```

### Mixed-language documents

Some Skola content has Kriolu prose with English code blocks, YAML frontmatter, HTML, URLs. Papia advertises itself as a Markdown linter, so the expectation is that it skips code blocks and frontmatter. The skill should not pre-filter content before passing files to papia. If you observe lint hits on lines that are clearly inside code fences or frontmatter, file an upstream papia bug rather than working around it in the skill.

### `*-proofread-report.md` re-lint loop

Old runs may have left `*-proofread-report.md` artifacts in `drafts/`. These contain ALUPEC violations as demonstration. Re-linting them creates feedback noise. The glob loop in WORKFLOW.md §2 skips them — mirrors the cli-job at `pipeline-app/lib/cli-jobs/papia.ts:236-255`.

---

## Reporting status

| Confession           | When to use                                                                                                       |
| -------------------- | ----------------------------------------------------------------------------------------------------------------- |
| `DONE`               | Final state has 0 errors and ≤2 warnings (papia + LLM combined)                                                   |
| `DONE_WITH_CONCERNS` | Final state has warnings but no errors; or fix mode resolved errors but left LLM findings                         |
| `NEEDS_CONTEXT`      | Step 5 rolled back; papia spawn or parse failure; old papia on PATH and fell back to npx; topic-language mismatch |
| `BLOCKED`            | Papia binary cannot be resolved at all; or errors still remain after fix mode                                     |

Always include the reason in the confession message — the user needs to know whether to re-run, install something, or fix the source.
