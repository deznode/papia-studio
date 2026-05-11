"""ALUPEC text normalization for Kriolu training data.

Converts etymological (Portuguese-influenced) Kriolu spelling to ALUPEC
standard. Designed as a preprocessing step before MFA forced alignment
and Whisper LoRA fine-tuning.

Limitations
-----------
This module handles the *deterministic* transformations only. Many ALUPEC
conventions are lexicon-dependent and cannot be applied via regex alone:

  * /dʒ/ → "dj":   "janela" → "djanela", but "ja" (already) stays "ja".
                   Requires a word list to disambiguate.
  * /ʎ/ → "lh":    "filho" → "fidju" (dialectal) vs "filhu" (Sotavento).
                   Lexical choice, not orthographic.
  * Final-vowel drop:   Closed-set lexical exceptions are now handled:
                   PT "ele" → ALUPEC "el", PT "nós" → "nu" (see
                   _LEXICAL_FINAL_EXCEPTIONS). Long-tail cases remain
                   lexical — add to the exceptions list as they're found.
  * Final stressed /e/ kept (with accent): "café" stays "café" (the rule
                   matches "e\\b", not "é\\b").
  * "x" vs "tx" vs "ch": ALUPEC variants — handled here as a flag.

For the spike: this module covers ~70-80% of normalization needs for
GRN Bible audio transcripts. Residual lexicon-specific cases should be
caught manually during the 5% sample verification step.

References
----------
  * ALUPEC Wikipedia: https://en.wikipedia.org/wiki/ALUPEC
  * Brava dialect notes: docs/papia-asr/30-research/kriolu-asr-research.md §Phonology
  * Bootstrapping protocol: docs/papia-asr/20-architecture/technical-strategy.md §3
"""

from __future__ import annotations

import re
import unicodedata
from dataclasses import dataclass


@dataclass(frozen=True)
class NormalizerConfig:
    """Knobs for ALUPEC normalization variants.

    Default settings target Sotavento/Brava conventions per the project's
    Phase 1 strategy (anchor on GRN Kabuverdianu audio).
    """

    # Convert "ch" to "tx" (ALUPEC standard) vs preserving "ch" (older forms)
    ch_to_tx: bool = True

    # "ão" → "on" (Sotavento/Brava) vs "ã" (some Barlavento conventions)
    nasal_ao_to_on: bool = True

    # Drop silent word-initial "h" (Portuguese "hoje" → "oje" → ALUPEC "oji")
    drop_silent_h: bool = True

    # Lowercase before normalizing (recommended for ASR training)
    lowercase: bool = True


# Ordered substitutions. Order matters: earlier rules can affect later context.
# Each rule is (pattern, replacement, description).
#
# Critical ordering invariants:
#   * intervocalic s→z runs BEFORE ç→s and ss→s, so graça→grasa (NOT graza)
#     and passa→pasa (NOT paza). Only the originally-single intervocalic s
#     gets voiced.
#   * word-final e→i runs AFTER m\b→n, so quem→ken (NOT kim).
#
_RULES: list[tuple[str, str, str]] = [
    # ── Hard /k/ from Portuguese orthography ──────────────────────────────
    (r"qu(?=[ei])", "k", "qu → k before e/i (que → ki)"),
    (r"qü", "ku", "qü → ku (rare; loanwords)"),
    (r"qu(?=[ao])", "ku", "qua/quo → kua/kuo (água — but água not a regular case)"),
    (r"c(?=[aouáàâãóòôõúùû])", "k", "c → k before a/o/u (casa → kaza)"),
    # Note: word-initial "c + consonant" (Cristo → Kristu) is lexicon-dependent;
    # not handled here. Add overrides via a lexicon pass.
    # ── Intervocalic /s/ → /z/ (ALUPEC standard) ─────────────────────────
    # Only originally-single s between vowels. Must run BEFORE ç→s and ss→s.
    (
        r"(?<=[aeiouáàâãéèêíìóòôõúù])s(?=[aeiouáàâãéèêíìóòôõúù])",
        "z",
        "intervocalic single s → z (kasa → kaza, faze → faze)",
    ),
    (r"ç", "s", "ç → s (graça → grasa — voiceless, NOT z)"),
    # ── Geminate consonants (PT only) ────────────────────────────────────
    (r"ss", "s", "ss → s (passa → pasa — voiceless, NOT z)"),
    (r"rr", "r", "rr → r (terra → tera) — phonemic in PT, not in Kriolu"),
    # ── /g/ from Portuguese "gu" ─────────────────────────────────────────
    (r"gu(?=[ei])", "g", "gu → g before e/i (guerra → gera)"),
    # ── Nasalization (Sotavento default) ─────────────────────────────────
    # Handled conditionally via config below.
    # ── ch → tx (ALUPEC standard, configurable) ──────────────────────────
    # Handled conditionally via config below.
    # ── Silent h ─────────────────────────────────────────────────────────
    # Handled conditionally via config below.
    # ── Word-final orthographic cleanups ─────────────────────────────────
    (r"m\b", "n", "word-final m → n (kon, pon — Kriolu nasal coda is /n/-like)"),
    (r"e\b", "i", "word-final unstressed e → i (grande → grandi, hoje → oji)"),
]

# These rules depend on config and are applied separately
_NASAL_AO_RULES = [(r"ão\b", "on", "ão → on (mão → mon, Sotavento)")]
_CH_TX_RULES = [(r"ch", "tx", "ch → tx (ALUPEC standard for /tʃ/)")]
_SILENT_H_RULES = [(r"\bh", "", "drop word-initial silent h (hoje → oje)")]

# Closed-set lexical exceptions applied AFTER the main rules.
# These words drop the final vowel entirely instead of taking the e→i
# transformation. Patterns operate on the post-rule intermediate forms.
_LEXICAL_FINAL_EXCEPTIONS: list[tuple[str, str, str]] = [
    (r"\beli\b", "el", "ele → el (1sg pronoun; e→i intermediate, then drop)"),
    (r"\bnós\b", "nu", "nós → nu (1pl subject pronoun)"),
]


def normalize(text: str, config: NormalizerConfig | None = None) -> str:
    """Normalize Kriolu text to ALUPEC standard.

    Parameters
    ----------
    text : str
        Raw text (may be etymological/Portuguese-influenced spelling).
    config : NormalizerConfig, optional
        Variant selection. Defaults to Sotavento/Brava conventions.

    Returns
    -------
    str
        Normalized ALUPEC text.

    Examples
    --------
    >>> normalize("Hoje a casa é grande.")
    'oji a kaza é grandi.'
    >>> normalize("Ele chega à praça.")
    'el txega à prasa.'
    """
    cfg = config or NormalizerConfig()

    if cfg.lowercase:
        text = text.lower()

    # Apply unconditional rules in order
    for pattern, repl, _desc in _RULES:
        text = re.sub(pattern, repl, text)

    # Conditional rules
    if cfg.nasal_ao_to_on:
        for pattern, repl, _desc in _NASAL_AO_RULES:
            text = re.sub(pattern, repl, text)

    if cfg.ch_to_tx:
        for pattern, repl, _desc in _CH_TX_RULES:
            text = re.sub(pattern, repl, text)

    if cfg.drop_silent_h:
        for pattern, repl, _desc in _SILENT_H_RULES:
            text = re.sub(pattern, repl, text)

    # Closed-set lexical exceptions (post-rule cleanup)
    for pattern, repl, _desc in _LEXICAL_FINAL_EXCEPTIONS:
        text = re.sub(pattern, repl, text)

    # Collapse double whitespace introduced by deletions
    text = re.sub(r"\s+", " ", text).strip()

    return text


def strip_punctuation(text: str) -> str:
    """Remove punctuation for MFA corpus prep (MFA expects clean transcripts)."""
    text = re.sub(r"[^\w\s'\-]", " ", text, flags=re.UNICODE)
    text = re.sub(r"\s+", " ", text).strip()
    return text


def fold_diacritics(text: str) -> str:
    """Optionally fold accents — usually NOT desired for Kriolu (ɛ vs e is phonemic).

    Use only if your downstream pipeline cannot handle Unicode combining marks.
    """
    nfd = unicodedata.normalize("NFD", text)
    return "".join(ch for ch in nfd if not unicodedata.combining(ch))


# ─────────────────────────────────────────────────────────────────────────
# Tests (run with: python -m pytest alupec_normalize.py -v)
# ─────────────────────────────────────────────────────────────────────────
def test_basic_kaza() -> None:
    """c→k composed with intervocalic s→z (kaza is the ALUPEC form)."""
    assert normalize("casa") == "kaza"
    assert normalize("casas") == "kazas"  # final s preserved (not intervocalic)


def test_qu_before_ei() -> None:
    assert normalize("que") == "ki"  # qu→k, then final e→i
    assert normalize("quem") == "ken"  # qu→k, then m→n; e is not word-final
    assert normalize("aqui") == "aki"


def test_c_before_aou() -> None:
    assert normalize("coração") == "korason"  # ç + ão → s + on
    assert normalize("cu") == "ku"


def test_cedilha() -> None:
    assert normalize("graça") == "grasa"
    assert normalize("começar") == "komesar"


def test_geminate() -> None:
    assert normalize("passa") == "pasa"
    assert normalize("terra") == "tera"


def test_nasal_ao() -> None:
    assert normalize("não") == "non"
    assert normalize("mão") == "mon"
    assert normalize("coração") == "korason"


def test_nasal_ao_disabled() -> None:
    cfg = NormalizerConfig(nasal_ao_to_on=False)
    assert normalize("não", cfg) == "não"


def test_ch_to_tx() -> None:
    assert normalize("chega") == "txega"
    assert normalize("chuva") == "txuva"


def test_ch_preserved() -> None:
    cfg = NormalizerConfig(ch_to_tx=False)
    assert normalize("chega", cfg) == "chega"


def test_silent_h() -> None:
    assert normalize("hoje") == "oji"  # silent h drop + final e→i
    assert normalize("hora") == "ora"


def test_gu_before_ei() -> None:
    assert normalize("guerra") == "gera"


def test_gu_before_i_is_lexically_ambiguous() -> None:
    """Known limitation: 'guia' becomes 'gia' (incorrect for /'gi.a/).

    Portuguese "guia" has a silent u; "água" has a vocalic u. The regex
    can't disambiguate without a lexicon. Add an override entry in
    kriolu_lexicon.dict for the small set of affected words.
    """
    # Document current (imperfect) behavior so a future fix breaks this test
    # rather than silently changing output.
    assert normalize("guia") == "gia"


def test_punctuation_strip() -> None:
    assert strip_punctuation("Olá, mundo!") == "Olá mundo"


def test_idempotent() -> None:
    """Running normalize() twice should produce the same result as once."""
    sample = "Hoje a casa é grande, não chega ao mar."
    once = normalize(sample)
    twice = normalize(once)
    assert once == twice


def test_real_grn_sample() -> None:
    """Sanity check against a phrase that might appear in GRN Bible audio."""
    # Etymological-style input
    raw = "No princípio Deus criou os céus e a terra."
    out = normalize(raw)
    # We expect: lowercase, no double-s, no ç, no ão (none here), no ch
    assert "ss" not in out
    assert "ç" not in out
    assert "ch" not in out
    assert out == out.lower()


def test_fold_diacritics_removes_accents() -> None:
    """fold_diacritics() strips combining marks (use sparingly — ɛ vs e is phonemic in Kriolu)."""
    assert fold_diacritics("é") == "e"
    assert fold_diacritics("ã") == "a"
    assert fold_diacritics("ç") == "c"
    assert fold_diacritics("hoje à praça") == "hoje a praca"
    # ASCII passthrough
    assert fold_diacritics("hello") == "hello"


def test_fold_diacritics_is_idempotent() -> None:
    sample = "No princípio Deus criou os céus e a terra."
    once = fold_diacritics(sample)
    twice = fold_diacritics(once)
    assert once == twice


def test_intervocalic_s_to_z() -> None:
    """Single intervocalic s → z (ALUPEC kaza). Voiceless sources stay s."""
    assert normalize("casa") == "kaza"
    # ss → s does NOT trigger z (geminate origin is voiceless)
    assert normalize("passa") == "pasa"
    # ç → s does NOT trigger z (cedilla origin is voiceless)
    assert normalize("graça") == "grasa"
    assert normalize("começar") == "komesar"
    # Word-boundary s (final / initial) is not "intervocalic"
    assert normalize("os") == "os"
    assert normalize("sapatu") == "sapatu"


def test_final_e_to_i() -> None:
    """Word-final unstressed e → i (ALUPEC oji, grandi, di)."""
    assert normalize("hoje") == "oji"
    assert normalize("grande") == "grandi"
    assert normalize("de") == "di"
    # Stressed final é is preserved (regex matches plain 'e', not 'é');
    # c→k still fires before 'a' so "café" → "kafé".
    assert normalize("café") == "kafé"
    # Medial e is not touched (no word boundary)
    assert normalize("eles") == "eles"  # ends in s, no final e to convert
    # The standalone conjunction "e" (and) → "i"
    assert normalize("tu e mi") == "tu i mi"


def test_lexical_final_drop() -> None:
    """Closed-set exceptions that drop the final vowel instead of e→i."""
    assert normalize("ele") == "el"
    assert normalize("Ele chega") == "el txega"
    assert normalize("nós sta") == "nu sta"
    # Plural "eles" stays unchanged (medial e, no final-e match)
    assert normalize("eles") == "eles"


if __name__ == "__main__":
    # Quick demo
    samples = [
        "Hoje a casa é grande.",
        "Ele chega à praça.",
        "No princípio Deus criou os céus e a terra.",
        "Não passa pelo coração.",
    ]
    for s in samples:
        print(f"{s!r}\n  → {normalize(s)!r}\n")
