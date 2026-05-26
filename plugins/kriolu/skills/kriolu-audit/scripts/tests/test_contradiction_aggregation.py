"""Unit tests for aggregate_ledger.py human_override + contradiction_pairs.

Covers spec 040 § FR-005 acceptance criteria:
- ac-1: KNOWN_VERDICTS includes `human_override`.
- ac-2: token-pair guard accepts `human_override`.
- ac-3: reason guard preserves `human_override` reasons.
- ac-4: contradiction_pairs field populated correctly.
- ac-5: invalid (tool, verdict) pairs dropped with dropped_invalid_pair counter.

ADR-0013 bidirectional pair table verified in both directions, including
Example 4 portability (`tool: "portu"` + `verdict: "auto_fixed"` aggregates).
"""

from __future__ import annotations

import json
from pathlib import Path

from aggregate_ledger import (
    KNOWN_VERDICTS,
    _extract_contradicted_run_id,
    aggregate_streaming,
    is_valid_pair,
)

# ---------------------------------------------------------------------------
# Pair validation (ADR-0013 table)
# ---------------------------------------------------------------------------


def test_known_verdicts_includes_human_override():
    assert "human_override" in KNOWN_VERDICTS


def test_human_tool_requires_human_override_verdict():
    assert is_valid_pair("human", "human_override") is True
    assert is_valid_pair("human", "auto_fixed") is False
    assert is_valid_pair("human", "llm_fixed") is False
    assert is_valid_pair("human", "skipped") is False
    assert is_valid_pair("human", "suggestion") is False


def test_human_override_verdict_requires_human_tool():
    assert is_valid_pair("human", "human_override") is True
    assert is_valid_pair("papia", "human_override") is False
    assert is_valid_pair("llm", "human_override") is False
    # Future linter trying to emit human_override → REJECTED.
    assert is_valid_pair("future-linter", "human_override") is False


def test_papia_verdicts():
    assert is_valid_pair("papia", "auto_fixed") is True
    assert is_valid_pair("papia", "skipped") is True
    assert is_valid_pair("papia", "suggestion") is True
    # papia doesn't emit llm_fixed.
    assert is_valid_pair("papia", "llm_fixed") is False


def test_llm_verdicts():
    assert is_valid_pair("llm", "llm_fixed") is True
    assert is_valid_pair("llm", "skipped") is True
    assert is_valid_pair("llm", "suggestion") is True
    # LLM doesn't emit auto_fixed (that's papia's mechanical lint).
    assert is_valid_pair("llm", "auto_fixed") is False


def test_example_4_portability_preserved():
    """A hypothetical Portuguese linter using `tool: 'portu'` must still
    aggregate — this is the load-bearing portability story from
    `kriolu-audit/EXAMPLES.md` § Example 4 that ADR-0013 explicitly preserves.
    """
    assert is_valid_pair("portu", "auto_fixed") is True
    assert is_valid_pair("portu", "llm_fixed") is True
    assert is_valid_pair("portu", "skipped") is True
    assert is_valid_pair("portu", "suggestion") is True
    # But not human_override (still tool=human only).
    assert is_valid_pair("portu", "human_override") is False


# ---------------------------------------------------------------------------
# Reason parser
# ---------------------------------------------------------------------------


def test_extract_contradicted_run_id():
    assert _extract_contradicted_run_id("contradicts:run-aa02f130c8e1") == "run-aa02f130c8e1"
    assert _extract_contradicted_run_id("contradicts:run-x") == "run-x"
    assert _extract_contradicted_run_id("contradicts:  run-x  ") == "run-x"


def test_extract_contradicted_run_id_returns_none_on_non_match():
    assert _extract_contradicted_run_id(None) is None
    assert _extract_contradicted_run_id("") is None
    assert _extract_contradicted_run_id("foreign-term") is None
    assert _extract_contradicted_run_id("preserve loanword") is None
    # Empty after prefix → None.
    assert _extract_contradicted_run_id("contradicts:") is None
    assert _extract_contradicted_run_id("contradicts:   ") is None


# ---------------------------------------------------------------------------
# End-to-end aggregation
# ---------------------------------------------------------------------------


def _write_ledger(tmp_path: Path, rows: list[dict]) -> Path:
    ledger = tmp_path / "ledger.jsonl"
    with ledger.open("w", encoding="utf-8") as f:
        for row in rows:
            f.write(json.dumps(row, ensure_ascii=False) + "\n")
    return ledger


def _base_row(**overrides):
    base = {
        "ts": "2026-05-21T17:42:00Z",
        "run_id": "run-base-000000",
        "topic": "intro-python",
        "file": "drafts/x.md",
        "tool": "papia",
        "rule_id": "CALQUE_MAS",
        "line": 1,
        "verdict": "auto_fixed",
        "original": "mas",
        "corrected": "ma",
        "reason": None,
        "papia_version": "0.1.3",
    }
    base.update(overrides)
    return base


def test_human_override_row_aggregates(tmp_path: Path):
    ledger = _write_ledger(
        tmp_path,
        [
            _base_row(
                run_id="run-h-1",
                tool="human",
                verdict="human_override",
                original="ma",  # post-fix value
                corrected="mas",  # human reverted to PT-borrowing
                reason="contradicts:run-base-000000",
                papia_version=None,
            ),
        ],
    )
    result, bad, unknown, invalid_pair = aggregate_streaming(ledger, since=None)
    assert bad == 0 and unknown == 0 and invalid_pair == 0
    rule = result["rules"]["CALQUE_MAS"]
    assert rule["by_verdict"]["human_override"] == 1
    # FR-005 ac-2: token-pair guard accepted the override row.
    assert rule["token_pairs"]["ma→mas"] == 1
    # FR-005 ac-3: reason guard preserved the contradicts:* string.
    assert "contradicts:run-base-000000" in rule["skipped_reasons"]


def test_contradiction_pairs_populated(tmp_path: Path):
    """FR-005 ac-4: contradiction_pairs field carries (count, run_ids,
    contradicted_run_ids, topics) for each override row pair."""
    ledger = _write_ledger(
        tmp_path,
        [
            _base_row(
                run_id="run-h-1",
                tool="human",
                verdict="human_override",
                original="ma",
                corrected="mas",
                reason="contradicts:run-orig-1",
                topic="topic-a",
                papia_version=None,
            ),
            _base_row(
                run_id="run-h-2",
                tool="human",
                verdict="human_override",
                original="ma",
                corrected="mas",
                reason="contradicts:run-orig-2",
                topic="topic-b",
                papia_version=None,
            ),
            _base_row(
                run_id="run-h-3",
                tool="human",
                verdict="human_override",
                original="ma",
                corrected="mas",
                reason="contradicts:run-orig-1",
                topic="topic-a",
                papia_version=None,
            ),
        ],
    )
    result, _, _, _ = aggregate_streaming(ledger, since=None)
    cp = result["rules"]["CALQUE_MAS"]["contradiction_pairs"]
    assert "ma→mas" in cp
    entry = cp["ma→mas"]
    assert entry["count"] == 3
    assert sorted(entry["run_ids"]) == ["run-h-1", "run-h-2", "run-h-3"]
    assert sorted(entry["contradicted_run_ids"]) == ["run-orig-1", "run-orig-2"]
    assert sorted(entry["topics"]) == ["topic-a", "topic-b"]


def test_contradiction_pairs_empty_when_no_overrides(tmp_path: Path):
    ledger = _write_ledger(tmp_path, [_base_row()])
    result, _, _, _ = aggregate_streaming(ledger, since=None)
    cp = result["rules"]["CALQUE_MAS"].get("contradiction_pairs", {})
    assert cp == {}


def test_invalid_pair_dropped_human_with_auto_fixed(tmp_path: Path):
    """tool='human' + verdict='auto_fixed' → dropped + counter increments."""
    ledger = _write_ledger(
        tmp_path,
        [
            _base_row(
                run_id="run-bad-1",
                tool="human",
                verdict="auto_fixed",
                original="mas",
                corrected="ma",
            ),
        ],
    )
    result, bad, unknown, invalid_pair = aggregate_streaming(ledger, since=None)
    assert bad == 0
    assert unknown == 0
    assert invalid_pair == 1
    # Row was dropped — no rule slot created.
    assert "CALQUE_MAS" not in result["rules"]


def test_invalid_pair_dropped_papia_with_human_override(tmp_path: Path):
    """tool='papia' + verdict='human_override' → dropped + counter increments."""
    ledger = _write_ledger(
        tmp_path,
        [
            _base_row(
                run_id="run-bad-2",
                tool="papia",
                verdict="human_override",
                original="ma",
                corrected="mas",
                reason="contradicts:run-x",
            ),
        ],
    )
    result, _, _, invalid_pair = aggregate_streaming(ledger, since=None)
    assert invalid_pair == 1


def test_invalid_pair_dropped_future_linter_with_human_override(tmp_path: Path):
    """Future linter trying to emit human_override → blocked + counted.

    This is the load-bearing case from the spec: without ADR-0013's
    bidirectional reservation, a `{"tool": "future-linter", "verdict":
    "human_override"}` row would silently land in contradiction_pairs
    without provenance the analyzer can trust.
    """
    ledger = _write_ledger(
        tmp_path,
        [
            _base_row(
                run_id="run-bad-3",
                tool="future-linter",
                verdict="human_override",
                original="ma",
                corrected="mas",
                reason="contradicts:run-x",
            ),
        ],
    )
    result, _, _, invalid_pair = aggregate_streaming(ledger, since=None)
    assert invalid_pair == 1


def test_portu_tool_auto_fixed_aggregates(tmp_path: Path):
    """Example 4 portability: hypothetical Portuguese linter with `tool:
    'portu'` still aggregates as auto_fixed. ADR-0013 is bidirectional
    only for human/human_override; the 'open' contract for other tools
    is preserved.
    """
    ledger = _write_ledger(
        tmp_path,
        [
            _base_row(
                run_id="run-pt-1",
                tool="portu",
                verdict="auto_fixed",
                rule_id="PORTU_RULE_X",
            ),
        ],
    )
    result, _, _, invalid_pair = aggregate_streaming(ledger, since=None)
    assert invalid_pair == 0
    assert "PORTU_RULE_X" in result["rules"]


def test_mixed_ledger_full_path(tmp_path: Path):
    """Realistic ledger with all four row classes:
    - papia auto_fixed (the canonical fix that built consensus)
    - llm llm_fixed (LLM confirmed)
    - llm skipped (LLM declined to fix)
    - human human_override (human reverted) ✕ 3 across 2 topics
    """
    ledger = _write_ledger(
        tmp_path,
        [
            # Build promotion evidence: mas→ma across 2 topics.
            _base_row(run_id="run-p1", tool="papia", verdict="auto_fixed", topic="t-a"),
            _base_row(run_id="run-p2", tool="papia", verdict="auto_fixed", topic="t-a"),
            _base_row(run_id="run-p3", tool="papia", verdict="auto_fixed", topic="t-b"),
            # LLM confirms.
            _base_row(run_id="run-l1", tool="llm", verdict="llm_fixed", topic="t-a"),
            # Skipped.
            _base_row(
                run_id="run-s1",
                tool="llm",
                verdict="skipped",
                original=None,
                corrected=None,
                reason="loanword: preserve as-is",
                topic="t-b",
            ),
            # Override evidence — 3 rows, 2 topics → would cross thresholds.
            _base_row(
                run_id="run-h1",
                tool="human",
                verdict="human_override",
                original="ma",
                corrected="mas",
                reason="contradicts:run-p1",
                topic="t-a",
                papia_version=None,
            ),
            _base_row(
                run_id="run-h2",
                tool="human",
                verdict="human_override",
                original="ma",
                corrected="mas",
                reason="contradicts:run-p2",
                topic="t-a",
                papia_version=None,
            ),
            _base_row(
                run_id="run-h3",
                tool="human",
                verdict="human_override",
                original="ma",
                corrected="mas",
                reason="contradicts:run-p3",
                topic="t-b",
                papia_version=None,
            ),
        ],
    )
    result, bad, unknown, invalid_pair = aggregate_streaming(ledger, since=None)
    assert bad == 0 and unknown == 0 and invalid_pair == 0
    rule = result["rules"]["CALQUE_MAS"]
    assert rule["by_verdict"]["auto_fixed"] == 3
    assert rule["by_verdict"]["llm_fixed"] == 1
    assert rule["by_verdict"]["skipped"] == 1
    assert rule["by_verdict"]["human_override"] == 3
    # token_pairs has BOTH directions: mas→ma (5 from agreement) and ma→mas (3 contradictions)
    assert rule["token_pairs"]["mas→ma"] == 4  # 3 papia + 1 llm
    assert rule["token_pairs"]["ma→mas"] == 3
    # contradiction_pairs separately tracks the override-side evidence.
    cp = rule["contradiction_pairs"]["ma→mas"]
    assert cp["count"] == 3
    assert sorted(cp["topics"]) == ["t-a", "t-b"]
    assert sorted(cp["contradicted_run_ids"]) == ["run-p1", "run-p2", "run-p3"]


def test_unknown_verdict_still_dropped(tmp_path: Path):
    """Forward-compat: unknown verdicts are still dropped with the existing
    unknown_verdict counter (not the new invalid_pair one)."""
    ledger = _write_ledger(
        tmp_path,
        [
            _base_row(verdict="some_future_verdict"),
        ],
    )
    result, bad, unknown, invalid_pair = aggregate_streaming(ledger, since=None)
    assert bad == 0
    assert unknown == 1
    assert invalid_pair == 0


def test_dropped_invalid_pair_in_output(tmp_path: Path):
    """End-to-end: dropped_invalid_pair surfaces in the result['dropped'] block."""
    ledger = _write_ledger(
        tmp_path,
        [
            _base_row(),  # valid
            _base_row(
                run_id="run-bad",
                tool="human",
                verdict="auto_fixed",
            ),
        ],
    )
    # The main() wrapper isn't called here, but the aggregator's return
    # tuple gives us the same data. Reconstruct what main() writes.
    result, bad, unknown, invalid_pair = aggregate_streaming(ledger, since=None)
    dropped = {
        "bad_rows": bad,
        "unknown_verdict_rows": unknown,
        "dropped_invalid_pair": invalid_pair,
    }
    assert dropped == {"bad_rows": 0, "unknown_verdict_rows": 0, "dropped_invalid_pair": 1}
