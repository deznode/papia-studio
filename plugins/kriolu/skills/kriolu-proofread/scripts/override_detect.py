"""Override detection against a snapshot.

Given a snapshot from a previous `kriolu-proofread --fix` run and the
current content of the same file, classify each touched token as:

- `none`   — current value still matches `touched_token.after`
- `revert` — current value matches `touched_token.before` (human undid the fix)
- `modify` — current value is a third form (human typed something else)
- `delete` — token absent at the expected position (within fuzz)

Each non-`none` event becomes a `human_override` ledger row pointing at
the original `run_id` as contradicting evidence.

Design constraints (spec 040 § FR-002 / FR-004 + RFC § Detection mechanism):

- `(line, col)` lookup with ±2 line fuzz. Lines are 1-indexed (matching
  the ledger row convention); `col` is 0-indexed Unicode codepoint offset.
- The locator MUST NFC-normalize current-file lines before column
  arithmetic — in-memory strings are always treated as NFC.
- Emit-then-refresh ordering is load-bearing: callers MUST write override
  rows to the ledger BEFORE refreshing the snapshot. A crash between the
  two leaves an unrefreshed snapshot (re-detected next run) — fail-safe.
  Refreshing first would lose the contradiction evidence permanently.
- Token boundaries are detected by whitespace and a small punctuation
  set. ALUPEC content is prose; tokens are word-like. The locator does
  not parse markdown structure.
"""

from __future__ import annotations

import hashlib
import re
from dataclasses import dataclass
from typing import Any, Literal

from snapshot import nfc

OverrideKind = Literal["revert", "modify", "delete"]

# Token boundary regex: a run of non-whitespace, non-typical-punctuation
# characters. Word boundary = either start-of-line or preceding char is
# whitespace/punctuation. `_TOKEN_CHAR_RE` is the single-character form
# used by `_at_word_boundary` to decide whether `col` actually starts a
# word.
_TOKEN_RE = re.compile(r"[^\s,.;:!?()\[\]{}\"<>`]+")
_TOKEN_CHAR_RE = re.compile(r"[^\s,.;:!?()\[\]{}\"<>`]")


@dataclass(frozen=True)
class OverrideEvent:
    """One detected override against a snapshot touched_token."""

    kind: OverrideKind
    snapshot_token: dict[str, Any]
    current_value: str  # empty string for `delete`
    # The (line, col) in the current file where the event was observed.
    # For `delete`, this is the original (line, col) — no match was found.
    located_line: int
    located_col: int


def _at_word_boundary(line: str, col: int) -> bool:
    """True if `col` is at the start of a word (or at col 0).

    A position is at a word boundary when col == 0, or the character
    immediately before col is whitespace/punctuation (i.e., not a
    `_TOKEN_RE` character). Required to prevent the locator from
    matching the middle of a word — e.g., "padding"[3:] = "ding" matches
    `_TOKEN_RE` but is not a real token start.
    """
    if col <= 0:
        return col == 0  # col 0 is always a boundary; negatives never are
    if col > len(line):
        return False
    prev = line[col - 1]
    return _TOKEN_CHAR_RE.fullmatch(prev) is None


def _extract_token_at(line: str, col: int) -> str:
    """Return the token starting at codepoint offset `col` on `line`.

    Returns `""` if `col` is out of bounds, points into the middle of a
    word, or points to whitespace/punctuation. The match must begin AT
    `col` AND `col` must be at a word boundary.
    """
    if col < 0 or col >= len(line):
        return ""
    if not _at_word_boundary(line, col):
        return ""
    m = _TOKEN_RE.match(line, col)
    if m is None:
        return ""
    return m.group(0)


def _fuzzed_lines(target_line: int, fuzz: int, n_lines: int) -> list[int]:
    """Generate 1-indexed line numbers around target, preferring closer.

    Order: [target, target-1, target+1, target-2, target+2, ...]. Lines
    outside [1, n_lines] are filtered out.
    """
    out: list[int] = []
    if 1 <= target_line <= n_lines:
        out.append(target_line)
    for delta in range(1, fuzz + 1):
        lo, hi = target_line - delta, target_line + delta
        if 1 <= lo <= n_lines:
            out.append(lo)
        if 1 <= hi <= n_lines:
            out.append(hi)
    return out


def locate_token(
    current_lines: list[str],
    target_line: int,
    target_col: int,
    expected_after: str,
    expected_before: str,
    fuzz: int = 2,
    snapshot_line_prefix: str | None = None,
) -> tuple[int, int, str] | None:
    """Locate the snapshot's touched token in the current file.

    Search strategy (in order, first match wins):

    1. **Phase 1 (no override):** scan `target_line ± fuzz` for
       `expected_after` at exactly `target_col`. If found, the fix is
       still in place — return that position with `expected_after`.
    2. **Phase 2 (revert):** scan the same fuzz range for
       `expected_before`. If found, return that position.
    3. **Phase 3 (modify):** at `target_line` ONLY (not fuzz), check
       whether the current line's prefix `[0:target_col]` matches
       `snapshot_line_prefix`. If it does AND a different word-token
       starts at `target_col`, the human changed the token in-place →
       return that token. If `snapshot_line_prefix` is None, this phase
       is skipped (line context isn't available to disambiguate modify
       from "line rewritten / token gone elsewhere").
    4. Otherwise → return `None` (deletion).

    The phase 3 guard is load-bearing for false-positive rates: without
    the prefix check, any word at `target_col` on a heavily-edited line
    would be reported as a modification, which is noise. The snapshot's
    `content_at_snapshot` provides the prefix.

    `current_lines` and `snapshot_line_prefix` are NFC-normalized
    defensively here so callers don't need to. Lines are 1-indexed.
    """
    n_lines = len(current_lines)
    candidates = _fuzzed_lines(target_line, fuzz, n_lines)

    # Phase 1: find `expected_after` anywhere in the fuzz range.
    for ln in candidates:
        line = nfc(current_lines[ln - 1])
        tok = _extract_token_at(line, target_col)
        if tok and tok == expected_after:
            return (ln, target_col, expected_after)

    # Phase 2: find `expected_before` anywhere in the fuzz range.
    for ln in candidates:
        line = nfc(current_lines[ln - 1])
        tok = _extract_token_at(line, target_col)
        if tok and tok == expected_before:
            return (ln, target_col, expected_before)

    # Phase 3: modification — only at exact target_line, only when we
    # have evidence the line is structurally the same as the snapshot's
    # version (prefix match).
    if (
        snapshot_line_prefix is not None
        and 1 <= target_line <= n_lines
    ):
        line = nfc(current_lines[target_line - 1])
        if line[:target_col] == nfc(snapshot_line_prefix):
            tok = _extract_token_at(line, target_col)
            if tok and tok not in (expected_after, expected_before):
                return (target_line, target_col, tok)

    return None


def classify_override(
    snapshot_token: dict[str, Any],
    current_lines: list[str],
    fuzz: int = 2,
    snapshot_lines: list[str] | None = None,
) -> OverrideEvent | None:
    """Classify a single snapshot token against current file lines.

    Returns `None` if the token is still in its post-fix state (no
    override). `snapshot_lines` is the snapshot's content split into
    lines (NFC-normalized); when provided, the locator can detect
    in-place modifications (a third form replacing the fix-token on a
    structurally-unchanged line).
    """
    target_line = int(snapshot_token["line"])
    target_col = int(snapshot_token["col"])
    expected_before = nfc(snapshot_token["before"])
    expected_after = nfc(snapshot_token["after"])

    snapshot_line_prefix: str | None = None
    if snapshot_lines is not None and 1 <= target_line <= len(snapshot_lines):
        snapshot_line_prefix = snapshot_lines[target_line - 1][:target_col]

    located = locate_token(
        current_lines,
        target_line,
        target_col,
        expected_after,
        expected_before,
        fuzz=fuzz,
        snapshot_line_prefix=snapshot_line_prefix,
    )

    if located is None:
        # Nothing found within fuzz → deletion override.
        return OverrideEvent(
            kind="delete",
            snapshot_token=snapshot_token,
            current_value="",
            located_line=target_line,
            located_col=target_col,
        )

    ln, col, found = located
    if found == expected_after:
        return None  # No override; fix still in place.
    if found == expected_before:
        return OverrideEvent(
            kind="revert",
            snapshot_token=snapshot_token,
            current_value=expected_before,
            located_line=ln,
            located_col=col,
        )
    # Some third form sitting at this position (modify).
    return OverrideEvent(
        kind="modify",
        snapshot_token=snapshot_token,
        current_value=found,
        located_line=ln,
        located_col=col,
    )


def detect_overrides(
    snapshot: dict[str, Any],
    current_content: str,
    *,
    fuzz: int = 2,
) -> list[OverrideEvent]:
    """Find all override events for a (snapshot, current_content) pair.

    Caller should have already checked the sha256 short-circuit (FR-002
    acceptance criterion 1) — this function performs the per-token loop
    unconditionally. NFC normalization is applied to both
    `current_content` and the snapshot's `content_at_snapshot` here so
    callers don't need to.
    """
    current_lines = nfc(current_content).splitlines()
    snapshot_lines = nfc(snapshot.get("content_at_snapshot", "")).splitlines()
    events: list[OverrideEvent] = []
    for tok in snapshot.get("touched_tokens", []):
        event = classify_override(
            tok, current_lines, fuzz=fuzz, snapshot_lines=snapshot_lines
        )
        if event is not None:
            events.append(event)
    return events


def make_human_run_id(snapshot_path: str, detection_ts: str) -> str:
    """Deterministic `run-<hash>` id for a human-override detection.

    Per RFC § Ledger schema additions: hash input is
    `"{snapshot_path}::{detection_ts}"` so the same edit detected twice
    produces the same id (and the existing `seen-runs.txt` dedup
    short-circuits the second emit). Uses sha1 to match
    `append_ledger.make_run_id`'s shape (`run-` + first 12 hex chars).
    """
    h = hashlib.sha1(f"{snapshot_path}::{detection_ts}".encode("utf-8")).hexdigest()
    return f"run-{h[:12]}"


def make_override_row(
    event: OverrideEvent,
    *,
    snapshot: dict[str, Any],
    detection_ts: str,
    snapshot_path: str,
    repo_relative_file: str | None = None,
) -> dict[str, Any]:
    """Build a `human_override` ledger row from an override event.

    Row schema matches FR-004 + the existing ledger shape produced by
    `append_ledger.py` (same fields, ordering not significant — readers
    work off dict keys). `original` = state before the change captured
    by THIS row (i.e., the snapshot's `after` value); `corrected` = state
    after (what the human now has).
    """
    tok = event.snapshot_token
    contradicted_run_id = snapshot.get("last_run_id", "")
    return {
        "ts": detection_ts,
        "run_id": make_human_run_id(snapshot_path, detection_ts),
        "topic": snapshot.get("topic"),
        "file": repo_relative_file or snapshot.get("file"),
        "tool": "human",
        "rule_id": tok.get("rule_id"),
        "line": event.located_line,
        "verdict": "human_override",
        "original": nfc(tok["after"]),
        "corrected": event.current_value,
        "reason": f"contradicts:{contradicted_run_id}",
        "papia_version": None,
    }
