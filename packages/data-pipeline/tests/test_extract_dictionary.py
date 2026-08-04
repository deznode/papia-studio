"""Tests for extract_dictionary module."""

from __future__ import annotations

import hashlib
import json
from pathlib import Path

import pytest
from pydantic import ValidationError
from src.extract_dictionary import (
    EXTRACTOR_VERSION,
    SUPPLEMENTAL_WORDS,
    DialectVariants,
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
    is_valid_kriolu_word,
    join_continuation_lines,
    load_artifact,
    normalize_kriolu,
    parse_entry_line,
    verify_entries,
    write_artifact,
)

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
        entries.extend(SUPPLEMENTAL_WORDS)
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
        with pytest.raises(ValueError, match="missing valid `word`"):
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

    def test_supplemental_words_constant_is_not_mutated(self, tmp_path: Path):
        """The module-level constant must survive a build unchanged.

        Reproduces the real `kaza` path: it is in SUPPLEMENTAL_WORDS, so when the curator
        source extends it, the extension lands on the constant itself unless it was copied.
        """
        additions = tmp_path / "additions.json"
        additions.write_text(
            json.dumps([{"word": "kaza", "orthographic_variants": ["kasa"]}]), encoding="utf-8"
        )
        before = [e.model_dump() for e in SUPPLEMENTAL_WORDS]

        build_wordlist(
            [WordEntry(word="unrelated", english="Thing")],
            generated_at=self.GENERATED_AT,
            wordlist_additions=additions,
        )

        after = [e.model_dump() for e in SUPPLEMENTAL_WORDS]
        assert before == after, "build mutated the SUPPLEMENTAL_WORDS constant"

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
