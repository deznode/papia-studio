#!/usr/bin/env python3
"""
aggregate_ledger.py — Phase 1 of /kriolu-audit.

Read a JSONL ledger of kriolu-proofread findings and produce an aggregate JSON
report grouped by (rule_id × verdict × topic). Stdlib only.

Ledger row schema (one JSON object per line):
  {
    "ts": "ISO-8601 string",
    "run_id": "string",
    "topic": "string or null",
    "file": "string (repo-relative path)",
    "tool": "papia | llm | <other>",
    "rule_id": "string (e.g. ALUPEC_DIGRAPH_TX, STYLE_CANONICAL)",
    "line": int or null,
    "verdict": "auto_fixed | llm_fixed | skipped | suggestion",
    "original": "string or null",
    "corrected": "string or null",
    "reason": "string or null",
    "papia_version": "string or null"
  }

Output (stdout JSON) shape — see SKILL.md §Phase 1 for the contract.

Forward-compat rule: rows with an unknown verdict are skipped with a stderr
warning; the aggregate still completes on the known rows.

Usage:
  aggregate_ledger.py --ledger .kriolu/ledger.jsonl [--since YYYY-MM-DD]
"""

from __future__ import annotations

import argparse
import json
import sys
from collections import defaultdict
from datetime import UTC, datetime
from pathlib import Path

KNOWN_VERDICTS = {"auto_fixed", "llm_fixed", "skipped", "suggestion", "human_override"}
REQUIRED_FIELDS = ("ts", "run_id", "tool", "rule_id", "verdict")

# Per spec 040 / ADR-0013 — bidirectional `(tool, verdict)` pair reservation.
# Closed pairs:
#   - tool="human" iff verdict="human_override" (both directions)
#   - tool="papia" → verdict in {auto_fixed, skipped, suggestion}
#   - tool="llm"   → verdict in {llm_fixed,  skipped, suggestion}
# Open contract: any other tool may emit the four pre-human_override
# verdicts (preserves EXAMPLES.md Example 4's portability story — e.g.
# `tool: "portu"` for a hypothetical Portuguese linter).
_NONHUMAN_OPEN_VERDICTS = {"auto_fixed", "llm_fixed", "skipped", "suggestion"}
_PAPIA_VERDICTS = {"auto_fixed", "skipped", "suggestion"}
_LLM_VERDICTS = {"llm_fixed", "skipped", "suggestion"}


def is_valid_pair(tool: str, verdict: str) -> bool:
    """Check `(tool, verdict)` against the ADR-0013 reservation table.

    Returns False for rows that violate the bidirectional reservation;
    the caller drops them and increments `dropped_invalid_pair`.
    """
    if verdict == "human_override":
        return tool == "human"
    if tool == "human":
        return verdict == "human_override"
    if tool == "papia":
        return verdict in _PAPIA_VERDICTS
    if tool == "llm":
        return verdict in _LLM_VERDICTS
    # Any other tool — open contract for future linters (Example 4).
    return verdict in _NONHUMAN_OPEN_VERDICTS


def _extract_contradicted_run_id(reason: str | None) -> str | None:
    """Parse `contradicts:<run-id>` out of a `reason` field.

    Override rows carry `reason: "contradicts:<original-run-id>"` per
    spec 040 § FR-004 to link the human's revert back to the machine
    fix it contradicted. Returns the `<run-id>` or None if the reason
    doesn't follow the expected shape.
    """
    if not reason or not reason.startswith("contradicts:"):
        return None
    rest = reason[len("contradicts:") :].strip()
    return rest or None


def parse_args() -> argparse.Namespace:
    p = argparse.ArgumentParser(description="Aggregate a kriolu-proofread ledger.")
    p.add_argument("--ledger", required=True, help="Path to .kriolu/ledger.jsonl")
    p.add_argument("--since", help="ISO date (YYYY-MM-DD); skip rows older than this")
    return p.parse_args()


def parse_since(value: str | None) -> datetime | None:
    if not value:
        return None
    try:
        return datetime.strptime(value, "%Y-%m-%d").replace(tzinfo=UTC)
    except ValueError as e:
        sys.stderr.write(f"--since must be YYYY-MM-DD: {e}\n")
        sys.exit(2)


def parse_ts(raw: str) -> datetime | None:
    if not raw:
        return None
    try:
        if raw.endswith("Z"):
            raw = raw[:-1] + "+00:00"
        return datetime.fromisoformat(raw)
    except ValueError:
        return None


def discover_ledger_files(arg_path: Path) -> list[Path]:
    """Resolve --ledger to the set of files to read.

    Accepts either a directory (glob `ledger*.jsonl` inside) or a file path
    (read the file plus rotated siblings `ledger-*.jsonl` in the same dir).

    Resolve to an absolute path first: a bare relative path (e.g.
    `Path("ledger.jsonl")`) has parent `Path(".")`, which would glob against the
    process CWD rather than the intended state dir. `main()` already resolves,
    but harden the function so direct/programmatic callers can't silently search
    the wrong directory.
    """
    arg_path = arg_path.resolve()
    if arg_path.is_dir():
        return sorted(arg_path.glob("ledger*.jsonl"))
    parent = arg_path.parent if arg_path.parent != Path() else Path(".")
    siblings = sorted(parent.glob("ledger*.jsonl")) if parent.is_dir() else []
    if arg_path.exists() and arg_path not in siblings:
        siblings.append(arg_path)
    return [p for p in siblings if p.exists()]


def aggregate_streaming(path: Path, since: datetime | None) -> tuple[dict, int, int, int]:
    """Single-pass parse → validate → since-filter → accumulate.

    Returns (aggregate, dropped_bad_rows, dropped_unknown_verdict_rows,
    dropped_invalid_pair_rows). Avoids materializing the row list — peak
    memory is O(rules + topics), not O(rows).
    """
    files = discover_ledger_files(path)
    if not files:
        sys.stderr.write(f"Ledger not found: {path}\n")
        sys.exit(3)

    by_rule: dict[str, dict] = {}
    topics: set[str] = set()
    first_ts: str | None = None
    last_ts: str | None = None
    total_rows = 0
    bad = 0
    unknown = 0
    invalid_pair = 0

    for file_path in files:
        try:
            fh_ctx = file_path.open("r", encoding="utf-8")
        except OSError as e:
            sys.stderr.write(f"[WARN] cannot open {file_path}: {e}; skipping\n")
            continue
        with fh_ctx as fh:
            for lineno, line in enumerate(fh, start=1):
                line = line.strip()
                if not line:
                    continue
                try:
                    row = json.loads(line)
                except json.JSONDecodeError as e:
                    sys.stderr.write(f"[WARN] {file_path}:{lineno}: bad JSON ({e}); skipping\n")
                    bad += 1
                    continue

                missing = [f for f in REQUIRED_FIELDS if f not in row]
                if missing:
                    sys.stderr.write(
                        f"[WARN] {file_path}:{lineno}: missing fields {missing}; skipping\n"
                    )
                    bad += 1
                    continue

                if row["verdict"] not in KNOWN_VERDICTS:
                    sys.stderr.write(
                        f"[WARN] {file_path}:{lineno}: unknown verdict {row['verdict']!r}; "
                        f"skipping (known: {sorted(KNOWN_VERDICTS)})\n"
                    )
                    unknown += 1
                    continue

                # ADR-0013 (tool, verdict) pair validation. Rows that violate
                # the bidirectional reservation are dropped — e.g. a future
                # `tool: "future-linter"` emitting `verdict: "human_override"`
                # would silently slip through without this guard.
                if not is_valid_pair(row.get("tool", ""), row["verdict"]):
                    sys.stderr.write(
                        f"[WARN] {file_path}:{lineno}: invalid (tool, verdict) pair "
                        f"({row.get('tool')!r}, {row['verdict']!r}); see ADR-0013\n"
                    )
                    invalid_pair += 1
                    continue

                if since:
                    ts_dt = parse_ts(row.get("ts", ""))
                    if ts_dt is None or ts_dt < since:
                        continue

                total_rows += 1
                rule = row["rule_id"]
                topic = row.get("topic") or "(none)"
                topics.add(topic)
                ts = row.get("ts")
                if ts:
                    if first_ts is None or ts < first_ts:
                        first_ts = ts
                    if last_ts is None or ts > last_ts:
                        last_ts = ts

                slot = by_rule.setdefault(
                    rule,
                    {
                        "total": 0,
                        "by_verdict": defaultdict(int),
                        "topics": set(),
                        "token_pairs": defaultdict(int),
                        "skipped_reasons": defaultdict(int),
                        "run_ids": set(),
                        "tools": set(),
                        # New per spec 040 § FR-005 / FR-006: tracks
                        # (orig, corr) pairs from `human_override` rows
                        # so the analyzer can detect contradicted
                        # promotions. Keyed by `f"{orig}→{corr}"` to
                        # match the token_pairs serialization shape.
                        "contradiction_pairs": defaultdict(
                            lambda: {
                                "count": 0,
                                "run_ids": set(),
                                "contradicted_run_ids": set(),
                                "topics": set(),
                            }
                        ),
                    },
                )
                slot["total"] += 1
                slot["by_verdict"][row["verdict"]] += 1
                slot["topics"].add(topic)
                slot["run_ids"].add(row["run_id"])
                slot["tools"].add(row.get("tool", "unknown"))

                orig = row.get("original")
                corr = row.get("corrected")
                # Token-pair accumulation now includes `human_override`
                # (spec 040 § FR-005 ac-2). Override rows' (orig, corr)
                # pairs carry the human's view of the canonical token;
                # the analyzer (detect_contradicted_promotions in
                # propose_diffs.py) cross-references with
                # contradiction_pairs to distinguish "agreement" from
                # "contradiction" evidence.
                if (
                    orig
                    and corr
                    and row["verdict"] in {"auto_fixed", "llm_fixed", "human_override"}
                ):
                    slot["token_pairs"][f"{orig}→{corr}"] += 1

                reason = row.get("reason")
                # Reason guard preserves `contradicts:<run-id>` strings
                # alongside the existing `skipped` reason accumulation
                # (spec 040 § FR-005 ac-3).
                if reason and row["verdict"] in {"skipped", "human_override"}:
                    slot["skipped_reasons"][reason] += 1

                # Populate contradiction_pairs from override rows. The
                # analyzer's ≥3/≥2 threshold runs against (count,
                # len(topics)) here.
                if row["verdict"] == "human_override" and orig and corr:
                    pair_key = f"{orig}→{corr}"
                    cp = slot["contradiction_pairs"][pair_key]
                    cp["count"] += 1
                    cp["run_ids"].add(row["run_id"])
                    cp["topics"].add(topic)
                    contradicted = _extract_contradicted_run_id(reason)
                    if contradicted:
                        cp["contradicted_run_ids"].add(contradicted)

    out_rules: dict[str, dict] = {}
    for rule, slot in by_rule.items():
        # Serialize contradiction_pairs — sets become sorted lists for
        # deterministic JSON output.
        cp_out: dict[str, dict] = {}
        for pair_key, cp in slot["contradiction_pairs"].items():
            cp_out[pair_key] = {
                "count": cp["count"],
                "run_ids": sorted(cp["run_ids"]),
                "contradicted_run_ids": sorted(cp["contradicted_run_ids"]),
                "topics": sorted(cp["topics"]),
            }
        out_rules[rule] = {
            "total": slot["total"],
            "by_verdict": {v: slot["by_verdict"].get(v, 0) for v in KNOWN_VERDICTS},
            "topics": sorted(slot["topics"]),
            "topic_count": len(slot["topics"]),
            "token_pairs": dict(slot["token_pairs"]),
            "skipped_reasons": dict(slot["skipped_reasons"]),
            "contradiction_pairs": cp_out,
            "run_ids": sorted(slot["run_ids"]),
            "tools": sorted(slot["tools"]),
        }

    return (
        {
            "total_rows": total_rows,
            "row_range": {"first_ts": first_ts, "last_ts": last_ts},
            "topics": sorted(topics),
            "rules": out_rules,
        },
        bad,
        unknown,
        invalid_pair,
    )


def main() -> int:
    args = parse_args()
    since = parse_since(args.since)
    ledger_path = Path(args.ledger).resolve()

    result, bad, unknown, invalid_pair = aggregate_streaming(ledger_path, since)
    result["ledger_path"] = str(ledger_path)
    result["since"] = args.since
    result["dropped"] = {
        "bad_rows": bad,
        "unknown_verdict_rows": unknown,
        # Spec 040 § FR-005 ac-5: surfaces ADR-0013 (tool, verdict)
        # pair violations so the audit's DONE_WITH_CONCERNS logic can
        # fire when it's non-zero.
        "dropped_invalid_pair": invalid_pair,
    }

    json.dump(result, sys.stdout, indent=2, sort_keys=True)
    sys.stdout.write("\n")
    return 0


if __name__ == "__main__":
    sys.exit(main())
