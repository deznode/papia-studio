---
name: kriolu-audit
description: Audit the kriolu-proofread ledger (.kriolu/ledger.jsonl) to find recurring patterns, false positives, and missed canonical forms across topics, then propose human-reviewable diffs that improve the kriolu-proofread skill's references. Use when user mentions "audit kriolu", "kriolu patterns", "improve kriolu rules", "kriolu false positives", "what does the proofreader get wrong", "kriolu inventory", "kriolu corrections summary", or after several rounds of /kriolu-proofread when patterns may have emerged.
allowed-tools: Read, Write, Edit, Grep, Glob, Bash
---

# Kriolu Audit

Read the append-only audit ledger produced by the kriolu-proofread PostToolUse hook, aggregate findings across runs and topics, and **propose** diffs against the kriolu-proofread skill's reference files. Human reviews and applies — the skill never edits the proofread skill itself.

This is the closing half of the kriolu learning loop:

```
kriolu-proofread (per-run)  →  hook  →  .kriolu/ledger.jsonl  →  /kriolu-audit  →  proposed-diffs/  →  human review  →  references/learned-corrections.md
```

## Inputs

**Required:** `<state-dir>/ledger.jsonl` — append-only JSON Lines file, one row per finding, in the resolved `.kriolu` state dir (`$KRIOLU_STATE_DIR`, else nearest `.kriolu/`, else `<git-root>/.kriolu`; see `lib/kriolu_state.py`). Populated by the PostToolUse hook at `hooks/scripts/append_ledger.py`. If the ledger doesn't exist or is empty, exit cleanly with status `NEEDS_CONTEXT` and the message "No ledger entries to audit. Run /kriolu-proofread on at least one topic first."

**Optional flags:**

- `--ledger <path>` — point at a non-default ledger location
- `--min-occurrences N` (default 3) — minimum frequency for a pattern to be proposed
- `--min-topics M` (default 2) — minimum distinct topics a pattern must span before being promoted
- `--since YYYY-MM-DD` — only audit rows from this date forward

## Outputs

In the cwd (or topic root if invoked inside a topic):

- `kriolu-audit-report.md` — aggregated frequency tables, insights, and pattern summary
- `proposed-diffs/` — one `.diff` file per proposed reference-file change
  - `learned-corrections-NNN.diff` — additions, revisions, or removals against `references/learned-corrections.md`
  - `common-errors-NNN.diff` — additions or revisions to `references/common-errors.md`

Each proposed diff cites the ledger run-ids that justify it, so the human reviewer can trace the evidence.

Every diff prepends two metadata headers above the existing `# Evidence:` block:

```diff
# Action: PROMOTE | REVISE | REMOVE
# Pair: <original>→<corrected>
# Evidence:
#   - run-id ... topic ... (file:line)
```

`# Action` records what the diff is asking the reviewer to do (`PROMOTE` adds a new canonical pair; `REVISE` rewrites an existing one; `REMOVE` deletes it). `# Pair` carries the NFC-normalized `(original, corrected)` tuple the diff acts on. These headers feed pair-scoped lockout — see "Pair-scoped lockout" below.

## Phases

The skill runs three phases, in order. Each phase has a dedicated script under `scripts/` that does the deterministic work; the skill body wraps the scripts with judgment and prose.

### Phase 1 — Aggregate

Run `scripts/aggregate_ledger.py` to produce frequency tables grouped by `(rule_id × verdict × topic)`. This is purely mechanical.

```bash
python3 ${CLAUDE_PLUGIN_ROOT}/skills/kriolu-audit/scripts/aggregate_ledger.py \
  --ledger <path> --since <date> > .kriolu/aggregate.json
```

The aggregate JSON includes per-rule counts of `auto_fixed`, `llm_fixed`, `skipped`, and `suggestion` verdicts, plus the set of topics each rule appeared in, and the unique `(original → corrected)` token pairs observed.

### Phase 2 — Analyze

Read the aggregate JSON and surface three classes of insight in the audit report:

1. **Mature rules** — `auto_fixed` count ≫ everything else, zero `skipped`. These are working as designed; no action.
2. **Hotspots** — `skipped` count high relative to `auto_fixed/llm_fixed`. The LLM disambiguation pass is uncertain here. Worth a context override entry in `learned-corrections.md`.
3. **Canonical-form candidates** — same `(original → corrected)` token pair appearing as `llm_fixed` across ≥M topics with no contradicting fixes. Strong signal for promotion to `learned-corrections.md` § Canonical forms.
4. **Foreign-term candidates** — same `original` token appearing as `skipped` with reason hinting at preservation (English/Portuguese loan) across ≥M topics. Promote to § Preserved foreign terms.
5. **Contradicted promotions** — same `(original → corrected)` pair appearing as `human_override` rows across ≥M topics (each row carries `reason: "contradicts:<original-run-id>"` pointing back at the promotion run the human reverted). Strong signal that an existing canonical-form entry should be REVISED to a different `corrected` value (if the override evidence points to a dominant alternative) or REMOVED outright (if the override evidence is unambiguous in rejecting the promotion). Surfaces in the audit report's `## Contradicted promotions` section and emits REVISE/REMOVE diffs in Phase 3.

### Phase 3 — Propose

Run `scripts/propose_diffs.py` to emit one diff per promotable pattern. Diffs use unified-diff format against the current `references/learned-corrections.md` or `references/common-errors.md`.

```bash
python3 ${CLAUDE_PLUGIN_ROOT}/skills/kriolu-audit/scripts/propose_diffs.py \
  --aggregate .kriolu/aggregate.json \
  --references ${CLAUDE_PLUGIN_ROOT}/skills/kriolu-proofread/references \
  --out proposed-diffs/
```

Each diff has a header comment block citing the evidence (run-ids, topics, files). Example header:

```diff
# Evidence:
#   - run-id 9f3a2b... topic intro-python (3 files)
#   - run-id ab12cd... topic data-types  (1 file)
#   - 4 llm_fixed verdicts, 0 contradictions
# Promotion threshold: ≥3 occurrences across ≥2 topics — MET
```

`detect_contradicted_promotions` runs alongside `detect_canonical_candidates` and emits REVISE or REMOVE diffs from class 5 (Contradicted promotions) above. REVISE updates the matching `(original, corrected)` row in `learned-corrections.md` to point at a new corrected value (when override evidence converges on one alternative); REMOVE deletes the row entirely (when override evidence simply rejects the promotion). Both carry the `# Action:` / `# Pair:` headers and an enriched `# Evidence:` block citing the contradiction `run_id`s.

## Pair-scoped lockout

At audit start — before any candidate is emitted — the skill walks every existing file under `proposed-diffs/` and parses the `# Action:` and `# Pair:` headers from each diff's preamble. Any pair currently sitting under a pending `REVISE` or `REMOVE` diff is added to a `locked_pairs` set. `detect_canonical_candidates` then filters those `(original, corrected)` pairs out of the PROMOTE candidate list, so a freshly demoted pair cannot be re-promoted on the next audit cycle while its REVISE/REMOVE is still pending human review.

The lockout is scoped to `(original, corrected)` pairs, not whole rules. The same `rule_id` (e.g., `CALQUE_MAS`) can have multiple distinct pairs in flight at once — only the demoted pair is blocked; sibling pairs continue to promote normally.

To unlock a pair, either apply the pending REVISE/REMOVE diff (the audit re-emits a fresh PROMOTE on the next cycle only if evidence still warrants it) or delete the pending diff file (which restores PROMOTE eligibility immediately). Diffs missing a `# Pair:` header are tolerated — the lockout parser logs a one-line warning per audit run and continues — so legacy diffs authored before the headers landed do not crash the audit.

See [ADR-0013](../../docs/adr/0013-kriolu-ledger-tool-verdict-pair-reservation.md) for the bidirectional `(tool, verdict)` reservation that lets `human_override` rows carry the demotion evidence safely alongside `papia` / `llm` rows.

## Confession Pattern statuses

Use the same vocabulary as `kriolu-proofread`:

- `DONE` — ledger had data, audit completed, ≥0 diffs proposed (zero is acceptable when nothing crossed thresholds).
- `DONE_WITH_CONCERNS` — audit completed but the aggregate revealed schema drift (rows from a newer ledger version this skill doesn't know yet); proposed diffs only for known schema, flagged the rest.
- `NEEDS_CONTEXT` — ledger missing / empty, or `--since` filter zeroed it out; instruct the user how to populate it.
- `BLOCKED` — ledger present but unparseable (corrupted JSONL); halt with the offending line number.

## Critical guards

- **Never write to the kriolu-proofread skill directly.** Always produce diffs for human review. This is the SOUL.md "draft for review, never act autonomously" rule made concrete.
- **Never delete or rewrite ledger rows.** The ledger is append-only and serves as the audit trail. The skill is read-only on it.
- **Threshold defaults are intentionally conservative.** Three occurrences across two topics is the minimum signal for a real cross-topic pattern (vs. one author's idiolect). Don't lower these without an explicit user request.
- **Cite evidence.** Every proposed diff must have its `# Evidence:` header. A diff without provenance is rejected at write-time by `propose_diffs.py`.

## References

- [WORKFLOW.md](WORKFLOW.md) — full step-by-step including invocation modes and edge cases
- [EXAMPLES.md](EXAMPLES.md) — sample ledger, sample audit-report.md, sample proposed diff
- [TROUBLESHOOTING.md](TROUBLESHOOTING.md) — empty ledger, schema drift, conflicting proposals
- `scripts/aggregate_ledger.py` — deterministic aggregation
- `scripts/propose_diffs.py` — diff generation with evidence headers

The producer of ledger rows is the sibling `kriolu-proofread` skill plus its PostToolUse hook at `hooks/scripts/append_ledger.py` — see the intro paragraph for the loop diagram.
