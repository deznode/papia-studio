"""Verify MFA alignment quality by clipping audio at predicted boundaries.

For each utterance, MFA produces a TextGrid file with predicted word and
phone boundaries. This script:

  1. Parses MFA's TextGrid output.
  2. Extracts each predicted word/phrase as a separate WAV clip.
  3. Generates a CSV scoring sheet so a human can grade alignment quality
     by listening to each clip.

This is the *measurement instrument* for the spike's go/no-go decision.

Usage
-----
    python verify_alignment.py \\
      --audio data/corpus/grn-wol/speaker_grn \\
      --textgrids data/aligned/grn-wol \\
      --out data/clips/grn-wol \\
      --sample-size 30 \\
      --granularity word          # or "phrase" (groups consecutive words)

Output
------
    data/clips/grn-wol/
    ├── wol01_w003_kasa.wav
    ├── wol01_w004_grandi.wav
    ├── ...
    └── scoring.csv

The scoring.csv has columns:
  utt_id, segment_idx, text, start_s, end_s, duration_s, clip_path,
  judgment(empty), notes(empty)

The human listener fills `judgment` with one of:
  PASS    - boundaries land within ~150ms of true onset/offset
  CHOPPY  - word audibly cut off at start or end
  WRONG   - segment contains different word(s) than predicted
  NOISE   - silence/noise outside the predicted boundaries
  SKIP    - cannot judge (e.g. quiet noise, unclear)

Then you tally: PASS / total ≥ 0.80 → green light.

DEPENDENCIES
------------
  uv sync  # installs soundfile, numpy from pyproject.toml

  TextGrid parsing is done inline (no praatio/tgt dependency) since the
  format is simple and external libs add install friction for a spike.
"""

from __future__ import annotations

import argparse
import csv
import random
import re
import sys
from dataclasses import dataclass
from pathlib import Path

import numpy as np
import soundfile as sf


# ─────────────────────────────────────────────────────────────────────────
# Minimal TextGrid parser (handles MFA's standard output)
# ─────────────────────────────────────────────────────────────────────────
@dataclass
class Interval:
    xmin: float
    xmax: float
    text: str

    @property
    def duration(self) -> float:
        return self.xmax - self.xmin


def parse_textgrid(path: Path) -> dict[str, list[Interval]]:
    """Parse a Praat-format TextGrid into {tier_name: [Interval, ...]}.

    MFA produces tiers like 'words' and 'phones'. We return both.
    """
    text = path.read_text(encoding="utf-8")
    tiers: dict[str, list[Interval]] = {}

    # Split into tier blocks
    tier_pattern = re.compile(
        r'name\s*=\s*"([^"]+)".*?intervals:\s*size\s*=\s*\d+(.*?)(?=item\s*\[|\Z)',
        re.DOTALL,
    )
    interval_pattern = re.compile(
        r"intervals\s*\[\s*\d+\s*\]:\s*"
        r"xmin\s*=\s*([\d.]+)\s*"
        r"xmax\s*=\s*([\d.]+)\s*"
        r'text\s*=\s*"([^"]*)"',
        re.DOTALL,
    )

    for tier_match in tier_pattern.finditer(text):
        tier_name = tier_match.group(1)
        block = tier_match.group(2)
        intervals = [
            Interval(float(m.group(1)), float(m.group(2)), m.group(3))
            for m in interval_pattern.finditer(block)
        ]
        tiers[tier_name] = intervals

    return tiers


# ─────────────────────────────────────────────────────────────────────────
# Clipping
# ─────────────────────────────────────────────────────────────────────────
def safe_filename(text: str, max_len: int = 20) -> str:
    """Make text safe for use in a filename."""
    cleaned = re.sub(r"[^\w\-]", "_", text, flags=re.UNICODE)
    return cleaned[:max_len].strip("_") or "blank"


def clip_segment(
    audio: np.ndarray,
    sr: int,
    interval: Interval,
    pad_ms: int = 50,
) -> np.ndarray:
    """Extract a slice of audio for an interval, with small padding for context."""
    pad = pad_ms / 1000.0
    start = max(0, int((interval.xmin - pad) * sr))
    end = min(len(audio), int((interval.xmax + pad) * sr))
    return audio[start:end]


def group_into_phrases(
    intervals: list[Interval],
    max_phrase_s: float = 3.0,
) -> list[Interval]:
    """Group consecutive non-blank words into phrases up to max_phrase_s long.

    Useful when you want to judge alignment at sentence-fragment granularity
    rather than word-by-word (which can be tedious for 30+ samples).
    """
    phrases: list[Interval] = []
    buffer: list[Interval] = []

    for iv in intervals:
        if not iv.text.strip():
            # Flush on silence
            if buffer:
                phrases.append(
                    Interval(
                        xmin=buffer[0].xmin,
                        xmax=buffer[-1].xmax,
                        text=" ".join(b.text for b in buffer),
                    )
                )
                buffer = []
            continue

        if buffer and (iv.xmax - buffer[0].xmin) > max_phrase_s:
            phrases.append(
                Interval(
                    xmin=buffer[0].xmin,
                    xmax=buffer[-1].xmax,
                    text=" ".join(b.text for b in buffer),
                )
            )
            buffer = [iv]
        else:
            buffer.append(iv)

    if buffer:
        phrases.append(
            Interval(
                xmin=buffer[0].xmin,
                xmax=buffer[-1].xmax,
                text=" ".join(b.text for b in buffer),
            )
        )

    return phrases


def _positive_int(s: str) -> int:
    n = int(s)
    if n < 1:
        raise argparse.ArgumentTypeError(f"must be >= 1 (got {n})")
    return n


# ─────────────────────────────────────────────────────────────────────────
# Main
# ─────────────────────────────────────────────────────────────────────────
def main(argv: list[str] | None = None) -> int:
    p = argparse.ArgumentParser(description=__doc__.split("\n")[0])
    p.add_argument("--audio", required=True, help="Directory with WAV files")
    p.add_argument("--textgrids", required=True, help="Directory with MFA .TextGrid files")
    p.add_argument("--out", required=True, help="Output directory for clips + CSV")
    p.add_argument(
        "--sample-size",
        type=_positive_int,
        default=30,
        help="Number of segments to randomly sample for review",
    )
    p.add_argument(
        "--granularity",
        choices=["word", "phrase"],
        default="phrase",
        help="word: per-word clips; phrase: ~3s grouped clips",
    )
    p.add_argument(
        "--max-phrase-s",
        type=float,
        default=3.0,
        help="Max phrase length when --granularity=phrase",
    )
    p.add_argument("--seed", type=int, default=42, help="RNG seed for sampling")
    args = p.parse_args(argv)

    audio_dir = Path(args.audio)
    tg_dir = Path(args.textgrids)
    out_dir = Path(args.out)
    out_dir.mkdir(parents=True, exist_ok=True)

    rng = random.Random(args.seed)

    # Collect all candidate segments across all utterances
    all_segments: list[tuple[str, Interval, Path]] = []
    first_parsed_empty: Path | None = None

    for tg_path in sorted(tg_dir.rglob("*.TextGrid")):
        utt_id = tg_path.stem
        wav_path = audio_dir / f"{utt_id}.wav"
        if not wav_path.exists():
            print(f"  warning: no audio for {utt_id} (looked for {wav_path})", file=sys.stderr)
            continue

        tiers = parse_textgrid(tg_path)
        if not tiers and first_parsed_empty is None:
            first_parsed_empty = tg_path
        words = tiers.get("words", [])
        # Drop blank intervals (silence)
        words = [w for w in words if w.text.strip()]

        if args.granularity == "phrase":
            segments = group_into_phrases(words, max_phrase_s=args.max_phrase_s)
        else:
            segments = words

        for seg in segments:
            all_segments.append((utt_id, seg, wav_path))

    if not all_segments:
        print("No segments found. Did MFA produce TextGrids?", file=sys.stderr)
        if first_parsed_empty is not None:
            # Parser returned no tiers from a non-empty file → likely a format
            # mismatch. MFA 3.x emits long-format TextGrids (what we parse);
            # MFA 2.x sometimes emits short-format. Show the header so the
            # operator can tell which they have.
            print(
                f"\n  Parser found 0 tiers in {first_parsed_empty}. "
                f"This usually means MFA emitted short-format TextGrids "
                f"(MFA 2.x) instead of long-format (MFA 3.x). First 20 lines:",
                file=sys.stderr,
            )
            with first_parsed_empty.open(encoding="utf-8") as fh:
                for i, line in enumerate(fh):
                    if i >= 20:
                        break
                    print(f"    {line.rstrip()}", file=sys.stderr)
        return 1

    print(
        f"Found {len(all_segments)} segments across {len(list(tg_dir.rglob('*.TextGrid')))} files"
    )

    # Random sample
    sample_size = min(args.sample_size, len(all_segments))
    sample = rng.sample(all_segments, sample_size)
    sample.sort(key=lambda x: (x[0], x[1].xmin))  # readable order in the CSV

    # Cache loaded audio per file
    audio_cache: dict[Path, tuple[np.ndarray, int]] = {}

    csv_rows: list[dict[str, str | float]] = []

    for idx, (utt_id, seg, wav_path) in enumerate(sample, 1):
        if wav_path not in audio_cache:
            audio_cache[wav_path] = sf.read(wav_path)
        audio, sr = audio_cache[wav_path]

        clip = clip_segment(audio, sr, seg, pad_ms=50)
        clip_name = f"{utt_id}_s{idx:03d}_{safe_filename(seg.text)}.wav"
        clip_path = out_dir / clip_name
        sf.write(clip_path, clip, sr, subtype="PCM_16")

        csv_rows.append(
            {
                "utt_id": utt_id,
                "segment_idx": idx,
                "text": seg.text,
                "start_s": round(seg.xmin, 3),
                "end_s": round(seg.xmax, 3),
                "duration_s": round(seg.duration, 3),
                "clip_path": clip_name,
                "judgment": "",  # human fills: PASS|CHOPPY|WRONG|NOISE|SKIP
                "notes": "",
            }
        )

    csv_path = out_dir / "scoring.csv"
    with csv_path.open("w", encoding="utf-8", newline="") as fh:
        writer = csv.DictWriter(fh, fieldnames=list(csv_rows[0].keys()))
        writer.writeheader()
        writer.writerows(csv_rows)

    print(f"\nWrote {sample_size} clips → {out_dir}")
    print(f"Scoring sheet: {csv_path}")
    print()
    print("HOW TO SCORE")
    print("------------")
    print("1. Open scoring.csv in a spreadsheet (or audit_clips.html if you build one)")
    print("2. For each row, listen to the clip and fill `judgment`:")
    print("     PASS    boundaries land within ~150ms of true onset/offset")
    print("     CHOPPY  word audibly cut off at start or end")
    print("     WRONG   segment contains different word(s) than predicted")
    print("     NOISE   mostly silence/noise; predicted boundaries way off")
    print("     SKIP    can't judge (unclear, ambient noise)")
    print()
    print("3. Decision gate (from the spike plan):")
    print("     PASS rate ≥ 80% → GREEN  (un-park Theme 4 + 5)")
    print("     PASS rate 60-80% → YELLOW (viable with manual cleanup; recompute effort)")
    print("     PASS rate < 60%  → RED   (pivot to Wav2Vec2/MMS or train Kriolu MFA model)")

    return 0


if __name__ == "__main__":
    sys.exit(main())
