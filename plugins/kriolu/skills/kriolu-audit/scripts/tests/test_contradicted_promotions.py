"""Unit tests for detect_contradicted_promotions in propose_diffs.py.

Wave 1 tests against fixture aggregates per spec 040 § FR-006 + RFC AN-8.
No end-to-end diff emission yet — that lands in Wave 2 (FR-007).

The analyzer's contract:
- Input: aggregate `rules` dict (output of aggregate_ledger.py)
- Output: list of {rule, original, corrected, count, topics, run_ids,
  contradicted_run_ids} for each (rule × pair) whose contradiction_pairs
  count crosses ≥min_occurrences AND topics ≥min_topics.
"""

from __future__ import annotations

from propose_diffs import detect_contradicted_promotions


def _rules_with_contradiction(
    *,
    rule="CALQUE_MAS",
    pair="ma→mas",
    count=3,
    topics=("t-a", "t-b"),
    run_ids=("run-h1", "run-h2", "run-h3"),
    contradicted_run_ids=("run-orig-1", "run-orig-2"),
):
    """Build a minimal aggregate `rules` dict with one contradiction entry."""
    return {
        rule: {
            "total": count,
            "by_verdict": {"human_override": count},
            "topics": list(topics),
            "topic_count": len(topics),
            "token_pairs": {pair: count},
            "skipped_reasons": {},
            "contradiction_pairs": {
                pair: {
                    "count": count,
                    "run_ids": list(run_ids),
                    "contradicted_run_ids": list(contradicted_run_ids),
                    "topics": list(topics),
                }
            },
            "run_ids": list(run_ids),
            "tools": ["human"],
        }
    }


def test_threshold_crossed_emits_candidate():
    rules = _rules_with_contradiction(count=3, topics=("t-a", "t-b"))
    candidates = detect_contradicted_promotions(rules, min_occurrences=3, min_topics=2)
    assert len(candidates) == 1
    cand = candidates[0]
    assert cand["rule"] == "CALQUE_MAS"
    assert cand["original"] == "ma"
    assert cand["corrected"] == "mas"
    assert cand["count"] == 3
    assert sorted(cand["topics"]) == ["t-a", "t-b"]
    assert sorted(cand["contradicted_run_ids"]) == ["run-orig-1", "run-orig-2"]


def test_count_below_threshold_skipped():
    rules = _rules_with_contradiction(count=2, topics=("t-a", "t-b"))
    candidates = detect_contradicted_promotions(rules, min_occurrences=3, min_topics=2)
    assert candidates == []


def test_topics_below_threshold_skipped():
    rules = _rules_with_contradiction(count=5, topics=("t-a",))  # only 1 topic
    candidates = detect_contradicted_promotions(rules, min_occurrences=3, min_topics=2)
    assert candidates == []


def test_multiple_pairs_same_rule_each_evaluated_separately():
    """Same rule, two distinct (orig, corr) pairs — each evaluated against
    the threshold independently."""
    rules = {
        "CALQUE_MAS": {
            "total": 6,
            "by_verdict": {"human_override": 6},
            "topics": ["t-a", "t-b"],
            "topic_count": 2,
            "token_pairs": {},
            "skipped_reasons": {},
            "contradiction_pairs": {
                # Crosses threshold
                "ma→mas": {
                    "count": 3,
                    "run_ids": ["run-h1", "run-h2", "run-h3"],
                    "contradicted_run_ids": ["run-orig-1"],
                    "topics": ["t-a", "t-b"],
                },
                # Below threshold (only 1 topic)
                "ka→nau": {
                    "count": 4,
                    "run_ids": ["run-x1", "run-x2", "run-x3", "run-x4"],
                    "contradicted_run_ids": ["run-orig-2"],
                    "topics": ["t-only-one"],
                },
            },
            "run_ids": [],
            "tools": ["human"],
        }
    }
    candidates = detect_contradicted_promotions(rules, min_occurrences=3, min_topics=2)
    # Only ma→mas qualifies; ka→nau has only 1 topic.
    assert len(candidates) == 1
    assert candidates[0]["original"] == "ma"
    assert candidates[0]["corrected"] == "mas"


def test_multiple_rules_each_evaluated_separately():
    """Different rules can each produce their own contradiction candidates."""
    rules = {
        "CALQUE_MAS": _rules_with_contradiction(
            rule="CALQUE_MAS", pair="ma→mas", count=3, topics=("t-a", "t-b")
        )["CALQUE_MAS"],
        "CANONICAL_FORM": _rules_with_contradiction(
            rule="CANONICAL_FORM", pair="tudu→tudo", count=4, topics=("t-c", "t-d", "t-e")
        )["CANONICAL_FORM"],
    }
    candidates = detect_contradicted_promotions(rules, min_occurrences=3, min_topics=2)
    assert len(candidates) == 2
    rules_returned = {c["rule"] for c in candidates}
    assert rules_returned == {"CALQUE_MAS", "CANONICAL_FORM"}


def test_no_contradiction_pairs_no_candidates():
    """A rule without `contradiction_pairs` (only auto_fixed/llm_fixed
    evidence) produces zero contradiction candidates."""
    rules = {
        "CALQUE_MAS": {
            "total": 5,
            "by_verdict": {"auto_fixed": 5},
            "topics": ["t-a", "t-b"],
            "topic_count": 2,
            "token_pairs": {"mas→ma": 5},
            "skipped_reasons": {},
            "contradiction_pairs": {},
            "run_ids": ["run-p1"],
            "tools": ["papia"],
        }
    }
    candidates = detect_contradicted_promotions(rules, min_occurrences=3, min_topics=2)
    assert candidates == []


def test_empty_rules_dict_returns_empty():
    assert detect_contradicted_promotions({}, min_occurrences=3, min_topics=2) == []


def test_custom_thresholds_respected():
    """Tighter thresholds (≥5/≥3) reject what default (≥3/≥2) accepts."""
    rules = _rules_with_contradiction(count=3, topics=("t-a", "t-b"))
    # Default thresholds → accepted.
    assert len(detect_contradicted_promotions(rules, 3, 2)) == 1
    # Tighter occurrences → rejected.
    assert detect_contradicted_promotions(rules, 5, 2) == []
    # Tighter topics → rejected.
    assert detect_contradicted_promotions(rules, 3, 3) == []


def test_run_ids_and_contradicted_run_ids_deduplicated():
    """If the same run_id appears multiple times in inputs, the candidate
    output dedupes them (sorted list of unique values)."""
    rules = {
        "CALQUE_MAS": {
            "total": 4,
            "by_verdict": {"human_override": 4},
            "topics": ["t-a", "t-b"],
            "contradiction_pairs": {
                "ma→mas": {
                    "count": 4,
                    "run_ids": ["run-h1", "run-h2", "run-h1", "run-h3"],  # dup run-h1
                    "contradicted_run_ids": ["run-orig-1", "run-orig-1"],  # dup
                    "topics": ["t-a", "t-b", "t-a"],  # dup t-a
                }
            },
            "run_ids": [],
            "tools": ["human"],
        }
    }
    candidates = detect_contradicted_promotions(rules, 3, 2)
    assert len(candidates) == 1
    cand = candidates[0]
    assert cand["run_ids"] == ["run-h1", "run-h2", "run-h3"]
    assert cand["contradicted_run_ids"] == ["run-orig-1"]
    assert cand["topics"] == ["t-a", "t-b"]


def test_malformed_pair_key_skipped():
    """A pair_key missing the '→' separator is silently skipped (defensive
    — shouldn't happen in practice but the analyzer doesn't crash)."""
    rules = {
        "CALQUE_MAS": {
            "contradiction_pairs": {
                "malformed_no_arrow": {
                    "count": 10,
                    "run_ids": [],
                    "contradicted_run_ids": [],
                    "topics": ["x", "y"],
                },
                "ma→mas": {
                    "count": 3,
                    "run_ids": [],
                    "contradicted_run_ids": [],
                    "topics": ["x", "y"],
                },
            },
        }
    }
    candidates = detect_contradicted_promotions(rules, 3, 2)
    assert len(candidates) == 1
    assert candidates[0]["original"] == "ma"
    assert candidates[0]["corrected"] == "mas"
