"""End-to-end test for the pair-scoped lockout (spec 040 § FR-008).

Exercises the full propose_diffs.main() pipeline with three scenarios:

1. test_remove_diff_blocks_repromotion: pre-existing REMOVE diff in out_dir
   for `(funsun→funsan)` plus PROMOTE-crossing evidence for the same pair —
   the lockout suppresses PROMOTE emission.

2. test_delete_diff_restores_eligibility: delete the REMOVE diff between
   runs — PROMOTE re-emerges.

3. test_rule_id_locked_only_for_specific_pair: same rule_id, two distinct
   `(orig, corr)` pairs; lock one — the other still promotes.

Pair direction convention (spec 040 § FR-008): all `# Pair:` headers
(PROMOTE, REVISE, REMOVE) use the PROMOTE direction `<reject>→<canonical>`,
so the lockout's tuple comparison matches across action types.
"""

from __future__ import annotations

import json
import sys
from pathlib import Path

import pytest
from propose_diffs import PAIR_ARROW, main

# Fixture WITHOUT any canonical row — keeps the existing-canonical dedupe
# filter dormant so PROMOTE candidates flow through and the lockout's effect
# is the only signal we measure.
LEARNED_MD_FIXTURE_EMPTY = """# Learned Corrections

## Canonical forms

| Canonical | Reject | First seen | Evidence (ledger run-ids) | Notes |
|-----------|--------|-----------|---------------------------|-------|
| _none yet_ |  |  |  | First entry will come from a kriolu-audit run. |

## Preserved foreign terms

| Term | Source | Context | Evidence |
|------|--------|---------|----------|
| _none yet_ |  |  |  | First entry will come from a kriolu-audit run. |

## Disambiguation overrides

| Rule | Context override | Action | Evidence |
|------|------------------|--------|----------|
| _none yet_ |  |  | First entry will come from a kriolu-audit run. |
"""


def _promote_only_aggregate(
    *,
    rule="STYLE_CANONICAL",
    original="funsun",
    corrected="funsan",
    count=4,
    topics=("intro-python", "data-types", "control-flow"),
):
    pair_key = f"{original}{PAIR_ARROW}{corrected}"
    return {
        "rules": {
            rule: {
                "total": count,
                "by_verdict": {"auto_fixed": count},
                "topics": list(topics),
                "topic_count": len(topics),
                "token_pairs": {pair_key: count},
                "skipped_reasons": {},
                "contradiction_pairs": {},
                "run_ids": [f"r-aa{i:02d}" for i in range(count)],
                "tools": ["papia"],
            }
        },
        "totals": {"total_rows": count, "topics": list(topics)},
    }


def _setup(tmp_path: Path, aggregate: dict, learned_md: str = LEARNED_MD_FIXTURE_EMPTY):
    """Stage aggregate.json + references/learned-corrections.md; return
    (aggregate_path, refs_dir, out_dir). out_dir is NOT created (so the test
    can pre-seed it OR let main() create it)."""
    aggregate_path = tmp_path / "aggregate.json"
    aggregate_path.write_text(json.dumps(aggregate), encoding="utf-8")
    refs_dir = tmp_path / "refs"
    refs_dir.mkdir()
    (refs_dir / "learned-corrections.md").write_text(learned_md, encoding="utf-8")
    out_dir = tmp_path / "proposed-diffs"
    return aggregate_path, refs_dir, out_dir


def _run_main(
    monkeypatch: pytest.MonkeyPatch,
    aggregate_path: Path,
    refs_dir: Path,
    out_dir: Path,
):
    monkeypatch.setattr(
        sys,
        "argv",
        [
            "propose_diffs.py",
            "--aggregate",
            str(aggregate_path),
            "--references",
            str(refs_dir),
            "--out",
            str(out_dir),
            "--min-occurrences",
            "3",
            "--min-topics",
            "2",
        ],
    )
    assert main() == 0


def _diff_actions_and_pairs(out_dir: Path) -> list[tuple[str, str, str]]:
    """For each `*.diff` in out_dir, parse `(Action, original, corrected)`.
    Returns a list of tuples. Diffs missing headers are skipped."""
    from propose_diffs import parse_diff_pair

    out: list[tuple[str, str, str]] = []
    for p in sorted(out_dir.glob("*.diff")):
        text = p.read_text(encoding="utf-8")
        parsed = parse_diff_pair(text)
        if parsed is not None:
            out.append(parsed)
    return out


def _seed_remove_diff(
    out_dir: Path, *, original: str, corrected: str, filename: str = "000-existing-remove.diff"
):
    """Pre-seed a REMOVE diff (representing 'previous audit emitted this and
    the human hasn't acted on it yet'). The diff body is minimal but carries
    the headers the lockout parser needs."""
    out_dir.mkdir(exist_ok=True)
    (out_dir / filename).write_text(
        f"# Action: REMOVE\n"
        f"# Pair: {original}{PAIR_ARROW}{corrected}\n"
        "# Evidence: (pre-seeded by test fixture)\n"
        "--- a/references/learned-corrections.md\n"
        "+++ b/references/learned-corrections.md\n",
        encoding="utf-8",
    )


# ---- Tests ---------------------------------------------------------------


def test_remove_diff_blocks_repromotion(tmp_path, monkeypatch):
    """A pre-existing REMOVE diff for `(funsun, funsan)` suppresses PROMOTE
    re-emission for that pair, even though the aggregator's evidence still
    crosses the PROMOTE threshold."""
    aggregate = _promote_only_aggregate(original="funsun", corrected="funsan", count=4)
    aggregate_path, refs_dir, out_dir = _setup(tmp_path, aggregate)
    _seed_remove_diff(out_dir, original="funsun", corrected="funsan")

    _run_main(monkeypatch, aggregate_path, refs_dir, out_dir)

    emitted = _diff_actions_and_pairs(out_dir)
    # The pre-seeded REMOVE is still there; assert NO new PROMOTE for the
    # locked pair appeared.
    promotes = [(a, o, c) for (a, o, c) in emitted if a == "PROMOTE"]
    assert not any(o == "funsun" and c == "funsan" for (_, o, c) in promotes), (
        f"Lockout failed — PROMOTE emerged despite pending REMOVE: {promotes}"
    )


def test_delete_diff_restores_eligibility(tmp_path, monkeypatch):
    """After deleting the pending REMOVE diff, PROMOTE for the same pair
    re-emerges on the next audit run."""
    aggregate = _promote_only_aggregate(original="funsun", corrected="funsan", count=4)
    aggregate_path, refs_dir, out_dir = _setup(tmp_path, aggregate)
    _seed_remove_diff(out_dir, original="funsun", corrected="funsan")

    # First run: PROMOTE locked.
    _run_main(monkeypatch, aggregate_path, refs_dir, out_dir)
    first = _diff_actions_and_pairs(out_dir)
    assert not any(a == "PROMOTE" and o == "funsun" and c == "funsan" for (a, o, c) in first)

    # Human removed the REMOVE diff file (applied it or discarded it).
    (out_dir / "000-existing-remove.diff").unlink()

    # Second run: PROMOTE must re-emerge.
    _run_main(monkeypatch, aggregate_path, refs_dir, out_dir)
    second = _diff_actions_and_pairs(out_dir)
    assert any(a == "PROMOTE" and o == "funsun" and c == "funsan" for (a, o, c) in second), (
        f"PROMOTE should re-emerge after REMOVE diff is deleted; got {second}"
    )


def test_rule_id_locked_only_for_specific_pair(tmp_path, monkeypatch):
    """Same rule_id, two distinct `(orig, corr)` pairs; locking one must
    NOT suppress the other (lockout is pair-scoped, NOT rule-scoped)."""
    # Aggregate carries TWO promote-eligible pairs under the same rule.
    aggregate = {
        "rules": {
            "STYLE_CANONICAL": {
                "total": 8,
                "by_verdict": {"auto_fixed": 8},
                "topics": ["intro-python", "data-types", "control-flow"],
                "topic_count": 3,
                "token_pairs": {
                    f"funsun{PAIR_ARROW}funsan": 4,
                    f"kumesa{PAIR_ARROW}komesa": 4,
                },
                "skipped_reasons": {},
                "contradiction_pairs": {},
                "run_ids": ["r-aa01", "r-aa02", "r-aa03", "r-aa04"],
                "tools": ["papia"],
            }
        },
        "totals": {"total_rows": 8, "topics": []},
    }
    aggregate_path, refs_dir, out_dir = _setup(tmp_path, aggregate)

    # Seed REMOVE only for (funsun, funsan).
    _seed_remove_diff(out_dir, original="funsun", corrected="funsan")

    _run_main(monkeypatch, aggregate_path, refs_dir, out_dir)
    emitted = _diff_actions_and_pairs(out_dir)
    promotes = [(o, c) for (a, o, c) in emitted if a == "PROMOTE"]

    # funsun→funsan PROMOTE: locked, must NOT appear.
    assert ("funsun", "funsan") not in promotes, (
        f"Pair-scoped lockout failed for funsun→funsan: {promotes}"
    )
    # kumesa→komesa PROMOTE: unrelated pair under same rule, must still emit.
    assert ("kumesa", "komesa") in promotes, (
        f"Unrelated pair under same rule should still PROMOTE: {promotes}"
    )


def test_pre_existing_promote_without_pair_header_does_not_crash(tmp_path, monkeypatch, capsys):
    """A pre-Wave-2 PROMOTE diff lacking `# Action:`/`# Pair:` headers is
    tolerated: the lockout parser records it under `missing_pair_diffs` and
    the audit continues without crashing (FR-007 AC 5)."""
    aggregate = _promote_only_aggregate(original="funsun", corrected="funsan", count=4)
    aggregate_path, refs_dir, out_dir = _setup(tmp_path, aggregate)
    out_dir.mkdir()
    # Legacy diff with no headers.
    (out_dir / "000-legacy.diff").write_text(
        "# Evidence:\n# Legacy diff from before spec 040 shipped\n--- a/refs.md\n+++ b/refs.md\n",
        encoding="utf-8",
    )

    _run_main(monkeypatch, aggregate_path, refs_dir, out_dir)
    captured = capsys.readouterr()
    assert "000-legacy.diff" in captured.err or "lack a parseable" in captured.err

    # Legacy diff didn't lock anything, so PROMOTE still emerges.
    emitted = _diff_actions_and_pairs(out_dir)
    promotes = [(o, c) for (a, o, c) in emitted if a == "PROMOTE"]
    assert ("funsun", "funsan") in promotes, f"Legacy diff should not lock anything: {emitted}"
