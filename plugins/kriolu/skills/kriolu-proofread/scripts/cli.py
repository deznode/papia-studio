#!/usr/bin/env python3
"""CLI entry point for snapshot + override-detection (spec 040 § FR-001/002/003).

The `kriolu-proofread --fix` workflow invokes this script via `Bash` at two
points:

1. **BEFORE any file mutation** (between WORKFLOW Step 2 and Step 3):
       python cli.py detect-overrides \\
           --topic <slug> \\
           --file <relpath> \\
           --repo-root <path> \\
           --detection-ts <iso8601>

   Reads `.kriolu/snapshots/<topic>/<basename>.snapshot.json` if present;
   compares against current file content; if sha256 differs, classifies
   per-token overrides (revert / modify / delete) and writes one
   `human_override` row per override to `.kriolu/ledger.jsonl` via the
   direct-write path (FR-003). Prints a JSON summary on stdout.

2. **AFTER fix completes successfully** (between WORKFLOW Step 6 and
   Step 8 emission, or as Step 8.5):
       python cli.py write-snapshot \\
           --topic <slug> \\
           --file <relpath> \\
           --repo-root <path> \\
           --last-run-id <run-id-from-this-fix-run> \\
           --tokens-json '<JSON array of {line,col,before,after,rule_id,verdict}>'

   Computes sha256 of the current file, normalizes everything to NFC,
   writes the snapshot atomically (write-to-tmp + os.replace).

A third subcommand `gc-snapshots` removes orphaned snapshots (FR-002 edge
case for renamed/deleted files).

This script is stdlib-only (no pip deps) and matches the existing
`.kriolu/` directory convention shared with `append_ledger.py`.
"""

from __future__ import annotations

import argparse
import contextlib
import json

# write_ledger_row imports `append_ledger` from the plugin's hooks/scripts/ for
# `rotate_if_needed` / `load_seen_runs` (spec 040 § FR-003). Production callers
# must add that directory to sys.path; mirrors what scripts/tests/conftest.py
# does for test contexts. The plugin root is preferably read from
# CLAUDE_PLUGIN_ROOT (set by Claude Code); the parents[3] fallback resolves it
# from this file's location (skills/kriolu-proofread/scripts/cli.py → plugin root).
import os  # noqa: E402
import sys
from datetime import UTC, datetime
from pathlib import Path

_PLUGIN_ROOT = (
    Path(os.environ["CLAUDE_PLUGIN_ROOT"]).resolve()
    if os.environ.get("CLAUDE_PLUGIN_ROOT")
    else Path(__file__).resolve().parents[3]
)
_HOOKS_SCRIPTS_DIR = (_PLUGIN_ROOT / "hooks" / "scripts").resolve()
_LIB_DIR = (_PLUGIN_ROOT / "lib").resolve()
assert _HOOKS_SCRIPTS_DIR.is_dir(), (
    f"hooks/scripts/ missing — check CLAUDE_PLUGIN_ROOT / parents[] depth in {__file__}"
)
assert _LIB_DIR.is_dir(), f"lib/ missing — check CLAUDE_PLUGIN_ROOT / parents[] depth in {__file__}"
for _p in (_HOOKS_SCRIPTS_DIR, _LIB_DIR):
    if str(_p) not in sys.path:
        sys.path.insert(0, str(_p))

from kriolu_state import resolve_state_dir  # noqa: E402
from override_detect import detect_overrides, make_override_row  # noqa: E402
from snapshot import (  # noqa: E402
    SNAPSHOT_SCHEMA_VERSION,
    compute_file_sha256,
    compute_sha256_bytes,
    make_snapshot,
    read_snapshot,
    snapshot_path,
    write_snapshot,
)
from write_ledger_row import write_ledger_row  # noqa: E402


def _state_dir(args: argparse.Namespace, repo_root: Path) -> Path:
    """Resolve the `.kriolu` state dir: explicit --state-dir wins, else resolve
    from repo_root (honors $KRIOLU_STATE_DIR; falls back to <repo>/.kriolu)."""
    if getattr(args, "state_dir", None):
        return Path(args.state_dir).expanduser().resolve()
    return resolve_state_dir(repo_root)


def cmd_state_dir(args: argparse.Namespace) -> int:
    """Resolve the `.kriolu` state dir and report the optional pre-pass hook.

    Used by WORKFLOW §2.7 to locate a repo-local `prepass` hook. Reuses the
    canonical resolver (env → nearest `.kriolu/` → git-root → fallback) so the
    discovery never drifts from where the ledger/snapshots live.
    """
    if getattr(args, "state_dir", None):
        state_dir = Path(args.state_dir).expanduser().resolve()
    else:
        state_dir = resolve_state_dir(Path(args.start).resolve())
    prepass = state_dir / "prepass"
    print(
        json.dumps(
            {
                "state_dir": str(state_dir),
                "prepass_path": str(prepass),
                "prepass_executable": prepass.is_file() and os.access(prepass, os.X_OK),
            }
        )
    )
    return 0


def cmd_detect_overrides(args: argparse.Namespace) -> int:
    """Read snapshot (if any) for `--file`, detect overrides, emit ledger rows."""
    repo_root = Path(args.repo_root).resolve()
    state_dir = _state_dir(args, repo_root)
    file_path = (repo_root / args.file).resolve()
    snap_path = snapshot_path(state_dir, args.topic, args.file)
    detection_ts = args.detection_ts or datetime.now(UTC).isoformat()

    summary: dict = {
        "topic": args.topic,
        "file": args.file,
        "snapshot_path": str(snap_path),
        "detection_ts": detection_ts,
        "overrides_emitted": 0,
        "overrides_dedup": 0,
        "status": "no_snapshot",
    }

    snap = read_snapshot(snap_path)
    if snap is None:
        # No prior snapshot, or snapshot is corrupt — caller's first run on
        # this file, or a schema-version-mismatch read returned None. Either
        # way: nothing to detect. The workflow will write a fresh snapshot
        # after fix completes.
        print(json.dumps(summary))
        return 0

    if snap.get("schema_version") != SNAPSHOT_SCHEMA_VERSION:
        # Schema-version mismatch — warn, skip detection for this file
        # (FR-002 edge case). Fresh snapshot will be written post-fix.
        summary["status"] = "schema_version_mismatch"
        summary["snapshot_schema_version"] = snap.get("schema_version")
        sys.stderr.write(
            f"[kriolu-override] snapshot schema version mismatch for {args.file} "
            f"(expected {SNAPSHOT_SCHEMA_VERSION}, got {snap.get('schema_version')}); "
            f"skipping detection\n"
        )
        print(json.dumps(summary))
        return 0

    if not file_path.exists():
        # File was deleted between snapshot and now — emit BLOCKED-shaped
        # diagnostic, remove orphan snapshot (FR-002 edge case).
        summary["status"] = "file_removed_since_snapshot"
        with contextlib.suppress(OSError):
            snap_path.unlink()
        print(json.dumps(summary))
        return 0

    current_sha = compute_file_sha256(file_path)
    if current_sha == snap.get("file_sha256"):
        # sha256 short-circuit: file unchanged since snapshot, no override
        # detection needed.
        summary["status"] = "unchanged"
        print(json.dumps(summary))
        return 0

    # File changed since snapshot — detect per-token overrides.
    current_content = file_path.read_text(encoding="utf-8")
    events = detect_overrides(snap, current_content)
    summary["status"] = "detected"
    summary["events_classified"] = len(events)

    ledger_dir = state_dir
    emitted = 0
    deduped = 0
    for event in events:
        row = make_override_row(
            event,
            snapshot=snap,
            detection_ts=detection_ts,
            snapshot_path=str(snap_path),
            repo_relative_file=args.file,
        )
        if write_ledger_row(row, ledger_dir):
            emitted += 1
        else:
            deduped += 1

    summary["overrides_emitted"] = emitted
    summary["overrides_dedup"] = deduped
    print(json.dumps(summary))
    return 0


def cmd_write_snapshot(args: argparse.Namespace) -> int:
    """Refresh the snapshot at `<repo>/.kriolu/snapshots/<topic>/<basename>.snapshot.json`.

    Called AFTER override detection has emitted any rows AND the
    `--fix` flow's edits have landed (FR-001 ordering: emit before
    refresh, otherwise contradicting evidence is lost on a mid-step
    crash).
    """
    repo_root = Path(args.repo_root).resolve()
    state_dir = _state_dir(args, repo_root)
    file_path = (repo_root / args.file).resolve()
    if not file_path.exists():
        sys.stderr.write(f"[kriolu-snapshot] cannot snapshot missing file: {file_path}\n")
        return 1

    try:
        touched_tokens = json.loads(args.tokens_json)
    except json.JSONDecodeError as e:
        sys.stderr.write(f"[kriolu-snapshot] --tokens-json invalid: {e}\n")
        return 2
    if not isinstance(touched_tokens, list):
        sys.stderr.write("[kriolu-snapshot] --tokens-json must decode to a list\n")
        return 2

    snap_path = snapshot_path(state_dir, args.topic, args.file)
    # Read once, hash + decode from the same buffer. Two independent reads
    # would race against any concurrent writer (e.g., IDE auto-save between
    # them) and produce a sha256 that matches the new file but a
    # content_at_snapshot from the old one — the locator would then
    # mis-classify every touched_token on the next run.
    raw = file_path.read_bytes()
    content = raw.decode("utf-8")
    snap = make_snapshot(
        topic=args.topic,
        file=args.file,
        snapshot_ts=args.snapshot_ts or datetime.now(UTC).isoformat(),
        last_run_id=args.last_run_id,
        file_sha256=compute_sha256_bytes(raw),
        touched_tokens=touched_tokens,
        content_at_snapshot=content,
    )
    write_snapshot(snap_path, snap)

    print(
        json.dumps(
            {
                "status": "written",
                "snapshot_path": str(snap_path),
                "touched_token_count": len(touched_tokens),
            }
        )
    )
    return 0


def cmd_gc_snapshots(args: argparse.Namespace) -> int:
    """Remove snapshots whose original draft file no longer exists.

    FR-002 edge case + RFC § "Snapshot mechanism" --gc-snapshots flag.
    """
    repo_root = Path(args.repo_root).resolve()
    state_dir = _state_dir(args, repo_root)
    snapshots_root = state_dir / "snapshots"
    if not snapshots_root.exists():
        print(json.dumps({"removed": 0, "checked": 0}))
        return 0

    checked = 0
    removed = 0
    removed_paths: list[str] = []
    for snap_file in snapshots_root.rglob("*.snapshot.json"):
        checked += 1
        snap = read_snapshot(snap_file)
        if snap is None:
            # Corrupt snapshot — clean up.
            try:
                snap_file.unlink()
                removed += 1
                removed_paths.append(str(snap_file.relative_to(repo_root)))
            except OSError:
                pass
            continue
        draft = repo_root / snap.get("file", "")
        if not draft.exists():
            try:
                snap_file.unlink()
                removed += 1
                removed_paths.append(str(snap_file.relative_to(repo_root)))
            except OSError:
                pass

    print(
        json.dumps(
            {
                "removed": removed,
                "checked": checked,
                "removed_paths": removed_paths,
            }
        )
    )
    return 0


def main(argv: list[str] | None = None) -> int:
    p = argparse.ArgumentParser(
        prog="kriolu-override-cli",
        description="Override detection + snapshot management for kriolu-proofread (spec 040).",
    )
    sub = p.add_subparsers(dest="cmd", required=True)

    state = sub.add_parser(
        "state-dir",
        help="Resolve the .kriolu state dir and report the optional prepass hook.",
    )
    state.add_argument(
        "--start",
        required=True,
        help="Path to resolve from (repo root or a target file); walked up per the resolver.",
    )
    state.add_argument(
        "--state-dir",
        help="Override the .kriolu state dir (else $KRIOLU_STATE_DIR / nearest / <git-root>/.kriolu).",
    )
    state.set_defaults(func=cmd_state_dir)

    detect = sub.add_parser(
        "detect-overrides",
        help="Detect overrides against the existing snapshot, emit human_override ledger rows.",
    )
    detect.add_argument(
        "--topic", required=True, help="Topic slug (matches content.json sibling dir)."
    )
    detect.add_argument("--file", required=True, help="File path relative to repo root.")
    detect.add_argument(
        "--repo-root", required=True, help="Repo root absolute path (base for --file)."
    )
    detect.add_argument(
        "--state-dir",
        help="Override the .kriolu state dir (else $KRIOLU_STATE_DIR or <repo-root>/.kriolu).",
    )
    detect.add_argument("--detection-ts", help="ISO-8601 timestamp; defaults to now.")
    detect.set_defaults(func=cmd_detect_overrides)

    write = sub.add_parser(
        "write-snapshot", help="Atomically write a fresh snapshot at the canonical path."
    )
    write.add_argument("--topic", required=True)
    write.add_argument("--file", required=True)
    write.add_argument(
        "--repo-root", required=True, help="Repo root absolute path (base for --file)."
    )
    write.add_argument(
        "--state-dir",
        help="Override the .kriolu state dir (else $KRIOLU_STATE_DIR or <repo-root>/.kriolu).",
    )
    write.add_argument(
        "--last-run-id", required=True, help="run_id of the fix run producing this snapshot."
    )
    write.add_argument(
        "--tokens-json",
        required=True,
        help=(
            "JSON array of touched_tokens: "
            '[{"line":int,"col":int,"before":str,"after":str,'
            '"rule_id":str,"verdict":str}, ...]'
        ),
    )
    write.add_argument("--snapshot-ts", help="ISO-8601 timestamp; defaults to now.")
    write.set_defaults(func=cmd_write_snapshot)

    gc = sub.add_parser(
        "gc-snapshots", help="Remove orphan snapshots whose draft files no longer exist."
    )
    gc.add_argument(
        "--repo-root",
        required=True,
        help="Repo root absolute path (base for snapshot file existence checks).",
    )
    gc.add_argument(
        "--state-dir",
        help="Override the .kriolu state dir (else $KRIOLU_STATE_DIR or <repo-root>/.kriolu).",
    )
    gc.set_defaults(func=cmd_gc_snapshots)

    args = p.parse_args(argv)
    return args.func(args)


if __name__ == "__main__":
    sys.exit(main())
