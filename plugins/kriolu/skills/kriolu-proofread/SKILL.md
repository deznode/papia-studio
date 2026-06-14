---
name: kriolu-proofread
description: Proofread Cape Verdean Kriolu (Kabuverdianu) text for ALUPEC compliance, dialect consistency, and natural style. Uses the deterministic `@papia/text-cli` linter for mechanical ALUPEC rules and LLM reasoning for the contextual layer (TMA consistency, dialect mixing, naturalness). Use when user mentions "proofread Kriolu", "check ALUPEC", "review Kriolu text", "ALUPEC compliance", "fix Kriolu spelling", editing .kea files, or reviewing Kriolu content from Skola pipeline stages (tutorials, microlearning, cheat sheets). Also trigger when user writes or pastes text containing Kriolu markers (ta, ka, ku, di, pa, pamodi) and asks for review or improvement.
allowed-tools: Read, Write, Edit, Grep, Glob, Bash
---

# Kriolu Proofread

Two-layer Kriolu proofreading: the `papia` CLI handles deterministic ALUPEC rules; LLM reasoning handles the contextual layer (TMA marker consistency, dialect mixing, ka-negation positioning, naturalness, register).

The layers operate in **disjoint rule territories**, so overlap is structurally impossible. The skill never re-flags what papia already caught, and papia is always the deterministic source of truth.

## Rule-space partition

| Territory                                                                                                                             | Owner     | Examples                                                                         |
| ------------------------------------------------------------------------------------------------------------------------------------- | --------- | -------------------------------------------------------------------------------- |
| Forbidden chars, digraphs (ch/j/li/ni), calques (mas/porque/não), function words (pra/n'/k'/d'), and-conjunction consistency, RR rule | **papia** | `ALUPEC_CHAR_CEDILLA`, `DIGRAPH_TX`, `CALQUE_MAS`, `ALUPEC_FUNC_AND_CONSISTENCY` |
| TMA marker consistency, ka-negation positioning, dialect mixing, naturalness, register, idiomatic phrasing                            | **LLM**   | "Sotavento `sta ta` mixed with Barlavento `ti ta` in same paragraph"             |

The skill MUST NOT emit diagnostics in papia's territory. If you notice something papia missed within its rule space, surface it under `## Suggestions (papia rule-gap)` so it can be routed back as an upstream papia bug — never as a Warning or Error.

## Hard dependency on papia

The skill requires `@papia/text-cli` v0.3.0+ available as `papia` on PATH or via `npx` (v0.3.0 adds the `--reporter kriolu` mode this skill writes verbatim — see § Report shape). If it can't be resolved, fail with the exact message in WORKFLOW.md §1. Never fall back to pure-prompt reasoning over `references/alupec-rules.md` — that would silently drift from what review-stage Gate 7 enforces.

The `--dialect` option remains an LLM-side concern (papia does not accept a `--dialect` CLI flag as of 0.2.0; its `ALUPEC_NEGATION_NAU_CROSSOVER` rule assumes Sotavento by default). Never pass `--dialect` to papia.

## Modes

### Review mode (default)

1. Resolve papia binary.
2. Lint target file(s): `papia lint --reporter kriolu --editor=skrebe,vscode,finder <file>` produces the canonical report verbatim (the papia portion). For internal logic that needs structured data (fix mode), also capture `--reporter json`.
3. Run an LLM rule-space pass on the (unmodified) text for TMA/dialect/style.
4. Emit `kriolu-report.md` = the reporter's output + the appended LLM contextual section (see "Report shape" below and WORKFLOW.md §8). Never hand-assemble the papia portion.

No file mutation.

### Fix mode (`--fix`)

The full sequencing (9 steps; override detection bookends the fix proper):

0. **Override detection (pre-flight)** — for each target file with a prior snapshot, detect human reverts/modifications to tokens the previous run wrote, emit `human_override` ledger rows. See WORKFLOW.md §0 and [spec 040](../../docs/specs/040-kriolu-human-override-detection/spec.md) for the data path.
   0.5. **Deterministic pre-pass (optional)** — if the repo provides a `.kriolu/prepass` hook, run it to apply repo-local deterministic normalization that papia does not cover (e.g. ALUPEC orthography). Skipped silently when absent — portable projects behave exactly as before. Runs AFTER override detection (so human reverts are measured against the real file) and BEFORE papia lint #1 (so papia lints the normalized text). See WORKFLOW.md §2.7 and "Deterministic pre-pass" below.
1. **Papia lint #1** — `papia lint --reporter json --editor=skrebe,vscode,finder <file>` per target file. Snapshot diagnostics.
2. **Papia fix** — `papia fix <file> --write` per file. Mutates file in place; auto-fixable corrections only.
3. **Papia lint #2** — re-lint each post-fix file. Residual diagnostics are papia's non-autofixable warnings — these are the LLM's appeals docket.
4. **LLM disambiguation pass** — for each residual papia warning, read line context. Apply the references/common-errors.md disambiguation rules (e.g., "mas as comparative vs conjunction"). If high-confidence, use Edit to apply the fix. If ambiguous, leave the diagnostic untouched (it stays in the report as a Warning).
5. **Papia lint #3 (verify)** — confirm LLM Edits introduced no regressions. If post-Edit totals exceed step-2 totals, roll back the Edits and surface `BLOCKED` status with the reason.
6. **LLM rule-space pass** — fresh read of the final file. Scan only for TMA/dialect/style issues. Never auto-fix; emit as Warnings/Suggestions only.
7. **Emit** `kriolu-report.md` (final state) + sidecar `kriolu-fix-summary.md` (audit trail of what papia auto-applied in step 2 and what the LLM Edited in step 4).
8. **Snapshot refresh (post-flight)** — write a fresh snapshot per file with `touched_tokens` reflecting every (line, col, before, after) papia or the LLM modified in steps 2 + 4. The snapshot becomes the next run's override-detection baseline. See WORKFLOW.md §11.

Step 0 MUST run before step 0.5 MUST run before step 1; step 8 MUST run after step 7. The emit-before-refresh ordering in step 8 is load-bearing: refreshing first would mean a mid-step crash loses contradiction evidence forever (RFC § Detection mechanism step 5).

### Dialect option (`--dialect sotavento|barlavento`)

Tightens the LLM rule-space pass for dialect-specific markers. Default is permissive (accepts both dialects). Papia receives no `--dialect` flag — as of v0.2.0 papia does not accept a `--dialect` CLI flag, and its `ALUPEC_NEGATION_NAU_CROSSOVER` rule assumes Sotavento (Barlavento crossover detected on `nau + TMA-marker`).

## Deterministic pre-pass (optional, repo-local)

papia owns the deterministic ALUPEC rules it ships, but a project may codify _additional_ deterministic normalization papia does not cover — for the Skola corpus that is the ALUPEC orthography layer (`fazi`→`faze`, `-soens`→`-sons`, Cyrillic-homoglyph repair, circumflex removal; see `skola-research/scripts/normalize.py` and its `KRIOLU-STYLE.md`). Rather than couple this skill to one repo's scripts, the skill discovers an **optional, repo-local pre-pass hook** and runs it in fix mode before papia.

**Contract:**

- **Discovery** — resolve the `.kriolu` state dir for the target (same resolver as the ledger/snapshots — `$KRIOLU_STATE_DIR`, else nearest `.kriolu/`, else `<git-root>/.kriolu`). If an **executable** file `prepass` exists in that dir, it is the hook. If absent or not executable → skip silently. This is the portability seam: Skrebe, nosilha, cabo-verde-pos ship no `prepass`, so they get papia + LLM exactly as before.
- **Invocation** — `<.kriolu/prepass> <target-file…>` once for all targets, cwd = the state dir's parent (repo root). The hook applies deterministic, **idempotent**, in-place normalization the project owns.
- **Territory** — the hook MUST stay out of papia's rule space (it normalizes only what papia does not). Enforcing that disjointness is the _project's_ responsibility (e.g. a before/after papia-token-equality test on the hook's own corpus), not this skill's. The skill trusts the hook and lets papia lint the result.
- **Fix mode only** — the hook mutates files, so it never runs in review mode (review is read-only). A project wanting a review-mode preview should expose that through its own tooling.
- **Failure is non-blocking** — non-zero exit → record `NEEDS_CONTEXT` in the confession and continue with papia on the (un-prepassed) files. A broken hook must never stop proofreading.
- **Audit trail** — capture the hook's stdout summary and a before/after diff for the `## Pre-pass normalization` section of `kriolu-fix-summary.md` (WORKFLOW.md §9).

The hook is the concrete realization of the layering in `KRIOLU-STYLE.md`: deterministic-repo-local (pre-pass) → deterministic-papia → contextual-LLM. It lets a single `--fix` invocation do the whole chain instead of the author hand-sequencing a normalizer, then papia, then this skill.

## Report shape

The report shape below is **canonical for this skill** — emit it verbatim. (It is byte-compatible with Skola's pipeline-app Gate 7 writer `papia-report.ts::formatKriolueReport`, so a report produced here is interchangeable with one produced by Gate 7. When this shape changes, keep Skola's writer in lockstep.)

In Skola-topic mode (`content.json` found via an upward walk), `kriolu-report.md` is written to `drafts/.meta/` under the topic root; a reviewer sees the same header + per-file structure they'd see if Gate 7 had run from the dashboard.

The shape has two optional surfaces:

1. **`**Papia version:**` line** — emitted only when the papia version is known. The skill always knows the resolved papia version (from step 1) and SHOULD emit the line. Skola's `runPapiaJob` omits it. Both are conformant.
2. **`## LLM contextual review` section** — appended after the per-file sections by this skill only (Gate 7 does not emit it). It is an additive extension — any re-parser of the canonical shape must tolerate trailing sections.

```markdown
# Kriolu Proofread Report

**Generated:** <ISO-8601 timestamp>
**Papia version:** <version-string>
**Errors:** <N>
**Warnings:** <N>
**Files linted:** <N>

> 💡 **Tip:** VSCode and Finder links work without setup. Skrebe links require opening the topic root (containing `drafts/`) in Skrebe at http://localhost:3001 first; both root-level and nested drafts resolve via path-aware FS-mode resolution.

## <relPath>

### Errors (<N>)

- **[<ruleId>]** <message> — `<line>:<col>` — [VSCode](url) | [Finder](url) | [Skrebe](url)

### Warnings (<N>)

- **[<ruleId>]** <message> — `<line>:<col>` — [VSCode](url) | [Finder](url) | [Skrebe](url)
```

- Header followed by one `## <relPath>` section per file with at least one diagnostic.
- `### Errors` section first, then `### Warnings`. Inside each, sort by `(line, column)`.
- Editor links pass through verbatim from papia's `diagnostic.editors` map — never construct URLs in this skill.
- Special cases — match the canonical writer exactly:
  - 0 files linted: header followed by `No kea drafts found to lint.`
  - 0 errors + 0 warnings: header followed by `✅ No ALUPEC violations found in <N> file(s).`

LLM rule-space findings live in an appended section after the per-file diagnostics:

```markdown
## LLM contextual review

### Warnings

- **[TMA_DIALECT_MIX]** Sotavento `sta ta` mixed with Barlavento `ti ta` in line 4. — `4:12`

### Suggestions

- Line 6: register shifts from formal to informal mid-paragraph.

### Suggestions (papia rule-gap)

- Line 8: possible `dj`-form miss — papia didn't flag, may be a rule gap.
```

If invoked outside a topic, write the report to `<file-parent>/.meta/<file>.kriolu-report.md` and skip pipeline-state propagation.

## Sidecar (fix mode only)

`kriolu-fix-summary.md`, written into the same `.meta/` dir as `kriolu-report.md`, audits what was changed:

```markdown
# Kriolu Fix Summary

**Generated:** <ISO timestamp>

## Pre-pass normalization (§2.7)

- `<relPath>` — <repo-local prepass hook summary> (only when a `.kriolu/prepass` hook ran)

## Papia auto-fixes (step 2)

- `<relPath>` — N fixes applied: <ruleId list>

## LLM disambiguation edits (step 4)

- `<relPath>` line N — applied: <ruleId>, reason: <one-line>

## Skipped (need human review)

- `<relPath>` line N — <ruleId>: <reason>
```

## Targeting

The skill works standalone (any project — Skrebe, nosilha, cabo-verde-pos) and inside the Skola pipeline. Resolution order:

1. **Explicit file argument** (primary) — lint that file only. Write the report to `<file-parent>/.meta/<file>.kriolu-report.md`.
2. **Explicit directory argument** (primary) — glob `**/*.{kea,md,mdx}` under it, skipping any `**/.meta/**`, `*-proofread-report.md`, or `*.kriolu-report.md` artifacts. Write `<dir>/.meta/kriolu-report.md`.
3. **Skola-topic mode** (auto, only when invoked with no explicit target AND an upward walk finds `content.json` with `language: kea`) — glob `drafts/**/*.{md,mdx}` from the topic root (`.md` = microlearn/cheatsheet, `.mdx` = lessons), skipping the same artifacts, and write `<topic-root>/drafts/.meta/kriolu-report.md` in the canonical Gate-7 shape. If `content.json` exists but `language` ≠ `kea`, exit cleanly with a one-line note.
4. **No target and no `content.json`** — exit cleanly with a one-line usage note.

In every mode the report is written into a `.meta/` subdir of its anchor directory (created with `mkdir -p` if absent), keeping content directories free of generated artifacts. The `.meta/` dir is excluded from the glob so a report is never re-linted as input.

State (ledger + snapshots) is written to the resolved `.kriolu` dir — `$KRIOLU_STATE_DIR`, else the nearest `.kriolu/`, else `<git-root>/.kriolu`, else `<target>/.kriolu` (see `lib/kriolu_state.py`).

## Critical guards

- **Never overcorrect toward Portuguese.** Kriolu and Portuguese share vocabulary but have distinct grammar. When uncertain, leave it and flag for human review.
- **Frame LLM suggestions as advisory.** Only papia diagnostics are rule-violations. LLM findings are contextual judgment calls — never elevate them above Warning.
- **Preserve the author's dialect.** If text is consistently Sotavento or Barlavento, don't "correct" toward the other unless the user explicitly requested it.
- **Minimal edits in step 4.** Change only what the residual papia warning targets. No paraphrasing, no restructuring.

## Pipeline integration

When invoked inside a topic (upward walk finds `content.json`):

- Read `content.json#language` — only proceed if `kea`.
- Write `kriolu-report.md` to `drafts/.meta/` under the topic root.
- Report status using the Confession Pattern: `DONE` (no errors, ≤2 warnings), `DONE_WITH_CONCERNS` (residual warnings after fix mode), `NEEDS_CONTEXT` (rollback fired in step 5, or papia couldn't be resolved), `BLOCKED` (papia binary missing and user has no install path).

## Override detection (spec 040)

Each successful `--fix` run leaves a snapshot at `.kriolu/snapshots/<topic>/<basename>.snapshot.json` (gitignored) capturing every token proofread modified plus a sha256 of the post-fix file. On the next `--fix` invocation against the same file, the skill's pre-flight (workflow step 0) detects human reverts/modifications by comparing the current file's tokens at those positions against the snapshot. Each detected override becomes a `human_override` row in `.kriolu/ledger.jsonl`, pointing back at the original `run_id` as contradicting evidence for `/kriolu-audit` to weigh.

Snapshot shape (one file per draft, `schema_version: 1`):

```json
{
  "schema_version": 1,
  "topic": "intro-python",
  "file": "drafts/lessons/01-intro/v1-m1-01-hello.mdx",
  "snapshot_ts": "2026-05-21T14:03:00Z",
  "last_run_id": "run-9f3a2b...",
  "file_sha256": "<sha256 of NFC-normalized post-fix content>",
  "content_at_snapshot": "<verbatim post-fix content (NFC)>",
  "touched_tokens": [
    {
      "line": 40,
      "col": 11,
      "before": "mas",
      "after": "ma",
      "rule_id": "CALQUE_MAS",
      "verdict": "auto_fixed"
    }
  ]
}
```

Lifecycle: written post-flight (workflow §9.5) after every successful `--fix`; overwritten in place (no accumulation); read pre-flight (workflow §2.5) on the next `--fix`; pruned by `cli.py gc-snapshots` when source files are renamed or deleted.

Mechanics:

- **Snapshots are local-only** (gitignored at the repo root via `.kriolu/snapshots/`). Cross-machine override detection requires the deferred broad-harvest spec; edits made on a different machine are invisible to detection.
- **`col` is a Unicode codepoint offset** (NOT byte, NOT grapheme). Both writer and locator NFC-normalize at the I/O boundary so files saved in NFD form (some editors decompose accented chars) still match.
- **Ledger writes bypass the markdown-parsing PostToolUse hook** (`append_ledger.py`). Override rows take a direct write path through `scripts/write_ledger_row.py`, which writes directly to `.kriolu/ledger.jsonl` and reuses the hook's `rotate_if_needed` and `seen-runs.txt` dedup verbatim. See [ADR-0013](../../docs/adr/0013-kriolu-ledger-tool-verdict-pair-reservation.md) for the `(tool, verdict)` reservation that protects this surface.
- **Single-contributor scope (RFC G3 caveat):** the detector assumes one human both runs `--fix` and hand-edits between runs. A file MUST be `--fix`'d once to register its baseline snapshot — hand edits made before that first `--fix` produce no override rows (there is no snapshot to diff against). On a fresh clone, the first `--fix` per file is the registration step; actual override detection begins on the SECOND `--fix`. Multi-contributor workflows where one person `--fix`'s and another edits across machines fall outside this scope.

Scripts (invoked via `Bash` by the workflow):

- `scripts/cli.py detect-overrides --topic <slug> --file <relpath> --repo-root <path> [--detection-ts <iso>]`
- `scripts/cli.py write-snapshot --topic <slug> --file <relpath> --repo-root <path> --last-run-id <id> --tokens-json '<json>'`
- `scripts/cli.py gc-snapshots --repo-root <path>` (prune orphans when files are renamed/deleted)

## References

- [WORKFLOW.md](WORKFLOW.md) — Step-by-step including binary resolution, glob loop, JSON parsing, override detection (steps 0 + 11)
- [EXAMPLES.md](EXAMPLES.md) — Before/after examples with the new two-layer output shape
- [TROUBLESHOOTING.md](TROUBLESHOOTING.md) — Binary resolution, papia version mismatch, LLM-territory edge cases
- [references/alupec-rules.md](references/alupec-rules.md) — Reference for the LLM rule-space pass (dialect TMA markers, ka-negation, naturalness)
- [references/common-errors.md](references/common-errors.md) — Disambiguation guidance for step 4 (e.g., `mas` comparative vs conjunction)
- [references/learned-corrections.md](references/learned-corrections.md) — Human-approved canonical forms, preserved foreign terms, and context overrides distilled from the audit ledger. Loaded by step 4; takes precedence over `common-errors.md`. Populated by `/kriolu-audit` review.
- [scripts/](scripts/) — Python modules: `snapshot.py`, `override_detect.py`, `write_ledger_row.py`, `cli.py`
