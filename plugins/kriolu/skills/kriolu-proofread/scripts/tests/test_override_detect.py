"""Unit tests for override_detect.py — spec 040 § FR-002 / FR-004 / FR-012.

Covers:
- Locator behavior on digraphs, accented vowels, line-fuzz cases (FR-012 ac-2).
- Classification: revert / modify / delete / no-override (FR-012 ac-3).
- `make_override_row` shape matches FR-004.
- `make_human_run_id` deterministic on `(snapshot_path, detection_ts)`.

Kriolu fixtures used in this file (reviewed with native speaker — Cabo Verde):

- CALQUE_MAS pair (`mas` → `ma`, "but"):
    Pre-fix:  N krê bai, mas N ka pode.   ("I want to go, but I can't.")
    Post-fix: N krê bai, ma N ka pode.    (`ma` at codepoint col 11)
    The Portuguese borrowing `mas` ("but") becomes Kriolu `ma`. Disambiguated
    from comparative `mas` ("more") by context — here it's unambiguously
    conjunction-but.

- CALQUE_TX pair (digraph `ch` → `tx`):
    Pre-fix:  Oji ten chuva.              ("Today there is rain.")
    Post-fix: Oji ten txuba.               (`txuba` at col 8)

- CALQUE_DJ pair (digraph `j` → `dj`):
    Pre-fix:  Nu sta junto.               ("We are together.")
    Post-fix: Nu sta djuntu.               (`djuntu` at col 7)

- CALQUE_PT_ENDING pair (Portuguese `-ção` → Kriolu `-asan`):
    Pre-fix:  N kre informação.           ("I want information.")
    Post-fix: N kre informasan.            (`informasan` at col 6)
    The pre-fix form contains `ç` and `ã` — both decomposable in NFD, used
    to exercise the locator's NFC-normalization on read.

- CANONICAL_FORM pair (final unstressed `-o` → `-u`):
    Pre-fix:  tudo sta dretu.              ("everything is fine.")
    Post-fix: tudu sta dretu.               (`tudu` at col 0)
    `tudo` is the Portuguese-leaning form; `tudu` is canonical ALUPEC Kriolu.

- Modify-case third token: `nton` (Kriolu "then/so") — a real Kriolu word
  used as a plausible third form when the human typed something other than
  `ma` or `mas`.
"""

from __future__ import annotations

import unicodedata

from override_detect import (
    OverrideEvent,
    classify_override,
    detect_overrides,
    locate_token,
    make_human_run_id,
    make_override_row,
)
from snapshot import make_snapshot

# ---------------------------------------------------------------------------
# Locator tests
# ---------------------------------------------------------------------------


def test_locate_after_at_exact_position():
    # Post-fix `ma` sits at codepoint column 11 of the sentence.
    lines = ["padding line", "N krê bai, ma N ka pode.", "another line"]
    assert lines[1][11:13] == "ma"
    result = locate_token(
        lines, target_line=2, target_col=11, expected_after="ma", expected_before="mas"
    )
    assert result == (2, 11, "ma")


def test_locate_before_at_exact_position_signals_revert():
    # Pre-fix `mas` also starts at column 11 of its variant of the sentence.
    lines = ["padding line", "N krê bai, mas N ka pode.", "another line"]
    assert lines[1][11:14] == "mas"
    result = locate_token(
        lines, target_line=2, target_col=11, expected_after="ma", expected_before="mas"
    )
    assert result == (2, 11, "mas")


def test_locate_digraph_token_tx():
    # ALUPEC digraph `tx` — proofreader fixes Portuguese `chuva` → Kriolu `txuba` (rain).
    lines = ["Oji ten txuba."]
    assert lines[0][8:13] == "txuba"
    result = locate_token(
        lines, target_line=1, target_col=8, expected_after="txuba", expected_before="chuva"
    )
    assert result == (1, 8, "txuba")


def test_locate_digraph_token_dj():
    # ALUPEC digraph `dj` — proofreader fixes Portuguese `junto` → Kriolu `djuntu` (together).
    lines = ["Nu sta djuntu."]
    assert lines[0][7:13] == "djuntu"
    result = locate_token(
        lines, target_line=1, target_col=7, expected_after="djuntu", expected_before="junto"
    )
    assert result == (1, 7, "djuntu")


def test_locate_accented_vowel_token():
    # Pre-fix Portuguese `informação` (with ç + ã) at codepoint col 6.
    # In NFC the word is 10 codepoints; locator must extract the whole token.
    lines = ["N kre informação."]
    assert lines[0][6:16] == "informação"
    result = locate_token(
        lines,
        target_line=1,
        target_col=6,
        expected_after="informasan",
        expected_before="informação",
    )
    assert result == (1, 6, "informação")


def test_locate_within_fuzz_one_line_below():
    # Token expected at line 2 but is actually on line 3 (within ±2 fuzz).
    lines = ["padding line", "padding line", "N krê bai, ma N ka pode."]
    result = locate_token(
        lines, target_line=2, target_col=11, expected_after="ma", expected_before="mas"
    )
    assert result == (3, 11, "ma")


def test_locate_within_fuzz_two_lines_above():
    # Token expected at line 4 but is actually on line 2 (within ±2 fuzz).
    lines = ["x", "N krê bai, ma N ka pode.", "y", "padding", "z"]
    result = locate_token(
        lines, target_line=4, target_col=11, expected_after="ma", expected_before="mas"
    )
    assert result == (2, 11, "ma")


def test_locate_outside_fuzz_returns_none():
    # Token expected at line 1 but is actually on line 5 (outside ±2 fuzz).
    lines = [
        "no token here",
        "no token here",
        "no token here",
        "no token here",
        "N krê bai, ma N ka pode.",
    ]
    result = locate_token(
        lines, target_line=1, target_col=11, expected_after="ma", expected_before="mas"
    )
    assert result is None


def test_locate_other_word_at_position_returns_modification_candidate():
    # Human typed `nton` (Kriolu "then/so") where the snapshot has `ma`. The
    # line prefix `N krê bai, ` matches the snapshot's version, confirming the
    # line is structurally the same and only the token differs.
    lines = ["N krê bai, nton N ka pode."]
    result = locate_token(
        lines,
        target_line=1,
        target_col=11,
        expected_after="ma",
        expected_before="mas",
        snapshot_line_prefix="N krê bai, ",
    )
    assert result == (1, 11, "nton")


def test_locate_no_modify_without_prefix_evidence():
    # Without snapshot_line_prefix the locator can't confirm in-place
    # modification — falls back to deletion. Required to avoid spurious
    # "modify" events when a third token at col might be unrelated prose.
    lines = ["N krê bai, nton N ka pode."]
    result = locate_token(
        lines, target_line=1, target_col=11, expected_after="ma", expected_before="mas"
    )
    assert result is None


def test_locate_no_modify_when_prefix_does_not_match():
    # Prefix mismatch means the line was rewritten — don't call it modify.
    lines = ["Otru linha nton N ka pode."]
    result = locate_token(
        lines,
        target_line=1,
        target_col=11,
        expected_after="ma",
        expected_before="mas",
        snapshot_line_prefix="N krê bai, ",  # snapshot version differs
    )
    assert result is None


# ---------------------------------------------------------------------------
# Classification tests
# ---------------------------------------------------------------------------


def test_classify_no_override_when_token_unchanged():
    tok = {
        "line": 1,
        "col": 11,
        "before": "mas",
        "after": "ma",
        "rule_id": "CALQUE_MAS",
        "verdict": "auto_fixed",
    }
    lines = ["N krê bai, ma N ka pode."]
    assert classify_override(tok, lines) is None


def test_classify_revert_when_token_restored_to_before():
    tok = {
        "line": 1,
        "col": 11,
        "before": "mas",
        "after": "ma",
        "rule_id": "CALQUE_MAS",
        "verdict": "auto_fixed",
    }
    lines = ["N krê bai, mas N ka pode."]
    event = classify_override(tok, lines)
    assert event is not None
    assert event.kind == "revert"
    assert event.current_value == "mas"
    assert event.located_line == 1
    assert event.located_col == 11


def test_classify_modify_when_token_replaced_with_third_form():
    # Modify requires snapshot_lines so the locator can confirm the line's
    # prefix is structurally unchanged (only the token differs). Without
    # that evidence, classifier returns delete (line might be a rewrite).
    tok = {
        "line": 1,
        "col": 11,
        "before": "mas",
        "after": "ma",
        "rule_id": "CALQUE_MAS",
        "verdict": "auto_fixed",
    }
    lines = ["N krê bai, nton N ka pode."]
    snapshot_lines = ["N krê bai, ma N ka pode."]
    event = classify_override(tok, lines, snapshot_lines=snapshot_lines)
    assert event is not None
    assert event.kind == "modify"
    assert event.current_value == "nton"


def test_classify_modify_without_snapshot_lines_falls_to_delete():
    # Same data, no snapshot_lines: classifier treats the missing `after`
    # token as a deletion (can't confirm in-place modification).
    tok = {
        "line": 1,
        "col": 11,
        "before": "mas",
        "after": "ma",
        "rule_id": "CALQUE_MAS",
        "verdict": "auto_fixed",
    }
    lines = ["N krê bai, nton N ka pode."]
    event = classify_override(tok, lines)
    assert event is not None
    assert event.kind == "delete"
    assert event.current_value == ""


def test_classify_delete_when_token_absent_within_fuzz():
    tok = {
        "line": 3,
        "col": 11,
        "before": "mas",
        "after": "ma",
        "rule_id": "CALQUE_MAS",
        "verdict": "auto_fixed",
    }
    # All lines are too short or word-internal at col 11 — locator finds
    # nothing within ±2 fuzz → deletion.
    lines = ["far away", "far away", "rewritten sentence here", "far away", "far away"]
    event = classify_override(tok, lines)
    assert event is not None
    assert event.kind == "delete"
    assert event.current_value == ""


def test_classify_digraph_revert():
    # Human typed Portuguese `chuva`; --fix wrote Kriolu `txuba`; human reverts.
    tok = {
        "line": 1,
        "col": 8,
        "before": "chuva",
        "after": "txuba",
        "rule_id": "CALQUE_TX",
        "verdict": "auto_fixed",
    }
    lines = ["Oji ten chuva."]
    assert lines[0][8:13] == "chuva"
    event = classify_override(tok, lines)
    assert event is not None
    assert event.kind == "revert"
    assert event.current_value == "chuva"


def test_classify_handles_nfd_input_via_normalize():
    # The current file was saved in NFD (some editors decompose accented
    # characters on save); the locator must NFC-normalize before column
    # arithmetic so revert is still detected for `informação`.
    nfd_line = unicodedata.normalize("NFD", "N kre informação.")
    # Confirm NFD ≠ NFC in bytes (ç + ã decompose to 2 codepoints each).
    assert nfd_line != "N kre informação."
    tok = {
        "line": 1,
        "col": 6,
        "before": "informação",
        "after": "informasan",
        "rule_id": "CALQUE_PT_ENDING",
        "verdict": "llm_fixed",
    }
    event = classify_override(tok, [nfd_line])
    assert event is not None
    assert event.kind == "revert"
    assert event.current_value == "informação"


# ---------------------------------------------------------------------------
# Orchestration tests
# ---------------------------------------------------------------------------


def test_detect_overrides_with_mixed_touched_tokens():
    # Two touched tokens on different lines, different rules:
    # - line 1 (CALQUE_MAS `mas` → `ma`): unchanged in current file
    # - line 2 (CANONICAL_FORM `tudo` → `tudu`): human reverted to `tudo`
    snap = make_snapshot(
        topic="intro-python",
        file="drafts/x.md",
        snapshot_ts="2026-05-21T17:39:19Z",
        last_run_id="run-abc123",
        file_sha256="ignored",
        touched_tokens=[
            {
                "line": 1,
                "col": 11,
                "before": "mas",
                "after": "ma",
                "rule_id": "CALQUE_MAS",
                "verdict": "auto_fixed",
            },
            {
                "line": 2,
                "col": 0,
                "before": "tudo",
                "after": "tudu",
                "rule_id": "CANONICAL_FORM",
                "verdict": "llm_fixed",
            },
        ],
        content_at_snapshot="N krê bai, ma N ka pode.\ntudu sta dretu.\n",
    )
    current = "N krê bai, ma N ka pode.\ntudo sta dretu.\n"
    events = detect_overrides(snap, current)
    assert len(events) == 1
    assert events[0].kind == "revert"
    assert events[0].snapshot_token["rule_id"] == "CANONICAL_FORM"
    assert events[0].current_value == "tudo"


def test_detect_overrides_returns_empty_when_all_tokens_unchanged():
    snap = make_snapshot(
        topic="t",
        file="f",
        snapshot_ts="ts",
        last_run_id="run-x",
        file_sha256="h",
        touched_tokens=[
            {
                "line": 1,
                "col": 0,
                "before": "tudo",
                "after": "tudu",
                "rule_id": "CANONICAL_FORM",
                "verdict": "auto_fixed",
            },
        ],
        content_at_snapshot="tudu sta dretu.\n",
    )
    events = detect_overrides(snap, "tudu sta dretu.\n")
    assert events == []


# ---------------------------------------------------------------------------
# Row construction tests
# ---------------------------------------------------------------------------


def test_make_human_run_id_deterministic():
    a = make_human_run_id(".kriolu/snapshots/topic/x.snapshot.json", "2026-05-21T17:42:00Z")
    b = make_human_run_id(".kriolu/snapshots/topic/x.snapshot.json", "2026-05-21T17:42:00Z")
    assert a == b
    assert a.startswith("run-")
    assert len(a) == 4 + 12  # 'run-' + 12 hex chars


def test_make_human_run_id_differs_on_different_inputs():
    a = make_human_run_id("path-a", "ts-1")
    b = make_human_run_id("path-b", "ts-1")
    c = make_human_run_id("path-a", "ts-2")
    assert a != b
    assert a != c
    assert b != c


def test_make_override_row_revert_shape():
    # Realistic revert: human reverted proofread's CALQUE_MAS fix `mas → ma`
    # back to `mas` at line 40 col 11 of a kea cheatsheet draft.
    event = OverrideEvent(
        kind="revert",
        snapshot_token={
            "line": 40,
            "col": 11,
            "before": "mas",
            "after": "ma",
            "rule_id": "CALQUE_MAS",
            "verdict": "auto_fixed",
        },
        current_value="mas",
        located_line=40,
        located_col=11,
    )
    snap = {
        "topic": "intro-python",
        "file": "drafts/v1-cheatsheet-kea.md",
        "last_run_id": "run-aa02f130c8e1",
    }
    row = make_override_row(
        event,
        snapshot=snap,
        detection_ts="2026-05-21T17:42:00Z",
        snapshot_path=".kriolu/snapshots/intro-python/v1-cheatsheet-kea.md.snapshot.json",
    )
    # FR-004 acceptance criteria.
    assert row["ts"] == "2026-05-21T17:42:00Z"
    assert row["run_id"].startswith("run-")
    assert row["topic"] == "intro-python"
    assert row["file"] == "drafts/v1-cheatsheet-kea.md"
    assert row["tool"] == "human"
    assert row["rule_id"] == "CALQUE_MAS"
    assert row["line"] == 40
    assert row["verdict"] == "human_override"
    assert row["original"] == "ma"  # post-fix value
    assert row["corrected"] == "mas"  # what the human now has
    assert row["reason"] == "contradicts:run-aa02f130c8e1"
    assert row["papia_version"] is None


def test_make_override_row_deletion_carries_empty_corrected():
    event = OverrideEvent(
        kind="delete",
        snapshot_token={
            "line": 40,
            "col": 11,
            "before": "mas",
            "after": "ma",
            "rule_id": "CALQUE_MAS",
            "verdict": "auto_fixed",
        },
        current_value="",
        located_line=40,
        located_col=11,
    )
    snap = {"topic": "t", "file": "f", "last_run_id": "run-xyz"}
    row = make_override_row(
        event,
        snapshot=snap,
        detection_ts="ts",
        snapshot_path="p",
    )
    assert row["verdict"] == "human_override"
    assert row["corrected"] == ""
    assert row["original"] == "ma"


def test_make_override_row_modify_carries_third_form_as_corrected():
    # Human typed `nton` (a third form) in place of the snapshot's `ma`.
    event = OverrideEvent(
        kind="modify",
        snapshot_token={
            "line": 1,
            "col": 11,
            "before": "mas",
            "after": "ma",
            "rule_id": "CALQUE_MAS",
            "verdict": "auto_fixed",
        },
        current_value="nton",
        located_line=1,
        located_col=11,
    )
    snap = {"topic": "t", "file": "f", "last_run_id": "run-xyz"}
    row = make_override_row(event, snapshot=snap, detection_ts="ts", snapshot_path="p")
    assert row["original"] == "ma"
    assert row["corrected"] == "nton"
