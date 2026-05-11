"""Cape Verdean Kriolu ASR data pipeline.

Spike-grade utilities for measuring MFA forced-alignment quality on
GRN Bible audio. The output of running these tools end-to-end is a
go/no-go decision on un-parking Theme 4 + 5 of the Papia ASR roadmap.

Public API
----------
    from asr_data_pipeline import normalize, NormalizerConfig

    text = normalize("Hoje a casa é grande.")
    # → "oje a kasa é grande."
    # NOTE: regex alone produces this output. The bundled MFA lexicon
    # expects "kaza" (intervocalic s→z); see the Limitations section of
    # alupec_normalize.py and docs/papia-asr/30-research/mfa-spike-template.md
    # § Known prerequisites.

Submodules
----------
    alupec_normalize    Etymological → ALUPEC text transformation
    download_grn        GRN audio fetcher/preparer
    prepare_corpus      Transcript pairing + ALUPEC normalization for MFA
    verify_alignment    Random-sample clip extraction + scoring CSV

CLI entry points (after `uv pip install -e .`)
----------------------------------------------
    asr-download-grn        wraps download_grn.main
    asr-prepare-corpus      wraps prepare_corpus.main
    asr-verify-alignment    wraps verify_alignment.main

Resources
---------
    src/asr_data_pipeline/lexicons/kriolu_lexicon.dict
        MFA-format pronunciation dictionary (starter, ~115 entries).
        Located via importlib.resources:

            from importlib.resources import files
            dict_path = files("asr_data_pipeline.lexicons") / "kriolu_lexicon.dict"

See `docs/result-template.md` for the spike's decision artifact template.
"""

from asr_data_pipeline.alupec_normalize import (
    NormalizerConfig,
    fold_diacritics,
    normalize,
    strip_punctuation,
)

__version__ = "0.1.0"

__all__ = [
    "NormalizerConfig",
    "fold_diacritics",
    "normalize",
    "strip_punctuation",
    "__version__",
]
