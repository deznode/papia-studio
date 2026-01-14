"""
Extract structured word entries from the Peace Corps English-Kriolu Dictionary PDF.

Uses Docling (IBM Research) for CV-based layout detection and extraction.

Output: JSON word list for ALUPEC linting rules in packages/text-core.

Usage:
    cd packages/data-pipeline
    uv run python -m src.extract_dictionary

    # Or with custom paths:
    uv run python -m src.extract_dictionary --input path/to/dict.pdf --output path/to/output.json
"""

from __future__ import annotations

import argparse
import json
import re
import sys
from datetime import UTC, datetime
from pathlib import Path
from typing import Any

from docling.document_converter import DocumentConverter
from pydantic import BaseModel, Field


class WordEntry(BaseModel):
    """A single word entry from the dictionary."""

    word: str = Field(description="Kriolu word in ALUPEC spelling")
    english: str = Field(description="English translation")
    variants: list[str] = Field(default_factory=list, description="Alternative spellings")
    pos: str | None = Field(default=None, description="Part of speech")
    dialect: str = Field(default="badiu", description="Dialect: badiu, sanpajudu, common")
    alupec_verified: bool = Field(default=False, description="Manually verified ALUPEC")
    confidence: float = Field(default=0.8, description="Extraction confidence 0-1")


class WordList(BaseModel):
    """Complete word list with metadata."""

    version: str = Field(default="1.0.0")
    source: str = Field(default="peace-corps-dictionary")
    generated_at: str = Field(default_factory=lambda: datetime.now(UTC).isoformat())
    stats: dict[str, Any] = Field(default_factory=dict)
    entries: list[WordEntry] = Field(default_factory=list)


# POS abbreviation mapping from dictionary format
POS_MAP: dict[str, str] = {
    "n.": "noun",
    "v.": "verb",
    "adj.": "adj",
    "adv.": "adv",
    "pr.": "prep",
    "con.": "conj",
    "int.": "intj",
    "ia.": "art",
    "pron.": "pron",
}


def normalize_kriolu(word: str) -> str:
    """Normalize a Kriolu word to lowercase, stripped, removing artifacts."""
    word = word.strip().lower()
    # Remove leading punctuation and numbers (e.g., "#.", "1.")
    word = re.sub(r"^[#\d]+\.\s*", "", word)
    # Remove trailing punctuation except apostrophe
    word = re.sub(r"[.,;:!?]+$", "", word)
    return word.strip()


def extract_pos(text: str) -> tuple[str | None, str]:
    """Extract POS from text, return (pos, remaining_text)."""
    for abbr, pos in POS_MAP.items():
        if text.lower().startswith(abbr):
            return pos, text[len(abbr) :].strip()
        # Handle with space after
        if text.lower().startswith(abbr + " "):
            return pos, text[len(abbr) + 1 :].strip()
    return None, text


def parse_entry_line(line: str) -> list[WordEntry]:
    """
    Parse a single dictionary line into word entries.

    Expected formats:
    - "A [Na] ia. Un; Na" -> English headword, [Sanpajudu], POS, Kriolu translations
    - "Abandon v. Bandona" -> English, POS, Kriolu
    - "Accept [Seitá] v. Seta; Dimiti" -> With Sanpajudu variant
    """
    entries: list[WordEntry] = []
    line = line.strip()

    if not line or len(line) < 3:
        return entries

    # Skip non-entry lines (headers, page numbers, etc.)
    if line.startswith("Page ") or line.isdigit():
        return entries

    # Pattern: ENGLISH [Sanpajudu] POS Kriolu; Kriolu2
    # Extract Sanpajudu variant in brackets
    sanpajudu_match = re.search(r"\[([^\]]+)\]", line)
    sanpajudu = sanpajudu_match.group(1).strip() if sanpajudu_match else None

    # Remove Sanpajudu from line for further parsing
    if sanpajudu_match:
        line = line[: sanpajudu_match.start()] + line[sanpajudu_match.end() :]
        line = re.sub(r"\s+", " ", line).strip()

    # Split by first POS marker to get English and Kriolu parts
    pos_pattern = r"\b(n\.|v\.|adj\.|adv\.|pr\.|con\.|int\.|ia\.|pron\.)\s*"
    pos_match = re.search(pos_pattern, line, re.IGNORECASE)

    if pos_match:
        english_part = line[: pos_match.start()].strip()
        pos = POS_MAP.get(pos_match.group(1).lower())
        kriolu_part = line[pos_match.end() :].strip()
    else:
        # No POS found, try to split by pattern (assume first word is English)
        parts = line.split(maxsplit=1)
        if len(parts) < 2:
            return entries
        english_part = parts[0]
        pos = None
        kriolu_part = parts[1]

    # Skip if no Kriolu translations
    if not kriolu_part:
        return entries

    # Parse Kriolu translations (semicolon-separated)
    kriolu_words = [w.strip() for w in kriolu_part.split(";")]

    for kriolu in kriolu_words:
        if not kriolu:
            continue

        # Remove context notes in parentheses for the word
        kriolu_clean = re.sub(r"\s*\([^)]*\)\s*", " ", kriolu).strip()

        # Skip multi-word phrases for now (focus on single words)
        if " " in kriolu_clean and len(kriolu_clean.split()) > 3:
            continue

        word = normalize_kriolu(kriolu_clean)
        if not word or len(word) < 2:
            continue

        # Skip entries that look like parsing errors
        if word.startswith("english") or word.startswith("badiu"):
            continue
        if word.startswith("sanpajudu"):
            continue

        variants = []
        if sanpajudu:
            variants.append(normalize_kriolu(sanpajudu))

        entry = WordEntry(
            word=word,
            english=english_part,
            variants=variants,
            pos=pos,
            dialect="badiu" if not sanpajudu else "common",
            alupec_verified=False,
            confidence=0.8,
        )
        entries.append(entry)

    return entries


def extract_from_docling(pdf_path: Path) -> list[WordEntry]:
    """
    Extract dictionary entries using Docling's document converter.
    """
    print(f"Loading PDF with Docling: {pdf_path}")

    converter = DocumentConverter()
    result = converter.convert(str(pdf_path))

    # Get markdown text from the document
    doc_text = result.document.export_to_markdown()

    print(f"Extracted {len(doc_text)} characters from PDF")

    # Parse line by line
    all_entries: list[WordEntry] = []
    lines = doc_text.split("\n")

    for line in lines:
        entries = parse_entry_line(line)
        all_entries.extend(entries)

    print(f"Parsed {len(all_entries)} raw entries")

    return all_entries


def deduplicate_entries(entries: list[WordEntry]) -> list[WordEntry]:
    """Deduplicate entries by word, keeping the first occurrence."""
    seen: dict[str, WordEntry] = {}

    for entry in entries:
        key = entry.word
        if key not in seen:
            seen[key] = entry
        else:
            # Merge variants
            existing = seen[key]
            for v in entry.variants:
                if v not in existing.variants:
                    existing.variants.append(v)

    return list(seen.values())


def compute_stats(entries: list[WordEntry]) -> dict[str, Any]:
    """Compute statistics for the word list."""
    pos_counts: dict[str, int] = {}
    for entry in entries:
        pos = entry.pos or "unknown"
        pos_counts[pos] = pos_counts.get(pos, 0) + 1

    return {
        "total_entries": len(entries),
        "with_variants": sum(1 for e in entries if e.variants),
        "by_pos": pos_counts,
        "unique_words": len(set(e.word for e in entries)),
    }


def main() -> int:
    """Main entry point for dictionary extraction."""
    parser = argparse.ArgumentParser(description="Extract Peace Corps Dictionary to JSON")
    default_input = (
        Path(__file__).parent.parent.parent.parent
        / "docs"
        / "english-kriolu-dictionary.pdf"
    )
    default_output = (
        Path(__file__).parent.parent.parent
        / "text-core"
        / "src"
        / "alupec"
        / "alupec-wordlist.json"
    )
    parser.add_argument(
        "--input",
        "-i",
        type=Path,
        default=default_input,
        help="Path to dictionary PDF",
    )
    parser.add_argument(
        "--output",
        "-o",
        type=Path,
        default=default_output,
        help="Output JSON path",
    )
    args = parser.parse_args()

    if not args.input.exists():
        print(f"Error: PDF not found at {args.input}", file=sys.stderr)
        return 1

    print(f"Input:  {args.input}")
    print(f"Output: {args.output}")

    # Extract entries
    entries = extract_from_docling(args.input)

    # Deduplicate
    entries = deduplicate_entries(entries)
    print(f"After deduplication: {len(entries)} entries")

    # Sort alphabetically
    entries.sort(key=lambda e: e.word)

    # Build word list
    wordlist = WordList(
        entries=entries,
        stats=compute_stats(entries),
    )

    # Ensure output directory exists
    args.output.parent.mkdir(parents=True, exist_ok=True)

    # Write JSON
    with open(args.output, "w", encoding="utf-8") as f:
        json.dump(wordlist.model_dump(), f, indent=2, ensure_ascii=False)

    print(f"\nWord list saved to: {args.output}")
    print(f"Total entries: {wordlist.stats['total_entries']}")
    print(f"With variants: {wordlist.stats['with_variants']}")
    print(f"By POS: {wordlist.stats['by_pos']}")

    return 0


if __name__ == "__main__":
    sys.exit(main())
