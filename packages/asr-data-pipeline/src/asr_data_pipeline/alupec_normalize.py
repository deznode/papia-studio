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
  * Final unstressed /ɨ/ vs /i/: lexical (e.g. "grande" → "grandi").
  * Intervocalic single /s/ → /z/: NOT applied here pending linguist review.
                   PT "casa" produces regex "kasa", but ALUPEC + the bundled
                   MFA lexicon expect "kaza". Validate before running MFA.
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
_RULES: list[tuple[str, str, str]] = [
    # ── Hard /k/ from Portuguese orthography ──────────────────────────────
    (r"qu(?=[ei])", "k", "qu → k before e/i (que → ki)"),
    (r"qü", "ku", "qü → ku (rare; loanwords)"),
    (r"qu(?=[ao])", "ku", "qua/quo → kua/kuo (água — but água not a regular case)"),
    (r"c(?=[aouáàâãóòôõúùû])", "k", "c → k before a/o/u (casa → kasa)"),
    # Note: word-initial "c + consonant" (Cristo → Kristu) is lexicon-dependent;
    # not handled here. Add overrides via a lexicon pass.
    (r"ç", "s", "ç → s (graça → grasa)"),
    # ── Geminate consonants (PT only) ────────────────────────────────────
    (r"ss", "s", "ss → s (passa → pasa)"),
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
]

# These rules depend on config and are applied separately
_NASAL_AO_RULES = [(r"ão\b", "on", "ão → on (mão → mon, Sotavento)")]
_CH_TX_RULES = [(r"ch", "tx", "ch → tx (ALUPEC standard for /tʃ/)")]
_SILENT_H_RULES = [(r"\bh", "", "drop word-initial silent h (hoje → oje)")]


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
    'oje a kasa é grande.'
    >>> normalize("Ele chega à praça.")
    'ele txega à prasa.'

    Note: this is the regex's output. The bundled MFA lexicon writes
    "kaza" (intervocalic s→z) and "grandi" (word-final e→i). Those are
    lexical/morphological transformations not handled here; see the
    module-level Limitations.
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
def test_basic_kasa() -> None:
    assert normalize("casa") == "kasa"
    assert normalize("casas") == "kasas"


def test_qu_before_ei() -> None:
    assert normalize("que") == "ke"
    assert normalize("quem") == "ken"  # also via final m → n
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
    assert normalize("hoje") == "oje"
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


def test_lexicon_mismatch_known_gap() -> None:
    """Regression test documenting the kaza/kasa gap.

    The bundled MFA lexicon (`lexicons/kriolu_lexicon.dict`) uses standard
    ALUPEC `kaza` for "casa", but this regex normalizer does NOT apply
    intervocalic s→z and produces `kasa`. If a future change adds the s→z
    rule, this test will break — which is the desired signal to also drop
    the corresponding Limitations note in the module docstring.

    See: docs/papia-asr/30-research/mfa-spike-template.md § Known prerequisites.
    """
    assert normalize("casa") == "kasa"
    assert normalize("fazer") == "fazer"  # not "fazer" → "fazer"... no change either
    # graça stays "grasa" (s from ç, NOT z) — this is correct in ALUPEC
    assert normalize("graça") == "grasa"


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
