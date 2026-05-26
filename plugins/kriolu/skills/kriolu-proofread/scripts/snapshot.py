"""Snapshot read/write for kriolu-proofread override detection.

A snapshot captures what a file looked like immediately after a successful
`kriolu-proofread --fix` run plus the list of tokens proofread touched. On
the next `--fix` invocation the override detector compares the snapshot
against the current file content to discover human reverts/modifications.

Design constraints (spec 040 § FR-001/FR-002 + RFC § Snapshot mechanism):

- All string content is `unicodedata.normalize('NFC', ...)`-normalized on
  both write and read paths. Some editors save accented characters in NFD;
  if we stored or compared in either form mid-stream the codepoint offsets
  in `touched_tokens[].col` would drift one position past the intended
  character and the locator would silently miss the token.
- `touched_tokens[].col` is a **Unicode codepoint offset** (0-indexed),
  NOT a byte offset and NOT a grapheme cluster offset. ALUPEC digraphs
  (`tx`, `nh`, `dj`) and accented vowels are multi-byte UTF-8 but each
  occupies one or two codepoints; byte offsets would be unsafe.
- Snapshot writes are atomic: write to `<path>.tmp` then `os.replace` it
  onto the target. A crash mid-`json.dump` would otherwise leave a
  truncated JSON file the reader can't parse.
- `read_snapshot()` treats both missing files and corrupted JSON the same
  way (returns `None`). The caller skips override detection for that file
  and writes a fresh snapshot at the end of the run.
"""

from __future__ import annotations

import hashlib
import json
import os
import unicodedata
from pathlib import Path
from typing import Any

SNAPSHOT_SCHEMA_VERSION = 1


def nfc(text: str) -> str:
    """Normalize to NFC. Idempotent; safe to apply on already-NFC strings."""
    return unicodedata.normalize("NFC", text)


def compute_file_sha256(path: Path) -> str:
    """Hash a file's raw bytes (NOT NFC-normalized).

    The sha256 is used as the short-circuit signal: "current file == what
    proofread last wrote". Raw bytes are the right comparison surface
    because a file saved in NFD by an editor will have different bytes
    than the NFC-normalized form proofread wrote, and *that's the case we
    want to detect* (the locator handles the normalization on its read
    path so override classification still works for digraph + accented
    tokens).
    """
    h = hashlib.sha256()
    with path.open("rb") as f:
        for chunk in iter(lambda: f.read(65536), b""):
            h.update(chunk)
    return h.hexdigest()


def compute_sha256_bytes(data: bytes) -> str:
    """Hash a byte string. Sibling to `compute_file_sha256` for callers that
    have already read the file's bytes (e.g., to populate
    `content_at_snapshot`) and need both values from the same buffer.
    Two independent reads of the same path race against any concurrent
    writer (IDE auto-save, formatter, build tool); routing both through
    the same buffer eliminates the TOCTOU window.
    """
    return hashlib.sha256(data).hexdigest()


def _normalize_snapshot_strings(snapshot: dict[str, Any]) -> dict[str, Any]:
    """Return a copy of `snapshot` with every string field NFC-normalized.

    Applied at the I/O boundary on both write and read paths so in-memory
    snapshots are always in NFC.
    """
    out: dict[str, Any] = dict(snapshot)
    for key in ("topic", "file", "snapshot_ts", "last_run_id", "file_sha256"):
        if key in out and isinstance(out[key], str):
            out[key] = nfc(out[key])
    if "content_at_snapshot" in out and isinstance(out["content_at_snapshot"], str):
        out["content_at_snapshot"] = nfc(out["content_at_snapshot"])
    if "touched_tokens" in out and isinstance(out["touched_tokens"], list):
        out["touched_tokens"] = [
            {
                **tok,
                "before": nfc(tok["before"])
                if isinstance(tok.get("before"), str)
                else tok.get("before"),
                "after": nfc(tok["after"])
                if isinstance(tok.get("after"), str)
                else tok.get("after"),
                "rule_id": nfc(tok["rule_id"])
                if isinstance(tok.get("rule_id"), str)
                else tok.get("rule_id"),
                "verdict": nfc(tok["verdict"])
                if isinstance(tok.get("verdict"), str)
                else tok.get("verdict"),
            }
            for tok in out["touched_tokens"]
        ]
    return out


def write_snapshot(path: Path, snapshot: dict[str, Any]) -> None:
    """Atomically write `snapshot` to `path` with NFC normalization.

    The temp file lives alongside `path` (same directory) so `os.replace`
    is guaranteed to be atomic on the same filesystem.
    """
    path.parent.mkdir(parents=True, exist_ok=True)
    normalized = _normalize_snapshot_strings(snapshot)
    if "schema_version" not in normalized:
        normalized["schema_version"] = SNAPSHOT_SCHEMA_VERSION
    tmp = path.with_suffix(path.suffix + ".tmp")
    with tmp.open("w", encoding="utf-8") as f:
        json.dump(normalized, f, ensure_ascii=False, indent=2, sort_keys=True)
        f.flush()
        os.fsync(f.fileno())
    os.replace(tmp, path)


def read_snapshot(path: Path) -> dict[str, Any] | None:
    """Read `path` and return the NFC-normalized snapshot dict.

    Returns `None` for both missing files and corrupted JSON. The schema
    version check is the caller's responsibility (compare against
    `SNAPSHOT_SCHEMA_VERSION`).
    """
    if not path.exists():
        return None
    try:
        with path.open("r", encoding="utf-8") as f:
            data = json.load(f)
    except (json.JSONDecodeError, OSError):
        return None
    if not isinstance(data, dict):
        return None
    return _normalize_snapshot_strings(data)


def make_snapshot(
    *,
    topic: str,
    file: str,
    snapshot_ts: str,
    last_run_id: str,
    file_sha256: str,
    touched_tokens: list[dict[str, Any]],
    content_at_snapshot: str,
) -> dict[str, Any]:
    """Construct a snapshot dict with `schema_version` set.

    Convenience for callers; not strictly required (write_snapshot adds
    the field if missing).
    """
    return {
        "schema_version": SNAPSHOT_SCHEMA_VERSION,
        "topic": topic,
        "file": file,
        "snapshot_ts": snapshot_ts,
        "last_run_id": last_run_id,
        "file_sha256": file_sha256,
        "touched_tokens": touched_tokens,
        "content_at_snapshot": content_at_snapshot,
    }


def snapshot_path(state_dir: Path, topic: str, draft_relpath: str) -> Path:
    """Return the canonical snapshot file path for a given (topic, file).

    `state_dir` is the resolved `.kriolu` directory (see
    `lib/kriolu_state.py::resolve_state_dir`). Per FR-001 the snapshot lives at
    `<state-dir>/snapshots/<topic>/<file-basename>.snapshot.json` — in Skola
    that resolves to `<repo>/.kriolu/snapshots/...`, identical to before.

    `topic` must be a single path component: it is joined into the write path,
    so a value containing separators or `..` would let a snapshot escape the
    state dir. Reject anything that does not round-trip through `Path(...).name`.
    """
    safe_topic = Path(topic).name
    if not safe_topic or safe_topic != topic or safe_topic in (".", ".."):
        raise ValueError(
            f"topic must be a single path component (no separators or '..'); got {topic!r}"
        )
    basename = Path(draft_relpath).name
    return state_dir / "snapshots" / safe_topic / f"{basename}.snapshot.json"
