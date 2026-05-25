"""Shared resolver for the kriolu learning-loop state directory (``.kriolu``).

The state dir holds ``ledger.jsonl``, ``seen-runs.txt``, and ``snapshots/``. It
is shared by three consumers in the ``kriolu`` plugin:

- the ``kriolu-proofread`` skill (``cli.py`` snapshot + override detection),
- the ``kriolu-audit`` skill (ledger aggregation),
- the ``append_ledger`` PostToolUse hook (the ledger producer).

In Skola the state dir is ``<repo-root>/.kriolu``. For standalone consumers
(papia-studio's Skrebe editor, nosilha, cabo-verde-pos) the location is
configurable so the loop works outside the Skola pipeline.

Resolution order (first match wins):

  1. ``$KRIOLU_STATE_DIR``   — explicit path to the state dir itself.
  2. nearest existing ``.kriolu/`` walking up from ``start``.
  3. ``<git-root>/.kriolu``   — git root walking up from ``start`` (Skola default).
  4. ``<start-or-parent>/.kriolu`` — loose single-file / non-repo fallback.

Returns the ``.kriolu`` directory (the dir that *contains* ``ledger.jsonl``),
not its parent. With ``$KRIOLU_STATE_DIR`` the env value IS that directory; the
auto-detect branches append ``.kriolu``.
"""

from __future__ import annotations

import os
from pathlib import Path

STATE_DIRNAME = ".kriolu"


def walk_up_for(start: Path, marker: str) -> Path | None:
    """Return the nearest ancestor of ``start`` containing ``marker``, or None."""
    cur = Path(start).resolve()
    for _ in range(64):
        if (cur / marker).exists():
            return cur
        if cur.parent == cur:
            return None
        cur = cur.parent
    return None


def resolve_state_dir(start: Path) -> Path:
    """Resolve the ``.kriolu`` state directory for a path. See module docstring."""
    env = os.environ.get("KRIOLU_STATE_DIR")
    if env:
        return Path(env).expanduser().resolve()
    start = Path(start).resolve()
    existing = walk_up_for(start, STATE_DIRNAME)
    if existing is not None:
        return existing / STATE_DIRNAME
    git_root = walk_up_for(start, ".git")
    if git_root is not None:
        return git_root / STATE_DIRNAME
    base = start.parent if start.is_file() else start
    return base / STATE_DIRNAME
