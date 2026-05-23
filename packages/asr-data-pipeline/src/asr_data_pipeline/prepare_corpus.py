"""Pair GRN transcripts with WAVs and normalize them to ALUPEC for MFA.

After `download_grn.py prepare` runs, you have a corpus directory with WAVs
and *empty* .txt stubs. This script fills those .txt files from a separate
directory of raw transcripts (whatever GRN's accompanying scripts gave you),
running each through alupec_normalize.normalize() on the way in.

It also VALIDATES the corpus: every WAV must have a non-empty transcript
before MFA will accept the directory.

Usage
-----
    python prepare_corpus.py \\
      --raw-transcripts ~/Documents/grn-scripts \\
      --corpus data/corpus/grn-wol/speaker_grn \\
      --strict

Raw-transcript directory layout
-------------------------------
Files named to match WAVs (same stem):

    ~/Documents/grn-scripts/
    ├── wol01.txt        # raw text, possibly etymological spelling
    ├── wol02.txt
    └── ...

If your raw scripts are in a single combined file, pre-split them — this
script intentionally does not try to auto-segment text against audio.
"""

from __future__ import annotations

import argparse
import sys
from importlib.resources import files
from pathlib import Path

from asr_data_pipeline.alupec_normalize import NormalizerConfig, normalize


def main(argv: list[str] | None = None) -> int:
    p = argparse.ArgumentParser(description=__doc__.split("\n")[0])
    p.add_argument(
        "--raw-transcripts",
        required=True,
        help="Directory of raw .txt transcripts (filename stems match WAVs)",
    )
    p.add_argument(
        "--corpus", required=True, help="MFA corpus speaker directory containing WAVs + .txt stubs"
    )
    p.add_argument(
        "--strict", action="store_true", help="Exit non-zero if any WAV lacks a matching transcript"
    )
    p.add_argument(
        "--keep-ch",
        action="store_true",
        help="Preserve 'ch' (don't convert to 'tx'). Default: convert.",
    )
    p.add_argument(
        "--barlavento",
        action="store_true",
        help="Use Barlavento conventions (skip ão→on transformation)",
    )
    p.add_argument("--dry-run", action="store_true", help="Show what would change without writing")
    args = p.parse_args(argv)

    raw_dir = Path(args.raw_transcripts)
    corpus_dir = Path(args.corpus)

    if not raw_dir.is_dir():
        print(f"error: --raw-transcripts not a directory: {raw_dir}", file=sys.stderr)
        return 2
    if not corpus_dir.is_dir():
        print(f"error: --corpus not a directory: {corpus_dir}", file=sys.stderr)
        return 2

    cfg = NormalizerConfig(
        ch_to_tx=not args.keep_ch,
        nasal_ao_to_on=not args.barlavento,
    )

    wavs = sorted(corpus_dir.glob("*.wav"))
    if not wavs:
        print(f"error: no WAVs in {corpus_dir}", file=sys.stderr)
        return 2

    n_paired = 0
    n_missing = 0
    n_changed = 0

    for wav in wavs:
        stem = wav.stem
        raw_txt = raw_dir / f"{stem}.txt"
        out_txt = corpus_dir / f"{stem}.txt"

        if not raw_txt.exists():
            n_missing += 1
            print(f"  MISSING  {stem}: no transcript at {raw_txt}", file=sys.stderr)
            continue

        raw_text = raw_txt.read_text(encoding="utf-8").strip()
        if not raw_text:
            n_missing += 1
            print(f"  EMPTY    {stem}: {raw_txt} is blank", file=sys.stderr)
            continue

        normalized = normalize(raw_text, config=cfg)

        existing = out_txt.read_text(encoding="utf-8").strip() if out_txt.exists() else ""
        will_change = existing != normalized

        if args.dry_run:
            status = "WOULD WRITE" if will_change else "(no change)"
            print(f"  {status:11s} {stem}")
            if will_change:
                if existing:
                    print(f"     - {existing[:80]}")
                else:
                    print("     - (empty / new)")
                print(f"     + {normalized[:80]}")
        else:
            out_txt.write_text(normalized + "\n", encoding="utf-8")
            print(
                f"  {'WROTE   ' if will_change else 'unchanged'} {stem}: {normalized[:60]}"
                f"{'...' if len(normalized) > 60 else ''}"
            )

        if will_change:
            n_changed += 1
        n_paired += 1

    print()
    print(f"Summary: {n_paired}/{len(wavs)} paired, {n_changed} changed, {n_missing} missing")

    if n_missing > 0:
        if args.strict:
            print(
                f"\nFAIL (--strict): {n_missing} WAV(s) lack transcripts. "
                f"MFA will skip these or error.",
                file=sys.stderr,
            )
            return 1
        else:
            print(
                f"\nWARN: {n_missing} WAV(s) lack transcripts. Re-run with --strict to fail-fast.",
                file=sys.stderr,
            )

    lexicon_path = files("asr_data_pipeline.lexicons") / "kriolu_lexicon.dict"
    print("\nNEXT: run MFA")
    print(f"  mfa align {corpus_dir.parent} {lexicon_path} portuguese_mfa data/aligned/grn-wol")

    return 0


if __name__ == "__main__":
    sys.exit(main())
