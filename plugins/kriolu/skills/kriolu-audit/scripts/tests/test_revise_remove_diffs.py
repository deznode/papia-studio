"""Unit tests for Wave 2 REVISE / REMOVE diff writers and `# Action` / `# Pair`
header backfill (spec 040 § FR-007).

Acceptance criteria covered:
- REVISE diff carries `# Action: REVISE` and `# Pair: <reject>→<canonical>` above evidence.
- REMOVE diff carries the same headers under its action.
- New PROMOTE emissions backfill `# Pair:` (regression for `render_canonical_diff`).
- Pre-existing PROMOTE without `# Pair:` doesn't crash the lockout parser.
- Arrow sides are NFC-normalized on write and on parse.

# Pair direction convention (spec 040 § FR-008): all diffs use the PROMOTE
direction (`<reject>→<canonical>`) so the lockout's tuple comparison against
future PROMOTE candidates matches. REMOVE writes `<cand.corrected>→<cand.original>`
(human's revert value → canonical being demoted); REVISE writes
`<existing_reject_in_table>→<cand.original>` (preserved old pair).
"""

from __future__ import annotations

import unicodedata

import pytest

from propose_diffs import (
    PAIR_ARROW,
    parse_diff_pair,
    read_locked_pairs,
    render_canonical_diff,
    render_remove_diff,
    render_revise_diff,
)


# Minimal learned-corrections.md fixture: one canonical row + the placeholder
# row that render_canonical_diff inserts above.
LEARNED_MD_FIXTURE = """# Learned Corrections

## Canonical forms

| Canonical | Reject | First seen | Evidence (ledger run-ids) | Notes |
|-----------|--------|-----------|---------------------------|-------|
| `funsan` | `funsun` | 2026-05-10 | `r-aa01,r-aa02,r-aa03` | 3 llm_fixed verdicts |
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


def _contradiction_candidate(
    *,
    rule="STYLE_CANONICAL",
    original="funsan",
    corrected="funsun",
    count=3,
    topics=("intro-python", "data-types"),
    run_ids=("run-h1", "run-h2", "run-h3"),
    contradicted_run_ids=("run-aa01", "run-aa02"),
):
    return {
        "rule": rule,
        "original": original,
        "corrected": corrected,
        "count": count,
        "topics": list(topics),
        "run_ids": list(run_ids),
        "contradicted_run_ids": list(contradicted_run_ids),
    }


def _canonical_candidate(
    *,
    rule="STYLE_CANONICAL",
    original="funsun",
    corrected="funsan",
    count=3,
    topics=("intro-python", "data-types", "control-flow"),
    run_ids=("r-aa01", "r-aa02", "r-aa03"),
):
    return {
        "rule": rule,
        "original": original,
        "corrected": corrected,
        "count": count,
        "topics": list(topics),
        "run_ids": list(run_ids),
        "min_occurrences": 3,
        "min_topics": 2,
    }


# ---- REVISE / REMOVE header acceptance criteria ---------------------------


def test_revise_diff_contains_action_pair_headers():
    """REVISE diff carries `# Action: REVISE` and `# Pair: <existing_reject>→<old_canonical>`.

    The Pair direction is PROMOTE-aligned so the lockout suppresses any future
    re-PROMOTE of the same (reject, canonical) tuple. Fixture has canonical
    `funsan` with existing reject `funsun`; humans converged on `fonsan` (a
    third form, not the existing reject) → REVISE.
    """
    cand = _contradiction_candidate(
        original="funsan", corrected="fonsan",
    )
    diff = render_revise_diff(cand, LEARNED_MD_FIXTURE)
    assert diff is not None
    assert diff.startswith("# Action: REVISE\n")
    # Pair direction: existing_reject ("funsun") → old_canonical ("funsan").
    assert f"# Pair: funsun{PAIR_ARROW}funsan\n" in diff
    # Action and Pair both precede the evidence block.
    action_idx = diff.index("# Action: REVISE")
    pair_idx = diff.index("# Pair:")
    evidence_idx = diff.index("# Evidence")
    assert action_idx < pair_idx < evidence_idx
    # The diff is a real unified diff (has ---/+++/@@).
    assert "--- a/references/learned-corrections.md" in diff
    assert "+++ b/references/learned-corrections.md" in diff


def test_remove_diff_contains_action_pair_headers():
    """REMOVE diff carries `# Action: REMOVE` and `# Pair: <reject>→<canonical>`.

    Direction matches the PROMOTE this REMOVE undoes:
    cand.corrected (human's revert value) → cand.original (canonical being demoted).
    """
    cand = _contradiction_candidate(original="funsan", corrected="funsun")
    diff = render_remove_diff(cand, LEARNED_MD_FIXTURE)
    assert diff is not None
    assert diff.startswith("# Action: REMOVE\n")
    # Pair direction: corrected (reject_value="funsun") → original (canonical="funsan").
    assert f"# Pair: funsun{PAIR_ARROW}funsan\n" in diff
    # Deletion line present.
    assert "-| `funsan` | `funsun` |" in diff


def test_promote_diff_backfills_pair_header():
    """New PROMOTE emissions get `# Action: PROMOTE` and `# Pair:` lines."""
    cand = _canonical_candidate()
    diff = render_canonical_diff(cand, LEARNED_MD_FIXTURE)
    assert diff.startswith("# Action: PROMOTE\n")
    assert f"# Pair: funsun{PAIR_ARROW}funsan\n" in diff


def test_render_remove_no_matching_row_returns_none():
    """If the contradiction's canonical isn't in learned-corrections.md, the
    REMOVE writer returns None so the caller can skip emission."""
    cand = _contradiction_candidate(original="missing_canonical", corrected="x")
    assert render_remove_diff(cand, LEARNED_MD_FIXTURE) is None


def test_render_revise_no_matching_row_returns_none():
    """Same defensive contract for REVISE."""
    cand = _contradiction_candidate(original="missing_canonical", corrected="x")
    assert render_revise_diff(cand, LEARNED_MD_FIXTURE) is None


# ---- NFC normalization (spec 040 § FR-007 acceptance criterion 3) --------


def test_pair_header_sides_nfc_normalized_on_write():
    """The arrow sides in the emitted `# Pair:` line are NFC-normalized even
    when the candidate carries NFD input."""
    # NFD "café" = "café"; NFC = "café" (single codepoint).
    nfd_canonical = unicodedata.normalize("NFD", "café")
    nfd_human_value = unicodedata.normalize("NFD", "kafé")
    assert nfd_canonical != "café"  # confirm fixture really is NFD

    learned_with_cafe = LEARNED_MD_FIXTURE.replace(
        "| `funsan` | `funsun` | 2026-05-10 | `r-aa01,r-aa02,r-aa03` | 3 llm_fixed verdicts |",
        "| `café` | `cafe` | 2026-05-10 | `r-aa01,r-aa02,r-aa03` | NFC fixture |",
    )
    cand = _contradiction_candidate(
        original=nfd_canonical, corrected=nfd_human_value,
    )
    diff = render_remove_diff(cand, learned_with_cafe)
    assert diff is not None
    nfc_canonical = unicodedata.normalize("NFC", "café")
    nfc_human_value = unicodedata.normalize("NFC", "kafé")
    # REMOVE direction: corrected → original = human_value → canonical
    assert f"# Pair: {nfc_human_value}{PAIR_ARROW}{nfc_canonical}\n" in diff
    # NFD form must NOT appear in the header.
    assert f"# Pair: {nfd_human_value}{PAIR_ARROW}{nfd_canonical}\n" not in diff


def test_parse_diff_pair_round_trip():
    """A REVISE diff's headers parse back to (REVISE, existing_reject, old_canonical)."""
    cand = _contradiction_candidate(original="funsan", corrected="fonsan")
    diff = render_revise_diff(cand, LEARNED_MD_FIXTURE)
    parsed = parse_diff_pair(diff)
    # Fixture's existing reject for canonical "funsan" is "funsun".
    assert parsed == ("REVISE", "funsun", "funsan")


def test_parse_diff_pair_remove():
    cand = _contradiction_candidate(original="funsan", corrected="funsun")
    diff = render_remove_diff(cand, LEARNED_MD_FIXTURE)
    parsed = parse_diff_pair(diff)
    # REMOVE direction: corrected → original.
    assert parsed == ("REMOVE", "funsun", "funsan")


def test_parse_diff_pair_promote():
    cand = _canonical_candidate()
    diff = render_canonical_diff(cand, LEARNED_MD_FIXTURE)
    parsed = parse_diff_pair(diff)
    assert parsed == ("PROMOTE", "funsun", "funsan")


def test_parse_diff_pair_missing_pair_line_returns_none():
    """Defensive: a diff with `# Action:` but no `# Pair:` is malformed."""
    text = "# Action: REVISE\n# Evidence:\n--- a/x\n+++ b/x\n"
    assert parse_diff_pair(text) is None


def test_parse_diff_pair_missing_action_line_returns_none():
    text = "# Pair: a→b\n# Evidence:\n"
    assert parse_diff_pair(text) is None


def test_parse_diff_pair_arrow_sides_nfc_normalized_on_parse():
    """Even if a hand-written diff carried NFD on either side of the arrow,
    parse_diff_pair returns NFC values (so lockout comparisons are stable)."""
    nfd_left = unicodedata.normalize("NFD", "café")
    nfd_right = unicodedata.normalize("NFD", "kafé")
    text = (
        f"# Action: REMOVE\n"
        f"# Pair: {nfd_left}{PAIR_ARROW}{nfd_right}\n"
        "# Evidence:\n"
    )
    parsed = parse_diff_pair(text)
    assert parsed is not None
    action, orig, corr = parsed
    assert action == "REMOVE"
    assert orig == unicodedata.normalize("NFC", "café")
    assert corr == unicodedata.normalize("NFC", "kafé")


# ---- read_locked_pairs / lockout parser (spec 040 § FR-008) --------------


def test_read_locked_pairs_collects_revise_and_remove(tmp_path):
    """REVISE and REMOVE diffs both contribute to locked_pairs; PROMOTE does not."""
    (tmp_path / "001.diff").write_text(
        f"# Action: REVISE\n# Pair: a{PAIR_ARROW}b\n# Evidence:\n", encoding="utf-8"
    )
    (tmp_path / "002.diff").write_text(
        f"# Action: REMOVE\n# Pair: c{PAIR_ARROW}d\n# Evidence:\n", encoding="utf-8"
    )
    (tmp_path / "003.diff").write_text(
        f"# Action: PROMOTE\n# Pair: e{PAIR_ARROW}f\n# Evidence:\n", encoding="utf-8"
    )
    locked, missing = read_locked_pairs(tmp_path)
    assert locked == {("a", "b"), ("c", "d")}
    assert missing == []


def test_read_locked_pairs_pre_existing_without_pair_header_tolerated(tmp_path):
    """A diff lacking `# Action:`/`# Pair:` headers is recorded in `missing`
    and contributes zero entries to `locked_pairs` (FR-007 AC 5)."""
    (tmp_path / "old.diff").write_text(
        "# Evidence:\n# Generated before Wave 2 — no Action/Pair headers.\n"
        "--- a/refs.md\n+++ b/refs.md\n",
        encoding="utf-8",
    )
    (tmp_path / "new.diff").write_text(
        f"# Action: REMOVE\n# Pair: x{PAIR_ARROW}y\n# Evidence:\n", encoding="utf-8"
    )
    locked, missing = read_locked_pairs(tmp_path)
    assert locked == {("x", "y")}
    assert missing == ["old.diff"]


def test_read_locked_pairs_empty_dir_returns_empty(tmp_path):
    locked, missing = read_locked_pairs(tmp_path)
    assert locked == set()
    assert missing == []


def test_read_locked_pairs_missing_dir_returns_empty(tmp_path):
    """If out_dir doesn't exist yet (first audit), return empty rather than crash."""
    locked, missing = read_locked_pairs(tmp_path / "does-not-exist")
    assert locked == set()
    assert missing == []


def test_read_locked_pairs_nfc_normalizes_arrow_sides(tmp_path):
    """A diff written with NFD on either side of the arrow is parsed to NFC,
    so lockout comparisons match NFC candidates."""
    nfd_left = unicodedata.normalize("NFD", "café")
    nfd_right = unicodedata.normalize("NFD", "kafé")
    (tmp_path / "1.diff").write_text(
        f"# Action: REMOVE\n# Pair: {nfd_left}{PAIR_ARROW}{nfd_right}\n# Evidence:\n",
        encoding="utf-8",
    )
    locked, _ = read_locked_pairs(tmp_path)
    assert locked == {
        (
            unicodedata.normalize("NFC", "café"),
            unicodedata.normalize("NFC", "kafé"),
        )
    }
