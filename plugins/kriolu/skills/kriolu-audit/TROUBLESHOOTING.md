# Kriolu Audit Troubleshooting

## Empty or missing ledger

**Symptom:** Status `NEEDS_CONTEXT`, message `No .kriolu/ledger.jsonl found`.

**Cause:** The PostToolUse hook has not run yet for this repo, or the ledger is in a non-default location.

**Fix:**

1. Verify the hook is registered: open `.claude-plugin/plugin.json` or `hooks/hooks.json` and confirm there is a `PostToolUse` entry pointing at `append_ledger.py`.
2. Run `/kriolu-proofread` on at least one Kriolu file. Then check `<repo>/.kriolu/ledger.jsonl` exists and is non-empty.
3. If the ledger lives elsewhere, pass `--ledger <path>` to the audit skill.

## Corrupted JSONL row

**Symptom:** Status `BLOCKED` from `aggregate_ledger.py` with `json.JSONDecodeError` at line N.

**Cause:** A hook invocation was killed mid-write, leaving a partial row. JSONL is recoverable line-by-line — only the bad line needs to be removed.

**Fix:**

```bash
# Inspect the bad line
sed -n 'Np' .kriolu/ledger.jsonl

# Remove just the bad line (after confirming it's truncated)
sed -i.bak 'Nd' .kriolu/ledger.jsonl

# Re-run /kriolu-audit
```

The `.bak` file preserves the original if the surgery was wrong.

## Schema drift (unknown verdict / rule_id)

**Symptom:** Status `DONE_WITH_CONCERNS`. Stderr shows `Row N: unknown verdict 'X'`.

**Cause:** The hook was upgraded to emit a new verdict (or a new rule_id format) before the audit skill caught up.

**Fix:**

- Skipping unknown rows is the intended forward-compat behavior — the audit completes on known rows.
- To actually use the new rows, update this skill's `scripts/aggregate_ledger.py` (specifically `KNOWN_VERDICTS`) and re-run.
- File an issue or note in `learned-corrections.md` § Disambiguation overrides describing what the new verdict means so future audits handle it consistently.

## Conflicting candidates

**Symptom:** Report has a `## Conflicts requiring review` section. Same `original` token has different `corrected` values across topics.

**Cause:** Author disagreement, dialect difference, or one of the corrections was wrong.

**Fix:**

1. Read the cited evidence rows (each conflict lists `run_id` + `file:line`).
2. Pick the canonical form by editing `learned-corrections.md` manually — do not let the audit skill auto-propose either side until the conflict is resolved.
3. The next audit will see the resolved canonical and stop flagging.

## Diff applies but `learned-corrections.md` regresses

**Symptom:** Applied a diff, but `kriolu-proofread` now over-corrects.

**Cause:** A pattern crossed the threshold by accident — e.g., an author's idiolect from one project leaked across topics.

**Fix:**

1. Revert the diff: `git revert <commit>` or `git checkout HEAD~1 -- skills/kriolu-proofread/references/learned-corrections.md`.
2. Raise the threshold for the next audit: `/kriolu-audit --min-occurrences 5 --min-topics 3`.
3. If the offending entry should never reach the file, add it to a future `learned-corrections.md` § Disambiguation overrides row as an explicit "do not promote" carveout.

## Hook produces zero rows even though proofread ran

**Symptom:** `/kriolu-proofread` completes, generates `kriolu-report.md`, but `.kriolu/ledger.jsonl` has no new rows.

**Causes & fixes:**

- **Hook not registered** — check `plugin.json` / `hooks/hooks.json` and reinstall the plugin.
- **Hook script missing execute permission** — `chmod +x hooks/scripts/append_ledger.py`.
- **Report path didn't match the hook's `if` filter** — the hook fires only on writes to files ending in `kriolu-report.md` or `kriolu-fix-summary.md`. If the proofread skill wrote under a different name (e.g., misconfigured `--out`), the hook skipped silently. Inspect `~/.claude/logs/` or run with `CLAUDE_HOOK_DEBUG=1` to see hook decisions.

## `propose_diffs.py` rejects all candidates as "already promoted"

**Symptom:** `proposed-diffs/INDEX.md` says `No promotable patterns this round.` but the report shows candidates that crossed thresholds.

**Cause:** The script parses `learned-corrections.md` to dedupe; if the file has already-promoted entries that match, the script correctly skips them. This is expected.

**Verification:**

```bash
grep -F "funsan" /path/to/skills/kriolu-proofread/references/learned-corrections.md
```

If the term is present, the skip is correct. Otherwise, run the script with `--no-dedupe` (testing only — bypasses the safety net) to debug.

## Ledger grows unbounded

**Symptom:** `.kriolu/ledger.jsonl` is tens of MB and audits slow down.

**Cause:** This is normal over time. The ledger is append-only, by design.

**Fix:** The hook auto-rotates `ledger.jsonl` into `ledger-YYYY-MM-DD.jsonl` once it crosses 5MB; `aggregate_ledger.py` reads all `ledger*.jsonl` files in the same directory, so rotated history stays queryable. If you'd rather force-archive sooner, manually rename — the next hook fire will create a fresh `ledger.jsonl`:

```bash
mv .kriolu/ledger.jsonl .kriolu/ledger-$(date +%Y-%m-%d)-archived.jsonl
```

Use `--since` filters on subsequent audits to narrow the window.
