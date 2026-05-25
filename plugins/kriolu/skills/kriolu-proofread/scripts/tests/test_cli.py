"""Smoke tests for the cli.py production entry point.

The unit tests in this directory exercise the importable modules
(`snapshot`, `override_detect`, `write_ledger_row`) via conftest.py, which
puts `skola/hooks/scripts/` on sys.path so `from append_ledger import ...`
resolves. Production callers do NOT have conftest.py — `cli.py` itself
must set up sys.path. These smoke tests catch the regression where
cli.py imports `write_ledger_row` (which imports `append_ledger`) without
the sys.path shim — a defect surfaced by Wave 5 of spec 040 in May 2026.
"""

from __future__ import annotations

import os
import subprocess
import sys
from pathlib import Path

CLI_PATH = (
    Path(__file__).resolve().parents[1] / "cli.py"
)


def _run_cli(args: list[str]) -> subprocess.CompletedProcess:
    """Run cli.py in a clean env (no PYTHONPATH inheriting test setup)."""
    env = os.environ.copy()
    env.pop("PYTHONPATH", None)
    return subprocess.run(
        [sys.executable, str(CLI_PATH), *args],
        env=env,
        capture_output=True,
        text=True,
        timeout=10,
    )


def test_cli_help_exits_zero_without_pythonpath() -> None:
    """`python3 cli.py --help` must work standalone (no PYTHONPATH)."""
    result = _run_cli(["--help"])
    assert result.returncode == 0, (
        f"cli.py --help failed (exit {result.returncode}): "
        f"stdout={result.stdout!r} stderr={result.stderr!r}"
    )
    assert "kriolu-override-cli" in result.stdout
    assert "detect-overrides" in result.stdout
    assert "write-snapshot" in result.stdout


def test_cli_imports_append_ledger_without_pythonpath() -> None:
    """`cli.py write-snapshot --help` triggers write_ledger_row import chain.

    The import chain is: cli.py → write_ledger_row → append_ledger.
    Without the sys.path shim in cli.py, this raises ModuleNotFoundError
    at module-load time, before argparse can show subcommand help. Asserts
    the shim is wired by exercising a subcommand parser.
    """
    result = _run_cli(["write-snapshot", "--help"])
    assert result.returncode == 0, (
        f"cli.py write-snapshot --help failed (exit {result.returncode}): "
        f"stderr={result.stderr!r}"
    )
    assert "ModuleNotFoundError" not in result.stderr
    assert "--last-run-id" in result.stdout
