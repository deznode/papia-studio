"""Shared sys.path setup for kriolu-proofread script tests.

Mirrors the pattern in `skola/lib/tests/conftest.py`. Tests import the
target modules by their unqualified module name (e.g. `from snapshot import
read_snapshot`) by inserting the parent `scripts/` directory on `sys.path`.

`write_ledger_row` additionally imports `rotate_if_needed` and
`load_seen_runs` from the `append_ledger` PostToolUse hook (read-only reuse
per RFC § Ledger write path). That hook lives at
`skola/hooks/scripts/append_ledger.py`; we add its parent directory to
`sys.path` here so production code can import it the same way the tests do.
"""

from __future__ import annotations

import sys
from pathlib import Path

_SCRIPTS_DIR = Path(__file__).resolve().parent.parent
_HOOKS_SCRIPTS_DIR = (
    _SCRIPTS_DIR.parent.parent.parent / "hooks" / "scripts"
).resolve()

for path in (_SCRIPTS_DIR, _HOOKS_SCRIPTS_DIR):
    if str(path) not in sys.path:
        sys.path.insert(0, str(path))
