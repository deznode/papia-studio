# Kriolu Proofread Workflow

Step-by-step procedure for the two-layer model: `papia` for deterministic ALUPEC, LLM for contextual layer. Do not re-flag in papia's territory.

In fix mode the proofread phases are bookended by an override-detection pass (§2.5 pre-flight) and a snapshot refresh (§9.5 post-flight) that together emit `human_override` rows when a human reverts or modifies a token from the previous `--fix` run. See [SKILL.md § Override detection](SKILL.md#override-detection-spec-040) for the contract and [spec 040](../../docs/specs/040-kriolu-human-override-detection/spec.md) for the data path.

## 1. Resolve papia binary

Probe order (cache the result for the session):

```bash
papia --version            # PATH binary
```

- If exit 0 and version `>= 0.2.0` → use `papia` for the session.
- If exit 0 and version `< 0.2.0` → emit one-line stderr warning and fall through to npx:
  ```
  papia <found-version> on PATH lacks fix-mode safety; using npx @papia/text-cli@^0.2.0 instead. Upgrade with: npm install -g @papia/text-cli@latest
  ```
- If PATH binary missing or version probe fails → try `npx -y @papia/text-cli@^0.2.0 --version`.
- If both probes fail → exit with the missing-binary message below.

Missing-binary exit message (write to stderr or surface in your response, then stop):

```
Kriolu proofread requires the papia ALUPEC linter (>= 0.2.0), which was not
found on PATH and could not be resolved via npx.

Install one of:
  • Global:  npm install -g @papia/text-cli
  • pnpm:    pnpm add -g @papia/text-cli
  • Project: pnpm add -D @papia/text-cli  (then re-run from that project)

Version 0.2.0 or newer is required for TMA autofix safety, capitalization
preservation in `papia fix`, and editor deep-links in the report.
Docs: https://www.npmjs.com/package/@papia/text-cli

If you are offline and `npx` cannot fetch the package, install globally
first while online, then retry.
```

Status = `BLOCKED` if a topic context is active. Otherwise just exit.

## 2. Identify targets

### Topic mode

The skill is in topic mode when an upward walk from the invocation cwd finds `content.json`. Read `content.json#language` — if not `kea`, exit cleanly with `Topic language is <lang>; kriolu-proofread only operates on kea content.` and stop.

Glob `drafts/**/*.{md,mdx}` from the topic root (lessons live as `.mdx`, microlearn/cheatsheets as `.md`). Skip any path under a `.meta/` segment (`**/.meta/**`) and any path ending in `-proofread-report.md` or `.kriolu-report.md` (mirrors the cli-job's skip-list at `pipeline-app/lib/cli-jobs/papia.ts:236-255`). The `.meta/` skip is load-bearing now that the report is written to `drafts/.meta/kriolu-report.md` — without it the report would re-enter the glob as a `.md` input. Sort the resulting relative paths lexicographically.

### Single-file mode

If a file path was passed and no topic context exists, the target set is that single file. The output report lives at `<file-parent>/.meta/<file>.kriolu-report.md` (create the `.meta/` dir with `mkdir -p` if absent).

### Empty target set

If no files match (topic with zero kea drafts), write the canonical 0-files report and exit with status `DONE`:

```markdown
# Kriolu Proofread Report

**Generated:** <iso>
**Papia version:** <version>
**Errors:** 0
**Warnings:** 0
**Files linted:** 0

> 💡 **Tip:** …

No kea drafts found to lint.
```

## 2.5. Override detection (fix mode only — pre-flight)

**MUST run BEFORE step 3 (any file mutation).** Compares each target file's current state against its previous snapshot to detect human reverts of prior proofread fixes (spec 040 § FR-002). Detected overrides emit `human_override` rows directly to `.kriolu/ledger.jsonl` via `scripts/write_ledger_row.py`, bypassing the markdown-parsing PostToolUse hook.

For each target file with a topic context:

```bash
python3 ${CLAUDE_PLUGIN_ROOT}/skills/kriolu-proofread/scripts/cli.py detect-overrides \
  --topic <topic-slug> \
  --file <relpath-from-repo-root> \
  --repo-root <repo-root-abspath> \
  --detection-ts <iso-8601-now>
# Outside a git repo / Skola checkout, add --state-dir <path> or set $KRIOLU_STATE_DIR.
```

Outputs a single-line JSON summary to stdout:

```json
{
  "topic": "intro-python",
  "file": "drafts/x.md",
  "status": "detected",
  "events_classified": 2,
  "overrides_emitted": 2,
  "overrides_dedup": 0
}
```

`status` values:

- `no_snapshot` — first-ever proofread of this file; nothing to detect. Continue.
- `unchanged` — sha256 short-circuit; file unchanged since snapshot. Continue.
- `detected` — at least one override classified. Rows have been emitted; check `overrides_emitted`.
- `schema_version_mismatch` — snapshot was written by an older schema; detection skipped (will be refreshed in step 11). Continue with a `NEEDS_CONTEXT` note in the confession.
- `file_removed_since_snapshot` — the draft is gone; orphan snapshot cleaned up. Continue.

**Skip in single-file mode** (no topic context) for v1 — single-file invocations don't carry a stable topic for the snapshot path.

**Skip in review mode** entirely — override detection is tied to `--fix` runs only (spec 040 § FR-001, OQ-5 resolution).

If the command itself errors (non-zero exit + stderr trace), treat as `NEEDS_CONTEXT` and continue with fix mode — override-detection failure must NEVER block the actual proofreading work.

## 2.7. Deterministic pre-pass (fix mode only)

**MUST run AFTER §2.5 (override detection) and BEFORE §3 (papia lint #1).** The ordering is load-bearing: override detection compares the current file against the previous snapshot, so it must see the human's edits _before_ the pre-pass re-normalizes them; papia must lint the _post_-normalization text.

Optional and repo-local — skipped silently when the repo provides no hook, which is the common case (Skrebe, nosilha, cabo-verde-pos). See [SKILL.md § Deterministic pre-pass](SKILL.md#deterministic-pre-pass-optional-repo-local) for the contract.

1. **Resolve the hook.** Ask the CLI to resolve the `.kriolu` state dir (same resolver as override detection / snapshots) and report the hook:

   ```bash
   python3 ${CLAUDE_PLUGIN_ROOT}/skills/kriolu-proofread/scripts/cli.py state-dir \
     --start <repo-root-or-target-abspath>
   ```

   Prints a single-line JSON summary:

   ```json
   {
     "state_dir": "/abs/.kriolu",
     "prepass_path": "/abs/.kriolu/prepass",
     "prepass_executable": true
   }
   ```

   If `prepass_executable` is `false` → **skip this step entirely.** No note, no status change. (This is the common, portable case.)

2. **Run the hook** (`prepass_path` from step 1) once for all targets, cwd = the state dir's parent (repo root). **Pass ABSOLUTE target paths** — the hook may `cd` internally, so repo- or topic-root-relative paths can silently resolve to nothing:

   ```bash
   <prepass_path> <absolute-target-file…>
   ```

   The hook applies the project's deterministic, idempotent, in-place normalization (the layer papia does not own). Capture stdout (a summary line) and, for each target, the before/after content so §9 can report what the pre-pass changed.

3. **Handle the exit code:**
   - `0` → success (files may or may not have changed). Continue to §3; papia now lints the normalized text.
   - non-zero → the hook failed. Record `NEEDS_CONTEXT` in the confession with reason `prepass hook exited <code>`, and continue to §3 with the files as they are. **A broken pre-pass must NEVER block proofreading.**

**Skip in review mode** entirely — the hook mutates files, and review mode is read-only.

**Skip in single-file mode without a `.kriolu`/git context** — if the resolver falls through to the loose `<start>/.kriolu` fallback and no `prepass` exists there, that is just the normal "absent hook → skip" path.

## 3. Papia lint #1 (per file)

For each target file, spawn:

```bash
papia lint --reporter json --editor=skrebe,vscode,finder <rel-path>
```

- Run with `cwd` = topic root (or file's parent dir in single-file mode). The relative path is what papia uses to construct Skrebe deep-links — absolute paths suppress the Skrebe entry.
- Exit code contract: `0` = clean, `1` = violations present, `2` = runtime error. Treat `0` and `1` as parseable; anything else is failure.
- Parse stdout as JSON: `{ diagnostics: PapiaDiagnostic[], summary: { files, errors, warnings } }`.
- Accumulate per-file results.

If any spawn fails (exit 2 or JSON parse error), stop the loop and emit the partial report with whatever diagnostics were already gathered. Status = `NEEDS_CONTEXT`.

**In review mode, jump to step 7.** Steps 4–6 apply only in fix mode.

## 4. Papia fix (fix mode only)

For each file that had any diagnostic in step 3:

```bash
papia fix <rel-path> --write
```

Same exit codes apply. After this, the file on disk contains all of papia's auto-fixable corrections.

Record what changed for the sidecar:

- Diff papia-fix output vs original (you can read both before and after).
- Track per-file: number of fixes applied, list of `ruleId`s.

### Safety-net diff (defense in depth)

papia ≥ 0.2.0 ships FR-004 (capitalization preservation), FR-007 (English-gloss parenthetical allowlist), and the `proper-nouns` brand allowlist used by `CH_TO_TX_RULE`. This step is the **belt-and-suspenders** check for any pattern the linter still slips through.

For each file modified by `papia fix --write`, compare pre-fix to post-fix and **flag** (do not auto-rollback) any edit that matches:

1. **Inside a fenced code block (`…`) or inline code span (`…`)** — papia should ignore these; if a fix-mode edit lands inside one, it is a papia bug.
2. **Inside a Markdown link target or autolink** — `[text](url)` and `<url>` are content papia should not touch.
3. **Token matches a brand pattern** — capitalized + mixed-case (e.g. `ChatGPT`, `MicroPython`, `PyTorch`, `IoT`), or matches an entry from `references/learned-corrections.md` § Preserved foreign terms.
4. **Capitalization regression** — first character of a sentence, heading, list item, or string literal lost its uppercase.
5. **`sta na <noun>` collapsed to `ta <noun>`** — the FR-001/002 regression class A. Confirmed safe in 0.2.0; this is a defensive guard against future regressions.

When any of the above matches, surface the line in the sidecar under `## Safety-net warnings` with rule classification, the diff snippet, and a `**Review:**` recommendation. Do **not** revert silently — the editor sees the warning alongside what changed and can roll the file back via `git checkout` if needed. Confession should include `NEEDS_CONTEXT` so the user knows to inspect before merging.

## 5. Papia lint #2 — residual (fix mode only)

Re-run `papia lint --reporter json --editor=…` per file. The remaining diagnostics are papia's non-autofixable warnings.

These warnings exist because papia can't disambiguate the context. Common cases:

- `CALQUE_MAS` — "mas" left in place because it might be the valid comparative "more" (see `references/common-errors.md` §"mas as comparative vs conjunction").
- `ALUPEC_FUNC_AND_CONSISTENCY` — emits **one** diagnostic per document at the first non-dominant occurrence; the message carries the count summary `Mixed 'and' forms (i: N, y: M, ku: K)`. No autofix — it's a leave-as-is / recommend-to-author case. **Never substitute `e` — that's the copula "is".** See `references/alupec-rules.md` § AND rule.

These are the LLM's appeals docket for step 6.

## 6. LLM disambiguation pass (fix mode only)

For each residual papia warning from step 5:

1. Read 3 lines of context around the diagnostic line (or the full sentence if it spans).
2. Check `references/learned-corrections.md` first — entries there are human-approved canonical forms / preserved foreign terms / context overrides and take precedence over the defaults. Then fall through to `references/common-errors.md` and `TROUBLESHOOTING.md` for the standard disambiguation guidance.
3. Decide:
   - **High-confidence fix** (e.g., "mas" between clauses → conjunction → `ma`; or a `learned-corrections.md` canonical-form match) — apply with the Edit tool. Record in the sidecar as an LLM disambiguation edit. When the fix came from `learned-corrections.md`, set the sidecar reason to `learned-correction:<entry-key>` so the ledger captures the provenance.
   - **Ambiguous** — leave alone. The diagnostic stays in the final report.
4. Never paraphrase or restructure. Change only what the diagnostic targets.

After all decisions, run **papia lint #3 (verify)** per file:

```bash
papia lint --reporter json --editor=skrebe,vscode,finder <rel-path>
```

Compare totals against step 5:

- Step-3 totals are LLM Edits worked: total errors+warnings should be ≤ step-5 totals.
- If any file's step-3 total exceeds step-5 total, the LLM Edits introduced regressions. Roll back the Edits (you can re-read the post-papia-fix content and reapply, or use git checkout if available), re-run papia lint to confirm rollback, and surface status `BLOCKED` with reason `LLM disambiguation introduced regressions; rolled back`.

Otherwise use the step-3 (post-Edit) diagnostics as the final state.

## 7. LLM rule-space pass

This pass is the LLM's exclusive territory. **Do not re-flag anything in papia's rule space.**

Read the (final) file fresh. Scan for:

1. **TMA marker consistency** — does the text mix `ta`/`sta`/`sa`/`ti ta` (Sotavento) with `ti ta` (Barlavento)? Within a paragraph, mixing is almost always a warning. Across paragraphs (deliberate code-switching), more permissive — emit a Suggestion.
2. **Ka-negation positioning** — verify `ka` is preverbal. Check NPI concord (`ka...nada`, `ka...nunka`).
3. **Dialect consistency** — if `--dialect <variant>` is set, flag forms from the other dialect as Warnings. If unset, only flag mixing within the same paragraph.
4. **Naturalness / register** — Portuguese syntax calques (word order, unnecessary articles), register shifts mid-text, awkward phrasing. Emit as Suggestions only.

Output format (appended to `kriolu-report.md` after the per-file sections):

```markdown
## LLM contextual review

### Warnings

- **[<ruleId>]** <message> — `<line>:<col>`

### Suggestions

- Line N: <observation>

### Suggestions (papia rule-gap)

- Line N: <thing papia missed in its rule space; flag for upstream report>
```

Reserved LLM-side rule IDs (use these to keep the report parseable):

| ruleId              | Territory                                             |
| ------------------- | ----------------------------------------------------- |
| `TMA_DIALECT_MIX`   | Mixing TMA markers from different dialects            |
| `TMA_INCONSISTENT`  | TMA progressive markers inconsistent within paragraph |
| `KA_POSITION`       | `ka` not preverbal                                    |
| `KA_NPI_CONCORD`    | Missing `nada`/`nunka` complement                     |
| `DIALECT_CROSSOVER` | Form from other dialect, with `--dialect` flag set    |
| `STYLE_REGISTER`    | Register inconsistency mid-text (Suggestion only)     |

Never invent new rule IDs in papia's territory (`CALQUE_*`, `DIGRAPH_*`, `FUNC_*`, `ALUPEC_CHAR_*`). Those are papia-owned.

## 8. Emit `kriolu-report.md`

**Do NOT hand-assemble the papia portion of the report.** `@papia/text-cli` is the
single source of truth for the report shape via `papia lint --reporter kriolu`. Use
its stdout verbatim and only append the LLM contextual section.

Write to `<topic-root>/drafts/.meta/kriolu-report.md` (topic mode),
`<dir>/.meta/kriolu-report.md` (explicit-directory mode), or
`<file-parent>/.meta/<file>.kriolu-report.md` (single-file mode). Create the
`.meta/` dir with `mkdir -p` before writing.

**Single-file / single-target mode:**

```bash
papia lint --reporter kriolu --editor=skrebe,vscode,finder <rel-path>
```

This emits the full canonical report (header with `**Papia version:**`, per-file
`### Errors`/`### Warnings` sections with editor deep-links, and the `✅`/no-files
sentinels). Write it verbatim, then append the LLM contextual review section (below)
if non-empty.

**Topic mode (multiple files):** since `papia lint` is single-file, run
`papia lint --reporter kriolu --editor=…` per file and take only that file's
`## <relPath> …` section (drop each per-file run's header/tip/sentinel). Concatenate
the sections in glob order under one header you compute:

```markdown
# Kriolu Proofread Report

**Generated:** <new Date().toISOString()>
**Papia version:** <version from step 1>
**Errors:** <sum of papia errors across all files>
**Warnings:** <sum of papia warnings + LLM warnings>
**Files linted:** <count of files passed to papia>

> 💡 **Tip:** VSCode and Finder links work without setup. Skrebe links require opening the topic root (containing `drafts/`) in Skrebe at http://localhost:3001 first; both root-level and nested drafts resolve via path-aware FS-mode resolution.
```

The per-file section format, sort order (Errors before Warnings; `(line, column)`
within each), editor-link order (VSCode, Finder, Skrebe), and the special-case
sentinels all come from the reporter — never reconstruct them by hand. See
[SKILL.md § Report shape](SKILL.md#report-shape) for the canonical contract.

LLM contextual review section — appended last, only if non-empty.

## 9. Emit `kriolu-fix-summary.md` (fix mode only)

Sidecar in the same `.meta/` dir as the report — `<topic-root>/drafts/.meta/kriolu-fix-summary.md` (topic mode) or `<file-parent>/.meta/<file>.kriolu-fix-summary.md` (single-file mode):

```markdown
# Kriolu Fix Summary

**Generated:** <iso>

## Pre-pass normalization (§2.7)

- `<relPath>` — <one-line hook stdout summary; or the before/after diff stat> (only when a `.kriolu/prepass` hook ran and changed the file)

## Papia auto-fixes (step 2)

- `<relPath>` — <N> fix(es): `<ruleId>` (x<count>), `<ruleId>` (x<count>)

## LLM disambiguation edits (step 4)

- `<relPath>` line <N> — applied `<ruleId>`: <one-line reason>

## Rollbacks (step 5)

- `<relPath>` — <reason> (only if any)

## Safety-net warnings (step 2)

- `<relPath>` line <N> — <classification>: `<pre-fix>` → `<post-fix>` — **Review:** <one-line> (only if any; emit when defense-in-depth diff matched one of the patterns in §4)

## Skipped (need human review)

- `<relPath>` line <N> — `<ruleId>`: <reason>
```

## 9.5. Snapshot refresh (fix mode only — post-flight)

**MUST run AFTER step 9 (sidecar emission), AFTER step 2.5 (override detection has already emitted any override rows).** This refreshes the per-file snapshot so the next `--fix` invocation has a clean baseline for override detection (spec 040 § FR-001).

**Emit-before-refresh ordering is load-bearing** — refreshing before override rows are flushed would lose contradiction evidence on a mid-step crash (RFC § Detection mechanism step 5; FR-001 acceptance criterion 8).

For each file that had a non-trivial fix run (papia auto-fixes in step 4 OR LLM disambiguation edits in step 6):

1. **Construct `touched_tokens`** from observed edits:
   - For each papia auto-fix (step 4): record `{line, col, before, after, rule_id, verdict: "auto_fixed"}`. `col` MUST be the **Unicode codepoint offset** (0-indexed) of the start of the changed token — NOT byte offset.
   - For each LLM disambiguation edit (step 6): record `{line, col, before, after, rule_id, verdict: "llm_fixed"}`.
   - If the same token was touched twice (papia then LLM), record only the final state.
   - All `before`/`after` strings MUST be NFC-normalized (the CLI does this defensively too, but emit NFC from the start).

2. **Compute the `run_id`** for this run. Use the same pattern as `append_ledger.make_run_id`: `run-<sha1-of-(report_path + generated_ts)>[:12]`. Reuse the run_id already attached to this run's ledger rows.

3. **Invoke the CLI:**

```bash
python3 ${CLAUDE_PLUGIN_ROOT}/skills/kriolu-proofread/scripts/cli.py write-snapshot \
  --topic <topic-slug> \
  --file <relpath-from-repo-root> \
  --repo-root <repo-root-abspath> \
  --last-run-id <run-id-of-this-fix-run> \
  --tokens-json '[{"line":40,"col":11,"before":"mas","after":"ma","rule_id":"CALQUE_MAS","verdict":"auto_fixed"}, ...]'
```

The CLI handles atomicity (write-to-tmp + `os.replace`), NFC normalization, sha256, and the canonical snapshot path. It prints a JSON summary on success:

```json
{
  "status": "written",
  "snapshot_path": ".kriolu/snapshots/<topic>/<basename>.snapshot.json",
  "touched_token_count": 2
}
```

If snapshot-write fails (non-zero exit), surface `NEEDS_CONTEXT` in the confession but continue — a missing snapshot means the next run's override detection is a no-op (`status: "no_snapshot"`), which is recoverable.

**Skip in single-file mode** (no topic context) for v1.

**Skip in review mode** entirely.

## 10. Confession status

Report to the user via the response (and the pipeline state, if applicable):

| Status               | Condition                                                                                                                                                                                                                                                                |
| -------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `DONE`               | 0 errors in final state and ≤ 2 warnings (across papia + LLM combined)                                                                                                                                                                                                   |
| `DONE_WITH_CONCERNS` | Some warnings remain but no errors                                                                                                                                                                                                                                       |
| `NEEDS_CONTEXT`      | Step 5 rollback fired, or step 3 spawn/parse failure with partial results, or papia version `< 0.2.0` and npx fallback was used (so user should upgrade), or step 2.5 / 9.5 override-detection CLI errored (override capture lost for this file but proofread proceeded) |
| `BLOCKED`            | Papia binary cannot be resolved at all, or errors still present after fix mode                                                                                                                                                                                           |

## Reference checklist

- The report shape is defined in [SKILL.md § Report shape](SKILL.md#report-shape) — that is the canonical spec for this skill. (Skola's pipeline-app Gate 7 emits the same shape for interop; if you change the shape here, keep Skola's `papia-report.ts::formatKriolueReport` in lockstep.)
- In Skola-topic mode, skip diagnostic artifacts when globbing: any path under a `.meta/` segment (`**/.meta/**`), and any path ending in `-proofread-report.md` or `.kriolu-report.md`.
- Editor links are emitted by papia; the skill is a verbatim pass-through.
- Never construct ALUPEC rule IDs other than the `TMA_*`/`KA_*`/`DIALECT_*`/`STYLE_*` set reserved above.
