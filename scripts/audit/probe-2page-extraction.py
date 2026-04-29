#!/usr/bin/env python
"""Probe: run Docling extraction on a 2-page slice of the dictionary PDF.

Dumps three intermediate artifacts (raw md, joined lines, parsed entries) so each
pipeline stage can be inspected manually without scanning the full ~3,200-entry output.

Usage:
    uv run python scripts/audit/probe-2page-extraction.py [--pages 1-2] [--label head]
"""

from __future__ import annotations

import argparse
import json
import sys
from pathlib import Path

REPO_ROOT = Path(__file__).resolve().parent.parent.parent
sys.path.insert(0, str(REPO_ROOT / "packages" / "data-pipeline" / "src"))

from extract_dictionary import (  # noqa: E402
    build_converter,
    clean_entries,
    join_continuation_lines,
    parse_entry_line,
    verify_entries,
)


def main() -> int:
    ap = argparse.ArgumentParser(description=__doc__)
    ap.add_argument("--pages", default="1-2", help="Page range, e.g. '1-2' (1-indexed, inclusive)")
    ap.add_argument("--label", default="head", help="Output filename label (e.g. '269' or '292')")
    ap.add_argument(
        "--pdf",
        default=str(REPO_ROOT / "docs" / "english-kriolu-dictionary.pdf"),
    )
    ap.add_argument("--out", default=str(REPO_ROOT / "arkhe" / "audit"))
    args = ap.parse_args()

    start, end = (int(x) for x in args.pages.split("-"))
    out = Path(args.out)
    out.mkdir(parents=True, exist_ok=True)

    print(f"PDF:    {args.pdf}")
    print(f"Pages:  {start}-{end}")
    print(f"Label:  {args.label}")
    print(f"Out:    {out}")
    print()

    converter = build_converter()
    result = converter.convert(args.pdf, page_range=(start, end))
    md = result.document.export_to_markdown()

    raw_path = out / f"028-2page-{args.label}-1-raw.md"
    raw_path.write_text(md, encoding="utf-8")

    joined = join_continuation_lines(md)
    joined_path = out / f"028-2page-{args.label}-2-joined.txt"
    joined_path.write_text("\n".join(joined), encoding="utf-8")

    raw_entries = []
    for line in joined:
        raw_entries.extend(parse_entry_line(line))
    cleaned = clean_entries(raw_entries)
    entries = verify_entries(cleaned)

    entries_path = out / f"028-2page-{args.label}-3-entries.json"
    entries_path.write_text(
        json.dumps([e.model_dump() for e in entries], indent=2, ensure_ascii=False),
        encoding="utf-8",
    )

    print()
    print(f"=== Probe summary ({args.label}, pages {start}-{end}) ===")
    print(f"  Raw markdown:    {len(md):>6} chars  -> {raw_path.name}")
    print(f"  Joined lines:    {len(joined):>6}        -> {joined_path.name}")
    print(f"  Parsed entries:  {len(entries):>6}        -> {entries_path.name}")
    return 0


if __name__ == "__main__":
    sys.exit(main())
