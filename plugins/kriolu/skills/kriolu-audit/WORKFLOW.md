# Kriolu Audit Workflow

Step-by-step procedure for the three-phase audit (aggregate → analyze → propose). Read after SKILL.md.

## 1. Locate the ledger

Look for `.kriolu/ledger.jsonl` by walking upward from the invocation cwd, stopping at the first match or at the git repo root (whichever comes first). Common locations:

- Inside a skola-research topic: `<repo>/.kriolu/ledger.jsonl` (skola-research root, not topic-local)
- Inside a different content repo: same pattern — `.kriolu/` is repo-rooted, not topic-rooted, so cross-topic patterns aggregate naturally

If the user passed `--ledger <path>`, use that and skip the walk.

If no ledger is found:

```
Status: NEEDS_CONTEXT
Reason: No .kriolu/ledger.jsonl found in this repo (walked from <cwd> up to <repo-root>).

To populate the ledger, run /kriolu-proofread on at least one topic. The PostToolUse hook
will append a row per finding to .kriolu/ledger.jsonl. Re-run /kriolu-audit when the ledger
has data.

If you maintain the ledger in a non-default location, pass --ledger <path>.
```

## 2. Phase 1 — Aggregate

Resolve the audit script:

```bash
AGGREGATE_SCRIPT="${CLAUDE_PLUGIN_ROOT}/skills/kriolu-audit/scripts/aggregate_ledger.py"
```

Run it with the ledger path and optional `--since` filter:

```bash
python3 "$AGGREGATE_SCRIPT" --ledger .kriolu/ledger.jsonl --since 2026-01-01
```

The script writes a JSON aggregate to stdout. Capture it to a temp file or to `.kriolu/aggregate.json`:

```bash
python3 "$AGGREGATE_SCRIPT" --ledger .kriolu/ledger.jsonl > .kriolu/aggregate.json
```

The aggregate has this shape (full schema in `scripts/aggregate_ledger.py` docstring):

```json
{
  "ledger_path": ".kriolu/ledger.jsonl",
  "since": null,
  "total_rows": 213,
  "row_range": {"first_ts": "2026-04-01T08:12Z", "last_ts": "2026-05-16T14:32Z"},
  "topics": ["intro-python", "data-types", ...],
  "rules": {
    "ALUPEC_DIGRAPH_TX": {
      "total": 47,
      "by_verdict": {"auto_fixed": 47, "llm_fixed": 0, "skipped": 0, "suggestion": 0},
      "topics": ["intro-python", "intro-python", "data-types"],
      "topic_count": 2,
      "token_pairs": {"chuva→txuva": 12, "chumba→txumba": 4, ...},
      "run_ids": ["9f3a2b...", "ab12cd...", ...]
    },
    ...
  }
}
```

If the script fails with `SchemaDrift: row N has unknown verdict X`, halt with status `BLOCKED` and surface the offending row number — newer ledger rows from a future version of the hook need a compatible aggregator.

## 3. Phase 2 — Analyze

Read `.kriolu/aggregate.json` and classify each rule into one of four buckets:

### 3.1 Mature rules

A rule is **mature** when `auto_fixed >> (skipped + llm_fixed)` and `skipped == 0` and the rule appears in ≥3 topics. These are working as designed. List them in the report under `## Mature rules` with a one-line summary each:

```markdown
- **ALUPEC_DIGRAPH_TX** — 47 auto-fixes across 3 topics, 0 manual intervention. Stable.
```

No action needed.

### 3.2 Hotspots

A rule is a **hotspot** when `skipped >= 3` and `skipped > auto_fixed`. The LLM disambiguation pass is hesitating here. Worth investigating whether a context override would help.

In the report under `## Hotspots`, for each hotspot list:

- Rule id and total counts by verdict
- Sample reasons from `skipped` rows (the hook captures the reason field; surface up to 3 distinct ones)
- Suggestion for what kind of override might help

Pass these to phase 3 only if a clear pattern emerges (same reason ≥M times across ≥M topics).

### 3.3 Canonical-form candidates

For each rule with `llm_fixed > 0`, look at `token_pairs`. A pair `(original → corrected)` is a **canonical-form candidate** when:

- It appears ≥`--min-occurrences` times (default 3)
- It appears across ≥`--min-topics` topics (default 2)
- There is no contradicting pair (same `original` mapped to a different `corrected`)

These are the strongest promotion signals — they go to `proposed-diffs/learned-corrections-NNN.diff` § Canonical forms.

### 3.4 Foreign-term candidates

For `skipped` rows whose reason hints at preservation (regex: `preserve|loanword|english|portuguese|technical term|proper noun` on the reason string, case-insensitive), the `original` token is a **foreign-term candidate** when:

- It appears ≥`--min-occurrences` times
- Across ≥`--min-topics` topics
- With consistent reasoning

Promote to `proposed-diffs/learned-corrections-NNN.diff` § Preserved foreign terms.

## 4. Phase 3 — Propose

Resolve the propose script:

```bash
PROPOSE_SCRIPT="${CLAUDE_PLUGIN_ROOT}/skills/kriolu-audit/scripts/propose_diffs.py"
```

Run with the aggregate and the path to the kriolu-proofread references directory:

```bash
python3 "$PROPOSE_SCRIPT" \
  --aggregate .kriolu/aggregate.json \
  --references "${CLAUDE_PLUGIN_ROOT}/skills/kriolu-proofread/references" \
  --out proposed-diffs/ \
  --min-occurrences 3 --min-topics 2
```

The script:

1. Reads the current contents of `learned-corrections.md` and `common-errors.md` to avoid proposing duplicates of existing entries
2. For each candidate that crossed thresholds and isn't already covered, generates a unified-diff with an evidence header
3. Numbers diffs sequentially (`learned-corrections-001.diff`, `learned-corrections-002.diff`, ...)
4. Writes a `proposed-diffs/INDEX.md` summarizing all proposed changes for human review

If no candidates cross thresholds: write `proposed-diffs/INDEX.md` with the line `No promotable patterns this round.` and exit `DONE`.

## 5. Emit `kriolu-audit-report.md`

Write the report to the cwd (or topic root if invoked inside one). Structure:

```markdown
# Kriolu Audit Report

**Generated:** <ISO-8601>
**Ledger:** <path>
**Rows analyzed:** <count> (range: <first-ts> → <last-ts>)
**Topics covered:** <topic-list>
**Promotion thresholds:** ≥<N> occurrences across ≥<M> topics

## Mature rules

(see §3.1 above)

## Hotspots

(see §3.2 above)

## Canonical-form candidates

| Original | Corrected | Occurrences | Topics | Promoted?   |
| -------- | --------- | ----------- | ------ | ----------- |
| funsun   | funsan    | 12          | 3      | ✅ diff-001 |
| ...      | ...       | ...         | ...    | ...         |

## Preserved foreign terms

(table same shape as above)

## Contradicted promotions

Pairs whose `human_override` evidence (humans reverting or rewriting what
proofread wrote) crosses the demotion threshold. Each row maps to a REVISE
or REMOVE diff in `proposed-diffs/`, identified by its `# Action:` and
`# Pair:` headers (spec 040 § FR-007).

| Canonical | Override evidence                                  | Topics                     | Action                        |
| --------- | -------------------------------------------------- | -------------------------- | ----------------------------- |
| `funsan`  | 3 human_overrides (run-h1, run-h2, run-h3)         | intro-python, data-types   | ❌ REMOVE diff-002            |
| `tudo`    | 4 human_overrides (run-h4, run-h5, run-h6, run-h7) | intro-python, control-flow | ✏️ REVISE diff-003 (→ `tudu`) |

Pair-scoped lockout (FR-008): a PROMOTE candidate whose `(original, corrected)`
matches the `# Pair:` of any pending REVISE/REMOVE diff in `proposed-diffs/`
is suppressed. The lockout clears when the diff file is deleted (or applied).

## Proposed diffs

See `proposed-diffs/INDEX.md` for the full set.

## Status

<DONE | DONE_WITH_CONCERNS | NEEDS_CONTEXT | BLOCKED>
```

## 6. Edge cases

- **Schema drift** — aggregator rejects unknown verdicts; report calls them out by row number and skips them.
- **Conflicting candidates** — same `original` mapped to multiple `corrected` values in different topics: do not propose; surface as a `## Conflicts requiring review` section in the report so the human can pick the canonical form.
- **Already-promoted entries** — `propose_diffs.py` parses the current `learned-corrections.md` table and skips entries already present. The report still lists them under "already-promoted" for traceability.
- **Empty ledger after `--since`** — status `NEEDS_CONTEXT` with the message explaining the filter zeroed the result; suggest a wider window.
- **Hook misfire / corrupt JSONL row** — `aggregate_ledger.py` logs the bad row number to stderr and continues with the remaining rows; report calls out the count of dropped rows.

## 7. Verification

Before completing, the skill SHOULD self-check:

1. `proposed-diffs/INDEX.md` exists and lists each diff with its evidence row count
2. Each `.diff` file contains the `# Evidence:` header (the propose script enforces this; this is just a belt-and-braces check)
3. `kriolu-audit-report.md` row counts match the aggregate's `total_rows`

If any check fails, downgrade status from `DONE` to `DONE_WITH_CONCERNS` and call out what's inconsistent.
