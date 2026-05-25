# Kriolu Audit Examples

End-to-end examples of the ledger schema, the audit report, and proposed diffs.

## Example 1 — Minimal ledger to first audit

### Sample `.kriolu/ledger.jsonl` (5 rows)

```jsonl
{"ts":"2026-05-10T09:12:03Z","run_id":"r-aa01","topic":"intro-python","file":"drafts/v1-cheatsheet-kea.md","tool":"papia","rule_id":"ALUPEC_DIGRAPH_TX","line":12,"verdict":"auto_fixed","original":"chuva","corrected":"txuva","reason":null,"papia_version":"0.2.0"}
{"ts":"2026-05-10T09:12:04Z","run_id":"r-aa01","topic":"intro-python","file":"drafts/v1-cheatsheet-kea.md","tool":"llm","rule_id":"STYLE_CANONICAL","line":18,"verdict":"llm_fixed","original":"funsun","corrected":"funsan","reason":"common-errors:canonical-form-candidate","papia_version":"0.2.0"}
{"ts":"2026-05-12T14:01:55Z","run_id":"r-aa02","topic":"data-types","file":"drafts/v1-strings-kea.md","tool":"llm","rule_id":"STYLE_CANONICAL","line":7,"verdict":"llm_fixed","original":"funsun","corrected":"funsan","reason":"common-errors:canonical-form-candidate","papia_version":"0.2.0"}
{"ts":"2026-05-14T16:30:22Z","run_id":"r-aa03","topic":"control-flow","file":"drafts/v1-loops-kea.md","tool":"llm","rule_id":"STYLE_CANONICAL","line":33,"verdict":"llm_fixed","original":"funsun","corrected":"funsan","reason":"common-errors:canonical-form-candidate","papia_version":"0.2.0"}
{"ts":"2026-05-14T16:30:30Z","run_id":"r-aa03","topic":"control-flow","file":"drafts/v1-loops-kea.md","tool":"llm","rule_id":"CALQUE_MAS","line":40,"verdict":"skipped","original":"mas","corrected":null,"reason":"preserved-loanword:english-code-block","papia_version":"0.2.0"}
```

### Invocation

```bash
cd /Users/jcosta/Projects/skola.dev/skola-research
/kriolu-audit
```

### Generated `kriolu-audit-report.md`

```markdown
# Kriolu Audit Report

**Generated:** 2026-05-16T15:00:00Z
**Ledger:** .kriolu/ledger.jsonl
**Rows analyzed:** 5 (range: 2026-05-10T09:12:03Z → 2026-05-14T16:30:30Z)
**Topics covered:** intro-python, data-types, control-flow
**Promotion thresholds:** ≥3 occurrences across ≥2 topics

## Mature rules

- **ALUPEC_DIGRAPH_TX** — 1 auto-fix across 1 topic. Below threshold for "mature"; track for next audit.

## Hotspots

(none yet — single skipped row below threshold)

## Canonical-form candidates

| Original | Corrected | Occurrences | Topics | Promoted?   |
| -------- | --------- | ----------- | ------ | ----------- |
| funsun   | funsan    | 3           | 3      | ✅ diff-001 |

## Preserved foreign terms

(none yet — single occurrence below threshold)

## Proposed diffs

See `proposed-diffs/INDEX.md` (1 diff proposed).

## Status

DONE
```

### Generated `proposed-diffs/learned-corrections-001.diff`

```diff
# Evidence:
#   - run-id r-aa01 topic intro-python (drafts/v1-cheatsheet-kea.md:18)
#   - run-id r-aa02 topic data-types (drafts/v1-strings-kea.md:7)
#   - run-id r-aa03 topic control-flow (drafts/v1-loops-kea.md:33)
# 3 llm_fixed verdicts, 0 contradictions
# Promotion threshold: ≥3 occurrences across ≥2 topics — MET
--- a/references/learned-corrections.md
+++ b/references/learned-corrections.md
@@ -16,7 +16,8 @@
 | Canonical | Reject | First seen | Evidence (ledger run-ids) | Notes |
 |-----------|--------|-----------|---------------------------|-------|
-| _none yet_ |  |  |  | First entry will come from a kriolu-audit run. |
+| `funsan` | `funsun` | 2026-05-10 | `r-aa01,r-aa02,r-aa03` | 3 llm_fixed verdicts across 3 topics |
+| _none yet_ |  |  |  | First entry will come from a kriolu-audit run. |
```

### Human review

```bash
# Inspect
cat proposed-diffs/learned-corrections-001.diff

# Apply
cd <skola-claude-plugins-root>
git apply <skola-research-root>/proposed-diffs/learned-corrections-001.diff
git diff skills/kriolu-proofread/references/learned-corrections.md
git add skills/kriolu-proofread/references/learned-corrections.md
git commit -m "feat(kriolu): promote funsan as canonical form (3 topics, 3 occurrences)"
```

The next `/kriolu-proofread` run on a file containing `funsun` will now hit the canonical-form match in step-4 LLM disambiguation, apply the fix, and log `verdict: llm_fixed` with `reason: learned-correction:funsan`. The loop has closed.

---

## Example 2 — Hotspot that doesn't yet warrant a diff

### Sample ledger excerpt

```jsonl
{"ts":"2026-05-10T...","run_id":"r-bb01","topic":"intro-python","file":"...","tool":"llm","rule_id":"CALQUE_MAS","line":40,"verdict":"skipped","original":"mas","corrected":null,"reason":"ambiguous-no-clear-clause-boundary","papia_version":"0.1.3"}
{"ts":"2026-05-11T...","run_id":"r-bb02","topic":"intro-python","file":"...","tool":"llm","rule_id":"CALQUE_MAS","line":12,"verdict":"skipped","original":"mas","corrected":null,"reason":"ambiguous-no-clear-clause-boundary","papia_version":"0.1.3"}
{"ts":"2026-05-12T...","run_id":"r-bb03","topic":"intro-python","file":"...","tool":"llm","rule_id":"CALQUE_MAS","line":8,"verdict":"skipped","original":"mas","corrected":null,"reason":"ambiguous-no-clear-clause-boundary","papia_version":"0.1.3"}
```

### Resulting report hotspot section

```markdown
## Hotspots

- **CALQUE_MAS** — 3 skipped, 0 auto/llm-fixed. All in topic `intro-python`. Sample reasons: "ambiguous-no-clear-clause-boundary" (×3). **Action:** below cross-topic threshold; revisit after more topics ingest. If you have a specific carveout to propose, edit `learned-corrections.md` § Disambiguation overrides manually.
```

No diff is proposed because the pattern hasn't crossed ≥2 topics. The report still surfaces it so the human knows the LLM is hesitating in a localized way.

---

## Example 3 — Schema drift (forward-compat)

If the hook is upgraded to emit a new verdict like `verdict: deferred` that this version of the audit script doesn't know:

### Aggregator behavior

`aggregate_ledger.py` logs to stderr:

```
[WARN] Row 87: unknown verdict 'deferred' — skipping (known: auto_fixed, llm_fixed, skipped, suggestion)
```

### Report consequence

```markdown
## Status

DONE_WITH_CONCERNS

### Schema drift

- 12 rows skipped due to unknown verdict `deferred`. Update kriolu-audit to a version that
  knows this verdict, or downgrade the hook that produced it.
```

The audit completes on the rows it understands and is honest about what it dropped.

---

## Example 4 — Multi-language portability check

The ledger schema is provider-agnostic. A hypothetical Portuguese linter emitting the same row shape:

```jsonl
{
  "ts": "2026-05-16T...",
  "run_id": "pt-aa01",
  "topic": "intro-python",
  "file": "drafts/v1-cheatsheet-pt.md",
  "tool": "portu",
  "rule_id": "ACENTO_AGUDO",
  "line": 4,
  "verdict": "auto_fixed",
  "original": "matematica",
  "corrected": "matemática",
  "reason": null,
  "papia_version": null
}
```

`aggregate_ledger.py` treats `tool: "portu"` and `papia_version: null` as valid — only `verdict` and `rule_id` are schema-checked. This is the explicit abstraction path mentioned in the plan: the audit skill works for any text linter that writes the canonical row shape.

The bidirectional `(tool, verdict)` reservation in [ADR-0013](../../docs/adr/0013-kriolu-ledger-tool-verdict-pair-reservation.md) explicitly preserves this portability: any tool name other than the reserved set (`human` / `papia` / `llm`) may emit the four pre-`human_override` verdicts (`auto_fixed` / `llm_fixed` / `skipped` / `suggestion`). Only `human_override` is locked to `tool: "human"`.

---

## Example 5 — Contradicted promotion → REMOVE diff (spec 040)

The bidirectional half of the loop. A pair previously promoted to `learned-corrections.md` as canonical gets reverted by humans across multiple topics; `kriolu-audit` emits a REMOVE diff that asks the human to retire the promotion.

### Setup

Suppose an earlier audit cycle promoted `mas → ma` as a canonical form (the Portuguese-derived conjunction "but" replacing the Kriolu equivalent). Three topics have since received `kriolu-proofread --fix` followed by human reverts back to `mas` — a comparative-vs-conjunction disambiguation the linter was over-eager about (see `kriolu-proofread/references/common-errors.md` § "mas as comparative vs conjunction").

### Sample `.kriolu/ledger.jsonl` excerpt (6 rows)

```jsonl
{"ts":"2026-05-20T10:00:00Z","run_id":"r-cc01","topic":"intro-python","file":"drafts/v1-cheatsheet-kea.md","tool":"papia","rule_id":"CALQUE_MAS","line":40,"verdict":"auto_fixed","original":"mas","corrected":"ma","reason":null,"papia_version":"0.2.0"}
{"ts":"2026-05-20T11:15:00Z","run_id":"r-cc02","topic":"intro-python","file":"drafts/v1-cheatsheet-kea.md","tool":"human","rule_id":"CALQUE_MAS","line":40,"verdict":"human_override","original":"ma","corrected":"mas","reason":"contradicts:r-cc01","papia_version":null}
{"ts":"2026-05-20T14:00:00Z","run_id":"r-cc03","topic":"data-types","file":"drafts/v1-strings-kea.md","tool":"papia","rule_id":"CALQUE_MAS","line":12,"verdict":"auto_fixed","original":"mas","corrected":"ma","reason":null,"papia_version":"0.2.0"}
{"ts":"2026-05-20T15:20:00Z","run_id":"r-cc04","topic":"data-types","file":"drafts/v1-strings-kea.md","tool":"human","rule_id":"CALQUE_MAS","line":12,"verdict":"human_override","original":"ma","corrected":"mas","reason":"contradicts:r-cc03","papia_version":null}
{"ts":"2026-05-21T09:30:00Z","run_id":"r-cc05","topic":"control-flow","file":"drafts/v1-loops-kea.md","tool":"papia","rule_id":"CALQUE_MAS","line":8,"verdict":"auto_fixed","original":"mas","corrected":"ma","reason":null,"papia_version":"0.2.0"}
{"ts":"2026-05-21T10:45:00Z","run_id":"r-cc06","topic":"control-flow","file":"drafts/v1-loops-kea.md","tool":"human","rule_id":"CALQUE_MAS","line":8,"verdict":"human_override","original":"ma","corrected":"mas","reason":"contradicts:r-cc05","papia_version":null}
```

Three `human_override` rows across three topics for the same `(ma, mas)` pair (the human is reverting `ma` back to `mas` — `original` is what proofread left after `--fix`, `corrected` is the reverted value).

### Generated audit report — `## Contradicted promotions`

```markdown
## Contradicted promotions

| Canonical                 | Override evidence                                                                    | Topics                                 | Action                                  |
| ------------------------- | ------------------------------------------------------------------------------------ | -------------------------------------- | --------------------------------------- |
| `mas` → `ma` (CALQUE_MAS) | 3 `human_override` rows reverting to `mas`; contradicts `r-cc01`, `r-cc03`, `r-cc05` | intro-python, data-types, control-flow | REMOVE (`learned-corrections-002.diff`) |
```

### Generated `proposed-diffs/learned-corrections-002.diff`

```diff
# Action: REMOVE
# Pair: mas→ma
# Evidence:
#   - run-id r-cc02 topic intro-python (drafts/v1-cheatsheet-kea.md:40) — reverted r-cc01
#   - run-id r-cc04 topic data-types (drafts/v1-strings-kea.md:12) — reverted r-cc03
#   - run-id r-cc06 topic control-flow (drafts/v1-loops-kea.md:8) — reverted r-cc05
# 3 human_override verdicts across 3 topics — demotion threshold MET
# Override evidence is unambiguous (all rows revert to identical `mas`); no alternative `corrected` value dominates → REMOVE rather than REVISE
--- a/references/learned-corrections.md
+++ b/references/learned-corrections.md
@@ -16,7 +16,6 @@
 | Canonical | Reject | First seen | Evidence (ledger run-ids) | Notes |
 |-----------|--------|-----------|---------------------------|-------|
-| `ma` | `mas` | 2026-05-15 | `r-aa10,r-aa11,r-aa12` | 3 llm_fixed verdicts across 3 topics |
 | `funsan` | `funsun` | 2026-05-10 | `r-aa01,r-aa02,r-aa03` | 3 llm_fixed verdicts across 3 topics |
```

### Lockout behavior on the next audit

If the human leaves the REMOVE diff pending and re-runs `/kriolu-audit`, the skill walks `proposed-diffs/` at start, parses the `# Action: REMOVE` + `# Pair: mas→ma` headers, and adds `("mas", "ma")` to `locked_pairs`. Even if `r-cc01` / `r-cc03` / `r-cc05` (and any new `auto_fixed` rows for the same pair) still cross the promotion threshold, `detect_canonical_candidates` filters the pair out — no PROMOTE diff for `mas → ma` is emitted while the REMOVE is in flight.

Sibling pairs under the same `rule_id` are unaffected. If `CALQUE_MAS` also has a `(mais, mas)` PROMOTE candidate building up evidence in parallel (a different comparative-context fix), that pair continues to promote — only `(mas, ma)` is locked.

### Human review

```bash
# Inspect
cat proposed-diffs/learned-corrections-002.diff

# Apply (retire the promotion)
cd <skola-claude-plugins-root>
git apply <skola-research-root>/proposed-diffs/learned-corrections-002.diff
git diff skills/kriolu-proofread/references/learned-corrections.md
git add skills/kriolu-proofread/references/learned-corrections.md
git commit -m "fix(kriolu): retire mas→ma canonical (3 cross-topic human reverts)"

# Or reject (delete the diff; lockout lifts immediately, the pair becomes PROMOTE-eligible again on next audit)
rm <skola-research-root>/proposed-diffs/learned-corrections-002.diff
```

After the REMOVE diff is applied, the next `/kriolu-proofread --fix` run on a file containing `mas` will NOT auto-fix it to `ma` (the canonical entry is gone); the LLM disambiguation pass (step 4) will route through `common-errors.md` § "mas as comparative vs conjunction" instead. The loop has closed bidirectionally.
