"""Direct ledger writer for `human_override` rows.

The PostToolUse hook (`hooks/scripts/append_ledger.py`) extracts
finding rows from `kriolu-report.md` / `kriolu-fix-summary.md` markdown.
Override detection consumes structured JSON snapshots — a different
input shape — so override rows take a direct write path that bypasses
the markdown parser entirely (spec 040 § FR-003 + RFC § Ledger write
path).

To keep the two writers from drifting, this module reuses two helpers
from the hook **verbatim**:

- `rotate_if_needed(ledger_path)` — daily-rotates `ledger.jsonl` when it
  crosses `LEDGER_MAX_BYTES`. The optimistic-rotation race semantics
  (multiple processes may rotate to a `-2`-suffixed daily file) are
  inherited as documented.
- `load_seen_runs(seen_path)` — reads the `seen-runs.txt` sidecar that
  serves as the O(1) dedup signal.

Coupling note: if `append_ledger.py` ever refactors either helper's
signature, this module must be updated in the same change. The contract
is named in spec 040 § FR-003 (acceptance criterion 2).

Crash semantics (per RFC § Ledger write path + FR-003):

1. Open ledger in append mode, write JSON Lines row, flush, fsync.
2. Append `row["run_id"]` to `seen-runs.txt`, flush, fsync.
3. Caller refreshes the snapshot.

A crash between (1) and (2) is the only remaining duplicate window — a
re-run will write the same row again because the seen-runs sidecar
didn't record the first attempt. This is documented as acceptable: at
most one duplicate row per crash, well below the ≥3 demotion threshold.
A crash between (2) and the snapshot refresh leaves an unrefreshed
snapshot, which re-detects on the next run — but the seen-runs check at
step (2) suppresses the duplicate emit.

OSError on step (2) is caught and logged loudly to stderr (mirroring the
diagnostic added to the hook in commit `0760e0a` — "ledger may
dedupe-leak on retry"). The function still returns True because the
ledger row in step (1) was durably written; the sidecar is best-effort
and a future retry may emit one duplicate row, same as the crash case
above. This keeps the override-detection batch loop in `cli.py` from
aborting on a single permission-flip or disk-full hiccup mid-run.
"""

from __future__ import annotations

import json
import os
import sys
from pathlib import Path
from typing import Any

# Imported from the PostToolUse hook (read-only reuse per RFC § Ledger
# write path). conftest.py / production callers must have
# `hooks/scripts/` on `sys.path`.
from append_ledger import load_seen_runs, rotate_if_needed  # type: ignore[import-not-found]


def write_ledger_row(row: dict[str, Any], ledger_dir: Path) -> bool:
    """Append one `human_override` row to `.kriolu/ledger.jsonl`.

    Returns:
        True if the row was written (ledger durably committed), False if
        the `run_id` was already in `seen-runs.txt` (idempotent no-op).
        OSError on the seen-runs append is caught and logged to stderr
        with a `0760e0a`-style diagnostic; True is still returned because
        the ledger row itself is durable, and the dedup-leak window is
        bounded (one duplicate per failure — same shape as the existing
        between-steps crash window).

    Raises:
        OSError from the ledger write (step 1) propagates — the row was
        not durably committed and the caller must surface the failure.
        OSError from the seen-runs append (step 2) is logged loudly and
        suppressed (see module docstring "Crash semantics" for the
        rationale). ValueError if `row["run_id"]` is missing/empty.
    """
    ledger_dir.mkdir(parents=True, exist_ok=True)
    ledger_path = ledger_dir / "ledger.jsonl"
    seen_path = ledger_dir / "seen-runs.txt"

    run_id = row.get("run_id")
    if not isinstance(run_id, str) or not run_id:
        raise ValueError("row['run_id'] must be a non-empty string")

    # Dedup check BEFORE write (FR-003 acceptance criterion 3).
    if run_id in load_seen_runs(seen_path):
        return False

    # Rotate the daily file if needed (reuses hook's logic verbatim).
    rotate_if_needed(ledger_path)

    # Write+flush+fsync the row, THEN append to seen-runs.txt.
    with ledger_path.open("a", encoding="utf-8") as fh:
        fh.write(json.dumps(row, ensure_ascii=False) + "\n")
        fh.flush()
        os.fsync(fh.fileno())

    try:
        with seen_path.open("a", encoding="utf-8") as fh:
            fh.write(run_id + "\n")
            fh.flush()
            os.fsync(fh.fileno())
    except OSError as e:
        sys.stderr.write(
            f"[kriolu-ledger] could not append run_id={run_id} to {seen_path}: "
            f"{e}; ledger may dedupe-leak on retry\n"
        )

    return True
