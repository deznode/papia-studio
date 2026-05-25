# Kriolu Human Override Detection — Specification

**Spec ID:** 040-kriolu-human-override-detection
**Status:** Complete (runtime-verified 2026-05-22, see `verification-report.md`)
**Created:** 2026-05-21
**RFC:** [docs/rfcs/0001-kriolu-human-override-detection.md](../../../docs/rfcs/0001-kriolu-human-override-detection.md) (Approved v3, 2026-05-21)
**Related specs:** 031 (kriolu-proofread integration), 035 (kriolu contextual integration)
**Related ADRs:** ADR-0009 (LLM contextual review rule namespace); proposes ADR-0013

---

## Overview

Close the asymmetry in the kriolu learning loop: today `.kriolu/ledger.jsonl` captures every machine action (papia `auto_fixed`, LLM `llm_fixed`, `skipped`, `suggestion`) but zero human actions. When a human reverts or modifies a token that `kriolu-proofread --fix` previously wrote, the system must emit a `human_override` ledger row pointing back at the original run as contradicting evidence. The `kriolu-audit` aggregator and analyzer gain a "Contradicted Promotions" analysis class that proposes REVISE/REMOVE unified diffs against `references/learned-corrections.md`, closing the loop bidirectionally (promote on agreement, demote on disagreement).

Implementation is a snapshot mechanism inside the `kriolu-proofread` skill — no git hooks, no CI, no install discipline. A snapshot captures what proofread wrote (token-scoped, NFC-normalized, atomically saved) and is consulted on the next `--fix` run against the same file.

The RFC was hardened through two adversarial review passes (`doc:rfc-critic` v1, v2). v3 closes all Critical findings: atomic Wave 1 delivery (snapshot + aggregator patches + analyzer in one PR); direct skill-side write path bypassing the markdown-parser hook; `seen-runs.txt` dedup in the direct writer; pair-scoped lockout via new `# Pair:` header; mandatory NFC normalization on every I/O boundary; bidirectional `(tool, verdict)` pair reservation preserving Example 4 portability.

---

## Requirements

### FR-001: Snapshot writer in `kriolu-proofread --fix`

**Description:** At the end of a successful `--fix` run, the skill writes a JSON snapshot capturing what the file looked like immediately post-fix, plus the `run_id` of the run that produced it. Snapshots live at `<repo>/.kriolu/snapshots/<topic>/<file-basename>.snapshot.json` and are written atomically (write-to-tmp + `os.replace`). All string content (file content and every `touched_tokens[].before`/`after` value) is `unicodedata.normalize('NFC', ...)`-normalized BEFORE being serialized. The directory holds one snapshot per file, refreshed on every successful proofread (append-then-overwrite — no accumulation).

**Acceptance Criteria:**

- [x] Snapshot path is `<repo>/.kriolu/snapshots/<topic>/<file-basename>.snapshot.json` (per-topic layout, OQ-1 resolution).
- [x] Snapshot shape conforms to the schema in [`reuse-matrix.md`](reuse-matrix.md) (RFC § "Snapshot shape"): `{schema_version: 1, topic, file, snapshot_ts, last_run_id, file_sha256, touched_tokens: [{line, col, before, after, rule_id, verdict}], content_at_snapshot}`.
- [x] `touched_tokens[].col` is a **Unicode codepoint offset** (0-indexed), NOT a byte offset and NOT a grapheme cluster offset.
- [x] `content_at_snapshot` carries the full post-fix file content (OQ-2 resolution: full copy, not per-line hashes).
- [x] Only tokens proofread actually modified are recorded in `touched_tokens` (OQ-4 resolution: touched-only).
- [x] Snapshot is written ONLY when `--fix` runs successfully (OQ-5 resolution: review mode never writes).
- [x] Write is atomic: `json.dump(snapshot, open(path + ".tmp", "w"))` followed by `os.replace(path + ".tmp", path)`. A crash mid-`json.dump` leaves no corrupted snapshot at `path`.
- [x] File content and every `before`/`after` string is NFC-normalized via `unicodedata.normalize('NFC', s)` before serialization.
- [x] Snapshot writes happen AFTER `human_override` rows (if any) are flushed to the ledger and AFTER the corresponding `run_id`s are appended to `seen-runs.txt` (ordering load-bearing — see FR-005).

### FR-002: Snapshot reader + override detector in `kriolu-proofread --fix`

**Description:** At the start of a `--fix` run, the skill checks for a pre-existing snapshot for each file in scope. If one exists and the file has changed (sha256 mismatch), the detector locates each `touched_token` in the current file content and classifies override events (revert, modification, deletion). Detection is scoped to tokens proofread modified — not arbitrary diffs.

**Acceptance Criteria:**

- [x] For each file with a snapshot: compute `current_sha256 := sha256(file_contents)`. If `current_sha256 == snapshot.file_sha256` → skip detection (no-op short-circuit).
- [x] Else, NFC-normalize every line read from the current file before column lookup; in-memory strings are always treated as NFC.
- [x] For each `touched_token` in `snapshot.touched_tokens`:
  - Locate the token in current content at `(line, col)` with **±2 line fuzz** (OQ-3 resolution: line+col+fuzz; revisit if false-negative rate is high).
  - If token at located position equals `touched_token.after` → no override.
  - If token equals `touched_token.before` → emit **revert override**.
  - If token equals a third form → emit **modification override**.
  - If token is absent at any fuzzed position → emit **deletion override**.
- [x] The locator MUST handle ALUPEC digraphs (`tx`, `nh`, `dj`) and accented vowels correctly under codepoint-offset semantics — codepoint slicing through a digraph must not produce a partial match.
- [x] Snapshot is refreshed AFTER all override rows are flushed (emit-then-refresh ordering — RFC § "Detection mechanism" step 5 is load-bearing for crash safety).
- [x] Schema-version mismatch on read (snapshot.schema_version != current) → emit a warning, skip detection for that file, write a fresh snapshot at run end.
- [x] `JSONDecodeError` on snapshot read → treat as missing snapshot, skip detection, write a fresh one at run end.
- [x] File deletion between snapshot and current run → emit `BLOCKED` confession with reason `file-removed-since-snapshot:<path>`; no rows emitted; orphan snapshot removed.
- [x] File rename → out of scope for v1; treated as deletion (snapshot becomes orphaned, prunable via `--gc-snapshots` flag).

### FR-003: `write_ledger_row()` direct-write helper for `human_override` rows

**Description:** A new helper in `kriolu-proofread/scripts/` writes `human_override` rows directly to `.kriolu/ledger.jsonl`, bypassing the PostToolUse hook (`append_ledger.py`). Justified by RFC § "Ledger write path": the hook is a markdown parser; override detection consumes structured JSON snapshots; mixing parsers tangles two shape changes. The helper reuses the hook's `rotate_if_needed()` verbatim and replicates its `seen-runs.txt` dedup discipline.

**Acceptance Criteria:**

- [x] New module `skola/skills/kriolu-proofread/scripts/write_ledger_row.py` exports `write_ledger_row(row: dict) -> bool` returning `True` on write, `False` if suppressed by dedup.
- [x] Helper **imports and calls `append_ledger.rotate_if_needed()` verbatim** — does NOT reimplement rotation. If `append_ledger.py`'s `rotate_if_needed()` signature changes, this helper must be updated in the same change (callable boundary is part of the contract).
- [x] Helper checks `.kriolu/seen-runs.txt` BEFORE writing; if `row["run_id"]` is already present, the write is a no-op and the function returns `False`.
- [x] Write order: open ledger in append mode → `f.write(json.dumps(row) + "\n")` → `f.flush()` → `os.fsync(f.fileno())` → close → append `row["run_id"]` to `seen-runs.txt` (also fsynced).
- [x] `run_id` for `human_override` rows uses the existing `run-<hash>` prefix (RFC § "Ledger schema additions: run_id"). Hash input is `"{snapshot_path}::{detection_ts}"` so the same edit detected twice produces the same id.
- [x] Inherits `rotate_if_needed()`'s optimistic-rotation race semantics (multiple processes may rotate to `-2`-suffixed daily files — benign because `discover_ledger_files()` reads all `ledger*.jsonl` siblings).
- [x] Idempotency: re-running detection on an unchanged file is a no-op via FR-002's sha256 short-circuit. Re-running on a changed file post-crash relies on the seen-runs dedup to suppress duplicate rows for the same `(snapshot_path, detection_ts)`.

### FR-004: `human_override` ledger row shape

**Description:** Override rows conform to the existing ledger schema additively. New `tool: "human"` and `verdict: "human_override"` values; `reason: contradicts:<original-run-id>` carries the contradiction link.

**Acceptance Criteria:**

- [x] Row fields: `ts`, `run_id`, `topic`, `file`, `tool: "human"`, `rule_id` (echoes the contradicted machine row's `rule_id`), `line`, `verdict: "human_override"`, `original`, `corrected`, `reason: "contradicts:<run-id>"`, `papia_version: null`.
- [x] `original` = state BEFORE the change captured by this row (the snapshot's `after` value for the affected token); `corrected` = state AFTER (what the human now has in the file). Field semantics match every other ledger row (no inversion).
- [x] For a revert override: `original = touched_token.after`, `corrected = touched_token.before`.
- [x] For a modification override: `original = touched_token.after`, `corrected = <whatever the human wrote>`.
- [x] For a deletion override: `original = touched_token.after`, `corrected = ""` (empty string).
- [x] `papia_version: null` is required (overrides aren't papia output; null distinguishes from `papia` / `llm` rows).

### FR-005: Aggregator (`aggregate_ledger.py`) accepts `human_override` rows

**Description:** The aggregator currently silently drops rows with unknown verdicts and ignores rows it doesn't recognize during token-pair / reason accumulation. Adding `human_override` to `KNOWN_VERDICTS` alone is NOT sufficient — the token-pair guard (line 178) and reason guard (line 182) must also be patched, and a new `contradiction_pairs` output field is required to feed the analyzer.

**Acceptance Criteria:**

- [x] `KNOWN_VERDICTS` (`aggregate_ledger.py` line 42) adds `"human_override"`.
- [x] Token-pair accumulation guard (line 178) changes from `if orig and corr and row["verdict"] in {"auto_fixed", "llm_fixed"}` to also include `"human_override"`.
- [x] Reason accumulation guard (line 182) changes from `if reason and row["verdict"] == "skipped"` to also preserve `reason` strings when `verdict == "human_override"`.
- [x] Each per-`(rule_id × topic)` slot gains a new field `contradiction_pairs`: `dict[(original, corrected), {count: int, run_ids: list[str], contradicted_run_ids: list[str]}]`. `contradicted_run_ids` is parsed from `reason: contradicts:<run-id>`.
- [x] The aggregator enforces the bidirectional `(tool, verdict)` pair rule from ADR-0013 (FR-008). Rows violating the rule are dropped and counted under a new `dropped_invalid_pair` key in the aggregator's `dropped{}` JSON output (alongside `unknown_verdict_rows` and `bad_rows`).
- [x] All existing `kriolu-audit` tests continue to pass after the patches.

### FR-006: Contradicted Promotions analyzer (Wave 1)

**Description:** A new analysis class in `propose_diffs.py` consumes the aggregator's `contradiction_pairs` field and emits tuples for canonicals whose override evidence crosses the existing `--min-occurrences` / `--min-topics` thresholds. Ships in Wave 1 atomically with the aggregator changes (RFC AN-8). Wave 1 tests are against fixture aggregates and assert on structured output; end-to-end diff emission lands in Wave 2 (FR-007).

**Acceptance Criteria:**

- [x] New function (or class method) `detect_contradicted_promotions(aggregate, min_occurrences, min_topics) -> list[ContradictionCandidate]` lives in `propose_diffs.py` alongside `detect_canonical_candidates` and `detect_foreign_candidates`.
- [x] `ContradictionCandidate` shape: `{rule_id, original, corrected, count: int, topics: list[str], contradicted_run_ids: list[str]}`.
- [x] Threshold: a candidate is emitted when `count >= min_occurrences` AND `len(set(topics)) >= min_topics` (defaults 3 and 2, reused from existing flags).
- [x] Threshold is computed against `contradiction_pairs[(original, corrected)].count` accumulated across all `(rule_id × topic)` slots that share the same `(rule_id, original, corrected)` triplet.
- [x] Wave 1 ships with unit tests using **fixture aggregates** (synthetic `contradiction_pairs` dicts) — NOT end-to-end-via-diff (FR-007).
- [x] Analyzer correlates `reason:contradicts:<run-id>` back to prior aggregate runs to identify which canonical the contradiction targets.

### FR-007: REVISE/REMOVE diff emitters with `# Action` and `# Pair` headers (Wave 2)

**Description:** `propose_diffs.py` gains diff writers that emit unified diffs _removing or revising_ entries in `references/learned-corrections.md`. Each emitted diff carries two new machine-parseable header lines above the existing `# Evidence:` block: `# Action: <REVISE|REMOVE|PROMOTE>` and `# Pair: <original>→<corrected>`. The PROMOTE case backfills `# Pair:` on new emissions only — pre-existing pending diffs are exempt with a one-time inline warning.

**Acceptance Criteria:**

- [x] New diff writer functions emit REVISE and REMOVE diff types parallel to `render_canonical_diff` (line 226).
- [x] Every emitted diff (REVISE, REMOVE, and new PROMOTE) starts with: `# Action: <REVISE|REMOVE|PROMOTE>\n# Pair: <original>→<corrected>\n# Evidence: ...`.
- [x] The arrow in `# Pair:` is U+2192 (`→`). Both sides of the arrow are NFC-normalized before being written.
- [x] REVISE diffs modify an existing entry in `learned-corrections.md` § Disambiguation overrides in place; REMOVE diffs delete the entry. Generated unified-diff format matches the existing PROMOTE shape (same hunks, same filename pattern).
- [x] Pre-existing PROMOTE diff files in `proposed-diffs/` without `# Pair:` headers continue to work; the lockout (FR-008) logs a one-time inline warning if any are encountered and treats them as untracked (no lockout entry created).
- [x] Diff filenames follow the existing `<NN>-<short-slug>.diff` convention (e.g., `005-remove-funsan.diff`).
- [x] The new "Contradicted promotions" section in `kriolu-audit-report.md` carries one row per emitted REVISE/REMOVE diff with columns: `Canonical | Override evidence | Topics | Action`.

### FR-008: Pair-scoped demotion-oscillation lockout

**Description:** A canonical pair whose REMOVE/REVISE diff is pending in `proposed-diffs/` MUST NOT be re-proposed for promotion on the next audit run, even if its `auto_fixed`/`llm_fixed` evidence still meets the promote threshold. Lockout is **pair-scoped** (NOT rule-scoped) so unrelated pairs under the same `rule_id` remain eligible.

**Acceptance Criteria:**

- [x] At audit start, `propose_diffs.py` reads `proposed-diffs/*.diff` and parses `# Pair: <a>→<b>` lines under `# Action: REVISE` or `# Action: REMOVE` headers (NFC-normalized both sides).
- [x] Builds `locked_pairs: set[tuple[str, str]]` from parsed headers.
- [x] `detect_canonical_candidates()` (line 98) skips any candidate `(original, corrected) ∈ locked_pairs`.
- [x] Lockout clears when the diff file is deleted OR when `learned-corrections.md` no longer contains the locked pair (the human applied the diff).
- [x] Diff files lacking the `# Pair:` header are tolerated with a one-time stderr warning and contribute zero entries to `locked_pairs`.
- [x] Test exercises: REMOVE diff present + threshold-crossing evidence → suppression of re-promotion; deleting the diff file → re-promotion restored.

### FR-009: ADR-0013 — `(tool, verdict)` pair reservation

**Description:** New ADR codifies the bidirectional `(tool, verdict)` pair reservation. The `tool` namespace remains open (preserves Example 4's portability story); specific pairs are reserved. Models on ADR-0009's rule-namespace partition.

**Acceptance Criteria:**

- [x] ADR filed at `docs/adr/0013-kriolu-ledger-tool-verdict-pair-reservation.md`, status Accepted at merge time.
- [x] ADR includes the reservation table:
  - `human` ↔ `human_override` (only, both directions)
  - `papia` → `auto_fixed | skipped | suggestion`
  - `llm` → `llm_fixed | skipped | suggestion`
  - any other tool → `auto_fixed | llm_fixed | skipped | suggestion`
- [x] ADR documents that adding new verdicts in the future requires an ADR amendment.
- [x] ADR explicitly cross-references ADR-0009 (kindred load-bearing namespace contract).
- [x] Slot 0013 is re-verified free at scaffolding time (next-free as of 2026-05-21 is 0013 with latest ADR 0012 `legacy-microlearn-publish-gate`); if taken, scaffolder picks the next free slot and updates all back-references.

### FR-010: Snapshot directory gitignored

**Description:** `.kriolu/snapshots/` MUST be gitignored. Snapshots encode machine-specific edit histories; committing them would cause a fresh clone's first `--fix` to write a baseline that already includes prior contributors' edits, silently swallowing those edits as "what proofread wrote".

**Acceptance Criteria:**

- [x] Repo root `.gitignore` adds `.kriolu/snapshots/`.
- [x] If a `.kriolu/snapshots/` directory exists at install time, no snapshots are tracked.
- [x] Documentation in `kriolu-proofread/SKILL.md` and `kriolu-proofread/WORKFLOW.md` notes the gitignore requirement and the resulting "edits made on a different machine are invisible" caveat.

### FR-011: Documentation updates

**Description:** Skill docs, CLAUDE.md Shared Contracts rows, and roadmap close-out reflect the new contract surfaces.

**Acceptance Criteria:**

- [x] `kriolu-proofread/SKILL.md` documents snapshot output, override-detection behavior on subsequent runs, the direct ledger-write path, and the gitignore note.
- [x] `kriolu-proofread/WORKFLOW.md` adds an "Override detection" phase to the workflow.
- [x] `kriolu-audit/SKILL.md` documents the "Contradicted promotions" analysis class.
- [x] `kriolu-audit/EXAMPLES.md` adds a worked example: input `human_override` row → output REVISE/REMOVE diff.
- [x] Repo root `CLAUDE.md` Shared Contracts table gains rows for: (1) snapshot file format & path, (2) direct-write path for `human_override` rows (proofread writes, hook does not), (3) `(tool, verdict)` pair reservation referencing ADR-0013.
- [x] `pipeline-app/CLAUDE.md` mirrors the same Shared Contracts additions where the contract crosses surfaces (pipeline-app is read-only for ledger today, so the additions are informational — link to the Spring of truth in the root file).
- [x] `arkhe/roadmap/next-actions.md` close-out entry; bump next-free pointer to `041+`.

### FR-012: Test coverage

**Description:** Wave 1 ships comprehensive unit tests; Wave 2 closes the end-to-end loop; Wave 5 verifies on a real topic.

**Acceptance Criteria:**

- [x] Snapshot read/write round-trip test, including an NFC↔NFD fixture pair (file saved in NFD must produce identical override rows to the NFC equivalent).
- [x] Token locator tests covering: ALUPEC digraph cases (`tx`/`nh`/`dj`); accented-vowel cases (`ú`, `é`, `á`); within-fuzz line shifts; out-of-fuzz line shifts producing deletion overrides.
- [x] Override classification tests for revert / modification / deletion cases.
- [x] Aggregator pair-validation test exercising both directions of the ADR-0013 table; `dropped_invalid_pair` counter increments correctly.
- [x] `contradiction_pairs` accumulation test (multiple rows for same `(rule_id, original, corrected)` accumulate; counts and `contradicted_run_ids` populate).
- [x] Contradicted Promotions analyzer threshold test (fixture aggregate input; structured output tuples asserted — Wave 1 scope).
- [x] `seen-runs.txt` dedup correctness under simulated crash-retry (FR-003 ordering).
- [x] Wave 2: end-to-end test with contrived ledger that crosses the demotion threshold + pending REVISE diff; assert lockout suppresses re-promotion; assert deleting the diff file restores eligibility.
- [x] Wave 5: manual verification on `intro-python` topic per RFC § Wave 5; written up in `verification-report.md`.

---

## Constraints

### Performance

- Snapshot write at end of `--fix`: O(file size) — single full-file write per drafted file. Drafts are 5–50KB; storage is negligible.
- Snapshot read + override detection at start of `--fix`: O(touched_tokens × ±2 line fuzz × line length). For typical proofread runs touching 5–20 tokens per file, this is microseconds-to-milliseconds; never on the hot path.
- The sha256 short-circuit (FR-002) skips detection entirely when the file hasn't changed since snapshot — the common case for unchanged files.
- No new network I/O. No new external dependencies on the proofread side; aggregator changes are pure-Python data-structure edits.

### Security

- Snapshots are local-only (gitignored); they never leave the contributor's machine.
- Snapshot files store draft prose verbatim — same sensitivity as the drafts themselves (which are already in the repo). No new sensitivity class introduced.
- `write_ledger_row()` writes only to `.kriolu/ledger.jsonl` and `.kriolu/seen-runs.txt` (paths fixed by `append_ledger.py`); no traversal outside `.kriolu/` is possible.
- All string content normalized to NFC at I/O boundaries; no untrusted-input parsing surfaces beyond JSON deserialization (which uses standard library `json` and surfaces `JSONDecodeError` as missing-snapshot).
- LLM is not in the override-detection loop (snapshot mechanics are pure-Python).

### Compatibility

- Ledger schema is **additive**: new `tool: "human"` and `verdict: "human_override"` values join existing ones. Example 4 in `kriolu-audit/EXAMPLES.md` (open-`tool` namespace) is preserved by ADR-0013's bidirectional pair lock (FR-009).
- Existing ledger rows from before this spec ship are untouched and continue to aggregate.
- `learned-corrections.md` remains the source of truth for promoted canonicals; REVISE/REMOVE diffs are unified-diff patches against it.
- `proposed-diffs/*.diff` filenames are unchanged.
- Pre-existing pending PROMOTE diffs lacking the `# Pair:` header continue to be displayable and applicable; only future emissions carry the header (FR-007 acceptance criterion 5 + FR-008 acceptance criterion 5).
- `append_ledger.py` PostToolUse hook is **not modified** (read-only reuse per reuse-matrix).

### Dependencies

- Python stdlib only on the proofread side (`unicodedata`, `os`, `json`, `hashlib`, `pathlib`). No new pip dependencies.
- Imports `append_ledger.rotate_if_needed()` — coupling note: if `append_ledger.py` refactors that symbol, this spec's `write_ledger_row()` must be updated in the same change (per FR-003).
- ADR-0013 must merge in the same PR (Wave 3) as the aggregator's `(tool, verdict)` pair validation enforcement (FR-005, FR-009).

### Out of Scope

- **Broad harvest of all manual edits** to `drafts/**/*.md` (RFC § A1). Deferred — signal-to-noise problem is fundamentally different.
- **Pre-commit / post-commit lefthook integration** (RFC § A2, A3). Rejected — wrong tool for learning signal.
- **PR-time CI integration** (RFC § A4). Deferred; pairs with the broad-harvest scope.
- **Batch `/kriolu-harvest` command** (RFC § A5). Deferred.
- **Hand-edit detection in `references/learned-corrections.md`** (RFC § NG4). Deferred — requires git provenance the ledger doesn't have.
- **Cross-machine override detection** (RFC § Snapshot mechanism). Snapshots are local-only; cross-contributor coverage requires the deferred broad-harvest path.
- **File-rename tracking** (RFC § Edge cases). Out of scope v1; treated as deletion + orphan-snapshot via `--gc-snapshots`.
- **Token-level diff locator** (OQ-3). Wave 1 uses `(line, col)` + ±2 line fuzz. Upgrade only if Wave 5 verification surfaces false-negative pain.

---

## Risks

See RFC § Risks for the full 15-row table. Key remaining residual risks after v3:

| Risk                                                                                                      | Likelihood | Impact | Mitigation in this spec                                                                                                                              |
| --------------------------------------------------------------------------------------------------------- | ---------- | ------ | ---------------------------------------------------------------------------------------------------------------------------------------------------- |
| Token locator misses heavily-reflowed edits                                                               | M          | M      | FR-002 line+col+fuzz; FR-012 fixtures include digraph + accented-vowel + within/out-of-fuzz cases; revisit OQ-3 if Wave 5 data is bad                |
| `human_override` rows legitimately generated for unrelated human improvements that touch proofread tokens | M          | L      | FR-006 / FR-007 ≥3/≥2 threshold filters single-event noise                                                                                           |
| Crash-retry duplicate rows inflate counts past demotion threshold                                         | M          | H      | FR-003 `seen-runs.txt` dedup + flush+fsync ordering; FR-012 simulated-crash test                                                                     |
| Schema-version mismatch breaks ledger ingest                                                              | L          | M      | FR-005 aggregator validates `(tool, verdict)`; rows with violating pairs dropped + counted; FR-009 ADR-0013 codifies the open-for-extension contract |
| Demotion oscillation (REMOVE → ignored → re-promoted)                                                     | M          | M      | FR-008 pair-scoped lockout; FR-012 test exercises lockout + restore-on-delete                                                                        |
| Snapshot leaks machine-specific state across contributors                                                 | L          | M      | FR-010 gitignore + skill docs callout                                                                                                                |
| Hand-editing a draft never `--fix`'d produces no overrides                                                | M          | L      | Documented in skill docs + RFC G3 caveat; acceptable for single-contributor flow                                                                     |

---

## Success Criteria

(Mirrors RFC § Success Criteria; this section is the contract the verification report tests against.)

1. ✅ `kriolu-proofread --fix` writes an atomically-saved (write-to-tmp + rename), NFC-normalized snapshot to `.kriolu/snapshots/<topic>/` (gitignored).
2. ✅ Hand-editing the file to revert one of the fixes (including on a token containing an ALUPEC digraph or accented vowel saved in NFD), then re-running `--fix`, produces a `human_override` row in `.kriolu/ledger.jsonl` written directly by the skill, with `tool: "human"`, `verdict: "human_override"`, and `reason: "contradicts:run-<original-hash>"`.
3. ✅ Re-running `--fix` immediately after a simulated crash mid-detection produces zero duplicate rows (the `seen-runs.txt` dedup in `write_ledger_row()` works).
4. ✅ The aggregator's `contradiction_pairs` output field contains the `(original, corrected)` pair from the override row with `contradicted_run_ids` populated.
5. ✅ A `kriolu-audit` run with synthetic accumulated `human_override` evidence proposes a diff carrying `# Action: REVISE` (or `REMOVE`) and `# Pair: <original>→<corrected>` headers against `learned-corrections.md`.
6. ✅ A second audit run on the same evidence + pending diff does NOT re-propose promotion of the locked pair (pair-scoped oscillation lockout works); deleting the diff file restores eligibility.
7. ✅ ADR-0013 codifies the bidirectional `(tool, verdict)` pair reservation; aggregator enforces it via `dropped_invalid_pair` counter surfaced in `dropped{}` JSON and triggering `DONE_WITH_CONCERNS`; Example 4's open-`tool` portability remains valid.
8. ✅ All existing `kriolu-proofread` and `kriolu-audit` tests continue to pass; no regressions in spec 031, 035 behavior.

---

## References

- **RFC:** [0001-kriolu-human-override-detection](../../../docs/rfcs/0001-kriolu-human-override-detection.md) (Approved v3, 2026-05-21)
- **Sibling specs:** [031-kriolu-proofread-integration](../031-kriolu-proofread-integration/), [035-kriolu-contextual-integration](../035-kriolu-contextual-integration/)
- **Relevant ADRs:** [ADR-0009](../../../docs/adr/0009-llm-contextual-review-rule-namespace.md) (sibling load-bearing namespace contract); proposes ADR-0013
- **Skills:** `skola/skills/kriolu-proofread/`, `skola/skills/kriolu-audit/`
- **Hook (read-only reuse):** `skola/hooks/scripts/append_ledger.py`
- **Reuse matrix:** [reuse-matrix.md](reuse-matrix.md)
