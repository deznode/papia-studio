"""Prepare GRN Bible audio for MFA forced alignment.

Two modes:
  fetch    Download MP3s from a list of URLs.
  prepare  Organize a local directory of MP3s.

Both modes produce an MFA-ready corpus directory. Each utt_id is the
source MP3's filename stem (so `wol01.mp3` → `wol01.wav` + `wol01.txt`),
keeping the WAV ↔ transcript binding stable across re-runs even when the
source set grows (a new earlier-sorting MP3 will not silently re-index
existing files).

    data/corpus/grn-wol/
    ├── speaker_grn/
    │   ├── wol01.wav       # 16kHz mono WAV (stem matches wol01.mp3)
    │   ├── wol01.txt       # ALUPEC-normalized transcript (you fill this in)
    │   ├── wol02.wav
    │   ├── wol02.txt
    │   └── ...
    └── manifest.json       # {file, duration_s, sha256, source_url, ...}

The transcript .txt files are intentionally created EMPTY — you populate
them by hand from GRN's accompanying scripts (or via the alupec_normalize
module if you have raw etymological text).

Usage
-----
Fetch from a URL list (one MP3 URL per line, # comments allowed):

    python download_grn.py fetch \\
      --urls grn-urls.txt \\
      --out data/corpus/grn-wol/speaker_grn

Prepare from a directory of pre-downloaded MP3s:

    python download_grn.py prepare \\
      --src ~/Downloads/grn-kabuverdianu \\
      --out data/corpus/grn-wol/speaker_grn

Why two modes?
--------------
GRN's web UI typically offers per-track downloads or a "Download all" ZIP.
For a spike, the lowest-friction path is: download manually via browser,
then point this script at the resulting folder. The fetch mode is for when
you have a stable URL list (e.g. captured from network inspector).

DEPENDENCIES
------------
  uv sync  # installs requests, soundfile, librosa from pyproject.toml
"""

from __future__ import annotations

import argparse
import hashlib
import json
import sys
from collections.abc import Iterable
from dataclasses import asdict, dataclass
from pathlib import Path

import librosa
import requests
import soundfile as sf

USER_AGENT = "papia-asr-spike/0.1 (Cape Verdean Kriolu ASR research)"
TARGET_SR = 16_000  # MFA requires 16kHz mono
CHUNK_SIZE = 64 * 1024


@dataclass
class ManifestEntry:
    file: str
    duration_s: float
    sample_rate: int
    sha256: str
    source_url: str | None
    source_file: str | None


# ─────────────────────────────────────────────────────────────────────────
# Fetch mode
# ─────────────────────────────────────────────────────────────────────────
def parse_url_list(path: Path) -> list[str]:
    urls = []
    for line in path.read_text(encoding="utf-8").splitlines():
        line = line.strip()
        if not line or line.startswith("#"):
            continue
        urls.append(line)
    return urls


def download(url: str, dest: Path, *, session: requests.Session) -> None:
    if dest.exists() and dest.stat().st_size > 0:
        print(f"  skip (exists): {dest.name}")
        return
    print(f"  GET {url}")
    with session.get(url, stream=True, timeout=60) as resp:
        resp.raise_for_status()
        dest.parent.mkdir(parents=True, exist_ok=True)
        tmp = dest.with_suffix(dest.suffix + ".part")
        with tmp.open("wb") as fh:
            for chunk in resp.iter_content(CHUNK_SIZE):
                fh.write(chunk)
        tmp.rename(dest)


def cmd_fetch(args: argparse.Namespace) -> int:
    urls = parse_url_list(Path(args.urls))
    out_dir = Path(args.out)
    out_dir.mkdir(parents=True, exist_ok=True)

    session = requests.Session()
    session.headers["User-Agent"] = USER_AGENT

    raw_dir = out_dir / "_raw_mp3"
    raw_dir.mkdir(exist_ok=True)

    print(f"Fetching {len(urls)} files → {raw_dir}")
    fetched: list[tuple[str, Path]] = []
    for url in urls:
        name = url.rsplit("/", 1)[-1]
        if not name.lower().endswith(".mp3"):
            name += ".mp3"
        dest = raw_dir / name
        try:
            download(url, dest, session=session)
            fetched.append((url, dest))
        except Exception as e:  # noqa: BLE001
            print(f"  FAILED {url}: {e}", file=sys.stderr)

    if not fetched:
        print(
            f"No audio downloaded ({len(urls)} URL(s) attempted; all failed or list empty). "
            f"Refusing to write an empty manifest.",
            file=sys.stderr,
        )
        return 1

    return _convert_and_manifest(fetched, out_dir)


# ─────────────────────────────────────────────────────────────────────────
# Prepare mode
# ─────────────────────────────────────────────────────────────────────────
def cmd_prepare(args: argparse.Namespace) -> int:
    src = Path(args.src)
    out_dir = Path(args.out)
    out_dir.mkdir(parents=True, exist_ok=True)

    mp3s = sorted(src.glob("**/*.mp3"))
    if not mp3s:
        print(f"No MP3s found in {src}", file=sys.stderr)
        return 1

    print(f"Preparing {len(mp3s)} files → {out_dir}")
    pairs: list[tuple[str, Path]] = [(str(p), p) for p in mp3s]
    return _convert_and_manifest(pairs, out_dir)


# ─────────────────────────────────────────────────────────────────────────
# Shared: convert MP3s to MFA-ready WAVs + write manifest + stub transcripts
# ─────────────────────────────────────────────────────────────────────────
def _sha256_file(path: Path) -> str:
    h = hashlib.sha256()
    with path.open("rb") as fh:
        for chunk in iter(lambda: fh.read(CHUNK_SIZE), b""):
            h.update(chunk)
    return h.hexdigest()


def _convert_and_manifest(
    pairs: Iterable[tuple[str, Path]],
    out_dir: Path,
) -> int:
    """Convert each MP3 to 16kHz mono WAV; write empty transcript stubs; manifest."""
    entries: list[ManifestEntry] = []

    for source, mp3_path in sorted(pairs, key=lambda x: x[1].name):
        # utt_id derived from source stem (not positional) so adding a
        # new earlier-sorting MP3 can't silently rebind an existing
        # wol{N}.wav to a different source while the operator-edited
        # wol{N}.txt stays in place — that would feed mismatched
        # audio/transcript pairs into MFA.
        utt_id = mp3_path.stem
        wav_path = out_dir / f"{utt_id}.wav"
        txt_path = out_dir / f"{utt_id}.txt"

        # Resample to 16kHz mono
        audio, _ = librosa.load(mp3_path, sr=TARGET_SR, mono=True)
        sf.write(wav_path, audio, TARGET_SR, subtype="PCM_16")

        # Stub transcript file (MFA needs SOMETHING; you populate later)
        if not txt_path.exists():
            txt_path.write_text("", encoding="utf-8")

        duration = len(audio) / TARGET_SR
        entries.append(
            ManifestEntry(
                file=wav_path.name,
                duration_s=round(duration, 3),
                sample_rate=TARGET_SR,
                sha256=_sha256_file(wav_path),
                source_url=source if source.startswith("http") else None,
                source_file=source if not source.startswith("http") else None,
            )
        )
        print(f"  {utt_id:8s} {duration:6.1f}s  ← {mp3_path.name}")

    manifest_path = out_dir.parent / "manifest.json"
    manifest_path.write_text(
        json.dumps(
            {
                "speaker": out_dir.name,
                "target_sample_rate": TARGET_SR,
                "total_duration_s": round(sum(e.duration_s for e in entries), 1),
                "n_files": len(entries),
                "entries": [asdict(e) for e in entries],
            },
            indent=2,
            ensure_ascii=False,
        ),
        encoding="utf-8",
    )
    total = sum(e.duration_s for e in entries)
    print(f"\nDone. {len(entries)} files, {total / 60:.1f} minutes total.")
    print(f"Manifest: {manifest_path}")
    print(f"\nNEXT: populate transcripts in {out_dir}/*.txt (one transcript per WAV).")
    print("Tip: pipe raw GRN scripts through alupec_normalize.normalize() first.")
    return 0


# ─────────────────────────────────────────────────────────────────────────
# CLI
# ─────────────────────────────────────────────────────────────────────────
def main(argv: list[str] | None = None) -> int:
    p = argparse.ArgumentParser(description=__doc__.split("\n")[0])
    sub = p.add_subparsers(dest="cmd", required=True)

    pf = sub.add_parser("fetch", help="Download MP3s from a URL list.")
    pf.add_argument("--urls", required=True, help="TXT file, one URL per line")
    pf.add_argument("--out", required=True, help="Speaker corpus directory")
    pf.set_defaults(func=cmd_fetch)

    pp = sub.add_parser("prepare", help="Organize a local MP3 directory.")
    pp.add_argument("--src", required=True, help="Directory containing MP3s")
    pp.add_argument("--out", required=True, help="Speaker corpus directory")
    pp.set_defaults(func=cmd_prepare)

    args = p.parse_args(argv)
    return args.func(args)


if __name__ == "__main__":
    sys.exit(main())
