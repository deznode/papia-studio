# Pipeline Hardening & Dialect Consistency Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Improve the extraction pipeline with accent normalization, Portuguese calque filtering, OCR artifact detection, and variant promotion to sanpajudu entries — then re-extract a clean wordlist. Remove dead variant code from TypeScript.

**Architecture:** Four new pipeline steps in `extract_dictionary.py` (accent normalization, calque filter, OCR detection, variant promotion), wired into the existing flow. After re-extraction, TypeScript code removes dead variant functions and adds structural invariants + dialect mapping tests.

**Tech Stack:** Python 3.11+ (pydantic, pytest), TypeScript (vitest), uv, pnpm

**Spec:** `docs/superpowers/specs/2026-04-14-pipeline-hardening-dialect-design.md`

---

## File Map

**Create:**
- `packages/text-core/src/dialect/mapping.test.ts` — dialect mapping unit tests

**Modify:**
- `packages/data-pipeline/src/extract_dictionary.py` — add 4 pipeline steps, update stats, fix supplemental words
- `packages/data-pipeline/tests/test_extract_dictionary.py` — add tests for new steps, update golden file bounds
- `packages/text-core/src/alupec/alupec-wordlist.json` — re-extracted output (generated)
- `packages/text-core/src/alupec/wordlist.ts` — remove variant functions, variant map, findDjForm fallback
- `packages/text-core/src/alupec/wordlist.test.ts` — remove variant tests, add structural invariants
- `packages/text-core/src/alupec/index.ts` — remove variant exports

---

### Task 1: Add accent normalization function and tests

**Files:**
- Modify: `packages/data-pipeline/src/extract_dictionary.py`
- Modify: `packages/data-pipeline/tests/test_extract_dictionary.py`

- [ ] **Step 1: Write the failing tests**

Add to `tests/test_extract_dictionary.py`. First, add `normalize_alupec_accents` to the import block at line 9:

```python
from src.extract_dictionary import (
    SUPPLEMENTAL_WORDS,
    WordEntry,
    clean_entries,
    compute_confidence,
    compute_stats,
    deduplicate_entries,
    extract_pos,
    is_valid_kriolu_word,
    join_continuation_lines,
    normalize_alupec_accents,
    normalize_kriolu,
    parse_entry_line,
    verify_entries,
)
```

Then add the test class after `TestNormalizeKriolu` (after line 52):

```python
class TestNormalizeAlupecAccents:
    def test_strips_circumflex(self):
        assert normalize_alupec_accents("diskôntradu") == "diskontradu"
        assert normalize_alupec_accents("npêdra") == "npedra"

    def test_strips_grave(self):
        assert normalize_alupec_accents("pitròlio") == "pitrolio"
        assert normalize_alupec_accents("raìs") == "rais"

    def test_strips_acute(self):
        assert normalize_alupec_accents("nhordés") == "nhordes"
        assert normalize_alupec_accents("sábi") == "sabi"

    def test_strips_tilde_on_vowels(self):
        assert normalize_alupec_accents("não") == "nao"
        assert normalize_alupec_accents("irmã") == "irma"

    def test_preserves_ñ(self):
        assert normalize_alupec_accents("ñetu") == "ñetu"
        assert normalize_alupec_accents("señor") == "señor"

    def test_preserves_plain_text(self):
        assert normalize_alupec_accents("bandona") == "bandona"
        assert normalize_alupec_accents("d'agua") == "d'agua"

    def test_empty_string(self):
        assert normalize_alupec_accents("") == ""
```

- [ ] **Step 2: Run tests to verify they fail**

Run: `cd packages/data-pipeline && uv run pytest tests/test_extract_dictionary.py::TestNormalizeAlupecAccents -v`
Expected: FAIL — `ImportError: cannot import name 'normalize_alupec_accents'`

- [ ] **Step 3: Write the implementation**

Add to `extract_dictionary.py` after the `POS_PREFIX_PATTERN` definition (after line 75), before the function definitions:

```python
# Mapping of accented vowels to their ALUPEC base forms.
# ñ is NOT included — it is officially in the ALUPEC alphabet.
_ACCENT_MAP = str.maketrans({
    'á': 'a', 'à': 'a', 'â': 'a', 'ã': 'a',
    'é': 'e', 'è': 'e', 'ê': 'e',
    'í': 'i', 'ì': 'i', 'î': 'i',
    'ó': 'o', 'ò': 'o', 'ô': 'o', 'õ': 'o',
    'ú': 'u', 'ù': 'u', 'û': 'u',
})


def normalize_alupec_accents(word: str) -> str:
    """Strip non-ALUPEC diacritics from a word, preserving ñ."""
    return word.translate(_ACCENT_MAP)
```

- [ ] **Step 4: Run tests to verify they pass**

Run: `cd packages/data-pipeline && uv run pytest tests/test_extract_dictionary.py::TestNormalizeAlupecAccents -v`
Expected: All 7 tests PASS

- [ ] **Step 5: Integrate into clean_entries**

In `extract_dictionary.py`, modify `clean_entries()` to normalize accents on word and variants. Insert after the header leak stripping (after the `re.sub` for `english(\s+(badiu|sanpajudu))?`) and BEFORE the garbage entry checks:

```python
        # Normalize non-ALUPEC accents on word and variants
        entry.word = normalize_alupec_accents(entry.word)
        entry.variants = [normalize_alupec_accents(v) for v in entry.variants]
```

The full `clean_entries` function should now be:

```python
def clean_entries(entries: list[WordEntry]) -> list[WordEntry]:
    """Post-extraction cleanup: strip POS prefixes, remove garbage, fix variants."""
    cleaned: list[WordEntry] = []

    for entry in entries:
        # Strip POS prefix stuck in word field (e.g., "adj. afronta" -> "afronta")
        for abbr, pos in POS_MAP.items():
            if entry.word.startswith(abbr + " ") or entry.word.startswith(abbr):
                entry.word = entry.word[len(abbr) :].strip()
                if not entry.pos:
                    entry.pos = pos
                break

        # Strip leaked column header text from word field
        entry.word = re.sub(
            r"\s+english(\s+(badiu|sanpajudu))?\s*$", "", entry.word, flags=re.IGNORECASE
        )

        # Normalize non-ALUPEC accents on word and variants
        entry.word = normalize_alupec_accents(entry.word)
        entry.variants = [normalize_alupec_accents(v) for v in entry.variants]

        # Skip garbage entries
        if "English Badiu" in entry.english:
            continue
        if "for); " in entry.english:
            continue
        if not is_valid_kriolu_word(entry.word):
            continue

        # Move POS-like values from variants to pos
        clean_variants: list[str] = []
        for v in entry.variants:
            if v in POS_MAP.values():
                if not entry.pos:
                    entry.pos = v
            else:
                clean_variants.append(v)
        entry.variants = clean_variants

        cleaned.append(entry)

    return cleaned
```

- [ ] **Step 6: Add clean_entries accent integration test**

Add to `TestCleanEntries` class:

```python
    def test_normalizes_accents_on_word(self):
        entry = WordEntry(word="diskôntradu", english="Lost", pos="adj")
        result = clean_entries([entry])
        assert len(result) == 1
        assert result[0].word == "diskontradu"

    def test_normalizes_accents_on_variants(self):
        entry = WordEntry(word="seta", english="Accept", variants=["seitá"])
        result = clean_entries([entry])
        assert len(result) == 1
        assert result[0].variants == ["seita"]

    def test_preserves_ñ_in_clean(self):
        entry = WordEntry(word="ñetu", english="Grandchild", pos="noun")
        result = clean_entries([entry])
        assert len(result) == 1
        assert result[0].word == "ñetu"
```

- [ ] **Step 7: Run clean_entries tests**

Run: `cd packages/data-pipeline && uv run pytest tests/test_extract_dictionary.py::TestCleanEntries -v`
Expected: All tests PASS (8 existing + 3 new)

- [ ] **Step 8: Commit**

```bash
git add packages/data-pipeline/src/extract_dictionary.py packages/data-pipeline/tests/test_extract_dictionary.py
git commit -m "feat(pipeline): add ALUPEC accent normalization to clean_entries"
```

---

### Task 2: Add Portuguese calque filter and tests

**Files:**
- Modify: `packages/data-pipeline/src/extract_dictionary.py`
- Modify: `packages/data-pipeline/tests/test_extract_dictionary.py`

- [ ] **Step 1: Write the failing tests**

Add `filter_portuguese_calques` to the import block in the test file.

Add test class after `TestCleanEntries`:

```python
class TestPortugueseCalqueFilter:
    def test_flags_known_calque(self):
        entry = WordEntry(word="nao", english="No", pos="adv", confidence=0.8)
        result = filter_portuguese_calques([entry])
        assert len(result) == 1
        assert result[0].confidence == 0.1

    def test_flags_multiple_calques(self):
        entries = [
            WordEntry(word="sim", english="Yes", confidence=0.8),
            WordEntry(word="muito", english="Very", confidence=0.8),
        ]
        result = filter_portuguese_calques(entries)
        assert all(e.confidence == 0.1 for e in result)

    def test_preserves_non_calques(self):
        entry = WordEntry(word="bandona", english="Abandon", confidence=0.8)
        result = filter_portuguese_calques([entry])
        assert result[0].confidence == 0.8

    def test_case_insensitive(self):
        entry = WordEntry(word="Quando", english="When", confidence=0.8)
        result = filter_portuguese_calques([entry])
        assert result[0].confidence == 0.1

    def test_keeps_all_entries(self):
        entries = [
            WordEntry(word="nao", english="No", confidence=0.8),
            WordEntry(word="bandona", english="Abandon", confidence=0.8),
        ]
        result = filter_portuguese_calques(entries)
        assert len(result) == 2
```

- [ ] **Step 2: Run tests to verify they fail**

Run: `cd packages/data-pipeline && uv run pytest tests/test_extract_dictionary.py::TestPortugueseCalqueFilter -v`
Expected: FAIL — `ImportError`

- [ ] **Step 3: Write the implementation**

Add to `extract_dictionary.py` after the `_HIGH_FREQ_THRESHOLD` constant (after line 455):

```python
# Common Portuguese function words that should not appear in a Kriolu dictionary.
# Includes both accented originals and their normalized forms (post accent-stripping).
KNOWN_PORTUGUESE: set[str] = {
    'não', 'nao', 'sim', 'mais', 'muito',
    'também', 'tambem', 'porque', 'quando',
    'sempre', 'ainda', 'depois', 'antes',
    'agora', 'aqui', 'onde', 'como', 'quem',
}


def filter_portuguese_calques(entries: list[WordEntry]) -> list[WordEntry]:
    """Flag Portuguese calques with minimum confidence. Keeps all entries."""
    for entry in entries:
        if entry.word.lower() in KNOWN_PORTUGUESE:
            entry.confidence = 0.1
    return entries
```

- [ ] **Step 4: Run tests to verify they pass**

Run: `cd packages/data-pipeline && uv run pytest tests/test_extract_dictionary.py::TestPortugueseCalqueFilter -v`
Expected: All 5 tests PASS

- [ ] **Step 5: Commit**

```bash
git add packages/data-pipeline/src/extract_dictionary.py packages/data-pipeline/tests/test_extract_dictionary.py
git commit -m "feat(pipeline): add Portuguese calque filter"
```

---

### Task 3: Add OCR artifact detection and tests

**Files:**
- Modify: `packages/data-pipeline/src/extract_dictionary.py`
- Modify: `packages/data-pipeline/tests/test_extract_dictionary.py`

- [ ] **Step 1: Write the failing tests**

Add to `TestVerifyEntries` class:

```python
    def test_ocr_artifact_penalty(self):
        entry = WordEntry(
            word="kumida", english="Da kumida Feel", confidence=1.0
        )
        result = verify_entries([entry])
        assert result[0].confidence == pytest.approx(0.1)

    def test_ocr_artifact_second_pattern(self):
        entry = WordEntry(
            word="ruga", english="Ruga Create", confidence=1.0
        )
        result = verify_entries([entry])
        assert result[0].confidence == pytest.approx(0.1)

    def test_ocr_artifact_does_not_affect_clean_entries(self):
        entry = WordEntry(
            word="kasa", english="House", confidence=1.0
        )
        result = verify_entries([entry])
        assert result[0].confidence == pytest.approx(1.0)
```

- [ ] **Step 2: Run tests to verify they fail**

Run: `cd packages/data-pipeline && uv run pytest tests/test_extract_dictionary.py::TestVerifyEntries::test_ocr_artifact_penalty -v`
Expected: FAIL — confidence is not 0.1 (no OCR check yet)

- [ ] **Step 3: Write the implementation**

Add the OCR artifact set above the `verify_entries` function (near line 450):

```python
# Known OCR artifact patterns in the English field
_OCR_ARTIFACT_ENGLISH: set[str] = {
    'Da kumida Feel',
    'Ruga Create',
}
```

Add the check inside `verify_entries()`, in the `for entry in entries:` loop, after the existing `multi_word` check (after line 502). Also add `"ocr_artifact": 0` to the `flags` dict:

In the `flags` dict initialization, add:
```python
        "ocr_artifact": 0,
```

In the penalty loop, add after the multi_word check:
```python
        if entry.english in _OCR_ARTIFACT_ENGLISH:
            penalty += 0.9
            flags["ocr_artifact"] += 1
```

Using 0.9 penalty ensures confidence floors at 0.1 regardless of starting confidence.

- [ ] **Step 4: Run tests to verify they pass**

Run: `cd packages/data-pipeline && uv run pytest tests/test_extract_dictionary.py::TestVerifyEntries -v`
Expected: All tests PASS (11 existing + 3 new)

- [ ] **Step 5: Commit**

```bash
git add packages/data-pipeline/src/extract_dictionary.py packages/data-pipeline/tests/test_extract_dictionary.py
git commit -m "feat(pipeline): add OCR artifact detection to verify_entries"
```

---

### Task 4: Add variant promotion function and tests

**Files:**
- Modify: `packages/data-pipeline/src/extract_dictionary.py`
- Modify: `packages/data-pipeline/tests/test_extract_dictionary.py`

- [ ] **Step 1: Write the failing tests**

Add `promote_variants` to the import block in the test file.

Add test class after `TestDeduplicateEntries`:

```python
class TestPromoteVariants:
    def test_creates_sanpajudu_entries(self):
        entry = WordEntry(
            word="seta", english="Accept", variants=["seita"],
            pos="verb", dialect="common", confidence=0.85,
        )
        result = promote_variants([entry])
        words = {e.word: e for e in result}
        assert "seita" in words
        assert words["seita"].dialect == "sanpajudu"
        assert words["seita"].english == "Accept"
        assert words["seita"].pos == "verb"
        assert words["seita"].confidence == 0.85

    def test_clears_parent_variants(self):
        entry = WordEntry(word="seta", english="Accept", variants=["seita"])
        result = promote_variants([entry])
        parent = next(e for e in result if e.word == "seta")
        assert parent.variants == []

    def test_parent_keeps_dialect(self):
        entry_common = WordEntry(word="seta", english="Accept", variants=["seita"], dialect="common")
        entry_badiu = WordEntry(word="djanta", english="Lunch", variants=["janta"], dialect="badiu")
        result = promote_variants([entry_common, entry_badiu])
        assert next(e for e in result if e.word == "seta").dialect == "common"
        assert next(e for e in result if e.word == "djanta").dialect == "badiu"

    def test_multiple_variants(self):
        entry = WordEntry(word="seta", english="Accept", variants=["seita", "sita"])
        result = promote_variants([entry])
        promoted = [e for e in result if e.dialect == "sanpajudu"]
        assert len(promoted) == 2
        assert {e.word for e in promoted} == {"seita", "sita"}

    def test_empty_variants_unchanged(self):
        entry = WordEntry(word="bandona", english="Abandon", variants=[])
        result = promote_variants([entry])
        assert len(result) == 1
        assert result[0].word == "bandona"
        assert result[0].variants == []

    def test_normalizes_variant_word(self):
        entry = WordEntry(word="seta", english="Accept", variants=["Seita"])
        result = promote_variants([entry])
        promoted = next(e for e in result if e.dialect == "sanpajudu")
        assert promoted.word == "seita"

    def test_skips_invalid_variants(self):
        entry = WordEntry(word="seta", english="Accept", variants=["x", "seita"])
        result = promote_variants([entry])
        promoted = [e for e in result if e.dialect == "sanpajudu"]
        assert len(promoted) == 1
        assert promoted[0].word == "seita"

    def test_deduplicates_promoted(self):
        entries = [
            WordEntry(word="seta", english="Accept", variants=["seita"]),
            WordEntry(word="aseta", english="Agree", variants=["seita"]),
        ]
        result = promote_variants(entries)
        promoted = [e for e in result if e.word == "seita"]
        assert len(promoted) == 1
```

- [ ] **Step 2: Run tests to verify they fail**

Run: `cd packages/data-pipeline && uv run pytest tests/test_extract_dictionary.py::TestPromoteVariants -v`
Expected: FAIL — `ImportError`

- [ ] **Step 3: Write the implementation**

Add to `extract_dictionary.py` after the `deduplicate_entries` function:

```python
def promote_variants(entries: list[WordEntry]) -> list[WordEntry]:
    """Promote variants to standalone sanpajudu entries, clearing parent variants.

    Each variant becomes a new entry with dialect='sanpajudu', inheriting
    english, pos, and confidence from the parent. Parent's variants are cleared.
    Duplicate promoted words are skipped (first occurrence wins).
    """
    result: list[WordEntry] = []
    seen_promoted: set[str] = set()

    for entry in entries:
        for variant in entry.variants:
            word = normalize_kriolu(variant)
            if not word or not is_valid_kriolu_word(word) or word in seen_promoted:
                continue
            seen_promoted.add(word)
            result.append(WordEntry(
                word=word,
                english=entry.english,
                variants=[],
                pos=entry.pos,
                dialect="sanpajudu",
                alupec_verified=False,
                confidence=entry.confidence,
            ))
        entry.variants = []
        result.append(entry)

    return result
```

- [ ] **Step 4: Run tests to verify they pass**

Run: `cd packages/data-pipeline && uv run pytest tests/test_extract_dictionary.py::TestPromoteVariants -v`
Expected: All 8 tests PASS

- [ ] **Step 5: Commit**

```bash
git add packages/data-pipeline/src/extract_dictionary.py packages/data-pipeline/tests/test_extract_dictionary.py
git commit -m "feat(pipeline): add variant promotion to sanpajudu entries"
```

---

### Task 5: Wire up pipeline flow, update stats and supplemental words

**Files:**
- Modify: `packages/data-pipeline/src/extract_dictionary.py`

- [ ] **Step 1: Update supplemental words to remove accents**

In `SUPPLEMENTAL_WORDS` list, fix three entries:

Change `word="nhordés"` to `word="nhordes"` (line 377)
Change `word="séti"` to `word="seti"` (line 383)
Change `word="zéru"` to `word="zeru"` (line 386)

- [ ] **Step 2: Update compute_stats to include dialect breakdown**

Replace the `compute_stats` function:

```python
def compute_stats(entries: list[WordEntry]) -> dict[str, Any]:
    """Compute statistics for the word list."""
    pos_counts = Counter(e.pos or "unknown" for e in entries)
    dialect_counts = Counter(e.dialect for e in entries)

    return {
        "total_entries": len(entries),
        "with_variants": sum(1 for e in entries if e.variants),
        "by_pos": dict(pos_counts),
        "by_dialect": dict(dialect_counts),
        "unique_words": len(set(e.word for e in entries)),
    }
```

- [ ] **Step 3: Update main() pipeline flow**

Replace the pipeline section of `main()` (lines 565-591) with:

```python
    # Extract entries
    entries = extract_from_docling(args.input)

    # Post-extraction cleanup (includes accent normalization)
    entries = clean_entries(entries)
    print(f"After cleanup: {len(entries)} entries")

    # Flag Portuguese calques
    entries = filter_portuguese_calques(entries)

    # Quality verification — flag issues and adjust confidence scores
    entries = verify_entries(entries)

    # Merge supplemental words (legitimate entries lost due to Docling layout changes)
    entries.extend(SUPPLEMENTAL_WORDS)
    print(f"After supplemental merge: {len(entries)} entries "
          f"(+{len(SUPPLEMENTAL_WORDS)} supplemental)")

    # Deduplicate
    entries = deduplicate_entries(entries)
    print(f"After deduplication: {len(entries)} entries")

    # Promote variants to standalone sanpajudu entries
    entries = promote_variants(entries)
    print(f"After variant promotion: {len(entries)} entries")

    # Sort alphabetically
    entries.sort(key=lambda e: e.word)

    # Build word list
    wordlist = WordList(
        entries=entries,
        stats=compute_stats(entries),
    )
```

- [ ] **Step 4: Update main() output to print dialect stats**

Replace the print block at the end of `main()` (near line 600):

```python
    print(f"\nWord list saved to: {args.output}")
    print(f"Total entries: {wordlist.stats['total_entries']}")
    print(f"With variants: {wordlist.stats['with_variants']}")
    print(f"By POS: {wordlist.stats['by_pos']}")
    print(f"By dialect: {wordlist.stats['by_dialect']}")
```

- [ ] **Step 5: Run existing pipeline integration tests**

Run: `cd packages/data-pipeline && uv run pytest tests/test_extract_dictionary.py::TestPipelineIntegration -v`
Expected: All 3 tests PASS

- [ ] **Step 6: Run compute_stats tests**

Run: `cd packages/data-pipeline && uv run pytest tests/test_extract_dictionary.py::TestComputeStats -v`
Expected: All 3 tests PASS (by_dialect is a new field, existing tests don't assert against it)

- [ ] **Step 7: Commit**

```bash
git add packages/data-pipeline/src/extract_dictionary.py
git commit -m "feat(pipeline): wire up new steps, update stats and supplemental words"
```

---

### Task 6: Update golden file tests

**Files:**
- Modify: `packages/data-pipeline/tests/test_extract_dictionary.py`

- [ ] **Step 1: Update GOLDEN_STATS bounds**

Replace the `GOLDEN_STATS` dict (line 660):

```python
GOLDEN_STATS = {
    "min_entries": 4100,
    "max_entries": 4700,
    "required_words": [
        "fidju", "pai", "abandona", "kasa", "familha", "djanta", "dja", "txiga",
    ],
    "required_pos": [
        "noun", "verb", "adj", "adv", "prep", "conj", "intj", "art", "pron",
    ],
}
```

- [ ] **Step 2: Add structural assertions to TestGoldenFile**

Add to `TestGoldenFile` class:

```python
    def test_sanpajudu_entries_present(self):
        data = self._load_wordlist()
        sanpajudu = [e for e in data["entries"] if e["dialect"] == "sanpajudu"]
        assert len(sanpajudu) > 0, "No sanpajudu entries found after variant promotion"

    def test_no_nonempty_variants(self):
        data = self._load_wordlist()
        with_variants = [e for e in data["entries"] if e["variants"]]
        assert len(with_variants) == 0, (
            f"Found {len(with_variants)} entries with non-empty variants. "
            "All variants should be promoted to standalone entries."
        )

    def test_dialect_distribution(self):
        data = self._load_wordlist()
        if "by_dialect" in data["stats"]:
            by_dialect = data["stats"]["by_dialect"]
            assert by_dialect.get("badiu", 0) > 0
            assert by_dialect.get("common", 0) > 0
            assert by_dialect.get("sanpajudu", 0) > 0
```

- [ ] **Step 3: Run golden file tests (expect partial failure pre-extraction)**

Run: `cd packages/data-pipeline && uv run pytest tests/test_extract_dictionary.py::TestGoldenFile -v`
Expected: Some tests may fail because the current wordlist has old bounds and no sanpajudu entries. This is expected — they will pass after re-extraction in Task 7.

- [ ] **Step 4: Commit**

```bash
git add packages/data-pipeline/tests/test_extract_dictionary.py
git commit -m "test(pipeline): update golden file bounds for variant promotion"
```

---

### Task 7: Re-extract from PDF

**Files:**
- Generated: `packages/text-core/src/alupec/alupec-wordlist.json`

- [ ] **Step 1: Run the extraction pipeline**

Run: `cd packages/data-pipeline && uv run python -m src.extract_dictionary`

Expected output should show:
- After cleanup: ~3,200+ entries
- After supplemental merge: ~3,200+ entries
- After deduplication: ~3,100+ entries
- After variant promotion: ~4,300+ entries
- By dialect should show badiu, common, and sanpajudu > 0

- [ ] **Step 2: Verify the output**

Run: `cd packages/data-pipeline && uv run pytest tests/test_extract_dictionary.py::TestGoldenFile -v`
Expected: All golden file tests PASS (including new structural assertions)

- [ ] **Step 3: Run all Python tests**

Run: `cd packages/data-pipeline && uv run pytest tests/ -v`
Expected: All tests PASS

- [ ] **Step 4: Commit the re-extracted wordlist**

```bash
git add packages/text-core/src/alupec/alupec-wordlist.json
git commit -m "data: re-extract wordlist with accent normalization, calque filter, and variant promotion"
```

---

### Task 8: Remove dead variant code from TypeScript

**Files:**
- Modify: `packages/text-core/src/alupec/wordlist.ts`
- Modify: `packages/text-core/src/alupec/index.ts`

- [ ] **Step 1: Add by_dialect to WordListStats interface**

In `packages/text-core/src/alupec/wordlist.ts`, add `by_dialect` to the `WordListStats` interface:

```typescript
export interface WordListStats {
  total_entries: number;
  with_variants: number;
  by_pos: Record<string, number>;
  by_dialect?: Record<string, number>;
  unique_words: number;
}
```

- [ ] **Step 2: Remove variant map and functions from wordlist.ts**

In `packages/text-core/src/alupec/wordlist.ts`:

**Remove** the `variantToWord` map declaration (line 80):
```typescript
const variantToWord = new Map<string, string>();
```

**Remove** the variant population loop inside the `for (const entry of wordlist.entries)` block (lines 88-91):
```typescript
  for (const variant of entry.variants) {
    const lowerVariant = variant.toLowerCase();
    variantToWord.set(lowerVariant, lowerWord);
  }
```

**Remove** the three variant functions (lines 138-159):
```typescript
export function isVariant(text: string): boolean {
  return variantToWord.has(text.toLowerCase());
}

export function getCorrectSpelling(variant: string): string | undefined {
  return variantToWord.get(variant.toLowerCase());
}

export function getVariants(word: string): string[] {
  const entry = getEntry(word);
  return entry?.variants ?? [];
}
```

**Remove** the variant fallback in `findDjForm()` (lines 244-248):
```typescript
  // Check if the word itself is in variants pointing to a dj-word
  const correct = getCorrectSpelling(lowerWord);
  if (correct && correct.includes('dj') && meetsConfidence(correct)) {
    return correct;
  }
```

- [ ] **Step 2: Remove variant exports from index.ts**

In `packages/text-core/src/alupec/index.ts`, remove these three lines from the wordlist utilities export block (lines 84-86):

```typescript
  isVariant,
  getCorrectSpelling,
  getVariants,
```

- [ ] **Step 3: Verify TypeScript compiles**

Run: `cd packages/text-core && pnpm build`
Expected: Build succeeds with no errors

- [ ] **Step 4: Commit**

```bash
git add packages/text-core/src/alupec/wordlist.ts packages/text-core/src/alupec/index.ts
git commit -m "refactor: remove dead variant functions after variant promotion"
```

---

### Task 9: Update TypeScript wordlist tests

**Files:**
- Modify: `packages/text-core/src/alupec/wordlist.test.ts`

- [ ] **Step 1: Remove variant imports and test suite**

In `packages/text-core/src/alupec/wordlist.test.ts`:

**Remove** `isVariant` and `getCorrectSpelling` from the import block (lines 18-19).

**Remove** the entire `describe('Variant Handling', ...)` block (lines 209-241).

- [ ] **Step 2: Add structural invariant tests**

Add a new describe block after `Data Quality Gates`:

```typescript
describe('Dialect & Structural Invariants', () => {
  it('should have sanpajudu entries', () => {
    const wordlist = getWordList();
    const sanpajudu = wordlist.entries.filter((e) => e.dialect === 'sanpajudu');
    expect(sanpajudu.length).toBeGreaterThan(0);
  });

  it('should have no entries with non-empty variants arrays', () => {
    const wordlist = getWordList();
    const withVariants = wordlist.entries.filter((e) => e.variants.length > 0);
    expect(withVariants).toHaveLength(0);
  });

  it('should have more than 3000 total entries', () => {
    const wordlist = getWordList();
    expect(wordlist.entries.length).toBeGreaterThan(3000);
  });

  it('should have all three dialect values', () => {
    const wordlist = getWordList();
    const dialects = new Set(wordlist.entries.map((e) => e.dialect));
    expect(dialects).toContain('badiu');
    expect(dialects).toContain('common');
    expect(dialects).toContain('sanpajudu');
  });
});
```

- [ ] **Step 3: Run text-core tests**

Run: `pnpm test:core`
Expected: All tests PASS

- [ ] **Step 4: Commit**

```bash
git add packages/text-core/src/alupec/wordlist.test.ts
git commit -m "test: replace variant tests with dialect structural invariants"
```

---

### Task 10: Add dialect mapping tests

**Files:**
- Create: `packages/text-core/src/dialect/mapping.test.ts`

- [ ] **Step 1: Write the test file**

Create `packages/text-core/src/dialect/mapping.test.ts`:

```typescript
import { describe, it, expect } from 'vitest';
import {
  variantToPreference,
  preferenceToVariant,
  preferenceToWordlistDialects,
  isDialectCompatible,
  filterByDialect,
} from './mapping';
import { getWordList } from '../alupec/wordlist';

describe('variantToPreference', () => {
  it('maps Sotavento to sotavento', () => {
    expect(variantToPreference('Sotavento')).toBe('sotavento');
  });

  it('maps Barlavento to barlavento', () => {
    expect(variantToPreference('Barlavento')).toBe('barlavento');
  });
});

describe('preferenceToVariant', () => {
  it('maps sotavento to Sotavento', () => {
    expect(preferenceToVariant('sotavento')).toBe('Sotavento');
  });

  it('maps barlavento to Barlavento', () => {
    expect(preferenceToVariant('barlavento')).toBe('Barlavento');
  });

  it('maps general to Sotavento (default)', () => {
    expect(preferenceToVariant('general')).toBe('Sotavento');
  });
});

describe('preferenceToWordlistDialects', () => {
  it('sotavento includes badiu and common', () => {
    expect(preferenceToWordlistDialects('sotavento')).toEqual(['badiu', 'common']);
  });

  it('barlavento includes sanpajudu and common', () => {
    expect(preferenceToWordlistDialects('barlavento')).toEqual(['sanpajudu', 'common']);
  });

  it('general includes all three', () => {
    expect(preferenceToWordlistDialects('general')).toEqual(['badiu', 'sanpajudu', 'common']);
  });
});

describe('isDialectCompatible', () => {
  it('badiu is compatible with sotavento', () => {
    expect(isDialectCompatible('badiu', 'sotavento')).toBe(true);
  });

  it('sanpajudu is compatible with barlavento', () => {
    expect(isDialectCompatible('sanpajudu', 'barlavento')).toBe(true);
  });

  it('common is compatible with any preference', () => {
    expect(isDialectCompatible('common', 'sotavento')).toBe(true);
    expect(isDialectCompatible('common', 'barlavento')).toBe(true);
    expect(isDialectCompatible('common', 'general')).toBe(true);
  });

  it('badiu is NOT compatible with barlavento', () => {
    expect(isDialectCompatible('badiu', 'barlavento')).toBe(false);
  });

  it('sanpajudu is NOT compatible with sotavento', () => {
    expect(isDialectCompatible('sanpajudu', 'sotavento')).toBe(false);
  });

  it('everything is compatible with general', () => {
    expect(isDialectCompatible('badiu', 'general')).toBe(true);
    expect(isDialectCompatible('sanpajudu', 'general')).toBe(true);
    expect(isDialectCompatible('common', 'general')).toBe(true);
  });
});

describe('filterByDialect', () => {
  const entries = [
    { word: 'djanta', dialect: 'badiu' as const },
    { word: 'seita', dialect: 'sanpajudu' as const },
    { word: 'kasa', dialect: 'common' as const },
  ];

  it('sotavento returns badiu + common', () => {
    const result = filterByDialect(entries, 'sotavento');
    const words = result.map((e) => e.word);
    expect(words).toContain('djanta');
    expect(words).toContain('kasa');
    expect(words).not.toContain('seita');
  });

  it('barlavento returns sanpajudu + common', () => {
    const result = filterByDialect(entries, 'barlavento');
    const words = result.map((e) => e.word);
    expect(words).toContain('seita');
    expect(words).toContain('kasa');
    expect(words).not.toContain('djanta');
  });

  it('general returns all entries', () => {
    const result = filterByDialect(entries, 'general');
    expect(result).toHaveLength(3);
  });

  it('barlavento returns >0 entries from live wordlist', () => {
    const wordlist = getWordList();
    const barlavento = filterByDialect(wordlist.entries, 'barlavento');
    expect(barlavento.length).toBeGreaterThan(0);

    const sanpajudu = barlavento.filter((e) => e.dialect === 'sanpajudu');
    expect(sanpajudu.length).toBeGreaterThan(0);
  });
});
```

- [ ] **Step 2: Run the new tests**

Run: `pnpm test:core -- --testPathPattern=mapping`
Expected: All tests PASS

- [ ] **Step 3: Commit**

```bash
git add packages/text-core/src/dialect/mapping.test.ts
git commit -m "test: add dialect mapping unit tests"
```

---

### Task 11: Final verification

- [ ] **Step 1: Run all Python tests**

Run: `cd packages/data-pipeline && uv run pytest tests/ -v`
Expected: All tests PASS

- [ ] **Step 2: Run all TypeScript tests**

Run: `pnpm test:core`
Expected: All tests PASS

- [ ] **Step 3: Run full test suite**

Run: `pnpm test`
Expected: All tests PASS

- [ ] **Step 4: Verify no TypeScript compilation errors**

Run: `pnpm build:core`
Expected: Build succeeds

- [ ] **Step 5: Final commit if any cleanup needed**

If any files were adjusted during verification:
```bash
git add -A
git commit -m "chore: final cleanup after pipeline hardening"
```
