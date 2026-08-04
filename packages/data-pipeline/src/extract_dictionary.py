"""
Extract structured word entries from the Peace Corps English-Kriolu Dictionary PDF.

Uses Docling (IBM Research) for CV-based layout detection and extraction.

Output: JSON word list for ALUPEC linting rules in packages/text-core.

Two commands, split at the pipeline's only PDF-dependent stage (spec 064 / ADR-0032):

    extract   PDF -> data/extraction-stage1.json    needs docling + the source PDF
    build     artifact + curator sources -> wordlist    needs neither

The source PDF is not in version control (third-party redistribution is not cleared), so
`extract` runs by hand and its output is committed as the versioned source-of-record.
Everything downstream runs from checked-in state, which is what lets CI verify
`wordlist == build(artifact, curator sources)` byte-for-byte.

Usage:
    cd packages/data-pipeline

    # Regenerate the wordlist from committed inputs (the common case):
    uv run python -m src.extract_dictionary build

    # Re-extract from the PDF — deliberate, reviewable, changes the artifact:
    uv run python -m src.extract_dictionary extract

Build ordering (ADR-0011 Phase 1): the typed-variant pass consumes
arkhe/audit/variant-classification.csv produced by
scripts/audit/classify-variants.mjs. When the wordset changes, regenerate
the CSV first, then rebuild:

    node scripts/audit/classify-variants.mjs       # writes variant-classification.csv
    cd packages/data-pipeline && uv run python -m src.extract_dictionary build
"""

from __future__ import annotations

import argparse
import csv
import hashlib
import importlib.metadata
import json
import re
import sys
from collections import Counter
from datetime import UTC, datetime
from enum import StrEnum
from pathlib import Path
from typing import TYPE_CHECKING, Any

from pydantic import BaseModel, ConfigDict, Field, ValidationError

if TYPE_CHECKING:  # docling is an `extract`-only dependency — see build_converter()
    from docling.document_converter import DocumentConverter


class DialectVariants(BaseModel):
    """Per-dialect spelling buckets for a canonical word entry (ADR-0011 § Decision).

    Fixed keys `badiu` and `sanpajudu` only. Schema widening to `Record<Dialect,
    list[str]>` minus `'common'` is deferred (would require adding e.g. Fogo).
    `extra='forbid'` rejects unknown dialect keys at parse time.

    The parent's own dialect bucket is, by convention, empty — an entry's own
    dialect is captured by `WordEntry.dialect`.
    """

    model_config = ConfigDict(extra="forbid")

    badiu: list[str] = Field(default_factory=list)
    sanpajudu: list[str] = Field(default_factory=list)


class WordEntry(BaseModel):
    """A single word entry from the dictionary."""

    word: str = Field(description="Kriolu word in ALUPEC spelling")
    english: str = Field(description="English translation")
    # Legacy field preserved as a Python attribute (used by extraction +
    # blank_leaked_glosses signature computation) but excluded from JSON
    # output per ADR-0011 Phase 2 hard cutover (schema_version: 2).
    variants: list[str] = Field(
        default_factory=list,
        exclude=True,
        description="Alternative spellings (legacy; in-memory only — excluded from JSON in v2+)",
    )
    pos: str | None = Field(default=None, description="Part of speech")
    dialect: str = Field(default="badiu", description="Dialect: badiu, sanpajudu, common")
    alupec_verified: bool = Field(default=False, description="Manually verified ALUPEC")
    confidence: float = Field(default=0.8, description="Extraction confidence 0-1")
    sense: str | None = Field(
        default=None,
        description=(
            "Parenthetical sense/usage hint from the dictionary (e.g. 'chewed out', '~ to go')"
        ),
    )
    origin: str | None = Field(
        default=None,
        description="Origin tag from dictionary; 'portuguese' for (P)",
    )
    dialect_variants: DialectVariants = Field(
        default_factory=DialectVariants,
        description=(
            "Per-dialect spelling buckets (ADR-0011). Always present; "
            "fixed keys `badiu` and `sanpajudu`."
        ),
    )
    orthographic_variants: list[str] = Field(
        default_factory=list,
        description="Same-dialect spelling alternants (ADR-0011, populated in Phase 1.5+).",
    )
    synonyms: list[str] = Field(
        default_factory=list,
        description="Distinct lexemes sharing a gloss (ADR-0011, populated in Phase 1.5+).",
    )


class WordList(BaseModel):
    """Complete word list with metadata."""

    version: str = Field(default="2.0.0")
    schema_version: int = Field(default=2)
    source: str = Field(default="peace-corps-dictionary")
    generated_at: str = Field(
        description=(
            "ISO-8601 timestamp of the SOURCE EXTRACTION, not of this build (spec 064 / "
            "ADR-0032). Required — there is deliberately no `datetime.now()` default, because "
            "an implicit wall-clock value makes every build differ and defeats the "
            "reproducibility gate. Callers pass the frozen artifact's `extracted_at`."
        ),
    )
    stats: dict[str, Any] = Field(default_factory=dict)
    entries: list[WordEntry] = Field(default_factory=list)


# --- Frozen extraction artifact (spec 064 FR-001) -------------------------------
#
# `extract_from_docling()` is the only stage that touches the PDF. Persisting its
# output lets every later stage run from checked-in state, so CI can verify
# `wordlist == build(artifact, curator sources)` without the (unredistributable)
# source PDF or the docling dependency. See ADR-0032.

ARTIFACT_SCHEMA_VERSION = 1
EXTRACTOR_VERSION = "2.0.0"


class ExtractionProvenance(BaseModel):
    """Where a frozen artifact came from, so a reviewer can judge a re-extraction."""

    source_pdf: str = Field(description="Source filename only — never a machine-local path")
    source_sha256: str = Field(description="SHA-256 of the source PDF bytes")
    docling_version: str = Field(description="docling version that produced this extraction")
    extractor_version: str = Field(description="extract_dictionary.py version")
    extracted_at: str = Field(description="ISO-8601 UTC timestamp of the extraction run")


class ExtractionArtifact(BaseModel):
    """Serialized stage-1 output: the committed source-of-record for the build."""

    artifact_schema_version: int = Field(default=ARTIFACT_SCHEMA_VERSION)
    provenance: ExtractionProvenance
    entries: list[WordEntry] = Field(default_factory=list)


def _entry_to_artifact_dict(entry: WordEntry) -> dict[str, Any]:
    """Serialize a WordEntry for the artifact, INCLUDING the excluded `variants` field.

    `WordEntry.variants` is declared `exclude=True` because ADR-0011's v2 cutover dropped
    it from the *published* wordlist. It is nonetheless live input to three later stages —
    `clean_entries()` mutates it, `deduplicate_entries()` merges it, and
    `blank_leaked_glosses()` derives its collision signature from it. A plain
    `model_dump()` would drop it and the rebuilt corpus would silently lose all
    `[GLOSS LEAKAGE]` tagging and variant deduplication, with no error raised.

    Hence the explicit re-add: the artifact is pipeline state, not published output.
    """
    data = entry.model_dump()
    data["variants"] = list(entry.variants)
    return data


def sha256_file(path: Path) -> str:
    """Content hash of a file, read in chunks so large PDFs do not load into memory."""
    digest = hashlib.sha256()
    with open(path, "rb") as handle:
        for chunk in iter(lambda: handle.read(1024 * 1024), b""):
            digest.update(chunk)
    return digest.hexdigest()


def write_artifact(
    entries: list[WordEntry],
    artifact_path: Path,
    *,
    source_pdf: Path,
    extracted_at: str,
) -> ExtractionArtifact:
    """Persist stage-1 output as the frozen, committed source-of-record."""
    try:
        docling_version = importlib.metadata.version("docling")
    except importlib.metadata.PackageNotFoundError:  # pragma: no cover - dev envs only
        docling_version = "unknown"

    artifact = ExtractionArtifact(
        provenance=ExtractionProvenance(
            source_pdf=source_pdf.name,
            source_sha256=sha256_file(source_pdf),
            docling_version=docling_version,
            extractor_version=EXTRACTOR_VERSION,
            extracted_at=extracted_at,
        ),
        entries=entries,
    )

    payload = {
        "artifact_schema_version": artifact.artifact_schema_version,
        "provenance": artifact.provenance.model_dump(),
        "entries": [_entry_to_artifact_dict(e) for e in artifact.entries],
    }

    artifact_path.parent.mkdir(parents=True, exist_ok=True)
    with open(artifact_path, "w", encoding="utf-8") as handle:
        json.dump(payload, handle, indent=2, ensure_ascii=False, sort_keys=True)
        handle.write("\n")

    return artifact


def load_artifact(artifact_path: Path) -> ExtractionArtifact:
    """Read a frozen artifact, refusing any schema version this code does not understand."""
    with open(artifact_path, encoding="utf-8") as handle:
        raw = json.load(handle)

    if not isinstance(raw, dict):
        raise ValueError(f"{artifact_path} must contain a JSON object")

    found = raw.get("artifact_schema_version")
    if found != ARTIFACT_SCHEMA_VERSION:
        raise ValueError(
            f"{artifact_path}: unsupported artifact_schema_version {found!r} "
            f"(this extractor understands {ARTIFACT_SCHEMA_VERSION}). "
            "Re-run `extract` to regenerate the artifact."
        )

    return ExtractionArtifact(**raw)


# --- Ordered build sources (spec 064 FR-008) ------------------------------------
#
# Precedence is DECLARED here rather than inferred from the order merge calls happen
# to appear in `build_wordlist()`. Adding an input means adding a row below with an
# explicit rank and policy — there is no path that appends another merge call.
#
# The two curator sources sit on OPPOSITE sides of extraction, which is the whole
# reason ranking them is necessary: *supplementing* an extraction and *correcting*
# one are different acts with different authority. Before spec 064 that distinction
# was encoded accidentally, through list position and dedup order.
#
# See `arkhe/specs/064-lexicon-build-pipeline/collision-set.md` for the measured
# consequences, and `docs/skrebe/20-architecture/lexicon-sources.md` for the
# curator-facing version.

_PACKAGE_ROOT = Path(__file__).parent.parent
_REPO_ROOT = _PACKAGE_ROOT.parent.parent


class MergePolicy(StrEnum):
    """How a source's records combine with the entries already in the pipeline."""

    BASE = "base"
    """Establishes the entry list. Loaded, never merged."""

    FILL_GAPS = "fill-gaps"
    """New headwords only. An existing headword keeps every field; variants union."""

    CURATOR_OVERRIDE = "curator-override"
    """Explicitly-set fields win over the existing record; list fields union."""


class Source(BaseModel):
    """One declared build input: what it is, where it sits in the order, and why.

    Deliberately carries no `load()`: a BASE source is a frozen artifact and a curator
    source is a JSON array of partial records, and they deserialize to different shapes.
    Callers use `load_artifact()` or `load_curator_source()` explicitly.
    """

    model_config = ConfigDict(frozen=True)

    name: str = Field(description="Stable identifier used by `get_source()` and the docs")
    rank: int = Field(description="Authority relative to extraction, which is rank 0")
    path: Path = Field(description="Absolute path to the checked-in source file")
    policy: MergePolicy
    rationale: str = Field(description="Why this source exists and why it holds this rank")


class CuratorRecord(BaseModel):
    """A record from a curator source: every field optional except `word`.

    Distinct from `WordEntry` on purpose. `WordEntry.english` is required, but a curator
    extending an existing headword should not have to restate its gloss just to set
    `alupec_verified` — and if they did, FR-002's "omitted fields are left untouched"
    contract would have nothing to describe.

    A separate model keeps both halves of what the merge needs:

    * Pydantic still rejects the shape footgun where a bare `"orthographic_variants":
      "kaza"` is iterated into character-level variants (`["k","a","z","a"]`).
    * `model_fields_set` still records exactly which fields the curator wrote, which is
      the only way to tell "explicitly set to the default" from "not mentioned" — the
      `WordEntry` defaults (`alupec_verified=False`, `confidence=0.8`, `dialect="badiu"`)
      make those indistinguishable by value.
    """

    model_config = ConfigDict(extra="ignore")

    word: str
    english: str | None = None
    variants: list[str] | None = None
    pos: str | None = None
    dialect: str | None = None
    alupec_verified: bool | None = None
    confidence: float | None = None
    sense: str | None = None
    origin: str | None = None
    dialect_variants: DialectVariants | None = None
    orthographic_variants: list[str] | None = None
    synonyms: list[str] | None = None

    new_sense: bool = Field(
        default=False,
        description=(
            "Append as an ADDITIONAL record for a headword that already exists, instead of "
            "merging into it. Read from the curator key `_new_sense`; it is merge control, "
            "not entry data, and never reaches the published wordlist. See FR-003."
        ),
    )

    def to_word_entry(self) -> WordEntry:
        """Materialize a full entry for the append path (headword not already present).

        Only explicitly-set fields are passed through, so `WordEntry`'s own defaults fill
        the rest — an omitted `confidence` becomes 0.8 because that is the schema default,
        not because the curator asked for it.
        """
        data = self.model_dump(exclude_unset=True)
        data.pop("new_sense", None)  # merge control, not a WordEntry field
        if data.get("english") is None:
            raise ValueError(
                f"Curator record for {self.word!r} introduces a new headword but omits "
                "`english`. Omitting fields is only meaningful when extending an entry "
                "that already exists."
            )
        return WordEntry(**data)


def load_curator_source(path: Path) -> list[CuratorRecord]:
    """Parse a curator source: a JSON array of partial WordEntry-shaped objects.

    `_`-prefixed keys are curator-only metadata (`_source_note` carries provenance per
    FR-008) and are stripped before validation so they never reach the published wordlist.

    Validation failures are re-raised with the file and array index attached. Pydantic
    names the model and the field but not the document, which is not much help to a
    curator holding a hand-edited JSON file.
    """
    with open(path, encoding="utf-8") as handle:
        raw = json.load(handle)

    if not isinstance(raw, list):
        raise ValueError(f"{path} must contain a JSON array of WordEntry-shaped objects")

    records: list[CuratorRecord] = []
    for index, item in enumerate(raw):
        if not isinstance(item, dict):
            kind = type(item).__name__
            raise ValueError(f"{path}[{index}] must be a JSON object; got {kind}")
        sanitized = {k: v for k, v in item.items() if not k.startswith("_")}
        # `_new_sense` is the one underscore key that is merge control rather than
        # documentation, so it is lifted back out before the rest are discarded.
        if "_new_sense" in item:
            sanitized["new_sense"] = item["_new_sense"]
        try:
            records.append(CuratorRecord(**sanitized))
        except ValidationError as exc:
            word = sanitized.get("word", "<no `word`>")
            raise ValueError(f"{path}[{index}] (word={word!r}) is invalid:\n{exc}") from exc

    return records


SOURCES: list[Source] = [
    Source(
        name="supplemental-words",
        rank=-1,
        path=_PACKAGE_ROOT / "data" / "supplemental-words.json",
        policy=MergePolicy.FILL_GAPS,
        rationale=(
            "Headwords the source PDF contains but Docling's markdown layout places where "
            "the line parser misses them. Recovers extraction losses, so it must LOSE to "
            "extraction on a collision: 18 of its 36 records are already superseded by a "
            "better extraction record, and granting it override authority would rewrite "
            "their english/pos/dialect/confidence. Measured in collision-set.md."
        ),
    ),
    Source(
        name="extraction",
        rank=0,
        path=_PACKAGE_ROOT / "data" / "extraction-stage1.json",
        policy=MergePolicy.BASE,
        rationale=(
            "Frozen stage-1 output of the Peace Corps dictionary — the corpus itself. "
            "Regenerated only by an explicit `extract` run, which needs the PDF and docling."
        ),
    ),
    Source(
        name="wordlist-additions",
        rank=1,
        path=_REPO_ROOT / "arkhe" / "audit" / "wordlist-additions.json",
        policy=MergePolicy.CURATOR_OVERRIDE,
        rationale=(
            "Normative curator corrections — ALUPEC rulings and ADR-0011 close-out entries. "
            "Outranks extraction because a curator asserting `alupec_verified: true` must "
            "not be silently downgraded to a variant union (#174)."
        ),
    ),
]


def get_source(name: str) -> Source:
    """Look up a declared source by name."""
    for source in SOURCES:
        if source.name == name:
            return source
    raise KeyError(f"No source named {name!r}; declared: {[s.name for s in SOURCES]}")


def _validate_sources(sources: list[Source]) -> None:
    """Reject a SOURCES table that cannot define a total order.

    Runs at import. A duplicate rank or a second BASE would make conflict resolution
    depend on declaration order again, which is exactly what FR-008 removes.
    """
    names = [s.name for s in sources]
    if len(set(names)) != len(names):
        raise ValueError(f"SOURCES names must be unique; got {names}")

    ranks = [s.rank for s in sources]
    if len(set(ranks)) != len(ranks):
        raise ValueError(f"SOURCES ranks must be unique; got {ranks}")
    if ranks != sorted(ranks):
        raise ValueError(f"SOURCES must be declared in ascending rank order; got {ranks}")

    bases = [s.name for s in sources if s.policy is MergePolicy.BASE]
    if len(bases) != 1:
        raise ValueError(f"Exactly one BASE source is required; got {bases}")


_validate_sources(SOURCES)


# POS abbreviation mapping from dictionary format
POS_MAP: dict[str, str] = {
    "n.": "noun",
    "v.": "verb",
    "adj.": "adj",
    "adv.": "adv",
    "pr.": "prep",
    "p.": "prep",
    "con.": "conj",
    "int.": "intj",
    "ia.": "art",
    "pron.": "pron",
    "pn.": "pron",
    "onom.": "other",
    # "d." is used in compound headwords like "Assumption Day d. Dia di…"
    # — mapping to noun keeps the entry boundary detectable.
    "d.": "noun",
}

# Regex for valid Kriolu words (Latin + ALUPEC diacritics + apostrophe + hyphen)
VALID_KRIOLU_PATTERN = re.compile(r"^[a-záéíóúàèìòùâêîôûãõñ' -]+$", re.IGNORECASE)

# Non-ALUPEC accents the gate forbids in word/variants. Normalised to the
# closest ALUPEC vowel rather than dropping the entry, since the underlying
# Kriolu word is usually still valid (e.g. kôba → koba, raìs → rais).
# ñ stays — it IS in the ALUPEC alphabet and the gate explicitly preserves it.
_NON_ALUPEC_ACCENT_TRANS = str.maketrans("ôêòì", "oeoi")

# Characters forbidden by the ALUPEC alphabet rule (forbidden-chars.ts).
# Entries with these chars in the word field are dropped; variants are filtered.
# ñ is intentionally absent — it IS in the ALUPEC alphabet.
_FORBIDDEN_ALUPEC_CHARS = re.compile(r"[çãõ]", re.IGNORECASE)

# OCR-glued english strings flagged by the data-quality gate (wordlist.test.ts
# "should have no unflagged OCR artifacts"). Entries are KEPT (their Kriolu
# words like `koba`, `dretu`, `xinti` are valid) but the english is prefixed
# with [OCR ARTIFACT] and confidence floored to 0.1, matching 019d377.
# Add to this set when new gate-flagged strings emerge from regen.
_OCR_ARTIFACT_ENGLISH_STRINGS: frozenset[str] = frozenset(
    {
        "Da kumida Feel",
        "Ruga Create",
    }
)
_OCR_ARTIFACT_PREFIX = "[OCR ARTIFACT] "
_OCR_ARTIFACT_CONFIDENCE = 0.1

# Marker for entries flagged by blank_leaked_glosses (signature-collision
# detection). Prefixing — rather than wiping english="" — preserves the audit
# trail so probe-gloss-leakage.mjs can re-derive the leakage list on demand
# (the probe's signatureFor() short-circuits on empty english, so wiping
# would make blanked entries invisible to the very tool that found them).
_GLOSS_LEAKAGE_PREFIX = "[GLOSS LEAKAGE] "
_GLOSS_LEAKAGE_CONFIDENCE = 0.0

# Detects POS abbreviation prefix stuck on a word field
POS_PREFIX_PATTERN = re.compile(r"^(adj|int|pn|onom|n|v|p|pr|con|adv|ia|pron)\.\s")

# Single-letter origin tags in Kriolu translations, e.g. "Zangadu (P)" → Portuguese loanword.
_ORIGIN_TAGS: dict[str, str] = {"P": "portuguese"}

# Captures the FIRST parenthetical group; entries with multiple parens in the
# same Kriolu segment are rare in this dictionary (see 2-page survey).
_PAREN_RE = re.compile(r"\s*\(([^)]+)\)\s*")


def split_kriolu_with_paren(kriolu: str) -> tuple[str, str | None, str | None]:
    """Split a Kriolu segment into (word, sense, origin).

    Behaviour:
    - "Flipadu (chewed out)"   → ("Flipadu", "chewed out", None)
    - "Zangadu (P)"            → ("Zangadu", None, "portuguese")
    - "Sakori (~ the sick)"    → ("Sakori", "~ the sick", None)
    - "Asima"                  → ("Asima", None, None)
    """
    m = _PAREN_RE.search(kriolu)
    if not m:
        return kriolu.strip(), None, None
    inner = m.group(1).strip()
    word_only = (kriolu[: m.start()] + " " + kriolu[m.end() :]).strip()
    if inner in _ORIGIN_TAGS:
        return word_only, None, _ORIGIN_TAGS[inner]
    return word_only, inner, None


# Build pos_pattern from POS_MAP keys (sorted longest-first to avoid partial matches).
# Each abbreviation tolerates optional whitespace before its trailing period
# (e.g. "adj ." in addition to "adj.") — Docling occasionally inserts a space.
_pos_abbrs = sorted(POS_MAP.keys(), key=len, reverse=True)
_pos_escaped = [re.escape(a).replace(r"\.", r"\s*\.") for a in _pos_abbrs]
POS_PATTERN = re.compile(r"\b(" + "|".join(_pos_escaped) + r")\s*", re.IGNORECASE)

# Matches an uppercase headword followed by a POS abbreviation (entry boundary).
# Headword can be:
#   - multi-letter capitalized   ("Abandon", "Across") via [A-Z][a-z]
#   - single capital letter      ("A", "I")            via [A-Z](?=\s|\[)
# The POS group is wrapped in (?i:...) so abbreviations match case-insensitively
# (e.g. "Int.") while the headword's [A-Z] anchor stays case-sensitive.
_HEADWORD_POS_PATTERN = re.compile(
    r"^[A-Z](?:[a-z]|(?=\s|\[)).*\b(?i:" + "|".join(_pos_escaped) + r")"
)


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
    # Check longest abbreviations first to avoid partial matches
    for abbr in _pos_abbrs:
        pos = POS_MAP[abbr]
        lower = text.lower()
        if lower.startswith(abbr + " ") or lower.startswith(abbr):
            return pos, text[len(abbr) :].strip()
    return None, text


def is_valid_kriolu_word(word: str) -> bool:
    """Check if a word looks like valid Kriolu (not garbage or POS artifact)."""
    if len(word) < 2:
        return False
    if not VALID_KRIOLU_PATTERN.match(word):
        return False
    return not POS_PREFIX_PATTERN.match(word)


def compute_confidence(has_pos: bool, word_len: int, english: str) -> float:
    """Compute extraction confidence score based on available signals."""
    score = 0.7
    if has_pos:
        score += 0.15
    if word_len >= 3:
        score += 0.05
    if english and "English Badiu" not in english:
        score += 0.1
    return min(score, 1.0)


# Page chrome: column-header line in any of the layouts Docling emits for this PDF.
# Anchored to start/end of line so it cannot match inside longer entry content.
_COLUMN_HEADER_LINE = re.compile(
    r"^English\s*(?:\[[^\]]+\])?\s*(?:Badiu|Sanpajudu)\s*(?:\[[^\]]+\])?\s*$",
    re.IGNORECASE,
)


def _is_chrome_line(stripped: str) -> bool:
    """Return True if the line is page chrome (page title or column header).

    The dictionary PDF repeats two pieces of chrome on every page that Docling
    emits as separate lines:
      1. `## English to Kriolu Dictionary`        (page title — markdown heading)
      2. `## English [Sanpajudu] Badiu`            (column header — markdown heading
                                                    OR plain text on later columns)

    Dictionary entries themselves are never markdown headings (Docling renders
    them as plain `Headword pos. Translation`), so any `#`-prefixed line is
    safe to treat as chrome.
    """
    if not stripped:
        return False
    if stripped.startswith("#"):
        return True
    return bool(_COLUMN_HEADER_LINE.match(stripped))


def _is_header_or_noise(line: str) -> bool:
    """Return True if the line is a column header, page marker, or noise."""
    stripped = line.strip()
    # Catches empty strings, single letters (alphabet headers), and two-char fragments
    if not stripped or len(stripped) < 3:
        return True
    if stripped.startswith("Page ") or stripped.isdigit():
        return True
    return _is_chrome_line(stripped)


def join_continuation_lines(text: str) -> list[str]:
    """Join multi-line entries by detecting bold headwords as entry boundaries.

    In the Docling markdown output, new dictionary entries start with a bold
    headword (**Word**) or an uppercase word followed by a POS marker.
    Lines that don't match these patterns are continuations of the previous entry.
    """
    lines = text.split("\n")
    joined: list[str] = []
    current = ""

    for line in lines:
        stripped = line.strip()
        if not stripped:
            continue
        # Page chrome (titles, column headers) — entry boundary, then discard
        if _is_chrome_line(stripped):
            if current:
                joined.append(current)
                current = ""
            continue

        # New entry starts with bold headword (**prefix) or uppercase word + POS
        if re.match(r"^\*\*\w", stripped) or _HEADWORD_POS_PATTERN.match(stripped):
            if current:
                joined.append(current)
            current = stripped
        else:
            # Continuation of previous entry
            current = current + " " + stripped if current else stripped

    if current:
        joined.append(current)
    return joined


def parse_entry_line(line: str) -> list[WordEntry]:
    """
    Parse a single dictionary line into word entries.

    Handles two formats:
    1. Markdown bold: **English** [Sanpajudu] POS. Kriolu1; Kriolu2
    2. Plain text: English [Sanpajudu] POS Kriolu1; Kriolu2
    """
    entries: list[WordEntry] = []
    line = line.strip()

    if _is_header_or_noise(line):
        return entries

    # Try markdown bold headword first: **English** rest...
    bold_match = re.match(r"\*\*(.+?)\*\*\s*(.*)", line)
    if bold_match:
        english_part = bold_match.group(1).strip()
        rest = bold_match.group(2).strip()
    else:
        english_part = None
        rest = line

    # Extract Sanpajudu variant in brackets from the rest (or full line)
    sanpajudu_match = re.search(r"\[([^\]]+)\]", rest)
    sanpajudu = sanpajudu_match.group(1).strip() if sanpajudu_match else None

    # Validate bracket content — skip if it looks like a POS label, not a Sanpajudu variant
    if sanpajudu and sanpajudu.lower() in POS_MAP.values():
        sanpajudu = None
        # Don't remove from rest since it wasn't a real Sanpajudu
    elif sanpajudu_match:
        rest = rest[: sanpajudu_match.start()] + rest[sanpajudu_match.end() :]
        rest = re.sub(r"\s+", " ", rest).strip()

    # Remove italic markers from Sanpajudu (Docling may produce *[text]*)
    if sanpajudu:
        sanpajudu = sanpajudu.strip("*").strip()

    # Find POS marker in the rest
    pos_match = POS_PATTERN.search(rest)

    # The POS regex tolerates "adj ." → strip whitespace before the period
    # so the captured group looks up cleanly in POS_MAP.
    def _pos_lookup(group: str) -> str | None:
        return POS_MAP.get(re.sub(r"\s+(?=\.)", "", group).lower())

    if english_part and pos_match:
        # Bold headword already gave us English; POS splits the rest
        pos = _pos_lookup(pos_match.group(1))
        kriolu_part = rest[pos_match.end() :].strip()
    elif english_part:
        # Bold headword, no POS — rest is Kriolu
        pos = None
        kriolu_part = rest
    elif pos_match:
        # No bold — everything before POS is English
        english_part = rest[: pos_match.start()].strip()
        pos = _pos_lookup(pos_match.group(1))
        kriolu_part = rest[pos_match.end() :].strip()
    else:
        # No bold, no POS — try to split (first word is English)
        parts = rest.split(maxsplit=1)
        if len(parts) < 2:
            return entries
        english_part = parts[0]
        pos = None
        kriolu_part = parts[1]

    if not english_part or not kriolu_part:
        return entries

    # Double-check: skip if English part is itself a header artifact
    if "English Badiu" in english_part or "English Sanpajudu" in english_part:
        return entries

    # Parse Kriolu translations (semicolon-separated)
    kriolu_words = [w.strip() for w in kriolu_part.split(";")]

    for kriolu in kriolu_words:
        if not kriolu:
            continue

        # Capture the parenthetical sense/origin tag instead of discarding it
        kriolu_clean, sense, origin = split_kriolu_with_paren(kriolu)

        # Skip multi-word phrases (focus on single words / short compounds)
        if " " in kriolu_clean and len(kriolu_clean.split()) > 3:
            continue

        word = normalize_kriolu(kriolu_clean)
        if not word or not is_valid_kriolu_word(word):
            continue

        # Skip entries that look like parsing errors
        if word.startswith("english") or word.startswith("badiu"):
            continue
        if word.startswith("sanpajudu"):
            continue

        variants: list[str] = []
        if sanpajudu:
            # Brackets may hold multiple Sanpajudu variants separated by ',' or '/'
            for raw_v in re.split(r"[,/]", sanpajudu):
                normalized_sp = normalize_kriolu(raw_v)
                if normalized_sp and is_valid_kriolu_word(normalized_sp):
                    variants.append(normalized_sp)

        confidence = compute_confidence(
            has_pos=pos is not None,
            word_len=len(word),
            english=english_part,
        )

        entry = WordEntry(
            word=word,
            english=english_part,
            variants=variants,
            pos=pos,
            dialect="badiu" if not sanpajudu else "common",
            alupec_verified=False,
            confidence=confidence,
            sense=sense,
            origin=origin,
        )
        entries.append(entry)

    return entries


def build_converter() -> DocumentConverter:
    """Build a Docling DocumentConverter with dictionary-appropriate settings.

    docling is imported here rather than at module scope so that `build` — and the CI
    reproducibility gate — can run without it installed (spec 064 FR-001). It is declared
    as the `extract` extra, not a default dependency, so a plain `uv sync` does not pull
    it. Only `extract` reaches this function.
    """
    try:
        from docling.datamodel.base_models import InputFormat
        from docling.datamodel.pipeline_options import PdfPipelineOptions
        from docling.document_converter import DocumentConverter, PdfFormatOption
    except ImportError as exc:  # pragma: no cover - depends on the installed extras
        raise ImportError(
            "docling is not installed. It is an `extract`-only dependency (spec 064) — "
            "run `uv sync --extra extract` to re-extract from the PDF. The `build` command "
            "needs neither docling nor the PDF."
        ) from exc

    pipeline_options = PdfPipelineOptions()
    # Table structure OFF — dictionary is flowing columnar text, not bordered tables
    pipeline_options.do_table_structure = False
    # OCR with Portuguese support for accented Kriolu characters
    pipeline_options.do_ocr = True
    pipeline_options.ocr_options.lang = ["en", "pt"]

    return DocumentConverter(
        format_options={
            InputFormat.PDF: PdfFormatOption(pipeline_options=pipeline_options),
        }
    )


def extract_from_docling(pdf_path: Path) -> list[WordEntry]:
    """Extract dictionary entries using Docling's document converter."""
    print(f"Loading PDF with Docling: {pdf_path}")

    converter = build_converter()
    result = converter.convert(str(pdf_path))

    # Get markdown text (preserves bold/italic formatting)
    doc_text = result.document.export_to_markdown()

    print(f"Extracted {len(doc_text)} characters from PDF")

    # Join continuation lines before parsing
    joined_lines = join_continuation_lines(doc_text)

    print(f"Joined into {len(joined_lines)} logical entries")

    # Parse each logical entry
    all_entries: list[WordEntry] = []
    for line in joined_lines:
        entries = parse_entry_line(line)
        all_entries.extend(entries)

    print(f"Parsed {len(all_entries)} raw entries")

    return all_entries


def clean_entries(entries: list[WordEntry]) -> list[WordEntry]:
    """Post-extraction cleanup: strip POS prefixes, remove garbage, fix variants."""
    cleaned: list[WordEntry] = []

    for entry in entries:
        # Normalise non-ALUPEC accents on word and variants.
        entry.word = entry.word.translate(_NON_ALUPEC_ACCENT_TRANS)
        entry.variants = [v.translate(_NON_ALUPEC_ACCENT_TRANS) for v in entry.variants]

        # Drop entry whose word contains forbidden ALUPEC chars (ç ã õ).
        if _FORBIDDEN_ALUPEC_CHARS.search(entry.word):
            continue
        # Filter forbidden chars out of variants (keep the entry).
        entry.variants = [v for v in entry.variants if not _FORBIDDEN_ALUPEC_CHARS.search(v)]

        # Strip POS prefix stuck in word field (e.g., "adj. afronta" -> "afronta")
        for abbr, pos in POS_MAP.items():
            if entry.word.startswith(abbr + " ") or entry.word.startswith(abbr):
                entry.word = entry.word[len(abbr) :].strip()
                if not entry.pos:
                    entry.pos = pos
                break

        # Strip leaked column header text from word field
        # Handles: "antigu english badiu", "salmora english", etc.
        entry.word = re.sub(
            r"\s+english(\s+(badiu|sanpajudu))?\s*$", "", entry.word, flags=re.IGNORECASE
        )

        # Skip garbage entries
        if "English Badiu" in entry.english:
            continue
        if "for); " in entry.english:
            continue
        if not is_valid_kriolu_word(entry.word):
            continue

        # Move POS-like values from variants to pos; drop any variant equal
        # to the entry word itself (Sanpajudu/Badiu coincidences like
        # `A [Na] ia. Un; Na` would otherwise produce variants=[na] for word=na).
        clean_variants: list[str] = []
        for v in entry.variants:
            if v in POS_MAP.values():
                if not entry.pos:
                    entry.pos = v
            elif v != entry.word:
                clean_variants.append(v)
        entry.variants = clean_variants

        cleaned.append(entry)

    # Flag (don't drop) entries whose english is a known OCR-glued cohort.
    # Prefix english + floor confidence to 0.1 so the gate passes while the
    # underlying Kriolu word stays in the wordlist. Matches 019d377.
    for entry in cleaned:
        if entry.english in _OCR_ARTIFACT_ENGLISH_STRINGS:
            entry.english = _OCR_ARTIFACT_PREFIX + entry.english
            entry.confidence = _OCR_ARTIFACT_CONFIDENCE

    return cleaned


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


# Patterns for verify_entries quality checks
_ACCENTED_IN_ENGLISH = re.compile(r"[áéíóúàèìòùâêîôûãõñ]")
_HEADER_LEAK = re.compile(r"\b(Badiu|Sanpajudu)\b")

# Threshold: flag english text that appears in this many or more entries
_HIGH_FREQ_THRESHOLD = 10


def verify_entries(entries: list[WordEntry]) -> list[WordEntry]:
    """Verify entry quality and adjust confidence scores.

    Flag-only: detects quality issues and penalises confidence but keeps
    every entry (the Kriolu word may still be valid for linting even when
    the English translation is garbled).

    Penalties stack additively; confidence is floored at 0.1.
    """
    english_counts = Counter(e.english for e in entries)
    high_freq = {eng for eng, cnt in english_counts.items() if cnt >= _HIGH_FREQ_THRESHOLD}

    flags: dict[str, int] = {
        "semicolon_in_english": 0,
        "accented_in_english": 0,
        "header_leak": 0,
        "high_freq_duplicate": 0,
        "multi_word": 0,
    }

    for entry in entries:
        penalty = 0.0

        if ";" in entry.english:
            penalty += 0.3
            flags["semicolon_in_english"] += 1

        if _ACCENTED_IN_ENGLISH.search(entry.english):
            penalty += 0.3
            flags["accented_in_english"] += 1

        if _HEADER_LEAK.search(entry.english):
            penalty += 0.4
            flags["header_leak"] += 1

        if entry.english in high_freq:
            penalty += 0.2
            flags["high_freq_duplicate"] += 1

        if " " in entry.word:
            penalty += 0.05
            flags["multi_word"] += 1

        if penalty > 0:
            entry.confidence = max(entry.confidence - penalty, 0.1)

    total = sum(flags.values())
    print(f"Verified {len(entries)} entries, {total} quality flags:")
    for name, count in flags.items():
        print(f"  {name}: {count}")

    return entries


def blank_leaked_glosses(entries: list[WordEntry], min_parents: int = 3) -> list[WordEntry]:
    """Tag entries whose (english, variants) signature collides across many
    unrelated parent words by prefixing english with [GLOSS LEAKAGE] and
    zeroing confidence.

    These collisions are OCR/column-break leakage from upstream extraction:
    a single gloss/variant pair gets attached to a whole block of unrelated
    Kriolu words (e.g., english="Kitchen" + variants=["konki"] showing up on
    17 different parents). The prefix marks the entry as untrusted (matches
    the [OCR ARTIFACT] precedent at clean_entries:551-554) while preserving
    the original gloss as audit trail. Downstream consumers gate on
    confidence (>= 0.5 for findDjForm); zeroing it removes the gloss from
    suggestion paths without destroying the signal needed to re-detect
    leakage from the wordlist.

    Idempotent: entries already prefixed with [GLOSS LEAKAGE] are skipped
    when computing collision groups (their signature would otherwise differ
    from the unprefixed copies of the same leak).

    Mirrors scripts/audit/probe-gloss-leakage.mjs detection logic — both
    must move together if the threshold or signature definition changes.
    The probe additionally skips [GLOSS LEAKAGE]-prefixed entries when
    counting collisions, so a re-run after this function leaves no
    detectable leakage.
    """
    groups: dict[str, list[WordEntry]] = {}
    for entry in entries:
        english = (entry.english or "").strip()
        if not english:
            continue
        if english.startswith(_GLOSS_LEAKAGE_PREFIX):
            continue
        if not entry.variants:
            continue
        variants_key = "|".join(sorted(v.lower() for v in entry.variants))
        key = f"{english.lower()}\x1f{variants_key}"
        groups.setdefault(key, []).append(entry)

    tagged = 0
    signatures = 0
    for members in groups.values():
        distinct_parents = {m.word for m in members}
        if len(distinct_parents) < min_parents:
            continue
        signatures += 1
        for entry in members:
            entry.english = f"{_GLOSS_LEAKAGE_PREFIX}{entry.english}"
            entry.confidence = _GLOSS_LEAKAGE_CONFIDENCE
            tagged += 1

    print(f"Tagged {tagged} entries across {signatures} leakage signatures")
    return entries


def _load_curation_drops(csv_path: Path | None) -> set[tuple[str, str]]:
    """Load (parent, variant) pairs whose curation `decision` is `drop`.

    Used to filter out classifier rows that the human-curation pass
    explicitly excluded. If `csv_path` is None or the file doesn't exist,
    returns an empty set (no curation gating).

    Curation file shape (per ADR-0011 Phase 2 hybrid policy):
      parent,variant,english,...,decision,notes

    Only rows with `decision=drop` are returned; `keep` rows are silently
    allowed through — the typed variants pipeline applies the normal
    bucket/confidence filter for them.
    """
    if csv_path is None or not csv_path.exists():
        return set()
    drops: set[tuple[str, str]] = set()
    with open(csv_path, encoding="utf-8") as f:
        for row in csv.DictReader(f):
            if row.get("decision", "").strip().lower() == "drop":
                drops.add((row["parent"], row["variant"]))
    return drops


def apply_typed_variants_from_csv(
    entries: list[WordEntry],
    csv_path: Path,
    *,
    min_confidence: float = 0.95,
    buckets: tuple[str, ...] = ("dialect_variant",),
    dialect_curated_csv: Path | None = None,
    orthographic_curated_csv: Path | None = None,
) -> list[WordEntry]:
    """Populate typed variant fields on canonical entries from classifier CSV (ADR-0011 Phase 2).

    Reads the variant-classification CSV produced by
    scripts/audit/classify-variants.mjs and, for each row matching the
    bucket/confidence filter, appends the variant string to the canonical
    entry's typed field:

      - bucket == 'dialect_variant'        -> entry.dialect_variants.{badiu,sanpajudu}
      - bucket == 'orthographic_variant'   -> entry.orthographic_variants
      - bucket == 'synonym'                -> entry.synonyms

    ADR-0011 Phase 2 (this PR) ships:
      - dialect_variant rows at confidence >= 0.95, filtered by
        `dialect_curated_csv` drop set (Wave 2 escalated to hybrid policy
        because raw precision was 88%, below the 95% gate).
      - orthographic_variant rows at confidence >= 0.60, filtered by
        `orthographic_curated_csv` drop set (raw precision 33%, hybrid policy
        applies because bucket is small enough — 6 rows — to hand-curate).
      - synonym rows are not shipped (no precision gate).

    Curation gates: rows tagged `decision=drop` in either curated CSV are
    excluded from the typed fields. Rows not present in the curation file
    fall through to the bucket/confidence filter (treated as `keep`).

    Legacy `variants` is left untouched in memory — its JSON output is
    suppressed via `Field(exclude=True)` on `WordEntry.variants`.

    Idempotent only against unique (canonical, variant) pairs; running twice
    against the same CSV will duplicate entries in the typed lists. Callers
    should treat this as a single-pass transformation during regeneration.
    """
    by_word = {e.word: e for e in entries}
    dialect_drops = _load_curation_drops(dialect_curated_csv)
    ortho_drops = _load_curation_drops(orthographic_curated_csv)
    applied = 0
    skipped_unknown_canonical = 0
    skipped_filter = 0
    skipped_curation = 0
    skipped_self_variant = 0

    with open(csv_path, encoding="utf-8") as f:
        reader = csv.DictReader(f)
        for row in reader:
            bucket = row["bucket"]
            try:
                confidence = float(row["confidence"])
            except (KeyError, ValueError):
                skipped_filter += 1
                continue

            if bucket not in buckets or confidence < min_confidence:
                skipped_filter += 1
                continue

            canonical = row["canonical"]
            parent = row.get("parent", canonical)
            variant = row["variant"]

            # Structural invariant: an entry is never its own variant.
            # pickCanonical() strips accents onto the variant string, so
            # accent-only rows (e.g. parent=`káza`, variant=`kaza`) come back
            # with canonical == variant. If that unaccented form is also a
            # headword, the row appends the entry's own word to its
            # orthographic_variants — which is what inverted the kaza/kasa
            # pair. 11 rows in the current classifier CSV are in this shape;
            # they are structurally wrong, not curator judgements.
            if variant.lower() == canonical.lower():
                skipped_self_variant += 1
                continue

            # Curation drop sets: human-curated exclusions take precedence
            # over classifier confidence. Pairs flagged drop in the curation
            # file are excluded regardless of classifier rule strength.
            #
            # Drop sets are keyed by (parent, variant) to match the
            # curator-facing CSV schema (which carries `parent` only).
            # `canonical` is a classifier-internal artifact of pickCanonical()
            # — for accent-only rows in the orthographic bucket it strips
            # accents, so canonical may diverge from parent. Keying lookups
            # by canonical there silently bypasses the curator's drop.
            if bucket == "dialect_variant" and (parent, variant) in dialect_drops:
                skipped_curation += 1
                continue
            if bucket == "orthographic_variant" and (parent, variant) in ortho_drops:
                skipped_curation += 1
                continue

            entry = by_word.get(canonical)
            if entry is None:
                skipped_unknown_canonical += 1
                continue

            if bucket == "dialect_variant":
                bucket_key = row.get("dialect_bucket") or ""
                if bucket_key == "badiu":
                    entry.dialect_variants.badiu.append(variant)
                elif bucket_key == "sanpajudu":
                    entry.dialect_variants.sanpajudu.append(variant)
                else:
                    skipped_filter += 1
                    continue
            elif bucket == "orthographic_variant":
                entry.orthographic_variants.append(variant)
            elif bucket == "synonym":
                entry.synonyms.append(variant)
            applied += 1

    print(
        f"Typed variants applied: {applied} "
        f"(filtered: {skipped_filter}, "
        f"curation-dropped: {skipped_curation}, "
        f"self-variant: {skipped_self_variant}, "
        f"unknown canonical: {skipped_unknown_canonical})"
    )
    return entries


def _extend_unique(target: list[str], additions: list[str]) -> None:
    """Append items from `additions` to `target` preserving order, skipping duplicates.

    In-place set-union semantics for variant lists: existing data is preserved,
    new variants are appended, repeated runs are idempotent.
    """
    seen = set(target)
    for item in additions:
        if item not in seen:
            target.append(item)
            seen.add(item)


def merge_source(
    entries: list[WordEntry],
    incoming: list[CuratorRecord],
    policy: MergePolicy,
) -> list[WordEntry]:
    """Combine a source's records into the pipeline entry list under a declared policy.

    The single merge entry point required by FR-008: what a source can do to the corpus
    is determined by its declared `MergePolicy`, not by where its call sits in
    `build_wordlist()`.
    """
    if policy is MergePolicy.BASE:
        raise ValueError("BASE establishes the entry list — it is loaded, not merged")
    if policy is MergePolicy.FILL_GAPS:
        return _merge_fill_gaps(entries, incoming)
    return _merge_curator_override(entries, incoming)


def _merge_fill_gaps(entries: list[WordEntry], incoming: list[CuratorRecord]) -> list[WordEntry]:
    """New headwords only; an existing headword keeps every field but unions variants.

    Reproduces exactly what `entries.extend(SUPPLEMENTAL_WORDS)` followed by
    `deduplicate_entries()` (keep-first) did before spec 064. A colliding record is
    discarded except for its `variants`, which merge into the record that won — the
    side effect at `deduplicate_entries` that is easy to miss.

    That variant union currently moves nothing, because no supplemental record declares
    `variants`. It is implemented anyway: it is part of the policy contract, and a
    curator adding a variant to a colliding entry would otherwise have it silently
    dropped with no error.

    `to_word_entry()` builds a fresh object per appended record, so the source's own
    records never enter the pipeline. That matters because later stages mutate
    `WordEntry` objects in place and an appended record ends up IN the output list —
    sharing objects would let one build's mutations leak into the next call within the
    same process.
    """
    first_by_word: dict[str, WordEntry] = {}
    for entry in entries:
        first_by_word.setdefault(entry.word, entry)

    for record in incoming:
        existing = first_by_word.get(record.word)
        if existing is None:
            adopted = record.to_word_entry()
            entries.append(adopted)
            first_by_word[record.word] = adopted
            continue
        _extend_unique(existing.variants, record.variants or [])

    return entries


#: Scalars a curator can overwrite on an existing entry (spec 064 FR-002).
#: `word` is the merge key, not a value. `dialect_variants` and the list fields union
#: instead — a curator adding a variant is adding to a set, not replacing one.
_CURATOR_OVERRIDE_SCALARS = (
    "english",
    "pos",
    "dialect",
    "alupec_verified",
    "confidence",
    "sense",
    "origin",
)


def _merge_curator_override(
    entries: list[WordEntry], incoming: list[CuratorRecord]
) -> list[WordEntry]:
    """Explicitly-set fields win over the existing record; list fields union.

    This is the policy that closes #174. The path it replaces unioned list fields and
    left every scalar untouched, so a curator asserting `alupec_verified: true` on an
    existing headword was silently downgraded to a no-op — and whether a headword was
    "existing" depended on whether a *lower-ranked* source had already appended it.

    **Only fields the curator actually wrote are applied.** `WordEntry`'s defaults
    (`alupec_verified=False`, `confidence=0.8`, `dialect="badiu"`) make "set to the
    default" and "not mentioned" indistinguishable by value, so an addition that simply
    omits `confidence` would otherwise downgrade an existing 0.9 entry to 0.8.
    `model_fields_set` is the only thing that can tell them apart — never compare
    against the default.

    `variants` is deliberately NOT unioned here, unlike under `FILL_GAPS`. It is legacy
    in-memory state excluded from the published wordlist, and every stage that reads it
    (`clean_entries`, `deduplicate_entries`, `blank_leaked_glosses`) has already run by
    the time this merge executes. Accepting it would be an empty promise.

    Idempotent: overriding with the same values is a no-op and `_extend_unique` skips
    duplicates.
    """
    # Last record wins on a homograph, preserving pre-064 behaviour. This is the
    # documented limitation in FR-002: `ku` has two senses and a curator entry keyed on
    # the bare headword targets whichever one this dict retained. Sense-aware keying is
    # ADR-0032 Spec 2's concern — the concept layer has to carry sense identity first.
    by_word = {e.word: e for e in entries}
    appended = 0
    extended = 0

    for record in incoming:
        existing = by_word.get(record.word)

        # `_new_sense` is the escape hatch for homographs. Without it there is no way to
        # add a second sense of an existing headword: the append path fires only when the
        # headword is absent, so a record for `ku` would overwrite the noun ("butt") with
        # the conjunction rather than joining it — losing a real entry (FR-003 forbids it).
        #
        # This is NOT sense-aware keying, which FR-002 defers to ADR-0032 Spec 2. The merge
        # key is still the bare headword and every record that does not opt in behaves
        # exactly as before; this only lets a curator say "do not match — I am a new record".
        if existing is None or record.new_sense:
            adopted = record.to_word_entry()
            entries.append(adopted)
            # Later records in the same file now target this one, consistent with the
            # last-wins rule below.
            by_word[record.word] = adopted
            appended += 1
            continue

        declared = record.model_fields_set

        if "english" in declared and record.english is None:
            raise ValueError(
                f"Curator record for {record.word!r} sets `english` to null, but every "
                "entry needs a gloss. Omit the field to leave the existing one alone."
            )

        for field in _CURATOR_OVERRIDE_SCALARS:
            if field in declared:
                setattr(existing, field, getattr(record, field))

        _extend_unique(existing.orthographic_variants, record.orthographic_variants or [])
        _extend_unique(existing.synonyms, record.synonyms or [])
        if record.dialect_variants is not None:
            _extend_unique(existing.dialect_variants.badiu, record.dialect_variants.badiu)
            _extend_unique(existing.dialect_variants.sanpajudu, record.dialect_variants.sanpajudu)

        extended += 1

    print(f"Wordlist additions: {appended} new entry(ies), {extended} existing entry(ies) extended")
    return entries


def apply_wordlist_additions(
    entries: list[WordEntry],
    additions_path: Path,
) -> list[WordEntry]:
    """Merge the hand-curated additions source at `CURATOR_OVERRIDE` authority.

    Companion to `apply_typed_variants_from_csv`: the CSV path injects
    classifier-derived variants onto already-extracted entries; this path injects
    entries the source dictionary lacks, and corrects ones it got wrong.

    Schema (`arkhe/audit/wordlist-additions.json` — array of objects):
        {
          "word": "trabadja",
          "english": "Work (verb)",
          "pos": "verb",
          "dialect": "common",
          "alupec_verified": true,
          "confidence": 1.0,
          "dialect_variants": {"badiu": [], "sanpajudu": []},
          "orthographic_variants": ["trabaja"],
          "synonyms": [],
          "_source_note": "ALUPEC: dj is canonical for /d\u0292/."
        }

    Every field except `word` may be omitted; an omitted field leaves the existing value
    untouched. See `_merge_curator_override` for the merge semantics and why "omitted"
    cannot be inferred from the value.

    File-absent is a silent no-op — unlike the supplemental source, which is required.
    Idempotent: running twice produces byte-identical entries.
    """
    if not additions_path.exists():
        print(f"Skipping wordlist additions (no file at {additions_path})")
        return entries

    source = get_source("wordlist-additions")
    return merge_source(entries, load_curator_source(additions_path), source.policy)


def compute_stats(entries: list[WordEntry]) -> dict[str, Any]:
    """Compute statistics for the word list."""
    pos_counts = Counter(e.pos or "unknown" for e in entries)

    return {
        "total_entries": len(entries),
        "with_dialect_variants": sum(
            1 for e in entries if e.dialect_variants.badiu or e.dialect_variants.sanpajudu
        ),
        "with_orthographic_variants": sum(1 for e in entries if e.orthographic_variants),
        "with_synonyms": sum(1 for e in entries if e.synonyms),
        "by_pos": dict(pos_counts),
        "unique_words": len(set(e.word for e in entries)),
    }


def build_wordlist(
    raw_entries: list[WordEntry],
    *,
    generated_at: str,
    variant_classification_csv: Path | None = None,
    dialect_curated_csv: Path | None = None,
    orthographic_curated_csv: Path | None = None,
    supplemental_words: Path | None = None,
    wordlist_additions: Path | None = None,
    verbose: bool = False,
) -> WordList:
    """Run pipeline stages 2-9 over stage-1 output. Pure: no PDF, no docling, no clock.

    This is the half of the pipeline the CI reproducibility gate re-runs (spec 064 FR-007),
    so every input is either an argument or a checked-in file. Stage ORDER is load-bearing
    and must not be rearranged — in particular `apply_wordlist_additions` runs after the
    typed-variant pass so additions can extend lists that pass has just populated.
    """

    def log(message: str) -> None:
        if verbose:
            print(message)

    # Deep copy, not `list(...)`. Several stages below mutate WordEntry objects in place
    # (`clean_entries` rewrites `variants`, `blank_leaked_glosses` rewrites `english` and
    # `confidence`), so a shallow copy would leave the caller holding mutated objects.
    # Observed concretely: building twice from one `load_artifact()` result made the second
    # build tag 0 gloss-leakage signatures instead of 755, because the first build had
    # already rewritten the entries it reads.
    entries = [e.model_copy(deep=True) for e in raw_entries]

    # Post-extraction cleanup
    entries = clean_entries(entries)
    log(f"After cleanup: {len(entries)} entries")

    # Quality verification — flag issues and adjust confidence scores
    entries = verify_entries(entries)

    # Merge the supplemental source at FILL_GAPS authority (spec 064 FR-004/FR-008).
    # It recovers extraction losses, so it LOSES to extraction on a headword collision —
    # 18 of its 36 records already do. Granting it override authority would rewrite their
    # english/pos/dialect/confidence and silently change the corpus. See collision-set.md.
    #
    # Unlike `wordlist_additions`, a missing file is an ERROR rather than a no-op: this
    # source contributes 18 headwords that exist nowhere else, so degrading quietly would
    # drop them from the shipped wordlist and, post-T-11, break the CI gate with a diff
    # that points at the output rather than at the missing input.
    supplemental = get_source("supplemental-words")
    supplemental_path = supplemental_words if supplemental_words is not None else supplemental.path
    if not supplemental_path.exists():
        raise FileNotFoundError(
            f"Required build source {supplemental.name!r} not found at {supplemental_path}. "
            "It is a checked-in input, not an optional one."
        )
    supplemental_records = load_curator_source(supplemental_path)
    entries = merge_source(entries, supplemental_records, supplemental.policy)
    log(
        f"After supplemental merge ({supplemental.policy}): {len(entries)} entries "
        f"(from {len(supplemental_records)} supplemental records)"
    )

    # Deduplicate
    entries = deduplicate_entries(entries)
    log(f"After deduplication: {len(entries)} entries")

    # Tag glosses whose (english, variants) signature leaked across many
    # unrelated parent words (OCR/column-break artifacts) with a
    # [GLOSS LEAKAGE] prefix and zero confidence. The prefix preserves the
    # original gloss so probe-gloss-leakage.mjs can audit-trail re-detect.
    entries = blank_leaked_glosses(entries)

    # Populate typed variant fields from the classifier CSV (ADR-0011 Phase 2).
    # JS classifier produces the CSV; Python emitter reads it. This introduces
    # a soft build dependency: classifier must run before the build when the
    # wordset changes. See module docstring for invocation order.
    # Both dialect (>=0.95) and orthographic (>=0.60) buckets ship in v2,
    # gated by their respective hand-curation CSVs.
    if variant_classification_csv and variant_classification_csv.exists():
        # Synonyms ship at the full classifier output (min_confidence=0.30).
        # Per ADR-0011 § Decision, synonyms have NO precision gate — they are
        # silently discoverable only via parent entry, so misclassification is
        # not user-facing. FR-003 AC #5 requires `synonyms` non-empty count > 0.
        entries = apply_typed_variants_from_csv(
            entries,
            variant_classification_csv,
            min_confidence=0.30,
            buckets=("dialect_variant", "orthographic_variant", "synonym"),
            dialect_curated_csv=dialect_curated_csv,
            orthographic_curated_csv=orthographic_curated_csv,
        )
    else:
        log(f"Skipping typed-variant pass (CSV not found at {variant_classification_csv})")

    # Hand-curated additions / extensions (ADR-0011 close-out, 2026-05-02).
    # Runs AFTER the CSV-driven typed-variant pass so additions can extend
    # variant lists that were just populated. File-absent is a no-op.
    if wordlist_additions is not None:
        entries = apply_wordlist_additions(entries, wordlist_additions)

    # Sort alphabetically
    entries.sort(key=lambda e: e.word)

    # `generated_at` records when the SOURCE was extracted, not when this build ran —
    # it comes from the frozen artifact's provenance, so rebuilds are byte-stable
    # (spec 064 T-03).
    return WordList(
        entries=entries,
        stats=compute_stats(entries),
        generated_at=generated_at,
    )


def write_wordlist(wordlist: WordList, output: Path) -> None:
    """Serialize the published wordlist. Byte-for-byte format is gate-critical."""
    output.parent.mkdir(parents=True, exist_ok=True)
    with open(output, "w", encoding="utf-8") as handle:
        json.dump(wordlist.model_dump(), handle, indent=2, ensure_ascii=False)


def cmd_extract(args: argparse.Namespace) -> int:
    """PDF -> frozen artifact. The only docling consumer, and the only PDF reader."""
    if not args.input.exists():
        print(f"Error: PDF not found at {args.input}", file=sys.stderr)
        return 1

    print(f"Input:    {args.input}")
    print(f"Artifact: {args.artifact}")

    extracted_at = datetime.now(UTC).isoformat()
    entries = extract_from_docling(args.input)

    artifact = write_artifact(
        entries,
        args.artifact,
        source_pdf=args.input,
        extracted_at=extracted_at,
    )

    print(f"\nArtifact saved to: {args.artifact}")
    print(f"Entries:        {len(artifact.entries)}")
    print(f"Source sha256:  {artifact.provenance.source_sha256}")
    print(f"docling:        {artifact.provenance.docling_version}")
    print(f"Extracted at:   {artifact.provenance.extracted_at}")
    print("\nCommit the artifact, then run `build` to regenerate the wordlist.")
    return 0


def cmd_build(args: argparse.Namespace) -> int:
    """Frozen artifact + curator sources -> wordlist. No PDF, no docling, no clock."""
    if not args.artifact.exists():
        print(
            f"Error: extraction artifact not found at {args.artifact}\n"
            "Run `extract` first (requires the source PDF and docling).",
            file=sys.stderr,
        )
        return 1

    artifact = load_artifact(args.artifact)

    print(f"Artifact: {args.artifact}")
    print(f"Output:   {args.output}")
    print(f"Source:   {artifact.provenance.source_pdf} @ {artifact.provenance.extracted_at}")

    wordlist = build_wordlist(
        artifact.entries,
        generated_at=artifact.provenance.extracted_at,
        variant_classification_csv=args.variant_classification_csv,
        dialect_curated_csv=args.dialect_curated_csv,
        orthographic_curated_csv=args.orthographic_curated_csv,
        supplemental_words=args.supplemental_words,
        wordlist_additions=args.wordlist_additions,
        verbose=True,
    )
    write_wordlist(wordlist, args.output)

    print(f"\nWord list saved to: {args.output}")
    print(f"Total entries: {wordlist.stats['total_entries']}")
    print(f"With dialect_variants: {wordlist.stats['with_dialect_variants']}")
    print(f"With orthographic_variants: {wordlist.stats['with_orthographic_variants']}")
    print(f"With synonyms: {wordlist.stats['with_synonyms']}")
    print(f"By POS: {wordlist.stats['by_pos']}")
    return 0


def main() -> int:
    """CLI entry point. Two subcommands, split at the pipeline's only PDF boundary."""
    parser = argparse.ArgumentParser(
        description="Build the ALUPEC wordlist from the Peace Corps Dictionary"
    )
    default_input = _REPO_ROOT / "docs" / "english-kriolu-dictionary.pdf"
    default_output = _PACKAGE_ROOT.parent / "text-core" / "src" / "alupec" / "alupec-wordlist.json"
    audit_dir = _REPO_ROOT / "arkhe" / "audit"
    default_variant_csv = audit_dir / "variant-classification.csv"
    default_dialect_curated_csv = audit_dir / "dialect-residual-curated.csv"
    default_ortho_curated_csv = audit_dir / "orthographic-residual-curated.csv"

    # Source paths come from the SOURCES declaration, so the CLI cannot drift from it.
    default_artifact = get_source("extraction").path
    default_supplemental = get_source("supplemental-words").path
    default_wordlist_additions = get_source("wordlist-additions").path

    subparsers = parser.add_subparsers(dest="command", required=True)

    extract_parser = subparsers.add_parser(
        "extract",
        help="PDF -> frozen extraction artifact (requires docling + the source PDF)",
    )
    extract_parser.add_argument(
        "--input", "-i", type=Path, default=default_input, help="Path to dictionary PDF"
    )
    extract_parser.add_argument(
        "--artifact",
        type=Path,
        default=default_artifact,
        help="Output path for the frozen extraction artifact",
    )
    extract_parser.set_defaults(func=cmd_extract)

    build = subparsers.add_parser(
        "build",
        help="frozen artifact + curator sources -> wordlist (no PDF, no docling)",
    )
    build.add_argument(
        "--artifact",
        type=Path,
        default=default_artifact,
        help="Path to the frozen extraction artifact",
    )
    build.add_argument(
        "--output",
        "-o",
        type=Path,
        default=default_output,
        help="Output JSON path for the generated wordlist",
    )
    build.add_argument(
        "--variant-classification-csv",
        type=Path,
        default=default_variant_csv,
        help=(
            "Path to classifier output CSV (from scripts/audit/classify-variants.mjs); "
            "consumed to populate typed variant fields per ADR-0011 Phase 2. "
            "Pass an empty path or non-existent file to skip the typed-variant pass."
        ),
    )
    build.add_argument(
        "--dialect-curated-csv",
        type=Path,
        default=default_dialect_curated_csv,
        help=(
            "Path to dialect-bucket curation CSV; rows with decision=drop are "
            "excluded from typed dialect_variants. Optional — missing file disables "
            "curation gating (raw classifier output ships)."
        ),
    )
    build.add_argument(
        "--orthographic-curated-csv",
        type=Path,
        default=default_ortho_curated_csv,
        help=(
            "Path to orthographic-bucket curation CSV; rows with decision=drop are "
            "excluded from typed orthographic_variants. Optional — missing file disables "
            "curation gating."
        ),
    )
    build.add_argument(
        "--supplemental-words",
        type=Path,
        default=default_supplemental,
        help=(
            "Path to the supplemental-words source (FILL_GAPS, rank -1). Recovers headwords "
            "lost to Docling layout; loses to extraction on a collision. Required — a missing "
            "file is an error, not a no-op, because 18 of its records exist nowhere else."
        ),
    )
    build.add_argument(
        "--wordlist-additions",
        type=Path,
        default=default_wordlist_additions,
        help=(
            "Path to JSON file of hand-curated additions/extensions (ADR-0011 close-out). "
            "Adds entries the source PDF lacks AND extends orthographic_variants/synonyms "
            "on existing entries via set-union. Optional — missing file is a no-op."
        ),
    )
    build.set_defaults(func=cmd_build)

    args = parser.parse_args()
    result: int = args.func(args)
    return result


if __name__ == "__main__":
    sys.exit(main())
