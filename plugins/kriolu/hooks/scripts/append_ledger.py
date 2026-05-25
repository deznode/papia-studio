#!/usr/bin/env python3
"""
append_ledger.py — PostToolUse hook that captures kriolu-proofread output.

Triggered by the PostToolUse event on Write/Edit/MultiEdit. Reads the hook
input from stdin, checks whether the tool wrote a `kriolu-report.md` or
`kriolu-fix-summary.md`, parses that file, and appends one JSON Lines row per
finding to `<repo-root>/.kriolu/ledger.jsonl`.

Design rules:
  - **Never crash the parent skill.** All failures log to stderr and exit 0.
  - **Stateless.** No shared state across invocations — each run parses one file.
  - **Append-only.** Never rewrites or deletes ledger rows.
  - **Walk up from the report file** to find:
      - The topic root (directory containing content.json) → ledger field `topic`
      - The repo root (directory containing .git) → location of .kriolu/ledger.jsonl

Ledger row schema is documented in
  skills/kriolu-audit/scripts/aggregate_ledger.py.

This v1 hook parses markdown reports. Token pairs (original→corrected) are
left null because they are not captured in the current report formats; once
the kriolu-proofread skill's fix-summary is extended to carry before/after
tokens, this parser can populate them and unlock canonical-form promotions in
/kriolu-audit.
"""

from __future__ import annotations

import hashlib
import json
import os
import re
import sys
from datetime import datetime, timezone
from pathlib import Path

# Shared state-dir resolver lives in the plugin's lib/. Prefer CLAUDE_PLUGIN_ROOT
# (set by Claude Code when the hook runs); fall back to walking up from this
# file (hooks/scripts/append_ledger.py → plugin root is parents[2]). The import
# is guarded so a missing/broken lib never crashes the parent skill — we fall
# back to the historical <git-root>/.kriolu behavior in that case.
try:
    _PLUGIN_ROOT = (
        Path(os.environ["CLAUDE_PLUGIN_ROOT"]).resolve()
        if os.environ.get("CLAUDE_PLUGIN_ROOT")
        else Path(__file__).resolve().parents[2]
    )
    _LIB_DIR = (_PLUGIN_ROOT / "lib").resolve()
    if _LIB_DIR.is_dir() and str(_LIB_DIR) not in sys.path:
        sys.path.insert(0, str(_LIB_DIR))
    from kriolu_state import resolve_state_dir  # type: ignore[import-not-found]
except Exception:  # noqa: BLE001 — never let import issues crash the hook
    resolve_state_dir = None  # type: ignore[assignment]

REPORT_BASENAMES = {"kriolu-report.md", "kriolu-fix-summary.md"}
REPORT_SUFFIXES = (".kriolu-report.md", ".kriolu-fix-summary.md")

MATCHED_TOOLS = {"Write", "Edit", "MultiEdit"}

LEDGER_MAX_BYTES = 5 * 1024 * 1024  # rotate when ledger.jsonl crosses this

# Report/fix-summary formats are produced by `pipeline-app/lib/cli-jobs/papia-report.ts`
# and `skills/kriolu-proofread/WORKFLOW.md §9`. Keep these regexes in lockstep
# with those writers when their markdown shape changes.
REPORT_FINDING_RE = re.compile(
    r"^-\s+\*\*\[(?P<rule>[A-Z0-9_]+)\]\*\*\s+(?P<msg>.+?)\s+—\s+`(?P<line>\d+):(?P<col>\d+)`"
)
FIX_PAPIA_RE = re.compile(
    r"^-\s+`?(?P<file>[^`]+?)`?\s+—\s+(?P<count>\d+)\s+fix(?:es)? applied:\s*(?P<rules>.+)$"
)
FIX_LLM_RE = re.compile(
    r"^-\s+`?(?P<file>[^`]+?)`?\s+line\s+(?P<line>\d+)\s+—\s+applied:\s*(?P<rule>[A-Z0-9_]+)"
    r"(?:,\s*reason:\s*(?P<reason>.+?))?$"
)
FIX_SKIP_RE = re.compile(
    r"^-\s+`?(?P<file>[^`]+?)`?\s+line\s+(?P<line>\d+)\s+—\s+(?P<rule>[A-Z0-9_]+):\s*(?P<reason>.+)$"
)

PAPIA_VERSION_RE = re.compile(r"^\*\*Papia version:\*\*\s+(?P<v>.+)$")
GENERATED_RE = re.compile(r"^\*\*Generated:\*\*\s+(?P<ts>.+)$")


def log(msg: str) -> None:
    sys.stderr.write(f"[kriolu-ledger-hook] {msg}\n")


def read_hook_input() -> dict:
    try:
        return json.loads(sys.stdin.read() or "{}")
    except json.JSONDecodeError as e:
        log(f"could not parse hook stdin as JSON: {e}")
        return {}


def is_target_file(file_path: str) -> bool:
    if not file_path:
        return False
    base = os.path.basename(file_path)
    if base in REPORT_BASENAMES:
        return True
    return any(file_path.endswith(suf) for suf in REPORT_SUFFIXES)


def walk_up_for(start: Path, marker: str) -> Path | None:
    cur = start.resolve()
    for _ in range(64):
        if (cur / marker).exists():
            return cur
        if cur.parent == cur:
            return None
        cur = cur.parent
    return None


def find_repo_root(start: Path) -> Path:
    git_root = walk_up_for(start, ".git")
    if git_root is not None:
        return git_root
    # Fall back to the report file's parent directory.
    return start.parent if start.is_file() else start


def find_topic(start: Path) -> str | None:
    topic_root = walk_up_for(start, "content.json")
    if topic_root is None:
        return None
    return topic_root.name


def parse_iso(raw: str) -> str:
    raw = raw.strip()
    if raw.endswith("Z"):
        try:
            datetime.fromisoformat(raw[:-1] + "+00:00")
            return raw
        except ValueError:
            pass
    try:
        return datetime.fromisoformat(raw).astimezone(timezone.utc).isoformat()
    except ValueError:
        return datetime.now(timezone.utc).isoformat()


def make_run_id(report_path: Path, generated_ts: str) -> str:
    """Deterministic per-run id so reruns of the same report don't duplicate."""
    h = hashlib.sha1(f"{report_path.resolve()}::{generated_ts}".encode("utf-8")).hexdigest()
    return f"run-{h[:12]}"


def load_seen_runs(seen_path: Path) -> set[str]:
    if not seen_path.exists():
        return set()
    try:
        return {
            line.strip()
            for line in seen_path.read_text(encoding="utf-8").splitlines()
            if line.strip()
        }
    except OSError as e:
        log(f"could not read {seen_path} for dedupe: {e}")
        return set()


def rotate_if_needed(ledger_path: Path) -> None:
    """Rename ledger.jsonl → ledger-YYYY-MM-DD.jsonl once it crosses LEDGER_MAX_BYTES."""
    if not ledger_path.exists():
        return
    try:
        size = ledger_path.stat().st_size
    except OSError:
        return
    if size < LEDGER_MAX_BYTES:
        return
    stamp = datetime.now(timezone.utc).strftime("%Y-%m-%d")
    target = ledger_path.parent / f"ledger-{stamp}.jsonl"
    suffix = 1
    while target.exists():
        suffix += 1
        target = ledger_path.parent / f"ledger-{stamp}-{suffix}.jsonl"
    try:
        ledger_path.rename(target)
    except OSError as e:
        log(f"could not rotate {ledger_path} → {target}: {e}")


def parse_fix_summary(text: str) -> tuple[list[dict], str | None, str | None]:
    rows: list[dict] = []
    section: str | None = None
    papia_version: str | None = None
    generated_ts: str | None = None

    for line in text.splitlines():
        if (m := PAPIA_VERSION_RE.match(line)):
            papia_version = m.group("v").strip()
            continue
        if (m := GENERATED_RE.match(line)):
            generated_ts = m.group("ts").strip()
            continue
        if line.startswith("## "):
            heading = line[3:].strip().lower()
            if "papia auto-fix" in heading:
                section = "papia"
            elif "llm disambiguation" in heading:
                section = "llm"
            elif "skipped" in heading:
                section = "skip"
            else:
                section = None
            continue
        if section == "papia":
            m = FIX_PAPIA_RE.match(line)
            if not m:
                continue
            file_ = m.group("file").strip()
            rules_csv = m.group("rules").strip().rstrip(".")
            for rule in [r.strip() for r in rules_csv.split(",") if r.strip()]:
                rows.append(
                    {
                        "tool": "papia",
                        "rule_id": rule,
                        "verdict": "auto_fixed",
                        "file": file_,
                        "line": None,
                        "original": None,
                        "corrected": None,
                        "reason": None,
                    }
                )
        elif section == "llm":
            m = FIX_LLM_RE.match(line)
            if not m:
                continue
            rows.append(
                {
                    "tool": "llm",
                    "rule_id": m.group("rule"),
                    "verdict": "llm_fixed",
                    "file": m.group("file").strip(),
                    "line": int(m.group("line")),
                    "original": None,
                    "corrected": None,
                    "reason": (m.group("reason") or "").strip() or None,
                }
            )
        elif section == "skip":
            m = FIX_SKIP_RE.match(line)
            if not m:
                continue
            rows.append(
                {
                    "tool": "llm",
                    "rule_id": m.group("rule"),
                    "verdict": "skipped",
                    "file": m.group("file").strip(),
                    "line": int(m.group("line")),
                    "original": None,
                    "corrected": None,
                    "reason": m.group("reason").strip(),
                }
            )
    return rows, papia_version, generated_ts


def parse_report(text: str) -> tuple[list[dict], str | None, str | None]:
    rows: list[dict] = []
    current_file: str | None = None
    section: str | None = None
    in_llm_section = False
    papia_version: str | None = None
    generated_ts: str | None = None

    for line in text.splitlines():
        if (m := PAPIA_VERSION_RE.match(line)):
            papia_version = m.group("v").strip()
            continue
        if (m := GENERATED_RE.match(line)):
            generated_ts = m.group("ts").strip()
            continue
        if line.startswith("## "):
            heading = line[3:].strip()
            if heading.lower().startswith("llm contextual review"):
                in_llm_section = True
                current_file = None
                section = None
            else:
                in_llm_section = False
                current_file = heading
                section = None
            continue
        if line.startswith("### "):
            sub = line[4:].strip().lower()
            if "error" in sub:
                section = "errors"
            elif "warning" in sub:
                section = "warnings"
            elif "suggestion" in sub:
                section = "suggestions"
            else:
                section = None
            continue
        m = REPORT_FINDING_RE.match(line)
        if not m:
            continue
        rule = m.group("rule")
        line_no = int(m.group("line"))
        msg = m.group("msg").strip()
        # Review mode never fixes — errors become "skipped" (flagged, untouched),
        # everything else is a "suggestion".
        verdict = "skipped" if section == "errors" else "suggestion"
        rows.append(
            {
                "tool": "llm" if in_llm_section else "papia",
                "rule_id": rule,
                "verdict": verdict,
                "file": current_file or "(unknown)",
                "line": line_no,
                "original": None,
                "corrected": None,
                "reason": f"{section}:{msg}" if section else msg,
            }
        )
    return rows, papia_version, generated_ts


def main() -> int:
    payload = read_hook_input()
    tool_name = payload.get("tool_name") or ""
    if tool_name not in MATCHED_TOOLS:
        return 0

    tool_input = payload.get("tool_input") or {}
    file_path = tool_input.get("file_path") or ""
    if not is_target_file(file_path):
        return 0

    report_path = Path(file_path).resolve()
    try:
        text = report_path.read_text(encoding="utf-8")
    except OSError as e:
        log(f"could not read {report_path}: {e}")
        return 0

    base = report_path.name
    is_fix_summary = base == "kriolu-fix-summary.md" or report_path.name.endswith(".kriolu-fix-summary.md")
    try:
        if is_fix_summary:
            rows, papia_version, generated_ts = parse_fix_summary(text)
        else:
            rows, papia_version, generated_ts = parse_report(text)
    except Exception as e:  # noqa: BLE001 — never crash the parent
        log(f"parser raised on {report_path}: {e}")
        return 0

    if not rows:
        log(f"no parseable findings in {report_path}; nothing appended")
        return 0

    # repo_root is the base for repo-relative file-path normalization below.
    # The ledger location is resolved separately so standalone consumers can
    # redirect it via $KRIOLU_STATE_DIR (see lib/kriolu_state.py).
    repo_root = find_repo_root(report_path)
    topic = find_topic(report_path)
    if resolve_state_dir is not None:
        ledger_dir = resolve_state_dir(report_path)
    else:
        ledger_dir = repo_root / ".kriolu"
    try:
        ledger_dir.mkdir(parents=True, exist_ok=True)
    except OSError as e:
        log(f"could not create {ledger_dir}: {e}")
        return 0
    ledger_path = ledger_dir / "ledger.jsonl"

    generated_iso = parse_iso(generated_ts) if generated_ts else datetime.now(timezone.utc).isoformat()
    run_id = make_run_id(report_path, generated_iso)

    # O(1) idempotency: check seen-runs.txt sidecar (one run_id per line).
    seen_path = ledger_dir / "seen-runs.txt"
    if run_id in load_seen_runs(seen_path):
        if os.environ.get("CLAUDE_HOOK_DEBUG"):
            log(f"run_id {run_id} already in seen-runs.txt; skipping")
        return 0

    rotate_if_needed(ledger_path)

    written = 0
    try:
        with ledger_path.open("a", encoding="utf-8") as fh:
            for row in rows:
                rel_file = row["file"]
                # Normalize file paths to be repo-relative when possible.
                try:
                    abs_candidate = (report_path.parent / rel_file).resolve()
                    rel_file = str(abs_candidate.relative_to(repo_root))
                except (ValueError, OSError):
                    pass
                payload_row = {
                    "ts": generated_iso,
                    "run_id": run_id,
                    "topic": topic,
                    "file": rel_file,
                    "tool": row["tool"],
                    "rule_id": row["rule_id"],
                    "line": row["line"],
                    "verdict": row["verdict"],
                    "original": row["original"],
                    "corrected": row["corrected"],
                    "reason": row["reason"],
                    "papia_version": papia_version,
                }
                fh.write(json.dumps(payload_row, ensure_ascii=False) + "\n")
                written += 1
    except OSError as e:
        log(f"could not append to {ledger_path}: {e}")
        return 0

    try:
        with seen_path.open("a", encoding="utf-8") as fh:
            fh.write(run_id + "\n")
    except OSError as e:
        # Sidecar is the sole dedupe signal — if we can't record the run_id,
        # a retry would re-append the same rows. Signal failure so the parent
        # skill retries cleanly rather than silently producing duplicates.
        log(f"could not append to {seen_path}: {e}; ledger may dedupe-leak on retry")
        return 1

    if os.environ.get("CLAUDE_HOOK_DEBUG"):
        log(f"appended {written} rows to {ledger_path} (run_id={run_id}, topic={topic})")
    return 0


if __name__ == "__main__":
    sys.exit(main())
