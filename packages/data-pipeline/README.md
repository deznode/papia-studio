# papia-data-pipeline

Data collection, normalization, and alignment for Cape Verdean Kriolu ASR training.

> **Mostly a scaffold.** The dictionary-extraction utility (`src/extract_dictionary.py`) is real and ships the ALUPEC wordlist consumed by [`@papia/text-core`](../text-core/README.md). The audio pipeline (collection, normalization, forced alignment) is **not yet implemented**.

## Intended scope

The audio pipeline (when built) will produce a Brava-dialect Kriolu training corpus consumed by [`packages/training`](../training/README.md):

1. **Collect** — pull source audio (e.g. via `yt-dlp` from public archives).
2. **Normalize** — standardize sample rate / format using `librosa` and `soundfile`.
3. **Align** — force-align transcripts to audio with Montreal Forced Aligner.
4. **Export** — emit a corpus that `papia-training` can ingest for LoRA fine-tuning.

Today the package contains only the **dictionary extraction** path, which is independent of the audio pipeline:

- `src/extract_dictionary.py` — parses the Peace Corps Kriolu dictionary PDF (via `docling`), applies gloss-leakage filters, merges curated additions, and emits the canonical `alupec-wordlist.json` consumed by `@papia/text-core`.

## Why this exists

Kriolu has very little publicly labeled audio. Without a reproducible data pipeline, the ASR model can't improve beyond the Whisper baseline — see [ADR-0007](../../docs/adr/0007-asr-web-first-hybrid.md) for context.

## Setup

From the repo root:

```bash
uv sync
```

Run the dictionary extractor (regenerates `packages/text-core/src/alupec/alupec-wordlist.json`):

```bash
cd packages/data-pipeline
uv run python -m src.extract_dictionary
```

## Dependencies

Pinned in `pyproject.toml`:

- **Audio**: `yt-dlp`, `librosa`, `soundfile`
- **Web**: `requests`, `beautifulsoup4`
- **Validation**: `pydantic`
- **PDF**: `docling`
- **Optional `[mfa]` extra**: `montreal-forced-aligner`

## Status

- [x] Package scaffold + dependencies
- [x] Dictionary extraction (`extract_dictionary.py`) — feeds `@papia/text-core`
- [ ] Audio collection (`yt-dlp` integration)
- [ ] Audio normalization (`librosa` / `soundfile`)
- [ ] Forced alignment (Montreal Forced Aligner)
- [ ] Training corpus export
- [ ] Provenance / licensing metadata

## Related

- [`README-PAPIA-ASR.md`](../../README-PAPIA-ASR.md)
- [ADR-0007](../../docs/adr/0007-asr-web-first-hybrid.md)
- [`packages/training`](../training/README.md) — downstream consumer.
- [`packages/inference`](../inference/README.md) — runtime ASR server.
- [`packages/text-core`](../text-core/README.md) — dictionary output target.
