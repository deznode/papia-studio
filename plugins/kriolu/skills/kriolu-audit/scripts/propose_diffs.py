#!/usr/bin/env python3
"""
propose_diffs.py — Phase 3 of /kriolu-audit.

Read the aggregate JSON produced by aggregate_ledger.py and emit unified-diff
patches that propose additions to:
  - references/learned-corrections.md § Canonical forms
  - references/learned-corrections.md § Preserved foreign terms
  - references/common-errors.md (when a hotspot crosses thresholds, future use)

Each diff carries an "# Evidence:" header citing the run-ids that justified it.
Diffs without evidence are not written.

Promotion rules (see SKILL.md §Phase 2):
  - Canonical form: (orig→corr) seen ≥min_occurrences across ≥min_topics with
    no contradicting (orig→corr') pair. Promote to § Canonical forms.
  - Foreign term: `orig` seen as skipped ≥min_occurrences across ≥min_topics
    where the reason matches the FOREIGN_REASON_PATTERN. Promote to § Preserved
    foreign terms.

Dedupe: the script reads the current learned-corrections.md and skips any
candidate already present in its tables (matched by the canonical word).

Usage:
  propose_diffs.py --aggregate .kriolu/aggregate.json \
    --references ${CLAUDE_PLUGIN_ROOT}/skills/kriolu-proofread/references \
    --out proposed-diffs/ \
    [--min-occurrences 3] [--min-topics 2]
"""

from __future__ import annotations

import argparse
import json
import re
import sys
import unicodedata
from datetime import datetime, timezone
from pathlib import Path

from rule_namespace import is_papia_rule

FOREIGN_REASON_PATTERN = re.compile(
    r"preserve|loanword|english|portuguese|technical[\s_-]?term|proper[\s_-]?noun",
    re.IGNORECASE,
)

CANONICAL_HEADING = "## Canonical forms"
DISAMBIGUATION_HEADING = "## Disambiguation overrides"
FOREIGN_HEADING = "## Preserved foreign terms"
PLACEHOLDER_ROW = "| _none yet_ |"
LEARNED_CORRECTIONS_REL = "references/learned-corrections.md"

PAIR_ARROW = "→"  # U+2192 RIGHTWARDS ARROW; canonical separator in `# Pair:` headers.

# Header regexes for lockout parsing (FR-008). Tolerant: leading whitespace OK,
# arbitrary surrounding spaces around the arrow. Both sides NFC-normalized.
_ACTION_HEADER_RE = re.compile(r"^#\s*Action:\s*(PROMOTE|REVISE|REMOVE)\s*$")
_PAIR_HEADER_RE = re.compile(
    rf"^#\s*Pair:\s*(.+?)\s*{re.escape(PAIR_ARROW)}\s*(.+?)\s*$"
)


def _nfc(s: str) -> str:
    """Normalize to NFC. All `# Pair:` arrow sides go through this on write/read."""
    return unicodedata.normalize("NFC", s)


def parse_args() -> argparse.Namespace:
    p = argparse.ArgumentParser(description="Propose reference-file diffs from a kriolu audit aggregate.")
    p.add_argument("--aggregate", required=True, help="Path to aggregate.json")
    p.add_argument("--references", required=True, help="Path to kriolu-proofread/references/")
    p.add_argument("--out", required=True, help="Directory to write proposed diffs into")
    p.add_argument("--min-occurrences", type=int, default=3)
    p.add_argument("--min-topics", type=int, default=2)
    return p.parse_args()


def load_aggregate(path: Path) -> dict:
    with path.open("r", encoding="utf-8") as fh:
        return json.load(fh)


def _tokens_under_heading(learned_md: str, heading: str, header_marker: str) -> set[str]:
    """Return the first-column tokens under `heading`'s table, ignoring placeholder/header rows."""
    out: set[str] = set()
    in_section = False
    for line in learned_md.splitlines():
        if line.startswith(heading):
            in_section = True
            continue
        if not in_section:
            continue
        if line.startswith("## "):
            break
        if not line.startswith("|") or line.startswith(PLACEHOLDER_ROW):
            continue
        if header_marker in line or set(line.replace("|", "").strip()) <= {"-", " ", ":"}:
            continue
        cells = [c.strip() for c in line.strip().strip("|").split("|")]
        if cells and cells[0]:
            out.add(cells[0].strip("`"))
    return out


def existing_canonical_tokens(learned_md: str) -> set[str]:
    return _tokens_under_heading(learned_md, CANONICAL_HEADING, "Canonical")


def existing_foreign_tokens(learned_md: str) -> set[str]:
    return _tokens_under_heading(learned_md, FOREIGN_HEADING, "Term")


def detect_canonical_candidates(
    rules: dict,
    min_occurrences: int,
    min_topics: int,
    locked_pairs: set[tuple[str, str]] | None = None,
) -> list[dict]:
    """
    A canonical candidate is a (orig → corr) pair appearing as auto/llm-fixed
    that crosses thresholds and has no contradicting (orig → corr') pair.
    Returns a list of {"original", "corrected", "rule", "count", "topics", "run_ids"}.

    `locked_pairs`, if provided, filters out any candidate whose
    NFC-normalized `(original, corrected)` tuple is in the set. Used by the
    pair-scoped lockout (FR-008) so a pending REVISE/REMOVE diff suppresses
    re-promotion of the same pair on the next audit run.
    """
    locked: set[tuple[str, str]] = locked_pairs or set()
    # Build orig → {corrected → list of (rule, run_ids, topics)}.
    by_orig: dict[str, dict[str, dict]] = {}
    for rule, info in rules.items():
        run_ids = info.get("run_ids", [])
        topics = info.get("topics", [])
        for pair, count in info.get("token_pairs", {}).items():
            if "→" not in pair:
                continue
            orig, corr = pair.split("→", 1)
            slot = by_orig.setdefault(orig, {}).setdefault(
                corr, {"rule": rule, "count": 0, "topics": set(), "run_ids": set()}
            )
            slot["count"] += count
            slot["topics"].update(topics)
            slot["run_ids"].update(run_ids)

    out: list[dict] = []
    for orig, mapping in by_orig.items():
        if len(mapping) > 1:
            # Conflicting corrections for the same original — surface separately, do not promote.
            continue
        corr, slot = next(iter(mapping.items()))
        if (_nfc(orig), _nfc(corr)) in locked:
            continue
        if slot["count"] < min_occurrences:
            continue
        if len(slot["topics"]) < min_topics:
            continue
        out.append(
            {
                "original": orig,
                "corrected": corr,
                "rule": slot["rule"],
                "count": slot["count"],
                "topics": sorted(slot["topics"]),
                "run_ids": sorted(slot["run_ids"]),
            }
        )
    return out


def detect_foreign_candidates(
    rules: dict, min_occurrences: int, min_topics: int
) -> list[dict]:
    """
    A foreign-term candidate is `original` seen as skipped with a preservation
    reason across thresholds. We do not have `original` directly on skipped
    rows of the aggregate (token_pairs only includes fixed verdicts), so we
    rely on skipped_reasons + the originating token recorded in the ledger.
    Without re-reading the ledger we can still surface RULE-level hotspots
    whose dominant skipped reason looks like preservation; the candidate's
    `original` is filled by the human at review time.
    """
    out: list[dict] = []
    for rule, info in rules.items():
        # Foreign-term promotion is an LLM-contextual concern. Papia's mechanical
        # lint namespace (CALQUE_*/DIGRAPH_*/FUNC_*/ALUPEC_CHAR_*) flags encoding
        # issues, not loanwords — skip it.
        if is_papia_rule(rule):
            continue
        skipped = info.get("by_verdict", {}).get("skipped", 0)
        if skipped < min_occurrences:
            continue
        if len(info.get("topics", [])) < min_topics:
            continue
        reasons = info.get("skipped_reasons", {})
        preservation = sum(c for r, c in reasons.items() if FOREIGN_REASON_PATTERN.search(r))
        if preservation < min_occurrences:
            continue
        out.append(
            {
                "rule": rule,
                "skipped_count": skipped,
                "preservation_count": preservation,
                "topics": info.get("topics", []),
                "sample_reasons": sorted(reasons.keys())[:3],
                "run_ids": info.get("run_ids", []),
            }
        )
    return out


def detect_contradicted_promotions(
    rules: dict, min_occurrences: int, min_topics: int
) -> list[dict]:
    """
    A contradicted-promotion candidate is a (orig → corr) pair where the
    aggregator's `contradiction_pairs` field shows the human reverted the
    machine's fix often enough to suggest the canonical is wrong: ≥
    `min_occurrences` `human_override` rows across ≥`min_topics` distinct
    topics. Wave 1 ships this analyzer (spec 040 § FR-006 + RFC AN-8); the
    REVISE/REMOVE diff emission that consumes its output lands in Wave 2
    (FR-007).

    Per `(rule_id, orig, corr)` triple — multiple rule slots that share
    the same triple are merged so a canonical with the same `(orig, corr)`
    under different rule_ids accumulates correctly.

    Returns a list of dicts: `{"rule", "original", "corrected", "count",
    "topics", "run_ids", "contradicted_run_ids"}`. Wave 2's diff writers
    consume this list directly to emit REVISE/REMOVE diffs.
    """
    out: list[dict] = []
    for rule, info in rules.items():
        cps = info.get("contradiction_pairs", {})
        if not cps:
            continue
        for pair_key, cp in cps.items():
            if "→" not in pair_key:
                continue
            orig, corr = pair_key.split("→", 1)
            count = cp.get("count", 0)
            topics = cp.get("topics", [])
            if count < min_occurrences:
                continue
            if len(set(topics)) < min_topics:
                continue
            out.append(
                {
                    "rule": rule,
                    "original": orig,
                    "corrected": corr,
                    "count": count,
                    "topics": sorted(set(topics)),
                    "run_ids": sorted(set(cp.get("run_ids", []))),
                    "contradicted_run_ids": sorted(
                        set(cp.get("contradicted_run_ids", []))
                    ),
                }
            )
    return out


def _find_placeholder_under(lines: list[str], heading: str) -> int:
    """Locate the placeholder row whose nearest preceding `## ` heading is `heading`."""
    for i, line in enumerate(lines):
        if not line.startswith(PLACEHOLDER_ROW):
            continue
        for j in range(i - 1, -1, -1):
            if lines[j].startswith("## "):
                if lines[j].startswith(heading):
                    return i
                break
    raise RuntimeError(f"Placeholder row under {heading!r} not found in learned-corrections.md")


def _action_pair_headers(action: str, original: str, corrected: str) -> list[str]:
    """Emit the `# Action: ...` and `# Pair: a→b` lines. NFC-normalize both sides."""
    return [
        f"# Action: {action}",
        f"# Pair: {_nfc(original)}{PAIR_ARROW}{_nfc(corrected)}",
    ]


def _render_insertion_diff(
    learned_md: str,
    heading: str,
    new_row: str,
    evidence: list[str],
    headers: list[str] | None = None,
) -> str:
    """Build a unified diff that inserts `new_row` above the placeholder under `heading`.

    `headers` carries the `# Action:` + `# Pair:` lines (FR-007) and is prepended
    above the evidence block. Pass `None` for diffs that pre-date the header
    contract (test fixtures only).
    """
    lines = learned_md.splitlines(keepends=False)
    idx = _find_placeholder_under(lines, heading)

    hunk_start = max(0, idx - 3)
    hunk_end = min(len(lines), idx + 4)
    pre = lines[hunk_start:idx]
    post = lines[idx + 1 : hunk_end]
    old_len = len(pre) + 1 + len(post)
    new_len = old_len + 1

    diff: list[str] = []
    if headers:
        diff.extend(headers)
    diff.extend(evidence)
    diff.append(f"--- a/{LEARNED_CORRECTIONS_REL}")
    diff.append(f"+++ b/{LEARNED_CORRECTIONS_REL}")
    diff.append(f"@@ -{hunk_start + 1},{old_len} +{hunk_start + 1},{new_len} @@")
    for line in pre:
        diff.append(f" {line}")
    diff.append(f"+{new_row}")
    diff.append(f" {lines[idx]}")
    for line in post:
        diff.append(f" {line}")
    return "\n".join(diff) + "\n"


def _find_canonical_row(lines: list[str], canonical: str) -> tuple[int, str] | None:
    """Locate a row in `## Canonical forms` whose first cell matches `canonical`.

    Returns (line_index, row_text) or None if not found. Match is on the
    backtick-stripped first cell, NFC-normalized on both sides.
    """
    in_section = False
    target = _nfc(canonical)
    for i, line in enumerate(lines):
        if line.startswith(CANONICAL_HEADING):
            in_section = True
            continue
        if not in_section:
            continue
        if line.startswith("## "):
            return None
        if not line.startswith("|") or line.startswith(PLACEHOLDER_ROW):
            continue
        cells = [c.strip() for c in line.strip().strip("|").split("|")]
        if not cells:
            continue
        if "Canonical" in cells[0] or set(cells[0]) <= {"-", " ", ":"}:
            continue
        if _nfc(cells[0].strip("`")) == target:
            return i, line
    return None


def _parse_canonical_row(row: str) -> tuple[str, str] | None:
    """Return (canonical, reject) from a Canonical-forms table row, or None."""
    cells = [c.strip() for c in row.strip().strip("|").split("|")]
    if len(cells) < 2:
        return None
    return cells[0].strip("`"), cells[1].strip("`")


def _render_deletion_diff(
    learned_md: str,
    target_line_idx: int,
    headers: list[str],
    evidence: list[str],
) -> str:
    """Build a unified diff that deletes the line at `target_line_idx`."""
    lines = learned_md.splitlines(keepends=False)
    hunk_start = max(0, target_line_idx - 3)
    hunk_end = min(len(lines), target_line_idx + 4)
    pre = lines[hunk_start:target_line_idx]
    post = lines[target_line_idx + 1 : hunk_end]
    old_len = len(pre) + 1 + len(post)
    new_len = old_len - 1

    diff: list[str] = list(headers)
    diff.extend(evidence)
    diff.append(f"--- a/{LEARNED_CORRECTIONS_REL}")
    diff.append(f"+++ b/{LEARNED_CORRECTIONS_REL}")
    diff.append(f"@@ -{hunk_start + 1},{old_len} +{hunk_start + 1},{new_len} @@")
    for line in pre:
        diff.append(f" {line}")
    diff.append(f"-{lines[target_line_idx]}")
    for line in post:
        diff.append(f" {line}")
    return "\n".join(diff) + "\n"


def _render_replacement_diff(
    learned_md: str,
    target_line_idx: int,
    new_row: str,
    headers: list[str],
    evidence: list[str],
) -> str:
    """Build a unified diff that replaces line at `target_line_idx` with `new_row`."""
    lines = learned_md.splitlines(keepends=False)
    hunk_start = max(0, target_line_idx - 3)
    hunk_end = min(len(lines), target_line_idx + 4)
    pre = lines[hunk_start:target_line_idx]
    post = lines[target_line_idx + 1 : hunk_end]
    old_len = len(pre) + 1 + len(post)
    new_len = old_len  # one line out, one line in

    diff: list[str] = list(headers)
    diff.extend(evidence)
    diff.append(f"--- a/{LEARNED_CORRECTIONS_REL}")
    diff.append(f"+++ b/{LEARNED_CORRECTIONS_REL}")
    diff.append(f"@@ -{hunk_start + 1},{old_len} +{hunk_start + 1},{new_len} @@")
    for line in pre:
        diff.append(f" {line}")
    diff.append(f"-{lines[target_line_idx]}")
    diff.append(f"+{new_row}")
    for line in post:
        diff.append(f" {line}")
    return "\n".join(diff) + "\n"


def render_canonical_diff(cand: dict, learned_md: str) -> str:
    first_seen = datetime.now(timezone.utc).strftime("%Y-%m-%d")
    new_row = (
        f"| `{cand['corrected']}` | `{cand['original']}` | {first_seen} "
        f"| `{','.join(cand['run_ids'])}` "
        f"| {cand['count']} {cand['rule']} verdicts across {len(cand['topics'])} topics |"
    )
    headers = _action_pair_headers("PROMOTE", cand["original"], cand["corrected"])
    evidence = ["# Evidence:"]
    evidence.extend(f"#   - run-id {rid}" for rid in cand["run_ids"])
    evidence.extend(f"#   - topic {t}" for t in cand["topics"])
    evidence.append(
        f"# {cand['count']} {cand['rule']} verdicts across {len(cand['topics'])} topics, "
        f"0 contradictions"
    )
    evidence.append(
        f"# Promotion threshold: ≥{cand.get('min_occurrences', 3)} occurrences "
        f"across ≥{cand.get('min_topics', 2)} topics — MET"
    )
    return _render_insertion_diff(
        learned_md, CANONICAL_HEADING, new_row, evidence, headers=headers
    )


def render_remove_diff(cand: dict, learned_md: str) -> str | None:
    """Build a unified diff that deletes the matching canonical row from
    `## Canonical forms`. The contradicted-promotion candidate's `original`
    (machine's output that humans reverted away from) identifies the row.

    Returns None if no matching row is found — caller should skip emission.

    Headers carried (FR-007 / spec § Success Criterion 5):
    - `# Action: REMOVE`
    - `# Pair: <reject>→<canonical>`  — same direction as the PROMOTE this
      REMOVE undoes (`cand.corrected→cand.original`), so the lockout's tuple
      comparison against future PROMOTE candidates matches.
    - `# Evidence:` block citing the contradicting run-ids and topics.
    """
    lines = learned_md.splitlines(keepends=False)
    match = _find_canonical_row(lines, cand["original"])
    if match is None:
        return None
    target_idx, _row = match

    # Pair direction is PROMOTE-aligned: <reject>→<canonical> = corrected→original.
    headers = _action_pair_headers("REMOVE", cand["corrected"], cand["original"])
    evidence = ["# Evidence (contradicted promotion — humans reverted the canonical):"]
    evidence.extend(f"#   - override run-id {rid}" for rid in cand["run_ids"])
    evidence.extend(
        f"#   - contradicts run-id {rid}" for rid in cand.get("contradicted_run_ids", [])
    )
    evidence.extend(f"#   - topic {t}" for t in cand["topics"])
    evidence.append(
        f"# {cand['count']} human_override verdicts on rule {cand['rule']} "
        f"across {len(cand['topics'])} topics, threshold "
        f"≥{cand.get('min_occurrences', 3)}/≥{cand.get('min_topics', 2)} — MET"
    )
    return _render_deletion_diff(learned_md, target_idx, headers, evidence)


def render_revise_diff(cand: dict, learned_md: str) -> str | None:
    """Build a unified diff that REVISES the matching canonical row to use
    `cand.corrected` as the new Canonical (and pushes the old Canonical into
    the Reject column).

    Returns None if no matching row is found.

    Headers carried (FR-007):
    - `# Action: REVISE`
    - `# Pair: <existing_reject>→<old_canonical>` — locks the OLD pair from
      re-promotion. The existing reject is read from the learned-corrections.md
      row matching `cand.original`. If the existing reject is empty, falls
      back to `cand.corrected→cand.original` so lockout still anchors on the
      old canonical.
    - `# Evidence:` block citing the contradicting run-ids and topics.
    """
    lines = learned_md.splitlines(keepends=False)
    match = _find_canonical_row(lines, cand["original"])
    if match is None:
        return None
    target_idx, row_text = match

    parsed = _parse_canonical_row(row_text)
    existing_reject = parsed[1] if parsed and parsed[1] else cand["corrected"]

    first_seen = datetime.now(timezone.utc).strftime("%Y-%m-%d")
    new_row = (
        f"| `{cand['corrected']}` | `{cand['original']}` | {first_seen} "
        f"| `{','.join(cand['run_ids'])}` "
        f"| revised by {cand['count']} human_override verdicts "
        f"across {len(cand['topics'])} topics |"
    )
    # Lock the OLD pair (existing_reject→old_canonical), preserving PROMOTE direction.
    headers = _action_pair_headers("REVISE", existing_reject, cand["original"])
    evidence = ["# Evidence (contradicted promotion — humans converged on a different form):"]
    evidence.extend(f"#   - override run-id {rid}" for rid in cand["run_ids"])
    evidence.extend(
        f"#   - contradicts run-id {rid}" for rid in cand.get("contradicted_run_ids", [])
    )
    evidence.extend(f"#   - topic {t}" for t in cand["topics"])
    evidence.append(
        f"# {cand['count']} human_override verdicts on rule {cand['rule']} "
        f"across {len(cand['topics'])} topics, threshold "
        f"≥{cand.get('min_occurrences', 3)}/≥{cand.get('min_topics', 2)} — MET"
    )
    return _render_replacement_diff(learned_md, target_idx, new_row, headers, evidence)


def parse_diff_pair(diff_text: str) -> tuple[str, str, str] | None:
    """Parse the `# Action:` and `# Pair:` headers from a diff's first ~20 lines.

    Returns `(action, original, corrected)` with both sides NFC-normalized,
    or None if either header is missing/malformed. Used by the lockout parser
    (FR-008).
    """
    action: str | None = None
    pair: tuple[str, str] | None = None
    for line in diff_text.splitlines()[:20]:
        if action is None:
            m = _ACTION_HEADER_RE.match(line)
            if m:
                action = m.group(1)
                continue
        if pair is None:
            m = _PAIR_HEADER_RE.match(line)
            if m:
                pair = (_nfc(m.group(1)), _nfc(m.group(2)))
                continue
        if action and pair:
            break
    if action is None or pair is None:
        return None
    return action, pair[0], pair[1]


def read_locked_pairs(out_dir: Path) -> tuple[set[tuple[str, str]], list[str]]:
    """Scan `out_dir/*.diff` files for `# Action: REVISE|REMOVE` headers and
    return their NFC-normalized `(original, corrected)` pairs (FR-008).

    Returns `(locked_pairs, missing_pair_diffs)`. `missing_pair_diffs` carries
    the filenames of diff files that lacked a parseable `# Pair:` header — the
    caller logs a one-time warning and treats them as untracked (no lockout
    entry created).
    """
    locked: set[tuple[str, str]] = set()
    missing: list[str] = []
    if not out_dir.exists():
        return locked, missing
    for diff_path in sorted(out_dir.glob("*.diff")):
        try:
            text = diff_path.read_text(encoding="utf-8")
        except OSError:
            missing.append(diff_path.name)
            continue
        parsed = parse_diff_pair(text)
        if parsed is None:
            missing.append(diff_path.name)
            continue
        action, orig, corr = parsed
        if action in {"REVISE", "REMOVE"}:
            locked.add((orig, corr))
    return locked, missing


def render_foreign_diff(cand: dict, learned_md: str) -> str:
    new_row = (
        f"| `<term>` | `<source>` | `{cand['rule']} hotspot` "
        f"| `{','.join(cand['run_ids'][:5])}` |"
    )
    evidence = ["# Evidence (foreign-term hotspot; row needs human-completed term):"]
    evidence.extend(f"#   - run-id {rid}" for rid in cand["run_ids"][:10])
    evidence.extend(f"#   - topic {t}" for t in cand["topics"])
    evidence.append(
        f"# {cand['preservation_count']} skipped verdicts with preservation reasons "
        f"out of {cand['skipped_count']} total skips on rule {cand['rule']}"
    )
    evidence.append("# Sample reasons: " + "; ".join(cand["sample_reasons"]))
    return _render_insertion_diff(learned_md, FOREIGN_HEADING, new_row, evidence)


def main() -> int:
    args = parse_args()
    aggregate_path = Path(args.aggregate).resolve()
    refs_dir = Path(args.references).resolve()
    out_dir = Path(args.out).resolve()
    out_dir.mkdir(parents=True, exist_ok=True)

    aggregate = load_aggregate(aggregate_path)
    learned_path = refs_dir / "learned-corrections.md"
    if not learned_path.exists():
        sys.stderr.write(f"References file missing: {learned_path}\n")
        return 4
    learned_md = learned_path.read_text(encoding="utf-8")

    already_canonical = existing_canonical_tokens(learned_md)
    already_foreign = existing_foreign_tokens(learned_md)

    # FR-008 pair-scoped lockout: read existing diffs BEFORE writing this round's.
    # Pending REVISE/REMOVE diffs in `out_dir` suppress re-promotion of their
    # pair. Diffs lacking `# Pair:` are tolerated with a one-time stderr warning.
    locked_pairs, missing_pair_diffs = read_locked_pairs(out_dir)
    if missing_pair_diffs:
        sys.stderr.write(
            f"[WARN] {len(missing_pair_diffs)} diff(s) in {out_dir} lack a "
            f"parseable `# Action:`/`# Pair:` header — pre-Wave-2 emissions or "
            f"hand-authored diffs. Treated as untracked (no lockout entry).\n"
        )

    rules = aggregate.get("rules", {})
    canonical_cands = detect_canonical_candidates(
        rules, args.min_occurrences, args.min_topics, locked_pairs=locked_pairs
    )
    foreign_cands = detect_foreign_candidates(rules, args.min_occurrences, args.min_topics)
    contradicted_cands = detect_contradicted_promotions(
        rules, args.min_occurrences, args.min_topics
    )

    # Dedupe canonical candidates already promoted.
    canonical_cands = [
        c for c in canonical_cands if c["corrected"] not in already_canonical
    ]

    index_lines = [
        "# Proposed Diffs — INDEX",
        "",
        f"**Generated:** {datetime.now(timezone.utc).isoformat(timespec='seconds')}",
        f"**Aggregate:** `{aggregate_path}`",
        f"**Thresholds:** ≥{args.min_occurrences} occurrences across ≥{args.min_topics} topics",
        "",
    ]
    if locked_pairs:
        index_lines.append(
            f"**Lockout (FR-008):** {len(locked_pairs)} pair(s) pending — "
            "PROMOTE candidates for these pairs suppressed this round."
        )
        index_lines.append("")

    diff_count = 0
    if canonical_cands:
        index_lines.append("## Canonical-form additions")
        index_lines.append("")
        for cand in canonical_cands:
            diff_count += 1
            cand["min_occurrences"] = args.min_occurrences
            cand["min_topics"] = args.min_topics
            diff_text = render_canonical_diff(cand, learned_md)
            diff_path = out_dir / f"learned-corrections-{diff_count:03d}.diff"
            diff_path.write_text(diff_text, encoding="utf-8")
            index_lines.append(
                f"- `{diff_path.name}` — promote `{cand['corrected']}` (reject `{cand['original']}`) "
                f"— {cand['count']} verdicts across {len(cand['topics'])} topics"
            )
        index_lines.append("")
    else:
        index_lines.append("## Canonical-form additions")
        index_lines.append("")
        index_lines.append("_No promotable canonical-form patterns this round._")
        index_lines.append("")

    if foreign_cands:
        index_lines.append("## Preserved foreign-term hotspots (need human term fill-in)")
        index_lines.append("")
        for cand in foreign_cands:
            diff_count += 1
            diff_text = render_foreign_diff(cand, learned_md)
            diff_path = out_dir / f"learned-corrections-{diff_count:03d}.diff"
            diff_path.write_text(diff_text, encoding="utf-8")
            index_lines.append(
                f"- `{diff_path.name}` — {cand['rule']}: {cand['preservation_count']} preservation skips "
                f"across {len(cand['topics'])} topics; fill in the term before applying"
            )
        index_lines.append("")
    else:
        index_lines.append("## Preserved foreign-term hotspots")
        index_lines.append("")
        index_lines.append("_No promotable foreign-term hotspots this round._")
        index_lines.append("")

    # Contradicted promotions (Wave 2 / FR-007). Per (rule, original, corrected)
    # candidate, decide REVISE vs REMOVE: REMOVE if the human's value matches
    # the existing Reject column (pure revert); REVISE if a different value
    # dominates. If the canonical isn't in learned-corrections.md, skip.
    contradicted_emitted: list[dict] = []
    if contradicted_cands:
        index_lines.append("## Contradicted promotions")
        index_lines.append("")
        for cand in contradicted_cands:
            cand["min_occurrences"] = args.min_occurrences
            cand["min_topics"] = args.min_topics
            lines = learned_md.splitlines(keepends=False)
            match = _find_canonical_row(lines, cand["original"])
            if match is None:
                # Nothing to demote — canonical never made it into the table.
                # Surface in the index so reviewers know the contradiction
                # crossed threshold even though there's no row to act on.
                index_lines.append(
                    f"- _untracked_ — `{cand['original']}`{PAIR_ARROW}`{cand['corrected']}` "
                    f"({cand['count']} overrides across {len(cand['topics'])} topics) — "
                    "no matching row in learned-corrections.md"
                )
                continue
            _, row_text = match
            parsed = _parse_canonical_row(row_text)
            existing_reject = parsed[1] if parsed else ""
            action = "REMOVE" if _nfc(cand["corrected"]) == _nfc(existing_reject) else "REVISE"
            if action == "REMOVE":
                diff_text = render_remove_diff(cand, learned_md)
            else:
                diff_text = render_revise_diff(cand, learned_md)
            if diff_text is None:
                continue  # Defensive — match returned a row, so this shouldn't trigger.
            diff_count += 1
            diff_path = out_dir / f"learned-corrections-{diff_count:03d}.diff"
            diff_path.write_text(diff_text, encoding="utf-8")
            contradicted_emitted.append(
                {
                    "diff": diff_path.name,
                    "action": action,
                    "rule": cand["rule"],
                    "original": cand["original"],
                    "corrected": cand["corrected"],
                    "count": cand["count"],
                    "topics": cand["topics"],
                }
            )
            index_lines.append(
                f"- `{diff_path.name}` — {action} `{cand['original']}`"
                f"{PAIR_ARROW}`{cand['corrected']}` "
                f"({cand['count']} overrides across {len(cand['topics'])} topics)"
            )
        index_lines.append("")
    else:
        index_lines.append("## Contradicted promotions")
        index_lines.append("")
        index_lines.append("_No contradicted promotions this round._")
        index_lines.append("")

    if diff_count == 0:
        index_lines.append("---")
        index_lines.append("")
        index_lines.append("No promotable patterns this round.")

    (out_dir / "INDEX.md").write_text("\n".join(index_lines) + "\n", encoding="utf-8")

    summary = {
        "diff_count": diff_count,
        "canonical_candidates": len(canonical_cands),
        "foreign_candidates": len(foreign_cands),
        "contradicted_emitted": contradicted_emitted,
        "locked_pairs": sorted(f"{o}{PAIR_ARROW}{c}" for o, c in locked_pairs),
        "missing_pair_diffs": missing_pair_diffs,
        "already_promoted_canonical": sorted(already_canonical),
        "already_promoted_foreign": sorted(already_foreign),
        "out_dir": str(out_dir),
    }
    json.dump(summary, sys.stdout, indent=2, sort_keys=True)
    sys.stdout.write("\n")
    return 0


if __name__ == "__main__":
    sys.exit(main())
