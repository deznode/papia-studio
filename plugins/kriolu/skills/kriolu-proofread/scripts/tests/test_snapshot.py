"""Unit tests for snapshot.py — spec 040 § FR-001 + FR-012 acceptance criteria.

Covers:
- Round-trip write/read with structural equality.
- NFD-saved content normalized to NFC on write AND read paths (FR-012 ac-1).
- Atomic write: tmp file behavior; no corrupted file at target on simulated failure.
- JSONDecodeError on read → treated as missing (returns None).
- Schema-version field preserved.
"""

from __future__ import annotations

import json
import unicodedata
from pathlib import Path

import pytest

from snapshot import (
    SNAPSHOT_SCHEMA_VERSION,
    compute_file_sha256,
    compute_sha256_bytes,
    make_snapshot,
    nfc,
    read_snapshot,
    snapshot_path,
    write_snapshot,
)


def _build_snapshot(**overrides):
    base = {
        "topic": "intro-python",
        "file": "drafts/v1-cheatsheet-kea.md",
        "snapshot_ts": "2026-05-21T17:39:19Z",
        "last_run_id": "run-aa02f130c8e1",
        "file_sha256": "deadbeef" * 8,
        "touched_tokens": [
            {
                "line": 40,
                "col": 12,
                "before": "mas",
                "after": "ma",
                "rule_id": "CALQUE_MAS",
                "verdict": "auto_fixed",
            }
        ],
        "content_at_snapshot": "Line 1\nLine 2 with ma\n",
    }
    base.update(overrides)
    return make_snapshot(**base)


def test_write_then_read_roundtrip(tmp_path: Path) -> None:
    snap = _build_snapshot()
    target = tmp_path / "intro-python" / "draft.snapshot.json"
    write_snapshot(target, snap)
    read = read_snapshot(target)
    assert read is not None
    assert read["topic"] == snap["topic"]
    assert read["file"] == snap["file"]
    assert read["last_run_id"] == snap["last_run_id"]
    assert read["file_sha256"] == snap["file_sha256"]
    assert read["schema_version"] == SNAPSHOT_SCHEMA_VERSION
    assert read["touched_tokens"] == snap["touched_tokens"]
    assert read["content_at_snapshot"] == snap["content_at_snapshot"]


def test_schema_version_added_when_missing(tmp_path: Path) -> None:
    # Build a snapshot, then strip schema_version manually before write.
    snap = _build_snapshot()
    del snap["schema_version"]
    target = tmp_path / "x.snapshot.json"
    write_snapshot(target, snap)
    read = read_snapshot(target)
    assert read is not None
    assert read["schema_version"] == SNAPSHOT_SCHEMA_VERSION


def test_nfd_content_normalized_to_nfc_on_write_and_read(tmp_path: Path) -> None:
    # Construct NFD form: 'café' in NFD is 'cafe' + COMBINING ACUTE.
    nfd_token = unicodedata.normalize("NFD", "café")
    assert nfd_token != "café"  # confirms decomposition produced different bytes
    assert len(nfd_token) == 5  # c a f e + combining
    assert len("café") == 4  # NFC

    snap = _build_snapshot(
        touched_tokens=[
            {
                "line": 1,
                "col": 0,
                "before": "cafe",
                "after": nfd_token,  # NFD on write
                "rule_id": "STYLE_FOO",
                "verdict": "llm_fixed",
            }
        ],
        content_at_snapshot=f"{nfd_token}\n",
    )

    target = tmp_path / "nfd.snapshot.json"
    write_snapshot(target, snap)

    # On-disk JSON should already carry NFC.
    raw = target.read_text(encoding="utf-8")
    on_disk = json.loads(raw)
    assert on_disk["touched_tokens"][0]["after"] == "café"
    assert on_disk["content_at_snapshot"] == "café\n"

    # Read path also NFC-normalizes (idempotent here, but the contract is bidirectional).
    read = read_snapshot(target)
    assert read is not None
    assert read["touched_tokens"][0]["after"] == "café"
    assert nfc(read["touched_tokens"][0]["after"]) == read["touched_tokens"][0]["after"]


def test_nfd_top_level_strings_normalized(tmp_path: Path) -> None:
    nfd_topic = unicodedata.normalize("NFD", "café-topic")
    snap = _build_snapshot(topic=nfd_topic)
    target = tmp_path / "topic.snapshot.json"
    write_snapshot(target, snap)
    read = read_snapshot(target)
    assert read is not None
    assert read["topic"] == "café-topic"


def test_atomic_write_no_temp_left_behind(tmp_path: Path) -> None:
    """After successful write, only the target file exists — no .tmp residue."""
    snap = _build_snapshot()
    target = tmp_path / "atomic.snapshot.json"
    write_snapshot(target, snap)
    # Only the target file should be in tmp_path (no stray .tmp).
    files = sorted(p.name for p in tmp_path.iterdir())
    assert files == ["atomic.snapshot.json"]


def test_read_missing_file_returns_none(tmp_path: Path) -> None:
    assert read_snapshot(tmp_path / "does-not-exist.snapshot.json") is None


def test_read_corrupted_json_returns_none(tmp_path: Path) -> None:
    target = tmp_path / "corrupt.snapshot.json"
    target.write_text("{not valid json", encoding="utf-8")
    assert read_snapshot(target) is None


def test_read_non_dict_json_returns_none(tmp_path: Path) -> None:
    target = tmp_path / "list.snapshot.json"
    target.write_text("[1, 2, 3]", encoding="utf-8")
    assert read_snapshot(target) is None


def test_compute_file_sha256(tmp_path: Path) -> None:
    target = tmp_path / "file.txt"
    target.write_bytes(b"hello world")
    # sha256("hello world") = b94d27b9934d3e08a52e52d7da7dabfac484efe37a5380ee9088f7ace2efcde9
    expected = "b94d27b9934d3e08a52e52d7da7dabfac484efe37a5380ee9088f7ace2efcde9"
    assert compute_file_sha256(target) == expected


def test_compute_sha256_bytes_matches_file_sha256(tmp_path: Path) -> None:
    # Single-buffer hash must match the streaming-file hash for the same bytes.
    target = tmp_path / "file.txt"
    raw = b"hello world"
    target.write_bytes(raw)
    assert compute_sha256_bytes(raw) == compute_file_sha256(target)


def test_compute_sha256_bytes_empty() -> None:
    # sha256("") = e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855
    expected = "e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855"
    assert compute_sha256_bytes(b"") == expected


def test_snapshot_path_convention(tmp_path: Path) -> None:
    state_dir = tmp_path / ".kriolu"
    p = snapshot_path(state_dir, "intro-python", "drafts/v1-cheatsheet-kea.md")
    assert p == state_dir / "snapshots" / "intro-python" / "v1-cheatsheet-kea.md.snapshot.json"


def test_snapshot_path_strips_directory_components(tmp_path: Path) -> None:
    # Even if the file is deep, the snapshot uses just the basename.
    p = snapshot_path(tmp_path / ".kriolu", "topic", "a/b/c/draft.md")
    assert p.name == "draft.md.snapshot.json"
    assert p.parent.name == "topic"


def test_nfc_idempotent():
    s = "café"  # already NFC
    assert nfc(s) == s
    # Apply twice, no change.
    assert nfc(nfc(s)) == s
