"""Unit tests for write_ledger_row.py — spec 040 § FR-003 / FR-012.

Covers:
- Basic write: row lands in ledger.jsonl; run_id in seen-runs.txt.
- Dedup: second call with the same run_id is a no-op.
- Crash retry: write_ledger_row called multiple times after a "successful"
  first call → only one row in the ledger (the seen-runs sidecar prevents
  duplicates).
- Bad input: missing/empty run_id raises ValueError.
- `rotate_if_needed` is the hook's rotate, not a reimplementation (smoke
  test via patching).
"""

from __future__ import annotations

import json
from pathlib import Path
from unittest.mock import patch

import pytest

import write_ledger_row as wlr_module
from write_ledger_row import write_ledger_row


def _row(run_id="run-abc123def01", **overrides):
    base = {
        "ts": "2026-05-21T17:42:00Z",
        "run_id": run_id,
        "topic": "intro-python",
        "file": "drafts/v1-cheatsheet-kea.md",
        "tool": "human",
        "rule_id": "CALQUE_MAS",
        "line": 40,
        "verdict": "human_override",
        "original": "ma",
        "corrected": "mas",
        "reason": "contradicts:run-aa02f130c8e1",
        "papia_version": None,
    }
    base.update(overrides)
    return base


def test_basic_write(tmp_path: Path):
    ledger_dir = tmp_path / ".kriolu"
    row = _row()
    assert write_ledger_row(row, ledger_dir) is True

    # Ledger file got one JSON Lines row.
    content = (ledger_dir / "ledger.jsonl").read_text(encoding="utf-8")
    lines = [ln for ln in content.splitlines() if ln.strip()]
    assert len(lines) == 1
    parsed = json.loads(lines[0])
    assert parsed["run_id"] == "run-abc123def01"
    assert parsed["tool"] == "human"
    assert parsed["verdict"] == "human_override"

    # seen-runs.txt got the run_id.
    seen = (ledger_dir / "seen-runs.txt").read_text(encoding="utf-8").splitlines()
    assert "run-abc123def01" in seen


def test_dedup_suppresses_duplicate_run_id(tmp_path: Path):
    ledger_dir = tmp_path / ".kriolu"
    row = _row(run_id="run-xxxx")
    assert write_ledger_row(row, ledger_dir) is True
    # Second call with same row → return False, no extra row in ledger.
    assert write_ledger_row(row, ledger_dir) is False

    content = (ledger_dir / "ledger.jsonl").read_text(encoding="utf-8")
    lines = [ln for ln in content.splitlines() if ln.strip()]
    assert len(lines) == 1


def test_distinct_run_ids_both_written(tmp_path: Path):
    ledger_dir = tmp_path / ".kriolu"
    assert write_ledger_row(_row(run_id="run-a"), ledger_dir) is True
    assert write_ledger_row(_row(run_id="run-b"), ledger_dir) is True

    content = (ledger_dir / "ledger.jsonl").read_text(encoding="utf-8")
    lines = [ln for ln in content.splitlines() if ln.strip()]
    assert len(lines) == 2
    ids = {json.loads(ln)["run_id"] for ln in lines}
    assert ids == {"run-a", "run-b"}


def test_crash_retry_after_clean_write_is_no_op(tmp_path: Path):
    """If the previous call completed both ledger write AND seen-runs append,
    a retry with the same row is suppressed by the seen-runs check.
    """
    ledger_dir = tmp_path / ".kriolu"
    row = _row(run_id="run-retry01")
    assert write_ledger_row(row, ledger_dir) is True
    # "Crash" + retry: simulate by calling again.
    for _ in range(3):
        assert write_ledger_row(row, ledger_dir) is False

    content = (ledger_dir / "ledger.jsonl").read_text(encoding="utf-8")
    lines = [ln for ln in content.splitlines() if ln.strip()]
    assert len(lines) == 1


def test_missing_run_id_raises(tmp_path: Path):
    ledger_dir = tmp_path / ".kriolu"
    bad = _row()
    del bad["run_id"]
    with pytest.raises(ValueError):
        write_ledger_row(bad, ledger_dir)


def test_empty_run_id_raises(tmp_path: Path):
    ledger_dir = tmp_path / ".kriolu"
    with pytest.raises(ValueError):
        write_ledger_row(_row(run_id=""), ledger_dir)


def test_non_string_run_id_raises(tmp_path: Path):
    ledger_dir = tmp_path / ".kriolu"
    with pytest.raises(ValueError):
        write_ledger_row(_row(run_id=12345), ledger_dir)  # type: ignore[arg-type]


def test_rotate_if_needed_called(tmp_path: Path):
    """Sanity-check the hook's rotate symbol is the one being invoked.

    Belt-and-braces: if append_ledger.py renames or moves the symbol,
    write_ledger_row's import will fail at module load. This test
    confirms the symbol IS called per write.
    """
    ledger_dir = tmp_path / ".kriolu"

    with patch.object(wlr_module, "rotate_if_needed") as mock_rotate:
        write_ledger_row(_row(run_id="run-rotate-test"), ledger_dir)
        mock_rotate.assert_called_once()
        # The arg should be the ledger.jsonl path.
        call_arg = mock_rotate.call_args[0][0]
        assert Path(call_arg).name == "ledger.jsonl"


def test_creates_ledger_dir_if_missing(tmp_path: Path):
    nested = tmp_path / "deep" / "nested" / ".kriolu"
    assert not nested.exists()
    assert write_ledger_row(_row(), nested) is True
    assert (nested / "ledger.jsonl").exists()
    assert (nested / "seen-runs.txt").exists()


def test_seen_runs_persisted_across_writes(tmp_path: Path):
    """seen-runs.txt accumulates entries across multiple writes."""
    ledger_dir = tmp_path / ".kriolu"
    write_ledger_row(_row(run_id="run-1"), ledger_dir)
    write_ledger_row(_row(run_id="run-2"), ledger_dir)
    write_ledger_row(_row(run_id="run-3"), ledger_dir)
    seen = (ledger_dir / "seen-runs.txt").read_text(encoding="utf-8").splitlines()
    assert sorted(seen) == ["run-1", "run-2", "run-3"]


def test_seen_runs_oserror_is_logged_not_raised(tmp_path: Path, capsys):
    """OSError on the seen-runs append is caught + logged; return is still True.

    Mirrors the diagnostic contract added to the hook in commit 0760e0a.
    The ledger row was durably written before the failure, so the caller's
    batch loop should keep going — one duplicate row on a future retry is
    the documented worst case.
    """
    ledger_dir = tmp_path / ".kriolu"
    ledger_dir.mkdir()

    # Make seen-runs.txt a directory so the open("a") raises IsADirectoryError
    # (subclass of OSError) — simulates a permission/filesystem fault on the
    # sidecar without disturbing the ledger write.
    (ledger_dir / "seen-runs.txt").mkdir()

    result = write_ledger_row(_row(run_id="run-osfail"), ledger_dir)

    assert result is True
    # Ledger row was still written.
    content = (ledger_dir / "ledger.jsonl").read_text(encoding="utf-8")
    assert "run-osfail" in content

    # Loud diagnostic on stderr matching the 0760e0a phrasing.
    captured = capsys.readouterr()
    assert "could not append run_id=run-osfail" in captured.err
    assert "ledger may dedupe-leak on retry" in captured.err
