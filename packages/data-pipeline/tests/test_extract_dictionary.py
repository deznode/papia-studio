"""Tests for extract_dictionary module."""

from __future__ import annotations

import hashlib
import json
from pathlib import Path

import pytest
from pydantic import ValidationError
from src.extract_dictionary import (
    # Private, but the alternative is hardcoding the literal in a test that exists
    # precisely to catch the prefix changing.
    _GLOSS_LEAKAGE_PREFIX as GLOSS_LEAKAGE_PREFIX,
)
from src.extract_dictionary import (
    EXTRACTOR_VERSION,
    SOURCES,
    CuratorRecord,
    DialectVariants,
    MergePolicy,
    Source,
    WordEntry,
    apply_typed_variants_from_csv,
    apply_wordlist_additions,
    blank_leaked_glosses,
    build_wordlist,
    clean_entries,
    compute_confidence,
    compute_stats,
    deduplicate_entries,
    extract_pos,
    get_source,
    is_valid_kriolu_word,
    join_continuation_lines,
    load_artifact,
    load_curator_source,
    merge_source,
    normalize_kriolu,
    parse_entry_line,
    verify_entries,
    write_artifact,
)

SUPPLEMENTAL_SOURCE = get_source("supplemental-words")

# --- normalize_kriolu ---


class TestNormalizeKriolu:
    def test_strips_whitespace(self):
        assert normalize_kriolu("  bandona  ") == "bandona"

    def test_lowercases(self):
        assert normalize_kriolu("Bandona") == "bandona"

    def test_removes_leading_number_prefix(self):
        assert normalize_kriolu("1. bandona") == "bandona"
        assert normalize_kriolu("#. bandona") == "bandona"

    def test_removes_trailing_punctuation(self):
        assert normalize_kriolu("bandona.") == "bandona"
        assert normalize_kriolu("bandona;") == "bandona"
        assert normalize_kriolu("bandona,") == "bandona"

    def test_preserves_apostrophe(self):
        assert normalize_kriolu("d'agua") == "d'agua"
        assert normalize_kriolu("n'ta") == "n'ta"

    def test_preserves_internal_hyphens(self):
        assert normalize_kriolu("kafo-kafo") == "kafo-kafo"

    def test_empty_string(self):
        assert normalize_kriolu("") == ""


# --- extract_pos ---


class TestExtractPos:
    def test_noun(self):
        pos, rest = extract_pos("n. Kaza")
        assert pos == "noun"
        assert rest == "Kaza"

    def test_verb(self):
        pos, rest = extract_pos("v. Bandona")
        assert pos == "verb"
        assert rest == "Bandona"

    def test_adjective(self):
        pos, rest = extract_pos("adj. Bonitu")
        assert pos == "adj"
        assert rest == "Bonitu"

    def test_adverb(self):
        pos, rest = extract_pos("adv. Senpri")
        assert pos == "adv"
        assert rest == "Senpri"

    def test_preposition_pr(self):
        pos, rest = extract_pos("pr. Na")
        assert pos == "prep"
        assert rest == "Na"

    def test_preposition_p(self):
        pos, rest = extract_pos("p. Di")
        assert pos == "prep"
        assert rest == "Di"

    def test_conjunction(self):
        pos, rest = extract_pos("con. Ma")
        assert pos == "conj"
        assert rest == "Ma"

    def test_interjection(self):
        pos, rest = extract_pos("int. Djo")
        assert pos == "intj"
        assert rest == "Djo"

    def test_article(self):
        pos, rest = extract_pos("ia. Un")
        assert pos == "art"
        assert rest == "Un"

    def test_pronoun_pron(self):
        pos, rest = extract_pos("pron. Ami")
        assert pos == "pron"
        assert rest == "Ami"

    def test_pronoun_pn(self):
        pos, rest = extract_pos("pn. Bo")
        assert pos == "pron"
        assert rest == "Bo"

    def test_onomatopoeia(self):
        pos, rest = extract_pos("onom. Bran")
        assert pos == "other"
        assert rest == "Bran"

    def test_no_pos(self):
        pos, rest = extract_pos("Bandona")
        assert pos is None
        assert rest == "Bandona"

    def test_case_insensitive(self):
        pos, rest = extract_pos("N. Kaza")
        assert pos == "noun"
        assert rest == "Kaza"

    def test_day_abbreviation(self):
        pos, rest = extract_pos("d. Natal")
        assert pos == "noun"
        assert rest == "Natal"


# --- parse_entry_line ---


class TestParseEntryLine:
    def test_standard_entry(self):
        entries = parse_entry_line("Abandon v. Bandona")
        assert len(entries) == 1
        assert entries[0].word == "bandona"
        assert entries[0].english == "Abandon"
        assert entries[0].pos == "verb"

    def test_with_sanpajudu_variant(self):
        entries = parse_entry_line("Accept [Seitá] v. Seta; Dimiti")
        assert len(entries) == 2
        assert entries[0].word == "seta"
        assert entries[0].english == "Accept"
        assert entries[0].pos == "verb"
        assert "seitá" in entries[0].variants
        assert entries[1].word == "dimiti"

    def test_multiple_translations(self):
        entries = parse_entry_line("Add v. Soma; Djunta")
        assert len(entries) == 2
        words = {e.word for e in entries}
        assert "soma" in words
        assert "djunta" in words

    def test_bold_headword(self):
        entries = parse_entry_line("**Abandon** v. Bandona")
        assert len(entries) == 1
        assert entries[0].word == "bandona"
        assert entries[0].english == "Abandon"
        assert entries[0].pos == "verb"

    def test_bold_with_sanpajudu(self):
        entries = parse_entry_line("**Accept** [Seitá] v. Seta")
        assert len(entries) == 1
        assert entries[0].word == "seta"
        assert entries[0].english == "Accept"
        assert "seitá" in entries[0].variants

    def test_skip_header_english_badiu(self):
        entries = parse_entry_line("English Badiu Firewood")
        assert len(entries) == 0

    def test_skip_header_english_sanpajudu(self):
        entries = parse_entry_line("English Sanpajudu Badiu")
        assert len(entries) == 0

    def test_skip_page_number(self):
        entries = parse_entry_line("Page 5")
        assert len(entries) == 0

    def test_skip_single_digit(self):
        entries = parse_entry_line("5")
        assert len(entries) == 0

    def test_skip_markdown_header(self):
        entries = parse_entry_line("# Section A")
        assert len(entries) == 0

    def test_skip_single_letter(self):
        entries = parse_entry_line("A")
        assert len(entries) == 0

    def test_skip_empty(self):
        assert parse_entry_line("") == []
        assert parse_entry_line("  ") == []
        assert parse_entry_line("ab") == []

    def test_context_in_parentheses_removed(self):
        entries = parse_entry_line("Add v. Soma (math)")
        assert len(entries) == 1
        assert entries[0].word == "soma"

    def test_pos_labels_in_brackets_not_treated_as_variant(self):
        entries = parse_entry_line("Run [verb] n. Korida")
        assert len(entries) == 1
        # "verb" should not appear as a variant
        assert "verb" not in entries[0].variants

    def test_confidence_varies(self):
        with_pos = parse_entry_line("Abandon v. Bandona")
        without_pos = parse_entry_line("Abandon Bandona")
        if with_pos and without_pos:
            assert with_pos[0].confidence > without_pos[0].confidence

    def test_dialect_common_when_sanpajudu(self):
        entries = parse_entry_line("Accept [Seitá] v. Seta")
        assert len(entries) == 1
        assert entries[0].dialect == "common"

    def test_dialect_badiu_when_no_sanpajudu(self):
        entries = parse_entry_line("Abandon v. Bandona")
        assert len(entries) == 1
        assert entries[0].dialect == "badiu"

    def test_pos_with_space_before_period(self):
        # Docling sometimes emits "adj ." instead of "adj." for the POS marker.
        entries = parse_entry_line("Across adj . Través")
        assert len(entries) == 1
        assert entries[0].word == "través"
        assert entries[0].english == "Across"
        assert entries[0].pos == "adj"

    def test_capitalized_pos_abbreviation(self):
        # Some entries capitalize the POS abbreviation, e.g. "Int." for "int."
        # POS_PATTERN already uses re.IGNORECASE so this should resolve.
        entries = parse_entry_line("Hello Int. Olá")
        assert len(entries) == 1
        assert entries[0].english == "Hello"
        assert entries[0].pos == "intj"

    def test_day_abbreviation_short_kriolu(self):
        # "d." marks compound English headwords like "Assumption Day d. …".
        # Use a short Kriolu so the parser produces an entry rather than
        # filtering it out by the multi-word phrase rule.
        entries = parse_entry_line("Christmas Day d. Natal")
        assert len(entries) == 1
        assert entries[0].english == "Christmas Day"
        assert entries[0].pos == "noun"
        assert entries[0].word == "natal"


# --- is_valid_kriolu_word ---


class TestIsValidKrioluWord:
    def test_valid_words(self):
        assert is_valid_kriolu_word("bandona")
        assert is_valid_kriolu_word("d'agua")
        assert is_valid_kriolu_word("sábadu")
        assert is_valid_kriolu_word("kafo-kafo")

    def test_too_short(self):
        assert not is_valid_kriolu_word("a")
        assert not is_valid_kriolu_word("")

    def test_rejects_numbers(self):
        assert not is_valid_kriolu_word("abc123")
        assert not is_valid_kriolu_word("12345")

    def test_rejects_special_characters(self):
        assert not is_valid_kriolu_word("abc@def")
        assert not is_valid_kriolu_word("word(test)")

    def test_rejects_pos_prefix(self):
        assert not is_valid_kriolu_word("adj. afronta")
        assert not is_valid_kriolu_word("int. djo")
        assert not is_valid_kriolu_word("pn. bo")
        assert not is_valid_kriolu_word("onom. bran")
        assert not is_valid_kriolu_word("n. kaza")
        assert not is_valid_kriolu_word("v. bandona")

    def test_accepts_accented_characters(self):
        assert is_valid_kriolu_word("señór")
        assert is_valid_kriolu_word("irmã")
        assert is_valid_kriolu_word("avô")


# --- clean_entries ---


class TestCleanEntries:
    def test_strips_pos_prefix_from_word(self):
        entry = WordEntry(word="adj. afronta", english="Affront", pos=None)
        result = clean_entries([entry])
        assert len(result) == 1
        assert result[0].word == "afronta"
        assert result[0].pos == "adj"

    def test_removes_english_badiu_garbage(self):
        entry = WordEntry(word="firewood", english="English Badiu Firewood")
        result = clean_entries([entry])
        assert len(result) == 0

    def test_removes_corrupted_entries(self):
        entry = WordEntry(word="fandata", english="for); Fandata (~ for)")
        result = clean_entries([entry])
        assert len(result) == 0

    def test_moves_pos_from_variants(self):
        entry = WordEntry(word="korida", english="Run", variants=["verb", "kurida"], pos=None)
        result = clean_entries([entry])
        assert len(result) == 1
        assert result[0].pos == "verb"
        assert "verb" not in result[0].variants
        assert "kurida" in result[0].variants

    def test_keeps_valid_entries(self):
        entry = WordEntry(word="bandona", english="Abandon", pos="verb")
        result = clean_entries([entry])
        assert len(result) == 1
        assert result[0].word == "bandona"

    def test_removes_invalid_word_after_pos_strip(self):
        # After stripping "n.", if what remains is invalid (e.g., single char)
        entry = WordEntry(word="n. x", english="Something", pos=None)
        result = clean_entries([entry])
        assert len(result) == 0

    def test_strips_english_badiu_suffix_from_word(self):
        entry = WordEntry(word="antigu english badiu", english="Antique", pos="adj")
        result = clean_entries([entry])
        assert len(result) == 1
        assert result[0].word == "antigu"

    def test_strips_english_sanpajudu_suffix_from_word(self):
        entry = WordEntry(word="balon english sanpajudu", english="Balloon", pos="noun")
        result = clean_entries([entry])
        assert len(result) == 1
        assert result[0].word == "balon"

    def test_strips_bare_english_suffix_from_word(self):
        entry = WordEntry(word="salmora english", english="Salt crystal", pos="noun")
        result = clean_entries([entry])
        assert len(result) == 1
        assert result[0].word == "salmora"

    def test_drops_variant_equal_to_word(self):
        # Sanpajudu/Badiu coincidence: word "na" with variant "na" should dedupe.
        entry = WordEntry(word="na", english="In", variants=["na"], pos="prep")
        result = clean_entries([entry])
        assert len(result) == 1
        assert result[0].variants == []

    def test_keeps_distinct_variants_when_word_also_listed(self):
        entry = WordEntry(word="seta", english="Accept", variants=["seta", "seitá"], pos="verb")
        result = clean_entries([entry])
        assert len(result) == 1
        assert result[0].variants == ["seitá"]

    # --- non-ALUPEC accent normalisation (ô ê ò ì → o e o i) ---

    def test_normalises_circumflex_in_word(self):
        entry = WordEntry(word="kôba", english="Drink", pos="verb")
        result = clean_entries([entry])
        assert len(result) == 1
        assert result[0].word == "koba"

    def test_normalises_grave_in_word(self):
        entry = WordEntry(word="raìs", english="Root", pos="noun")
        result = clean_entries([entry])
        assert len(result) == 1
        assert result[0].word == "rais"

    def test_normalises_accents_in_variants(self):
        entry = WordEntry(word="raiz", english="Root", variants=["raìs", "rôtxa"], pos="noun")
        result = clean_entries([entry])
        assert len(result) == 1
        assert result[0].variants == ["rais", "rotxa"]

    def test_preserves_n_with_tilde(self):
        # ñ IS in the ALUPEC alphabet — must NOT be normalised.
        entry = WordEntry(word="señor", english="Sir", variants=["ñoso"], pos="noun")
        result = clean_entries([entry])
        assert len(result) == 1
        assert result[0].word == "señor"
        assert result[0].variants == ["ñoso"]

    def test_preserves_acute_accents(self):
        # Acute accents (á é í ó ú) ARE valid in ALUPEC — leave alone.
        entry = WordEntry(word="séti", english="Seven", pos="adj")
        result = clean_entries([entry])
        assert len(result) == 1
        assert result[0].word == "séti"

    # --- forbidden-char drop (ç ã õ) — ñ is allowed and must NOT be dropped ---

    def test_drops_entry_with_tilde_a_in_word(self):
        entry = WordEntry(word="não", english="Not", pos="adv")
        result = clean_entries([entry])
        assert result == []

    def test_drops_entry_with_tilde_o_in_word(self):
        entry = WordEntry(word="kabreõ", english="Goat", pos="noun")
        result = clean_entries([entry])
        assert result == []

    def test_drops_entry_with_cedilla_in_word(self):
        entry = WordEntry(word="moça", english="Girl", pos="noun")
        result = clean_entries([entry])
        assert result == []

    def test_filters_forbidden_chars_from_variants_keeps_entry(self):
        entry = WordEntry(
            word="seleson", english="Selection", variants=["selesão", "kuzu"], pos="noun"
        )
        result = clean_entries([entry])
        assert len(result) == 1
        assert result[0].word == "seleson"
        assert result[0].variants == ["kuzu"]

    def test_keeps_entry_with_n_tilde(self):
        # ñ is forbidden-set sibling but ALUPEC-legal; must NOT trigger drop.
        entry = WordEntry(word="señor", english="Sir", pos="noun")
        result = clean_entries([entry])
        assert len(result) == 1
        assert result[0].word == "señor"

    # --- gate-flagged OCR-glued english strings: keep entry, flag english ---
    # The data-quality gate (wordlist.test.ts "should have no unflagged OCR
    # artifacts") string-matches `english === 'Da kumida Feel'`. Prefixing
    # the english with [OCR ARTIFACT] passes the gate without dropping the
    # underlying valid Kriolu word. Mirrors the 019d377 manual cleanup.

    def test_flags_entries_with_da_kumida_feel_english(self):
        entry = WordEntry(word="abonu", english="Da kumida Feel", pos="noun", confidence=1.0)
        result = clean_entries([entry])
        assert len(result) == 1
        assert result[0].word == "abonu"
        assert result[0].english == "[OCR ARTIFACT] Da kumida Feel"
        assert result[0].confidence == 0.1

    def test_flags_entries_with_ruga_create_english(self):
        entry = WordEntry(word="koba", english="Ruga Create", pos="noun", confidence=1.0)
        result = clean_entries([entry])
        assert len(result) == 1
        assert result[0].word == "koba"
        assert result[0].english == "[OCR ARTIFACT] Ruga Create"
        assert result[0].confidence == 0.1

    def test_keeps_other_ocr_cohorts_unflagged(self):
        # Only the gate-flagged english strings get the prefix; other OCR
        # cohorts (e.g. "Ruma; Santa…") stay as-is — verify_entries downscores
        # their confidence via penalty stack.
        entry = WordEntry(
            word="pai",
            english="Ruma; Santa (Pack down (dirt, etc.)) Package",
            pos="noun",
            confidence=1.0,
        )
        result = clean_entries([entry])
        assert len(result) == 1
        assert result[0].english == "Ruma; Santa (Pack down (dirt, etc.)) Package"
        assert result[0].confidence == 1.0  # untouched by clean_entries

    def test_flag_list_requires_exact_match(self):
        # Substring match must NOT trigger the prefix.
        entry = WordEntry(
            word="kasa",
            english="Ruga Create something else",
            pos="noun",
            confidence=1.0,
        )
        result = clean_entries([entry])
        assert len(result) == 1
        assert result[0].english == "Ruga Create something else"
        assert result[0].confidence == 1.0


# --- deduplicate_entries ---


class TestDeduplicateEntries:
    def test_removes_duplicates(self):
        e1 = WordEntry(word="bandona", english="Abandon", pos="verb")
        e2 = WordEntry(word="bandona", english="Leave", pos="verb")
        result = deduplicate_entries([e1, e2])
        assert len(result) == 1
        assert result[0].english == "Abandon"  # first occurrence kept

    def test_merges_variants(self):
        e1 = WordEntry(word="bandona", english="Abandon", variants=["seitá"])
        e2 = WordEntry(word="bandona", english="Leave", variants=["larga"])
        result = deduplicate_entries([e1, e2])
        assert len(result) == 1
        assert "seitá" in result[0].variants
        assert "larga" in result[0].variants

    def test_no_duplicate_variants(self):
        e1 = WordEntry(word="bandona", english="Abandon", variants=["seitá"])
        e2 = WordEntry(word="bandona", english="Leave", variants=["seitá"])
        result = deduplicate_entries([e1, e2])
        assert result[0].variants.count("seitá") == 1

    def test_different_words_preserved(self):
        e1 = WordEntry(word="bandona", english="Abandon")
        e2 = WordEntry(word="kaza", english="House")
        result = deduplicate_entries([e1, e2])
        assert len(result) == 2


# --- blank_leaked_glosses ---


class TestBlankLeakedGlosses:
    def test_tags_signature_collision(self):
        # 3 distinct parents share english="Kitchen" + variants=["konki"] —
        # classic OCR/column-break leakage.
        entries = [
            WordEntry(word="abajour", english="Kitchen", variants=["konki"]),
            WordEntry(word="dorminhoka", english="Kitchen", variants=["konki"]),
            WordEntry(word="grása", english="Kitchen", variants=["konki"]),
        ]
        result = blank_leaked_glosses(entries)
        assert all(e.english == "[GLOSS LEAKAGE] Kitchen" for e in result)
        assert all(e.confidence == 0.0 for e in result)
        # Kriolu words preserved (still useful for linting).
        assert [e.word for e in result] == ["abajour", "dorminhoka", "grása"]

    def test_leaves_below_threshold_alone(self):
        # 2 parents share a signature — below default min_parents=3.
        entries = [
            WordEntry(word="kaza", english="House", variants=["kasa"]),
            WordEntry(word="kasa", english="House", variants=["kasa"]),
        ]
        result = blank_leaked_glosses(entries)
        assert all(e.english == "House" for e in result)
        assert all(e.confidence == 0.8 for e in result)

    def test_idempotent(self):
        # WordEntry is mutable (Pydantic BaseModel) and the function mutates
        # in place — snapshot scalars before the second call so we compare
        # state-then vs state-now, not object identity. Idempotence relies
        # on already-prefixed entries being skipped during grouping.
        entries = [
            WordEntry(word="abajour", english="Kitchen", variants=["konki"]),
            WordEntry(word="dorminhoka", english="Kitchen", variants=["konki"]),
            WordEntry(word="grása", english="Kitchen", variants=["konki"]),
            WordEntry(word="kaza", english="House"),
        ]
        first = blank_leaked_glosses(entries)
        snapshot = [(e.english, e.confidence) for e in first]
        second = blank_leaked_glosses(first)
        actual = [(e.english, e.confidence) for e in second]
        assert actual == snapshot
        # Confirm no double-prefixing: english should start with the marker
        # exactly once.
        for e in second:
            if e.english:
                assert e.english.count("[GLOSS LEAKAGE] ") <= 1

    def test_preserves_original_english_for_audit(self):
        # The probe at scripts/audit/probe-gloss-leakage.mjs needs to be able
        # to re-derive the leakage list from the wordlist alone. Verify the
        # original english survives behind the prefix.
        entries = [
            WordEntry(word="adios", english="Gecko", variants=["jeral"]),
            WordEntry(word="bodéku", english="Gecko", variants=["jeral"]),
            WordEntry(word="dgrau", english="Gecko", variants=["jeral"]),
        ]
        result = blank_leaked_glosses(entries)
        for e in result:
            assert e.english.endswith("Gecko")
            assert e.english.startswith("[GLOSS LEAKAGE] ")

    def test_composes_with_ocr_artifact_prefix(self):
        # Entries already prefixed by clean_entries with [OCR ARTIFACT] keep
        # that flag and additionally pick up [GLOSS LEAKAGE] when caught by
        # signature collision. Both flags are meaningful; both must remain
        # discoverable by substring search.
        entries = [
            WordEntry(
                word="abandona",
                english="[OCR ARTIFACT] Da kumida Feel",
                variants=["cinti"],
                confidence=0.1,
            ),
            WordEntry(
                word="abonu",
                english="[OCR ARTIFACT] Da kumida Feel",
                variants=["cinti"],
                confidence=0.1,
            ),
            WordEntry(
                word="alguri",
                english="[OCR ARTIFACT] Da kumida Feel",
                variants=["cinti"],
                confidence=0.1,
            ),
        ]
        result = blank_leaked_glosses(entries)
        for e in result:
            assert e.english == "[GLOSS LEAKAGE] [OCR ARTIFACT] Da kumida Feel"
            assert e.confidence == 0.0


# --- DialectVariants submodel ---


class TestDialectVariants:
    def test_default_factory_yields_both_buckets_empty(self):
        dv = DialectVariants()
        assert dv.badiu == []
        assert dv.sanpajudu == []

    def test_extra_keys_rejected(self):
        with pytest.raises(ValidationError):
            DialectVariants(badiu=[], sanpajudu=[], fogo=["fooba"])  # type: ignore[call-arg]

    def test_word_entry_default_dialect_variants_is_empty_submodel(self):
        e = WordEntry(word="kaza", english="House")
        assert isinstance(e.dialect_variants, DialectVariants)
        assert e.dialect_variants.badiu == []
        assert e.dialect_variants.sanpajudu == []


# --- apply_typed_variants_from_csv ---


_TYPED_VARIANTS_CSV_HEADER = (
    "parent,variant,english,pos,parent_dialect,in_wordset,raw_distance,len_ratio,"
    "accent_only,shared_first,rule_hits,bucket,confidence,reason,canonical,"
    "accented_variants,canonical_derived,dialect_bucket\n"
)


def _write_csv(path: Path, rows: list[str]) -> None:
    path.write_text(_TYPED_VARIANTS_CSV_HEADER + "".join(r + "\n" for r in rows))


class TestApplyTypedVariantsFromCsv:
    def test_dialect_variant_at_threshold_is_applied(self, tmp_path: Path):
        entries = [WordEntry(word="atividadi", english="Activity", variants=["atividad"])]
        csv_path = tmp_path / "v.csv"
        _write_csv(
            csv_path,
            [
                "atividadi,atividad,Activity,noun,common,false,1,0.11,false,true,"
                "final:drop-i,dialect_variant,0.95,rule:final:drop-i dist=1,"
                "atividadi,atividad,false,sanpajudu"
            ],
        )
        result = apply_typed_variants_from_csv(entries, csv_path)
        assert result[0].dialect_variants.sanpajudu == ["atividad"]
        assert result[0].dialect_variants.badiu == []
        # Legacy variants[] is untouched per Phase 1 ADR.
        assert result[0].variants == ["atividad"]

    def test_below_min_confidence_is_skipped(self, tmp_path: Path):
        entries = [WordEntry(word="banhu", english="Bath", variants=["boin"])]
        csv_path = tmp_path / "v.csv"
        _write_csv(
            csv_path,
            [
                "banhu,boin,Bath,noun,common,false,4,0.20,false,true,final:drop-u,"
                "dialect_variant,0.70,rule:final:drop-u dist=4 (medium),banhu,boin,"
                "false,sanpajudu"
            ],
        )
        result = apply_typed_variants_from_csv(entries, csv_path)
        assert result[0].dialect_variants.badiu == []
        assert result[0].dialect_variants.sanpajudu == []

    def test_non_dialect_buckets_filtered_by_default(self, tmp_path: Path):
        entries = [WordEntry(word="kaxa", english="Box", variants=["kaixa"])]
        csv_path = tmp_path / "v.csv"
        _write_csv(
            csv_path,
            [
                "kaxa,kaixa,Box,noun,common,false,1,0.20,false,true,,"
                "orthographic_variant,0.60,close-no-rule dist=1,kaxa,kaixa,false,"
            ],
        )
        result = apply_typed_variants_from_csv(entries, csv_path)
        # Default Phase 1 filter ships only dialect_variant; orthographic stays empty.
        assert result[0].orthographic_variants == []
        assert result[0].dialect_variants.badiu == []
        assert result[0].dialect_variants.sanpajudu == []

    def test_unknown_canonical_is_skipped_gracefully(self, tmp_path: Path):
        entries = [WordEntry(word="kaza", english="House")]
        csv_path = tmp_path / "v.csv"
        _write_csv(
            csv_path,
            [
                "ghost,gho,X,noun,common,false,1,0.0,false,true,final:drop-st,"
                "dialect_variant,0.95,rule:x,ghost,gho,false,sanpajudu"
            ],
        )
        # Should not raise; entry without a matching canonical is just counted.
        result = apply_typed_variants_from_csv(entries, csv_path)
        assert result[0].dialect_variants.badiu == []
        assert result[0].dialect_variants.sanpajudu == []

    def test_multiple_variants_accumulate_in_dialect_bucket(self, tmp_path: Path):
        entries = [WordEntry(word="kapasidadi", english="Capacity")]
        csv_path = tmp_path / "v.csv"
        _write_csv(
            csv_path,
            [
                "kapasidadi,kapasidade,Capacity,noun,common,false,1,0.00,false,true,"
                "final:i<->e,dialect_variant,0.95,rule:final:i<->e dist=1,kapasidadi,"
                "kapasidade,false,sanpajudu",
                "kapasidadi,kapasidad,Capacity,noun,common,false,1,0.11,false,true,"
                "final:drop-i,dialect_variant,0.95,rule:final:drop-i dist=1,"
                "kapasidadi,kapasidad,false,sanpajudu",
            ],
        )
        result = apply_typed_variants_from_csv(entries, csv_path)
        assert result[0].dialect_variants.sanpajudu == ["kapasidade", "kapasidad"]
        assert result[0].dialect_variants.badiu == []

    def test_explicit_buckets_argument_routes_correctly(self, tmp_path: Path):
        entries = [WordEntry(word="kaxa", english="Box")]
        csv_path = tmp_path / "v.csv"
        _write_csv(
            csv_path,
            [
                "kaxa,kaixa,Box,noun,common,false,1,0.20,false,true,,"
                "orthographic_variant,0.60,close-no-rule dist=1,kaxa,kaixa,false,"
            ],
        )
        result = apply_typed_variants_from_csv(
            entries,
            csv_path,
            min_confidence=0.6,
            buckets=("orthographic_variant",),
        )
        assert result[0].orthographic_variants == ["kaixa"]
        assert result[0].dialect_variants.badiu == []
        assert result[0].dialect_variants.sanpajudu == []

    def test_empty_csv_is_a_noop(self, tmp_path: Path):
        entries = [WordEntry(word="kaza", english="House", variants=["kasa"])]
        csv_path = tmp_path / "v.csv"
        _write_csv(csv_path, [])
        result = apply_typed_variants_from_csv(entries, csv_path)
        assert result[0].dialect_variants.badiu == []
        assert result[0].dialect_variants.sanpajudu == []
        assert result[0].variants == ["kasa"]


_CURATION_HEADER = "parent,variant,english,dialect_bucket,decision,notes\n"


def _write_curation(path: Path, rows: list[str]) -> None:
    path.write_text(_CURATION_HEADER + "".join(r + "\n" for r in rows))


class TestApplyTypedVariantsCuration:
    """Curation drop-set gating (ADR-0011 Phase 2 hybrid policy)."""

    def test_dialect_curation_drops_listed_pair(self, tmp_path: Path):
        entries = [WordEntry(word="atividadi", english="Activity")]
        csv_path = tmp_path / "v.csv"
        _write_csv(
            csv_path,
            [
                "atividadi,atividad,Activity,noun,common,false,1,0.11,false,true,"
                "final:drop-i,dialect_variant,0.95,rule:final:drop-i dist=1,"
                "atividadi,atividad,false,sanpajudu"
            ],
        )
        curated = tmp_path / "dialect-curated.csv"
        _write_curation(
            curated,
            ["atividadi,atividad,Activity,sanpajudu,drop,test-only forced drop"],
        )
        result = apply_typed_variants_from_csv(entries, csv_path, dialect_curated_csv=curated)
        assert result[0].dialect_variants.sanpajudu == []

    def test_dialect_curation_keeps_unlisted_pair(self, tmp_path: Path):
        entries = [WordEntry(word="atividadi", english="Activity")]
        csv_path = tmp_path / "v.csv"
        _write_csv(
            csv_path,
            [
                "atividadi,atividad,Activity,noun,common,false,1,0.11,false,true,"
                "final:drop-i,dialect_variant,0.95,rule:final:drop-i dist=1,"
                "atividadi,atividad,false,sanpajudu"
            ],
        )
        curated = tmp_path / "dialect-curated.csv"
        # Only 'keep' rows in curation — does not block the pair from shipping
        _write_curation(
            curated,
            ["atividadi,atividad,Activity,sanpajudu,keep,real sanpajudu form"],
        )
        result = apply_typed_variants_from_csv(entries, csv_path, dialect_curated_csv=curated)
        assert result[0].dialect_variants.sanpajudu == ["atividad"]

    def test_orthographic_curation_drops_listed_pair(self, tmp_path: Path):
        entries = [WordEntry(word="kaxa", english="Box")]
        csv_path = tmp_path / "v.csv"
        _write_csv(
            csv_path,
            [
                "kaxa,kaixa,Box,noun,common,false,1,0.20,false,true,,"
                "orthographic_variant,0.60,close-no-rule dist=1,kaxa,kaixa,false,"
            ],
        )
        curated = tmp_path / "ortho-curated.csv"
        _write_curation(curated, ["kaxa,kaixa,Box,,drop,test-only forced drop"])
        result = apply_typed_variants_from_csv(
            entries,
            csv_path,
            min_confidence=0.6,
            buckets=("orthographic_variant",),
            orthographic_curated_csv=curated,
        )
        assert result[0].orthographic_variants == []

    def test_orthographic_curation_drops_when_parent_differs_from_canonical(self, tmp_path: Path):
        # Regression: accent-only ortho rows have canonical != parent
        # (pickCanonical strips accents). The drop set is keyed by parent
        # to match the curator-facing CSV schema; the lookup must agree.
        entries = [WordEntry(word="korta", english="Cut")]
        csv_path = tmp_path / "v.csv"
        _write_csv(
            csv_path,
            [
                "kórta,kortá,Cut,verb,common,false,2,0.00,true,true,,"
                "orthographic_variant,1.00,accent-only difference,korta,kórta|kortá,"
                "true,"
            ],
        )
        curated = tmp_path / "ortho-curated.csv"
        # Curator types `parent` (the form they see), not the classifier-internal canonical.
        _write_curation(curated, ["kórta,kortá,Cut,,drop,test-only forced drop"])
        result = apply_typed_variants_from_csv(
            entries,
            csv_path,
            min_confidence=0.6,
            buckets=("orthographic_variant",),
            orthographic_curated_csv=curated,
        )
        assert result[0].orthographic_variants == []

    def test_orthographic_curation_ships_when_parent_differs_and_not_dropped(self, tmp_path: Path):
        # Companion to the regression above: same parent != canonical row,
        # no drop entry in the curation file → variant ships normally.
        entries = [WordEntry(word="korta", english="Cut")]
        csv_path = tmp_path / "v.csv"
        _write_csv(
            csv_path,
            [
                "kórta,kortá,Cut,verb,common,false,2,0.00,true,true,,"
                "orthographic_variant,1.00,accent-only difference,korta,kórta|kortá,"
                "true,"
            ],
        )
        curated = tmp_path / "ortho-curated.csv"
        _write_curation(curated, ["kórta,kortá,Cut,,keep,test-only kept pair"])
        result = apply_typed_variants_from_csv(
            entries,
            csv_path,
            min_confidence=0.6,
            buckets=("orthographic_variant",),
            orthographic_curated_csv=curated,
        )
        assert result[0].orthographic_variants == ["kortá"]

    def test_missing_curation_file_is_noop(self, tmp_path: Path):
        entries = [WordEntry(word="atividadi", english="Activity")]
        csv_path = tmp_path / "v.csv"
        _write_csv(
            csv_path,
            [
                "atividadi,atividad,Activity,noun,common,false,1,0.11,false,true,"
                "final:drop-i,dialect_variant,0.95,rule:final:drop-i dist=1,"
                "atividadi,atividad,false,sanpajudu"
            ],
        )
        missing = tmp_path / "does-not-exist.csv"
        result = apply_typed_variants_from_csv(entries, csv_path, dialect_curated_csv=missing)
        assert result[0].dialect_variants.sanpajudu == ["atividad"]


class TestV2SchemaShape:
    """ADR-0011 Phase 2 hard cutover: schema_version=2, version=2.0.0,
    legacy variants[] excluded from JSON output."""

    def test_word_entry_variants_excluded_from_json(self):
        e = WordEntry(word="kaza", english="House", variants=["kasa"])
        # In-memory attribute is preserved (used by extraction + leakage probe)
        assert e.variants == ["kasa"]
        # JSON dump strips the legacy field
        dumped = e.model_dump()
        assert "variants" not in dumped

    def test_wordlist_default_version_and_schema_version(self):
        from src.extract_dictionary import WordList

        wl = WordList(generated_at="2026-05-02T00:00:00+00:00")
        assert wl.version == "2.0.0"
        assert wl.schema_version == 2

    def test_wordlist_requires_explicit_generated_at(self):
        """spec 064 T-03: no implicit datetime.now() default.

        An auto-populated wall-clock timestamp makes every build differ, which defeats the
        reproducibility gate (FR-007). Callers must state where the value came from.
        """
        from src.extract_dictionary import WordList

        with pytest.raises(ValidationError):
            WordList()

    def test_word_list_json_includes_schema_version(self):
        from src.extract_dictionary import WordList

        wl = WordList(
            entries=[WordEntry(word="kaza", english="House")],
            generated_at="2026-05-02T00:00:00+00:00",
        )
        dumped = wl.model_dump()
        assert dumped["version"] == "2.0.0"
        assert dumped["schema_version"] == 2
        # Also verifies typed fields are present in entry dump
        assert "dialect_variants" in dumped["entries"][0]
        assert dumped["entries"][0]["dialect_variants"] == {"badiu": [], "sanpajudu": []}
        assert "variants" not in dumped["entries"][0]


# --- compute_stats ---


class TestComputeStats:
    def test_counts(self):
        entries = [
            WordEntry(word="bandona", english="Abandon", pos="verb"),
            WordEntry(word="kaza", english="House", pos="noun"),
            WordEntry(word="bonitu", english="Beautiful", pos="adj"),
            WordEntry(word="seta", english="Accept", pos=None),
        ]
        stats = compute_stats(entries)
        assert stats["total_entries"] == 4
        assert stats["by_pos"]["verb"] == 1
        assert stats["by_pos"]["noun"] == 1
        assert stats["by_pos"]["adj"] == 1
        assert stats["by_pos"]["unknown"] == 1
        assert stats["unique_words"] == 4

    def test_legacy_with_variants_stat_removed_in_v2(self):
        """Per ADR-0011 v2 hard cutover, the legacy `with_variants` stat is removed."""
        entries = [
            WordEntry(word="seta", english="Accept"),
            WordEntry(word="bandona", english="Abandon"),
        ]
        stats = compute_stats(entries)
        assert "with_variants" not in stats
        assert "with_dialect_variants" in stats
        assert "with_orthographic_variants" in stats
        assert "with_synonyms" in stats

    def test_empty(self):
        stats = compute_stats([])
        assert stats["total_entries"] == 0
        assert stats["unique_words"] == 0


# --- compute_confidence ---


class TestComputeConfidence:
    def test_full_confidence(self):
        # has_pos=True (+0.15), word_len>=3 (+0.05), valid english (+0.1) = 0.7+0.3=1.0
        assert compute_confidence(has_pos=True, word_len=5, english="Abandon") == 1.0

    def test_no_pos(self):
        score = compute_confidence(has_pos=False, word_len=5, english="Abandon")
        assert score == pytest.approx(0.85)

    def test_short_word(self):
        score = compute_confidence(has_pos=True, word_len=2, english="Abandon")
        assert score == pytest.approx(0.95)

    def test_header_in_english(self):
        score = compute_confidence(has_pos=True, word_len=5, english="English Badiu test")
        assert score == pytest.approx(0.9)

    def test_minimum_score(self):
        score = compute_confidence(has_pos=False, word_len=1, english="")
        assert score == pytest.approx(0.7)

    def test_capped_at_one(self):
        score = compute_confidence(has_pos=True, word_len=10, english="Valid")
        assert score <= 1.0


# --- join_continuation_lines ---


class TestJoinContinuationLines:
    def test_joins_continuation(self):
        text = "**Add** v. Soma (math);\nFazi konta (math); Djunta"
        result = join_continuation_lines(text)
        assert len(result) == 1
        assert "Soma" in result[0]
        assert "Djunta" in result[0]

    def test_splits_on_bold(self):
        text = "**Abandon** v. Bandona\n**Accept** v. Seta"
        result = join_continuation_lines(text)
        assert len(result) == 2
        assert "Bandona" in result[0]
        assert "Seta" in result[1]

    def test_skips_empty_lines(self):
        text = "**Abandon** v. Bandona\n\n\n**Accept** v. Seta"
        result = join_continuation_lines(text)
        assert len(result) == 2

    def test_splits_on_uppercase_with_pos(self):
        text = "Abandon v. Bandona\nAccept v. Seta"
        result = join_continuation_lines(text)
        assert len(result) == 2

    def test_single_entry(self):
        text = "**Abandon** v. Bandona"
        result = join_continuation_lines(text)
        assert len(result) == 1
        assert result[0] == "**Abandon** v. Bandona"

    def test_empty_input(self):
        assert join_continuation_lines("") == []
        assert join_continuation_lines("\n\n") == []

    def test_header_not_joined_as_continuation(self):
        text = "**Antique** adj. Antigu\nEnglish Badiu\n**Balloon** n. Balon"
        result = join_continuation_lines(text)
        assert len(result) == 2
        assert "English Badiu" not in result[0]
        assert "English Badiu" not in result[1]
        assert "Antigu" in result[0]
        assert "Balon" in result[1]

    def test_splits_pos_with_space_before_period(self):
        text = "Acquire v. Ranja\nAcross adj . Través"
        result = join_continuation_lines(text)
        assert len(result) == 2
        assert "Ranja" in result[0]
        assert "Través" in result[1]

    def test_splits_capitalized_pos_abbreviation(self):
        text = "Agreement n. Tratu\nAh! Int. A"
        result = join_continuation_lines(text)
        assert len(result) == 2
        assert "Tratu" in result[0]
        assert "Ah!" in result[1]

    def test_splits_day_compound_headword(self):
        text = "Assistance n. Susti\nAssumption Day d. Dia di Nosa Sinhora"
        result = join_continuation_lines(text)
        assert len(result) == 2
        assert "Susti" in result[0]
        assert "Assumption Day" in result[1]


# --- verify_entries ---


class TestVerifyEntries:
    """Test quality verification and confidence adjustments."""

    def test_semicolon_penalty(self):
        entry = WordEntry(word="balenti", english="Konfundi; Trapádja", confidence=1.0)
        result = verify_entries([entry])
        assert len(result) == 1
        # -0.3 semicolon, -0.3 accented = 0.4
        assert result[0].confidence == pytest.approx(0.4)

    def test_accented_chars_penalty(self):
        entry = WordEntry(word="andexu", english="Unha di pé Together", confidence=1.0)
        result = verify_entries([entry])
        assert len(result) == 1
        assert result[0].confidence == pytest.approx(0.7)

    def test_header_leak_penalty(self):
        entry = WordEntry(word="akesi", english="Badiu Voyage", confidence=1.0)
        result = verify_entries([entry])
        assert len(result) == 1
        assert result[0].confidence == pytest.approx(0.6)

    def test_high_freq_duplicate_penalty(self):
        entries = [WordEntry(word=f"word{i}", english="Gecko", confidence=1.0) for i in range(12)]
        result = verify_entries(entries)
        assert len(result) == 12
        for e in result:
            assert e.confidence == pytest.approx(0.8)

    def test_multi_word_penalty(self):
        entry = WordEntry(word="kaxa automatiku", english="ATM", confidence=1.0)
        result = verify_entries([entry])
        assert len(result) == 1
        assert result[0].confidence == pytest.approx(0.95)

    def test_penalties_stack(self):
        entry = WordEntry(
            word="test word",
            english="Badiu; Something with á",
            confidence=1.0,
        )
        result = verify_entries([entry])
        assert len(result) == 1
        # -0.3 semicolon -0.3 accented -0.4 header -0.05 multi = floor 0.1
        assert result[0].confidence == pytest.approx(0.1)

    def test_confidence_floors_at_point_one(self):
        entry = WordEntry(
            word="multi word",
            english="Badiu Sanpajudu; text with áéíóú",
            confidence=0.5,
        )
        result = verify_entries([entry])
        assert len(result) == 1
        assert result[0].confidence == pytest.approx(0.1)

    def test_clean_entry_keeps_confidence(self):
        entry = WordEntry(word="bandona", english="Abandon", pos="verb", confidence=1.0)
        result = verify_entries([entry])
        assert len(result) == 1
        assert result[0].confidence == pytest.approx(1.0)

    def test_all_entries_kept(self):
        entries = [
            WordEntry(word="good", english="Good", confidence=1.0),
            WordEntry(word="bad", english="Badiu; bad á", confidence=1.0),
            WordEntry(word="ugly", english="Sanpajudu ugly", confidence=1.0),
        ]
        result = verify_entries(entries)
        assert len(result) == len(entries)
        assert {e.word for e in result} == {"good", "bad", "ugly"}

    def test_threshold_boundary(self):
        # 9 duplicates — no penalty
        entries_9 = [WordEntry(word=f"w{i}", english="Rare", confidence=1.0) for i in range(9)]
        for e in verify_entries(entries_9):
            assert e.confidence == pytest.approx(1.0)

        # 10 duplicates — penalty
        entries_10 = [WordEntry(word=f"w{i}", english="Common", confidence=1.0) for i in range(10)]
        for e in verify_entries(entries_10):
            assert e.confidence == pytest.approx(0.8)

    def test_header_detection_case_sensitive(self):
        # Capitalized "Badiu" triggers
        entry_cap = WordEntry(word="test", english="Badiu voyage", confidence=1.0)
        assert verify_entries([entry_cap])[0].confidence == pytest.approx(0.6)

        # Lowercase "badiu" does not trigger
        entry_lower = WordEntry(word="test", english="badiu voyage", confidence=1.0)
        assert verify_entries([entry_lower])[0].confidence == pytest.approx(1.0)


# --- Pipeline Integration ---


class TestPipelineIntegration:
    """End-to-end test exercising join → parse → clean → deduplicate → stats."""

    def test_full_pipeline_produces_valid_output(self):
        markdown = """**Abandon** v. Bandona
**Accept** [Seitá] v. Seta; Dimiti
**House** n. Kasa
English Badiu
**Add** [Juntá] v. Soma (math);
Fazi konta (math); Djunta (put together)
"""
        joined = join_continuation_lines(markdown)
        entries: list[WordEntry] = []
        for line in joined:
            entries.extend(parse_entry_line(line))
        entries = clean_entries(entries)
        entries = deduplicate_entries(entries)

        words = {e.word for e in entries}
        assert "bandona" in words
        assert "seta" in words
        assert "kasa" in words
        assert "soma" in words
        assert "djunta" in words  # from continuation line
        assert all(e.confidence > 0 for e in entries)
        assert all(e.pos is not None for e in entries)

    def test_pipeline_with_supplemental_merge(self):
        """Verify supplemental words survive the full pipeline."""
        markdown = "**Abandon** v. Bandona\n"
        joined = join_continuation_lines(markdown)
        entries: list[WordEntry] = []
        for line in joined:
            entries.extend(parse_entry_line(line))
        entries = clean_entries(entries)
        entries = merge_source(
            entries, load_curator_source(SUPPLEMENTAL_SOURCE.path), MergePolicy.FILL_GAPS
        )
        entries = deduplicate_entries(entries)

        words = {e.word for e in entries}
        assert "abandona" in words
        assert "kaza" in words
        assert "familha" in words
        assert "bandona" in words  # from extraction

    def test_pipeline_stats_are_consistent(self):
        markdown = "**Run** v. Kore\n**Walk** v. Anda\n**House** n. Kasa\n"
        joined = join_continuation_lines(markdown)
        entries: list[WordEntry] = []
        for line in joined:
            entries.extend(parse_entry_line(line))
        entries = clean_entries(entries)
        entries = deduplicate_entries(entries)
        stats = compute_stats(entries)

        assert stats["total_entries"] == len(entries)
        assert stats["unique_words"] == len({e.word for e in entries})
        assert stats["total_entries"] > 0


# --- Golden File Regression ---

WORDLIST_PATH = (
    Path(__file__).parent.parent.parent / "text-core" / "src" / "alupec" / "alupec-wordlist.json"
)

GOLDEN_STATS = {
    "min_entries": 3100,
    "max_entries": 3500,
    "required_words": [
        "fidju",
        "pai",
        "abandona",
        "kaza",
        "familha",
        "djanta",
        "dja",
        "txiga",
    ],
    "required_pos": [
        "noun",
        "verb",
        "adj",
        "adv",
        "prep",
        "conj",
        "intj",
        "art",
        "pron",
    ],
}


class TestGoldenFile:
    """Regression tests against the generated wordlist JSON."""

    def _load_wordlist(self) -> dict:
        if not WORDLIST_PATH.exists():
            pytest.skip("Wordlist not generated yet")
        return json.loads(WORDLIST_PATH.read_text())

    def test_wordlist_stats_within_bounds(self):
        data = self._load_wordlist()
        total = data["stats"]["total_entries"]
        assert GOLDEN_STATS["min_entries"] <= total <= GOLDEN_STATS["max_entries"], (
            f"Entry count {total} outside expected range "
            f"[{GOLDEN_STATS['min_entries']}, {GOLDEN_STATS['max_entries']}]"
        )

    def test_required_words_present(self):
        data = self._load_wordlist()
        words = {e["word"] for e in data["entries"]}
        for w in GOLDEN_STATS["required_words"]:
            assert w in words, f"Required word '{w}' missing from wordlist"

    def test_all_pos_categories_present(self):
        data = self._load_wordlist()
        for pos in GOLDEN_STATS["required_pos"]:
            assert pos in data["stats"]["by_pos"], f"POS category '{pos}' missing"

    def test_no_pos_prefix_in_words(self):
        data = self._load_wordlist()
        for entry in data["entries"]:
            word = entry["word"]
            assert not word.startswith("n. "), f"POS prefix in word: {word}"
            assert not word.startswith("v. "), f"POS prefix in word: {word}"
            assert not word.startswith("adj. "), f"POS prefix in word: {word}"

    def test_no_english_badiu_in_english(self):
        data = self._load_wordlist()
        for entry in data["entries"]:
            assert "English Badiu" not in entry["english"], (
                f"Header leak in english field for word: {entry['word']}"
            )

    def test_confidence_distribution_reasonable(self):
        """After verification, confidence should not be 98%+ at 1.0."""
        data = self._load_wordlist()
        entries = data["entries"]
        total = len(entries)
        at_max = sum(1 for e in entries if e["confidence"] == 1.0)
        pct = at_max / total * 100

        assert pct < 95.0, (
            f"Too many entries at confidence=1.0 ({pct:.1f}%). "
            "Quality verification may not be running."
        )

        levels = {round(e["confidence"], 1) for e in entries}
        assert len(levels) >= 3, f"Expected >=3 confidence levels, got {len(levels)}: {levels}"

        # 0.0 is the sentinel for [GLOSS LEAKAGE]-prefixed entries
        # (extract_dictionary.py:blank_leaked_glosses). Legitimate entries
        # must stay above the 0.1 OCR floor enforced by clean/verify_entries.
        non_leakage = [
            e for e in entries if not (e.get("english") or "").startswith("[GLOSS LEAKAGE] ")
        ]
        min_non_leakage = min(e["confidence"] for e in non_leakage)
        assert min_non_leakage >= 0.1, f"Non-leakage confidence below floor: {min_non_leakage}"

        unflagged_zero = [
            e
            for e in entries
            if e["confidence"] == 0.0
            and not (e.get("english") or "").startswith("[GLOSS LEAKAGE] ")
        ]
        assert unflagged_zero == [], (
            f"Found {len(unflagged_zero)} entries at confidence=0.0 without [GLOSS LEAKAGE] marker"
        )


# --- apply_wordlist_additions (ADR-0011 close-out, 2026-05-02) ---


class TestApplyWordlistAdditions:
    """Hand-curated additions JSON merge — see apply_wordlist_additions docstring."""

    def test_file_absent_is_a_noop(self, tmp_path: Path):
        entries = [WordEntry(word="kasa", english="House", pos="noun")]
        path = tmp_path / "does-not-exist.json"
        result = apply_wordlist_additions(entries, path)
        assert len(result) == 1
        assert result[0].word == "kasa"
        assert result[0].orthographic_variants == []

    def test_empty_file_is_a_noop(self, tmp_path: Path):
        entries = [WordEntry(word="kasa", english="House", pos="noun")]
        path = tmp_path / "empty.json"
        path.write_text("[]", encoding="utf-8")
        result = apply_wordlist_additions(entries, path)
        assert len(result) == 1
        assert result[0].orthographic_variants == []

    def test_new_word_is_appended(self, tmp_path: Path):
        entries = [WordEntry(word="kasa", english="House", pos="noun")]
        additions = [
            {
                "word": "trabadja",
                "english": "Work",
                "pos": "verb",
                "dialect": "common",
                "alupec_verified": True,
                "confidence": 1.0,
                "orthographic_variants": ["trabaja"],
                "_source_note": "j↔dj alternation",
            }
        ]
        path = tmp_path / "additions.json"
        path.write_text(json.dumps(additions), encoding="utf-8")
        result = apply_wordlist_additions(entries, path)
        assert len(result) == 2
        new = next(e for e in result if e.word == "trabadja")
        assert new.orthographic_variants == ["trabaja"]
        assert new.pos == "verb"
        # _source_note must not survive Pydantic
        assert not hasattr(new, "_source_note")

    def test_existing_word_extended_via_set_union(self, tmp_path: Path):
        entries = [
            WordEntry(
                word="kasa",
                english="House",
                pos="noun",
                orthographic_variants=["kazá"],
            )
        ]
        additions = [
            {
                "word": "kasa",
                "english": "House",
                "pos": "noun",
                "orthographic_variants": ["kaza", "kazá"],  # `kazá` is duplicate
                "_source_note": "s/z alternation",
            }
        ]
        path = tmp_path / "additions.json"
        path.write_text(json.dumps(additions), encoding="utf-8")
        result = apply_wordlist_additions(entries, path)
        assert len(result) == 1
        # Existing `kazá` preserved, new `kaza` appended, no dupes
        assert result[0].orthographic_variants == ["kazá", "kaza"]

    def test_idempotent_under_repeated_application(self, tmp_path: Path):
        entries = [
            WordEntry(word="kasa", english="House", pos="noun"),
            WordEntry(word="manda", english="Send", pos="verb"),
        ]
        additions = [
            {
                "word": "kasa",
                "english": "House",
                "pos": "noun",
                "orthographic_variants": ["kaza"],
                "synonyms": ["lar"],
                "dialect_variants": {"badiu": ["kaza-dial"], "sanpajudu": []},
            },
            {
                "word": "trabadja",
                "english": "Work",
                "pos": "verb",
                "orthographic_variants": ["trabaja"],
            },
        ]
        path = tmp_path / "additions.json"
        path.write_text(json.dumps(additions), encoding="utf-8")
        first = apply_wordlist_additions(entries, path)
        first_dump = [e.model_dump() for e in first]
        second = apply_wordlist_additions(first, path)
        second_dump = [e.model_dump() for e in second]
        assert first_dump == second_dump
        # Confirm extension actually happened on first pass
        kasa = next(e for e in second if e.word == "kasa")
        assert kasa.orthographic_variants == ["kaza"]
        assert kasa.synonyms == ["lar"]
        assert kasa.dialect_variants.badiu == ["kaza-dial"]
        # And the new word landed
        assert any(e.word == "trabadja" for e in second)

    def test_invalid_json_root_raises(self, tmp_path: Path):
        path = tmp_path / "bad.json"
        path.write_text('{"word": "trabadja"}', encoding="utf-8")  # object, not array
        with pytest.raises(ValueError, match="JSON array"):
            apply_wordlist_additions([], path)

    def test_addition_missing_word_raises(self, tmp_path: Path):
        path = tmp_path / "bad.json"
        path.write_text('[{"english": "Work"}]', encoding="utf-8")
        with pytest.raises(ValueError, match=r"word='<no `word`>'"):
            apply_wordlist_additions([], path)

    def test_underscore_metadata_field_is_dropped_at_output(self, tmp_path: Path):
        """`_source_note` must not appear in the JSON output of an entry."""
        additions = [
            {
                "word": "trabadja",
                "english": "Work",
                "pos": "verb",
                "_source_note": "secret curator metadata",
                "_internal_id": "abc",
            }
        ]
        path = tmp_path / "additions.json"
        path.write_text(json.dumps(additions), encoding="utf-8")
        result = apply_wordlist_additions([], path)
        dumped = result[0].model_dump()
        assert "_source_note" not in dumped
        assert "_internal_id" not in dumped

    def test_existing_entry_string_orthographic_variants_raises(self, tmp_path: Path):
        """A bare string in orthographic_variants must raise, not char-iterate."""
        entries = [WordEntry(word="kasa", english="House", pos="noun")]
        additions = [{"word": "kasa", "orthographic_variants": "kaza"}]
        path = tmp_path / "bad.json"
        path.write_text(json.dumps(additions), encoding="utf-8")
        with pytest.raises(ValueError, match="orthographic_variants"):
            apply_wordlist_additions(entries, path)
        # And the entry must be untouched (no character-level pollution).
        assert entries[0].orthographic_variants == []

    def test_existing_entry_string_synonyms_raises(self, tmp_path: Path):
        entries = [WordEntry(word="kasa", english="House", pos="noun")]
        additions = [{"word": "kasa", "synonyms": "lar"}]
        path = tmp_path / "bad.json"
        path.write_text(json.dumps(additions), encoding="utf-8")
        with pytest.raises(ValueError, match="synonyms"):
            apply_wordlist_additions(entries, path)

    def test_existing_entry_string_dialect_badiu_raises(self, tmp_path: Path):
        entries = [WordEntry(word="kasa", english="House", pos="noun")]
        additions = [{"word": "kasa", "dialect_variants": {"badiu": "kaza-dial"}}]
        path = tmp_path / "bad.json"
        path.write_text(json.dumps(additions), encoding="utf-8")
        with pytest.raises(ValueError, match="dialect_variants.badiu"):
            apply_wordlist_additions(entries, path)

    def test_existing_entry_string_dialect_sanpajudu_raises(self, tmp_path: Path):
        entries = [WordEntry(word="kasa", english="House", pos="noun")]
        additions = [{"word": "kasa", "dialect_variants": {"sanpajudu": "kaza-sp"}}]
        path = tmp_path / "bad.json"
        path.write_text(json.dumps(additions), encoding="utf-8")
        with pytest.raises(ValueError, match="dialect_variants.sanpajudu"):
            apply_wordlist_additions(entries, path)


# --- Frozen extraction artifact (spec 064 FR-001 / T-02) ---


class TestExtractionArtifact:
    """Round-trip guarantees for the committed stage-1 artifact.

    The artifact is *pipeline state*, not published output, so it must carry fields the
    published wordlist deliberately drops. See `_entry_to_artifact_dict`.
    """

    @staticmethod
    def _pdf(tmp_path: Path) -> Path:
        pdf = tmp_path / "english-kriolu-dictionary.pdf"
        pdf.write_bytes(b"%PDF-1.4 fake fixture bytes")
        return pdf

    def _write(self, tmp_path: Path, entries: list[WordEntry]) -> Path:
        path = tmp_path / "extraction-stage1.json"
        write_artifact(
            entries,
            path,
            source_pdf=self._pdf(tmp_path),
            extracted_at="2026-05-02T00:00:00+00:00",
        )
        return path

    def test_artifact_roundtrip_preserves_entries(self, tmp_path: Path):
        entries = [
            WordEntry(word="kaza", english="House", pos="noun", confidence=0.9),
            WordEntry(word="bai", english="Go", pos="verb", alupec_verified=True),
        ]
        loaded = load_artifact(self._write(tmp_path, entries))

        assert [e.word for e in loaded.entries] == ["kaza", "bai"]
        assert loaded.entries[0].confidence == 0.9
        assert loaded.entries[1].alupec_verified is True

    def test_variants_survive_roundtrip(self, tmp_path: Path):
        """The regression this whole artifact design hinges on.

        `WordEntry.variants` is `exclude=True`, so a naive `model_dump()` silently drops
        it. It is live input to clean_entries / deduplicate_entries / blank_leaked_glosses,
        and losing it would disable [GLOSS LEAKAGE] tagging with no error raised — the
        corpus would just quietly change.
        """
        entries = [WordEntry(word="kaza", english="House", variants=["kasa", "caza"])]
        loaded = load_artifact(self._write(tmp_path, entries))

        assert loaded.entries[0].variants == ["kasa", "caza"]

    def test_variants_still_excluded_from_published_dump(self, tmp_path: Path):
        """Round-tripping must not weaken the ADR-0011 v2 cutover for published output."""
        entries = [WordEntry(word="kaza", english="House", variants=["kasa"])]
        loaded = load_artifact(self._write(tmp_path, entries))

        assert "variants" not in loaded.entries[0].model_dump()

    def test_blank_leaked_glosses_still_fires_after_roundtrip(self, tmp_path: Path):
        """End-to-end proof that the preserved `variants` remain usable downstream."""
        entries = [WordEntry(word=f"w{i}", english="Kitchen", variants=["konki"]) for i in range(4)]
        loaded = load_artifact(self._write(tmp_path, entries))
        tagged = blank_leaked_glosses(loaded.entries, min_parents=3)

        assert all(e.english.startswith("[GLOSS LEAKAGE]") for e in tagged)
        assert all(e.confidence == 0.0 for e in tagged)

    def test_provenance_is_recorded(self, tmp_path: Path):
        loaded = load_artifact(self._write(tmp_path, [WordEntry(word="kaza", english="House")]))
        prov = loaded.provenance

        assert prov.source_pdf == "english-kriolu-dictionary.pdf"
        assert "/" not in prov.source_pdf  # filename only — never a machine-local path
        assert len(prov.source_sha256) == 64
        assert prov.extractor_version == EXTRACTOR_VERSION
        assert prov.extracted_at == "2026-05-02T00:00:00+00:00"

    def test_source_sha256_matches_file_contents(self, tmp_path: Path):
        pdf = self._pdf(tmp_path)
        expected = hashlib.sha256(pdf.read_bytes()).hexdigest()
        loaded = load_artifact(self._write(tmp_path, [WordEntry(word="kaza", english="House")]))

        assert loaded.provenance.source_sha256 == expected

    def test_write_is_deterministic(self, tmp_path: Path):
        """Same inputs, same bytes — the precondition for the FR-007 gate."""
        entries = [WordEntry(word="bai", english="Go"), WordEntry(word="kaza", english="House")]
        first = (tmp_path / "a.json", tmp_path / "b.json")
        for path in first:
            write_artifact(
                entries,
                path,
                source_pdf=self._pdf(tmp_path),
                extracted_at="2026-05-02T00:00:00+00:00",
            )

        assert first[0].read_bytes() == first[1].read_bytes()

    def test_artifact_file_ends_with_newline(self, tmp_path: Path):
        path = self._write(tmp_path, [WordEntry(word="kaza", english="House")])
        assert path.read_text(encoding="utf-8").endswith("\n")

    def test_unknown_schema_version_is_rejected(self, tmp_path: Path):
        path = tmp_path / "future.json"
        path.write_text(
            json.dumps({"artifact_schema_version": 99, "provenance": {}, "entries": []}),
            encoding="utf-8",
        )
        with pytest.raises(ValueError, match="unsupported artifact_schema_version"):
            load_artifact(path)

    def test_missing_schema_version_is_rejected(self, tmp_path: Path):
        path = tmp_path / "legacy.json"
        path.write_text(json.dumps({"provenance": {}, "entries": []}), encoding="utf-8")
        with pytest.raises(ValueError, match="unsupported artifact_schema_version"):
            load_artifact(path)

    def test_non_object_payload_is_rejected(self, tmp_path: Path):
        path = tmp_path / "array.json"
        path.write_text(json.dumps([]), encoding="utf-8")
        with pytest.raises(ValueError, match="must contain a JSON object"):
            load_artifact(path)


# --- build_wordlist determinism (spec 064 T-05) ---


class TestBuildWordlistDeterminism:
    """In-process purity of build_wordlist().

    These fixtures are deliberately shaped to REACH the in-place mutation paths. Smaller
    ones pass whether or not the copies are there, which makes them worthless as guards —
    `blank_leaked_glosses` needs >=3 colliding parents before it rewrites anything, and the
    supplemental constant is only mutated once a curator source extends one of its
    headwords.
    """

    GENERATED_AT = "2026-05-02T00:00:00+00:00"

    def test_caller_entries_are_not_mutated(self):
        """Objects, not just the list.

        `blank_leaked_glosses` rewrites `english` and `confidence` in place. With a shallow
        `list(raw_entries)` copy the caller keeps the mutated objects, which made a second
        build from one `load_artifact()` result tag 0 leakage signatures instead of 755.
        """
        raw = [
            WordEntry(word=w, english="Kitchen", variants=["konki"])
            for w in ("kaba", "keba", "kiba", "koba")
        ]
        before = [e.model_dump() for e in raw]
        before_variants = [list(e.variants) for e in raw]

        result = build_wordlist(raw, generated_at=self.GENERATED_AT)

        # Precondition: the fixture really did trigger the mutating stage.
        assert any(e.english.startswith("[GLOSS LEAKAGE]") for e in result.entries)
        assert [e.model_dump() for e in raw] == before, "caller's entries were mutated"
        assert [list(e.variants) for e in raw] == before_variants, "caller's variants mutated"

    def test_supplemental_source_file_is_not_rewritten_by_a_build(self, tmp_path: Path):
        """The checked-in source is an input. A build must not write back to it.

        Reproduces the real `kaza` path: `kaza` exists only in the supplemental source, so
        when the curator source extends it the extension lands on the supplemental record.
        Before spec 064 that record was a module-level constant and the extension mutated
        it in place; now it is a file, and the equivalent failure is a write-back.
        """
        supplemental = tmp_path / "supplemental.json"
        supplemental.write_text(
            json.dumps([{"word": "kaza", "english": "House", "confidence": 0.9}]),
            encoding="utf-8",
        )
        additions = tmp_path / "additions.json"
        additions.write_text(
            json.dumps([{"word": "kaza", "orthographic_variants": ["kasa"]}]), encoding="utf-8"
        )
        before = supplemental.read_bytes()

        result = build_wordlist(
            [WordEntry(word="unrelated", english="Thing")],
            generated_at=self.GENERATED_AT,
            supplemental_words=supplemental,
            wordlist_additions=additions,
        )

        # Precondition: the fixture really did exercise the extension path.
        kaza = next(e for e in result.entries if e.word == "kaza")
        assert kaza.orthographic_variants == ["kasa"]
        assert supplemental.read_bytes() == before, "build rewrote its own input source"

    def test_two_builds_are_identical(self, tmp_path: Path):
        """Repeated builds over the same inputs must match, sharing input objects."""
        additions = tmp_path / "additions.json"
        additions.write_text(
            json.dumps([{"word": "kaza", "orthographic_variants": ["kasa"]}]), encoding="utf-8"
        )
        raw = [
            WordEntry(word=w, english="Kitchen", variants=["konki"])
            for w in ("kaba", "keba", "kiba", "koba")
        ]

        first = build_wordlist(raw, generated_at=self.GENERATED_AT, wordlist_additions=additions)
        second = build_wordlist(raw, generated_at=self.GENERATED_AT, wordlist_additions=additions)

        assert first.model_dump() == second.model_dump()

    def test_generated_at_is_passed_through_not_regenerated(self):
        wl = build_wordlist(
            [WordEntry(word="kaza", english="House")], generated_at=self.GENERATED_AT
        )
        assert wl.generated_at == self.GENERATED_AT


# --- Ordered sources and merge policy (spec 064 T-01 / T-06) ---


class TestSourcesDeclaration:
    """FR-008: precedence is declared, and the declaration must define a total order."""

    def test_declared_sources_are_valid(self):
        from src.extract_dictionary import _validate_sources

        _validate_sources(SOURCES)  # must not raise

    def test_supplemental_ranks_below_extraction_and_additions_above(self):
        ranks = {s.name: s.rank for s in SOURCES}
        assert ranks["supplemental-words"] < ranks["extraction"] < ranks["wordlist-additions"]

    def test_policies_match_their_rank(self):
        by_name = {s.name: s for s in SOURCES}
        assert by_name["supplemental-words"].policy is MergePolicy.FILL_GAPS
        assert by_name["extraction"].policy is MergePolicy.BASE
        assert by_name["wordlist-additions"].policy is MergePolicy.CURATOR_OVERRIDE

    def test_every_source_declares_a_rationale(self):
        assert all(s.rationale.strip() for s in SOURCES)

    def test_all_declared_source_files_exist(self):
        missing = [s.name for s in SOURCES if not s.path.exists()]
        assert not missing, f"declared sources missing from disk: {missing}"

    def test_get_source_rejects_an_unknown_name(self):
        with pytest.raises(KeyError, match="No source named"):
            get_source("does-not-exist")

    @pytest.mark.parametrize(
        ("mutation", "match"),
        [
            ("duplicate_rank", "ranks must be unique"),
            ("unsorted", "ascending rank order"),
            ("two_bases", "Exactly one BASE"),
            ("duplicate_name", "names must be unique"),
        ],
    )
    def test_invalid_source_tables_are_rejected(self, mutation: str, match: str):
        """The guard must actually fire — an unvalidated table is the failure it prevents."""
        from src.extract_dictionary import _validate_sources

        def make(name: str, rank: int, policy: MergePolicy) -> Source:
            return Source(name=name, rank=rank, path=Path("x.json"), policy=policy, rationale="w")

        tables = {
            "duplicate_rank": [
                make("a", 0, MergePolicy.BASE),
                make("b", 0, MergePolicy.FILL_GAPS),
            ],
            "unsorted": [
                make("a", 1, MergePolicy.BASE),
                make("b", -1, MergePolicy.FILL_GAPS),
            ],
            "two_bases": [
                make("a", 0, MergePolicy.BASE),
                make("b", 1, MergePolicy.BASE),
            ],
            "duplicate_name": [
                make("a", 0, MergePolicy.BASE),
                make("a", 1, MergePolicy.FILL_GAPS),
            ],
        }
        with pytest.raises(ValueError, match=match):
            _validate_sources(tables[mutation])


class TestLoadCuratorSource:
    def test_strips_curator_only_underscore_keys(self, tmp_path: Path):
        path = tmp_path / "s.json"
        path.write_text(
            json.dumps([{"word": "kaza", "english": "House", "_source_note": "why"}]),
            encoding="utf-8",
        )
        (record,) = load_curator_source(path)
        assert record.word == "kaza"
        assert not hasattr(record, "_source_note")

    def test_preserves_model_fields_set_for_curator_override(self, tmp_path: Path):
        """The `exclude_unset` machinery T-07 depends on only works if load keeps this."""
        path = tmp_path / "s.json"
        path.write_text(json.dumps([{"word": "kaza", "alupec_verified": True}]), encoding="utf-8")
        (record,) = load_curator_source(path)
        assert record.model_fields_set == {"word", "alupec_verified"}
        assert "confidence" not in record.model_fields_set

    def test_rejects_a_bare_string_where_a_list_belongs(self, tmp_path: Path):
        """Pydantic must catch the footgun that would yield character-level variants."""
        path = tmp_path / "s.json"
        path.write_text(
            json.dumps([{"word": "kaza", "orthographic_variants": "kasa"}]), encoding="utf-8"
        )
        with pytest.raises(ValueError, match="orthographic_variants"):
            load_curator_source(path)

    def test_rejects_a_non_array_document(self, tmp_path: Path):
        path = tmp_path / "s.json"
        path.write_text(json.dumps({"word": "kaza"}), encoding="utf-8")
        with pytest.raises(ValueError, match="must contain a JSON array"):
            load_curator_source(path)

    def test_rejects_a_non_object_element(self, tmp_path: Path):
        path = tmp_path / "s.json"
        path.write_text(json.dumps(["kaza"]), encoding="utf-8")
        with pytest.raises(ValueError, match=r"\[0\] must be a JSON object"):
            load_curator_source(path)


class TestMergeSourceFillGaps:
    """FILL_GAPS must reproduce `extend` + `dedup-keep-first` exactly (T-06)."""

    def test_new_headword_is_appended(self):
        entries = [WordEntry(word="bai", english="Go")]
        merge_source(entries, [CuratorRecord(word="kaza", english="House")], MergePolicy.FILL_GAPS)
        assert [e.word for e in entries] == ["bai", "kaza"]

    def test_appended_record_keeps_only_the_fields_it_declared(self):
        entries: list[WordEntry] = []
        merge_source(
            entries,
            [CuratorRecord(word="kaza", english="House", confidence=0.9)],
            MergePolicy.FILL_GAPS,
        )
        # Undeclared fields fall back to WordEntry's schema defaults, not to None.
        assert (entries[0].dialect, entries[0].alupec_verified) == ("badiu", False)
        assert entries[0].confidence == 0.9

    def test_new_headword_without_english_is_rejected(self):
        """Omitting a field only means "leave it alone"; there is nothing to leave alone here."""
        with pytest.raises(ValueError, match="introduces a new headword but omits"):
            merge_source([], [CuratorRecord(word="kaza")], MergePolicy.FILL_GAPS)

    def test_colliding_headword_does_not_override_any_field(self):
        existing = WordEntry(word="lobu", english="Gecko", pos="noun", confidence=1.0)
        merge_source(
            [existing],
            [CuratorRecord(word="lobu", english="Godchild", pos="verb", confidence=0.9)],
            MergePolicy.FILL_GAPS,
        )
        assert (existing.english, existing.pos, existing.confidence) == ("Gecko", "noun", 1.0)

    def test_colliding_headword_still_unions_variants(self):
        """The `deduplicate_entries` side effect that is easy to drop by accident."""
        existing = WordEntry(word="kaza", english="House", variants=["kasa"])
        merge_source(
            [existing],
            [CuratorRecord(word="kaza", english="House", variants=["kasa", "casa"])],
            MergePolicy.FILL_GAPS,
        )
        assert existing.variants == ["kasa", "casa"]

    def test_collision_targets_the_first_occurrence(self):
        """`deduplicate_entries` keeps the FIRST record; FILL_GAPS must agree with it."""
        first = WordEntry(word="ku", english="Butt")
        second = WordEntry(word="ku", english="And / with")
        merge_source(
            [first, second], [CuratorRecord(word="ku", variants=["kù"])], MergePolicy.FILL_GAPS
        )
        assert first.variants == ["kù"]
        assert second.variants == []

    def test_does_not_alias_the_source_records(self):
        """A caller may load a source once and build twice; mutations must not carry over."""
        records = [CuratorRecord(word="kaza", english="House", orthographic_variants=[])]
        entries = merge_source([], records, MergePolicy.FILL_GAPS)
        entries[0].orthographic_variants.append("kasa")
        assert records[0].orthographic_variants == []

    def test_is_idempotent(self):
        entries = [WordEntry(word="bai", english="Go")]
        incoming = [CuratorRecord(word="kaza", english="House", variants=["kasa"])]
        merge_source(entries, incoming, MergePolicy.FILL_GAPS)
        once = [e.model_dump() for e in entries]
        merge_source(entries, incoming, MergePolicy.FILL_GAPS)
        assert [e.model_dump() for e in entries] == once

    def test_base_cannot_be_merged(self):
        with pytest.raises(ValueError, match="loaded, not merged"):
            merge_source([], [], MergePolicy.BASE)


class TestMergeSourceCuratorOverride:
    """Explicitly-set fields win; omitted fields are left alone (T-07, FR-002)."""

    def _merge(self, entries: list[WordEntry], *records: CuratorRecord) -> list[WordEntry]:
        return merge_source(entries, list(records), MergePolicy.CURATOR_OVERRIDE)

    def test_kaza_regression_alupec_verified_lands_on_an_existing_entry(self):
        """#174, in one assertion. This is the whole reason the policy exists."""
        existing = WordEntry(word="kaza", english="House", pos="noun", confidence=0.9)
        self._merge([existing], CuratorRecord(word="kaza", alupec_verified=True))
        assert existing.alupec_verified is True

    def test_omitted_field_does_not_clobber_with_a_schema_default(self):
        """The naive-override regression: an addition silently downgrading 0.9 to 0.8."""
        existing = WordEntry(word="kaza", english="House", confidence=0.9, dialect="common")
        self._merge([existing], CuratorRecord(word="kaza", alupec_verified=True))
        assert existing.confidence == 0.9
        assert existing.dialect == "common"
        assert existing.alupec_verified is True

    def test_explicitly_setting_a_field_to_its_default_still_applies(self):
        """Why `model_fields_set` and not a default-value comparison.

        `confidence=0.8` IS the schema default, so a "does it differ from the default?"
        check would treat this as "not mentioned" and refuse to apply it. The curator
        wrote it, so it must land — even though the value is unremarkable.
        """
        existing = WordEntry(word="kaza", english="House", confidence=0.9)
        self._merge([existing], CuratorRecord(word="kaza", confidence=0.8))
        assert existing.confidence == 0.8

    def test_every_declared_scalar_overrides(self):
        existing = WordEntry(word="kaza", english="Hut", pos="verb", dialect="badiu")
        self._merge(
            [existing],
            CuratorRecord(
                word="kaza",
                english="House",
                pos="noun",
                dialect="common",
                alupec_verified=True,
                confidence=1.0,
                sense="dwelling",
                origin="portuguese",
            ),
        )
        assert (existing.english, existing.pos, existing.dialect) == ("House", "noun", "common")
        assert (existing.alupec_verified, existing.confidence) == (True, 1.0)
        assert (existing.sense, existing.origin) == ("dwelling", "portuguese")

    def test_list_fields_union_order_preserving(self):
        existing = WordEntry(
            word="kaza", english="House", orthographic_variants=["kazá"], synonyms=["lar"]
        )
        self._merge(
            [existing],
            CuratorRecord(
                word="kaza",
                orthographic_variants=["kazá", "kasa"],
                synonyms=["moradia", "lar"],
            ),
        )
        assert existing.orthographic_variants == ["kazá", "kasa"]
        assert existing.synonyms == ["lar", "moradia"]

    def test_dialect_variant_buckets_union(self):
        existing = WordEntry(word="kaza", english="House")
        self._merge(
            [existing],
            CuratorRecord(
                word="kaza", dialect_variants=DialectVariants(badiu=["kasa"], sanpajudu=["kaza"])
            ),
        )
        assert existing.dialect_variants.badiu == ["kasa"]
        assert existing.dialect_variants.sanpajudu == ["kaza"]

    def test_legacy_variants_field_is_not_unioned(self):
        """Asymmetric with FILL_GAPS on purpose — see `_merge_curator_override`.

        Every stage that reads `variants` has already run by the time this merge executes,
        and the field is excluded from the published wordlist, so honouring it here would
        be an empty promise.
        """
        existing = WordEntry(word="kaza", english="House", variants=["kasa"])
        self._merge([existing], CuratorRecord(word="kaza", variants=["casa"]))
        assert existing.variants == ["kasa"]

    def test_append_path_is_unchanged(self):
        entries: list[WordEntry] = []
        self._merge(
            entries, CuratorRecord(word="trabadja", english="Work", pos="verb", confidence=1.0)
        )
        assert (entries[0].word, entries[0].english, entries[0].confidence) == (
            "trabadja",
            "Work",
            1.0,
        )

    def test_explicit_null_english_is_rejected(self):
        existing = WordEntry(word="kaza", english="House")
        with pytest.raises(ValueError, match="sets `english` to null"):
            self._merge([existing], CuratorRecord(word="kaza", english=None))
        assert existing.english == "House"

    def test_is_idempotent(self):
        entries = [WordEntry(word="kaza", english="House", confidence=0.9)]
        record = CuratorRecord(
            word="kaza", alupec_verified=True, orthographic_variants=["kasa"], synonyms=["lar"]
        )
        self._merge(entries, record)
        once = [e.model_dump() for e in entries]
        self._merge(entries, record)
        assert [e.model_dump() for e in entries] == once

    def test_new_sense_appends_instead_of_merging(self):
        """The homograph escape hatch (T-10, FR-003).

        Without it there is no way to add a second sense: the append path fires only when
        the headword is absent, so a `ku` conjunction record would overwrite the noun.
        """
        noun = WordEntry(word="ku", english="Butt", pos="noun", confidence=0.75)
        entries = [noun]
        self._merge(
            entries,
            CuratorRecord(
                word="ku", english="and / with", pos="conj", alupec_verified=True, new_sense=True
            ),
        )

        assert len(entries) == 2
        assert (noun.english, noun.pos, noun.confidence) == ("Butt", "noun", 0.75)
        assert (entries[1].english, entries[1].pos) == ("and / with", "conj")
        assert entries[1].alupec_verified is True

    def test_without_new_sense_the_same_record_would_destroy_the_noun(self):
        """States the failure `_new_sense` exists to prevent, so the reason stays visible."""
        noun = WordEntry(word="ku", english="Butt", pos="noun", confidence=0.75)
        entries = [noun]
        self._merge(entries, CuratorRecord(word="ku", english="and / with", pos="conj"))

        assert len(entries) == 1
        assert noun.english == "and / with"  # the noun sense is gone

    def test_new_sense_still_requires_a_gloss(self):
        with pytest.raises(ValueError, match="introduces a new headword but omits"):
            self._merge(
                [WordEntry(word="ku", english="Butt")],
                CuratorRecord(word="ku", pos="conj", new_sense=True),
            )

    def test_new_sense_is_merge_control_and_never_reaches_output(self):
        entries: list[WordEntry] = []
        self._merge(entries, CuratorRecord(word="ku", english="and / with", new_sense=True))
        assert "new_sense" not in entries[0].model_dump()

    def test_new_sense_is_read_from_the_underscore_curator_key(self, tmp_path: Path):
        path = tmp_path / "s.json"
        path.write_text(
            json.dumps(
                [
                    {"word": "ku", "english": "and / with", "_new_sense": True},
                    {"word": "y", "english": "and"},
                ]
            ),
            encoding="utf-8",
        )
        records = load_curator_source(path)
        assert records[0].new_sense is True
        assert records[1].new_sense is False

    def test_homograph_targets_the_last_record(self):
        """Documents today's lossy behaviour so a future change to it is deliberate.

        `by_word` keeps the LAST record per headword, so a curator entry for `ku` lands on
        whichever sense happened to be built last. Sense-aware keying needs the concept
        layer (ADR-0032 Spec 2) and is explicitly out of scope for this spec.
        """
        noun = WordEntry(word="ku", english="Butt", pos="noun")
        conj = WordEntry(word="ku", english="And / with", pos="conj")
        self._merge([noun, conj], CuratorRecord(word="ku", alupec_verified=True))
        assert conj.alupec_verified is True
        assert noun.alupec_verified is False


class TestSupplementalSourceMigration:
    """The 36 entries moved out of Python must be the same 36 (T-06)."""

    def test_source_holds_exactly_thirty_six_distinct_headwords(self):
        records = load_curator_source(SUPPLEMENTAL_SOURCE.path)
        assert len(records) == 36
        assert len({r.word for r in records}) == 36

    def test_every_record_carries_source_note_provenance(self):
        raw = json.loads(SUPPLEMENTAL_SOURCE.path.read_text(encoding="utf-8"))
        missing = [r["word"] for r in raw if not r.get("_source_note", "").strip()]
        assert not missing, f"records without provenance: {missing}"

    def test_records_declare_only_what_the_curator_meant(self):
        """Defaults stay unset so CURATOR_OVERRIDE semantics remain meaningful downstream."""
        for record in load_curator_source(SUPPLEMENTAL_SOURCE.path):
            assert record.model_fields_set == {"word", "english", "pos", "confidence"}
            assert record.confidence == 0.9

    def test_collision_set_matches_t01(self):
        """Locks the measured 18/18 split in collision-set.md against silent drift.

        This is the number T-06's `FILL_GAPS` choice rests on: those 18 records are inert
        today, and giving the source override authority would rewrite all 18.
        """
        artifact = load_artifact(get_source("extraction").path)
        entries = verify_entries(clean_entries([e.model_copy(deep=True) for e in artifact.entries]))
        extraction_headwords = {e.word for e in entries}

        records = load_curator_source(SUPPLEMENTAL_SOURCE.path)
        collide = sorted(r.word for r in records if r.word in extraction_headwords)
        append = sorted(r.word for r in records if r.word not in extraction_headwords)

        assert len(collide) == 18, collide
        assert len(append) == 18, append
        # `kaza` being in the APPEND half is the mechanism behind #174: it is present at
        # stage 8, so the curator entry takes the extension path and its scalar is dropped.
        assert "kaza" in append


class TestSourcesDocParity:
    """The documented source order must match `SOURCES`, or the docs are fiction (T-09).

    ADR-0032 is an argument against restating the same claim in several places; a
    hand-maintained copy of the source table is exactly that, so both copies are checked
    against the code rather than trusted.
    """

    REPO_ROOT = Path(__file__).resolve().parents[3]
    DOCS = (
        "docs/skrebe/20-architecture/lexicon-sources.md",
        "packages/data-pipeline/README.md",
    )

    @staticmethod
    def _parse_table(markdown: str, doc: str) -> list[tuple[int, str, str]]:
        """Extract (rank, path, policy) from the marked table, skipping the header rows."""
        try:
            body = markdown.split("<!-- sources-table:start -->")[1].split(
                "<!-- sources-table:end -->"
            )[0]
        except IndexError:  # pragma: no cover - only fires when a doc loses its markers
            raise AssertionError(f"{doc} has no <!-- sources-table --> markers") from None

        rows: list[tuple[int, str, str]] = []
        for line in body.splitlines():
            line = line.strip()
            if not line.startswith("|"):
                continue
            cells = [c.strip() for c in line.strip("|").split("|")]
            if len(cells) < 3 or cells[0] in {"Rank", ""} or set(cells[0]) <= {"-", ":"}:
                continue
            rows.append((int(cells[0]), cells[1].strip("`"), cells[2].strip("`")))
        return rows

    @pytest.mark.parametrize("doc", DOCS)
    def test_sources_doc_parity(self, doc: str):
        documented = self._parse_table((self.REPO_ROOT / doc).read_text(encoding="utf-8"), doc)

        declared = [
            (
                s.rank,
                # Match however the doc writes it: repo-relative for sources outside the
                # package, package-relative for those inside it.
                str(
                    s.path.relative_to(self.REPO_ROOT / "packages" / "data-pipeline")
                    if (self.REPO_ROOT / "packages" / "data-pipeline") in s.path.parents
                    else s.path.relative_to(self.REPO_ROOT)
                ),
                str(s.policy),
            )
            for s in SOURCES
        ]

        assert documented == declared, (
            f"{doc} is out of sync with SOURCES.\n"
            f"  documented: {documented}\n"
            f"  declared:   {declared}"
        )

    def test_every_policy_value_is_documented_somewhere(self):
        """A new MergePolicy must not ship without a curator-facing explanation."""
        doc = (self.REPO_ROOT / self.DOCS[0]).read_text(encoding="utf-8")
        missing = [p.value for p in MergePolicy if p.value not in doc]
        assert not missing, f"MergePolicy values absent from lexicon-sources.md: {missing}"


class TestHandPatchReconciliation:
    """#171's hand-patched entries must now come from a curator source (T-10, FR-003).

    The shipped wordlist carried `i`, `ku` (conj) and `y` in a form no build could
    reproduce — they were written straight into the generated file, which is #173. These
    assert they are reproducible, and that reproducing them did not cost the `ku` noun.
    """

    ADDITIONS = get_source("wordlist-additions").path

    def test_all_three_patched_entries_are_in_the_curator_source(self):
        records = {r.word: r for r in load_curator_source(self.ADDITIONS)}
        assert {"i", "ku", "y"} <= set(records)

    def test_ku_opts_into_new_sense_and_the_others_do_not(self):
        records = {r.word: r for r in load_curator_source(self.ADDITIONS)}
        assert records["ku"].new_sense is True, "without this the `ku` noun is destroyed"
        assert records["y"].new_sense is False
        assert records["i"].new_sense is False

    def test_i_stays_attested_but_not_endorsed(self):
        """FR-003: flipping this asserts a claim the curator explicitly declined to make."""
        records = {r.word: r for r in load_curator_source(self.ADDITIONS)}
        assert records["i"].alupec_verified is False
        assert records["i"].confidence == 1.0
        assert records["y"].alupec_verified is True

    def test_every_record_carries_source_note_provenance(self):
        raw = json.loads(self.ADDITIONS.read_text(encoding="utf-8"))
        missing = [r["word"] for r in raw if not r.get("_source_note", "").strip()]
        assert not missing, f"records without provenance: {missing}"


class TestArtifactVariantsSurviveIntoLeakageTagging:
    """The round-trip claim, asserted against the real corpus rather than a fixture (T-08).

    `TestFrozenArtifact` already proves `variants` survives write/read and that
    `blank_leaked_glosses` fires afterwards — but on a four-entry synthetic fixture, which
    would pass just as happily if the real artifact had lost every variant it carries.
    This is the corpus-level version: it asserts the tagging that ships today.

    These are exact counts on purpose. They change only when the artifact is re-extracted,
    which is a deliberate, reviewable act — and a re-extraction that silently moved gloss
    tagging is precisely what nobody has reviewed yet (Wave 2 confession, T-04).
    """

    def test_artifact_carries_the_variants_the_pipeline_depends_on(self):
        artifact = load_artifact(get_source("extraction").path)
        with_variants = sum(1 for e in artifact.entries if e.variants)

        assert len(artifact.entries) == 3957
        # 35% of the corpus. A `model_dump()` without the explicit re-add drops all of them
        # and `blank_leaked_glosses` then tags nothing, with no error raised.
        assert with_variants == 1401, (
            f"artifact carries variants on {with_variants} entries, expected 1401 — "
            "either the artifact was re-extracted, or the serializer stopped forcing "
            "`variants` past its `exclude=True`"
        )

    def test_gloss_leakage_tagging_is_unchanged_end_to_end(self):
        """755 entries across 87 signatures — the numbers the shipped wordlist reflects."""
        artifact = load_artifact(get_source("extraction").path)
        entries = [e.model_copy(deep=True) for e in artifact.entries]
        entries = verify_entries(clean_entries(entries))
        entries = merge_source(
            entries, load_curator_source(SUPPLEMENTAL_SOURCE.path), MergePolicy.FILL_GAPS
        )
        entries = deduplicate_entries(entries)

        # Nothing is pre-tagged: the prefix must come from this run, not from the artifact.
        assert not any(e.english.startswith(GLOSS_LEAKAGE_PREFIX) for e in entries)

        signatures = {
            (e.english.lower(), "|".join(sorted(v.lower() for v in e.variants)))
            for e in entries
            if e.variants and e.english.strip()
        }
        entries = blank_leaked_glosses(entries)
        tagged = [e for e in entries if e.english.startswith(GLOSS_LEAKAGE_PREFIX)]
        tagged_signatures = {
            (
                e.english[len(GLOSS_LEAKAGE_PREFIX) :].lower(),
                "|".join(sorted(v.lower() for v in e.variants)),
            )
            for e in tagged
        }

        assert len(tagged) == 755, (
            f"gloss-leakage tagging moved: {len(tagged)} entries, expected 755. If the "
            "artifact was re-extracted this is expected — review the wordlist diff and "
            "update the count. Otherwise something dropped `variants` upstream."
        )
        assert len(tagged_signatures) == 87, len(tagged_signatures)
        assert tagged_signatures <= signatures
        assert all(e.confidence == 0.0 for e in tagged)
