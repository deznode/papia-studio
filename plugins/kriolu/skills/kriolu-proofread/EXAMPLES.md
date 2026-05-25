# Kriolu Proofread Examples

Before/after walk-throughs of the two-layer flow. Report shape matches `pipeline-app/lib/cli-jobs/papia-report.ts::formatKriolueReport` exactly.

---

## Example 1: Topic-mode review (no fix)

**Topic:** `topics/python-decorators/` with `content.json#language: kea` and one draft `drafts/lessons/v1-m1-01-decorators-kea.mdx`.

### Input — `drafts/lessons/v1-m1-01-decorators-kea.mdx`

```
JDBC i manera ki es ta trabadja ku bazi di dadus.
Mas tardi bu ta aprende. Não é difisil.
Chefo é importante.
N sta ta bai pa kaza, ti ta xinti kontente.
```

### Steps observed

1. Resolve papia → `papia --version` returns `0.2.0`, use PATH binary.
2. `content.json#language === "kea"`, glob finds one draft.
3. `papia lint --reporter json --editor=skrebe,vscode,finder drafts/lessons/v1-m1-01-decorators-kea.mdx` returns 4 diagnostics.
4. Review mode — no fix steps.
5. LLM rule-space pass flags line 4 for TMA mixing (Sotavento `sta ta` + Barlavento `ti ta`).
6. Emit `kriolu-report.md` at topic root.

### Output — `kriolu-report.md`

```markdown
# Kriolu Proofread Report

**Generated:** 2026-05-14T14:32:11.000Z
**Papia version:** 0.2.0
**Errors:** 1
**Warnings:** 3
**Files linted:** 1

> 💡 **Tip:** VSCode and Finder links work without setup. Skrebe links require opening the topic root (containing `drafts/`) in Skrebe at http://localhost:3001 first; both root-level and nested drafts resolve via path-aware FS-mode resolution.

## drafts/lessons/v1-m1-01-decorators-kea.mdx

### Errors (1)

- **[DIGRAPH_TX]** "ch" before vowel → "tx" in ALUPEC — `3:1` — [VSCode](vscode://file/Users/.../drafts/lessons/v1-m1-01-decorators-kea.mdx:3:1) | [Finder](file:///Users/.../drafts/lessons/v1-m1-01-decorators-kea.mdx) | [Skrebe](http://localhost:3001/editor/v1-article-kea?file=drafts%2Flessons/v1-m1-01-decorators-kea.mdx)

### Warnings (2)

- **[CALQUE_MAS]** "mas" as conjunction → "ma" — `2:1` — [VSCode](…) | [Finder](…) | [Skrebe](…)
- **[CALQUE_NAO]** Use preverbal "ka" for negation — `2:14` — [VSCode](…) | [Finder](…) | [Skrebe](…)

## LLM contextual review

### Warnings

- **[TMA_DIALECT_MIX]** Sotavento `sta ta` mixed with Barlavento `ti ta` progressive markers in same sentence. — `4:5`
```

**Confession:** `DONE_WITH_CONCERNS` — 1 error + 3 warnings (2 papia + 1 LLM). The text uses `i` for "and" consistently (one form), so papia ≥0.2.0 emits no `ALUPEC_FUNC_AND_CONSISTENCY` diagnostic — and never rewrites `i`→`e`.

---

## Example 2: Topic-mode `--fix`

Same input as Example 1. The skill runs the full 7-step flow.

### Step 2 — papia fix (in-place)

After `papia fix drafts/lessons/v1-m1-01-decorators-kea.mdx --write`, the file becomes:

```
JDBC i manera ki es ta trabadja ku bazi di dadus.
Mas tardi bu ta aprende. Ka é difisil.
Txefo é importante.
N sta ta bai pa kaza, ti ta xinti kontente.
```

Papia applied: `Não→Ka`, `Chefo→Txefo`. It left `i` in place — papia ≥0.2.0 no longer rewrites `i`/`y`/`ku` for "and" (the old `i→e` autofix was deleted in spec 038 / 0.2.0; `e` is the copula "is"). See [references/alupec-rules.md](references/alupec-rules.md) § AND rule. It also left `Mas` in place because `mas` is context-ambiguous (conjunction "but" vs. comparative "more") — see Example 3 for the disambiguation logic.

### Step 3 — papia lint #2 (residual)

Re-lint returns 1 residual warning:

```
[CALQUE_MAS] "mas" as conjunction → "ma" — 2:1
```

That's the appeals docket for step 4.

### Step 4 — LLM disambiguation

Reading the context: "Mas tardi bu ta aprende" — `mas` introduces a new temporal clause ("but later you'll learn"), no following adjective. High-confidence conjunction. Apply Edit: `Mas → Ma`.

### Step 5 — verify

Re-lint after the Edit returns 0 diagnostics. Totals went from 1 → 0 — no regression.

### Step 6 — LLM rule-space pass

Flags line 4 TMA mix (unchanged from Example 1 — papia doesn't touch this).

### Output — `kriolu-report.md`

```markdown
# Kriolu Proofread Report

**Generated:** 2026-05-14T14:35:02.000Z
**Papia version:** 0.2.0
**Errors:** 0
**Warnings:** 1
**Files linted:** 1

> 💡 **Tip:** VSCode and Finder links work without setup. Skrebe links require opening the topic root (containing `drafts/`) in Skrebe at http://localhost:3001 first; both root-level and nested drafts resolve via path-aware FS-mode resolution.

## LLM contextual review

### Warnings

- **[TMA_DIALECT_MIX]** Sotavento `sta ta` mixed with Barlavento `ti ta` progressive markers in same sentence. — `4:5`
```

(No per-file section — papia has 0 diagnostics after step 4.)

### Output — `kriolu-fix-summary.md`

```markdown
# Kriolu Fix Summary

**Generated:** 2026-05-14T14:35:02.000Z

## Papia auto-fixes (step 2)

- `drafts/lessons/v1-m1-01-decorators-kea.mdx` — 2 fixes: `CALQUE_NAO` (x1), `DIGRAPH_TX` (x1)

## LLM disambiguation edits (step 4)

- `drafts/lessons/v1-m1-01-decorators-kea.mdx` line 2 — applied `CALQUE_MAS`: `Mas` introduces a temporal clause, no following adjective → conjunction → `Ma`.

## Skipped (need human review)

(none)
```

**Confession:** `DONE_WITH_CONCERNS` — 1 LLM warning remains (intentional, TMA mix is contextual).

---

## Example 3: Disambiguation pass kicks in

Some papia warnings can't be auto-fixed because context-disambiguation is required. The LLM handles them in step 4.

### Input

```
N kre bai, mas N ka podi.
É mas grandi ki kaza nha avo.
```

### Step 1 — papia lint #1

```
2 warnings:
- [CALQUE_MAS] "mas" as conjunction → "ma" — 1:11
- [CALQUE_MAS] "mas" as conjunction → "ma" — 2:3
```

### Step 2 — papia fix

Papia 0.2.0 leaves both `mas` in place: the fix is context-dependent and not safe to auto-apply. (Papia's auto-fix list excludes ambiguous calques in this version.)

### Step 3 — papia lint #2

Same 2 warnings remain — these are the appeals docket.

### Step 4 — LLM disambiguation

Reading line context:

- Line 1: "N kre bai, mas N ka podi" — `mas` between clauses → conjunction → high-confidence fix. Use Edit to change `mas` → `ma`.
- Line 2: "É mas grandi" — `mas` followed by adjective → comparative ("more") → valid Kriolu. Leave alone.

### Step 5 — verify

Re-lint: 1 warning (the line-2 `mas` papia still flags because it can't disambiguate). Total decreased from 2 → 1. No regression.

### Output — `kriolu-report.md`

```markdown
# Kriolu Proofread Report

**Generated:** 2026-05-14T14:40:00.000Z
**Papia version:** 0.2.0
**Errors:** 0
**Warnings:** 1
**Files linted:** 1

> 💡 **Tip:** …

## drafts/comparativos-kea.md

### Warnings (1)

- **[CALQUE_MAS]** "mas" as conjunction → "ma" — `2:3` — [VSCode](…) | [Finder](…) | [Skrebe](…)
```

### Output — `kriolu-fix-summary.md`

```markdown
# Kriolu Fix Summary

**Generated:** 2026-05-14T14:40:00.000Z

## Papia auto-fixes (step 2)

(none — papia left both `mas` in place pending disambiguation)

## LLM disambiguation edits (step 4)

- `drafts/comparativos-kea.md` line 1 — applied `CALQUE_MAS`: "mas" appears between clauses → conjunction → ma.

## Skipped (need human review)

- `drafts/comparativos-kea.md` line 2 — `CALQUE_MAS`: "mas" followed by adjective "grandi" → comparative ("more"), not conjunction. Valid Kriolu — papia's lint is a false positive in this context.
```

**Confession:** `DONE_WITH_CONCERNS` — line 2 warning kept; the report explains why it wasn't fixed.

---

## Example 4: Rollback (step 5 fires)

Hypothetical: LLM disambiguation introduces a regression (e.g., the Edit accidentally touched a wider span, breaking another rule). Step 5 re-lint shows totals went up. The skill must roll back.

### Step 5 — verify

```
papia lint #3 totals: errors=0, warnings=3
papia lint #2 totals (pre-Edit): errors=0, warnings=2
```

3 > 2 → regression. Roll back step-4 Edits (re-read post-papia-fix file from step 2 buffer, or git checkout if available). Re-lint to confirm rollback restored the step-2 state.

### Output — `kriolu-report.md` reflects the rolled-back (step 2) state

```markdown
# Kriolu Proofread Report

**Generated:** 2026-05-14T14:50:00.000Z
**Papia version:** 0.2.0
**Errors:** 0
**Warnings:** 2
**Files linted:** 1

…

## drafts/…

### Warnings (2)

- **[CALQUE_MAS]** … — `1:11` — …
- **[CALQUE_MAS]** … — `2:3` — …
```

### `kriolu-fix-summary.md`

```markdown
## Rollbacks (step 5)

- `drafts/…` — LLM Edits increased lint totals from 2 → 3. Rolled back to post-papia-fix state.
```

**Confession:** `NEEDS_CONTEXT` — LLM disambiguation produced a regression; surfacing for human review.

---

## Example 5: Standalone (no topic context)

User asks: "proofread this file: ~/notes/blog-draft.md"

- No upward walk finds `content.json` → single-file mode.
- Resolve papia → fall back to `npx -y @papia/text-cli@^0.2.0` (user hasn't installed globally).
- Lint just the one file. No glob.
- Output written next to the target: `~/notes/blog-draft.md.kriolu-report.md`.
- Confession is for the user only — no pipeline state to write.

---

## Example 6: Non-kea topic

User runs the skill in a topic whose `content.json` says `language: pt`.

- The skill exits cleanly with: `Topic language is pt; kriolu-proofread only operates on kea content.`
- No papia spawn, no report written.

---

## Example 7: Empty drafts directory

`content.json#language: kea` but `drafts/` is empty (or contains only `*-proofread-report.md` artifacts).

### Output — `kriolu-report.md`

```markdown
# Kriolu Proofread Report

**Generated:** 2026-05-14T15:00:00.000Z
**Papia version:** 0.2.0
**Errors:** 0
**Warnings:** 0
**Files linted:** 0

> 💡 **Tip:** …

No kea drafts found to lint.
```

**Confession:** `DONE` — nothing to check.

---

## Example 8: Clean run

`content.json#language: kea`, all drafts pass papia lint cleanly, LLM finds nothing in its territory.

### Output — `kriolu-report.md`

```markdown
# Kriolu Proofread Report

**Generated:** 2026-05-14T15:10:00.000Z
**Papia version:** 0.2.0
**Errors:** 0
**Warnings:** 0
**Files linted:** 3

> 💡 **Tip:** …

✅ No ALUPEC violations found in 3 file(s).
```

**Confession:** `DONE`.
