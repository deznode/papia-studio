"""Shared sys.path setup for kriolu-audit script tests.

Mirrors the pattern in `skola/lib/tests/conftest.py`. Tests import the
target modules by their unqualified module name (e.g. `from aggregate_ledger
import is_valid_pair`) by inserting the parent `scripts/` directory on
`sys.path`.
"""

from __future__ import annotations

import sys
from pathlib import Path

_SCRIPTS_DIR = Path(__file__).resolve().parent.parent

if str(_SCRIPTS_DIR) not in sys.path:
    sys.path.insert(0, str(_SCRIPTS_DIR))
