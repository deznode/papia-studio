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

## The two-command build

Per [ADR-0032](../../docs/adr/0032-one-normative-home-per-kriolu-claim.md), the pipeline is split at its only PDF-dependent stage:

| Command   | Reads                                | Writes                        | Needs the PDF / docling? |
| --------- | ------------------------------------ | ----------------------------- | ------------------------ |
| `extract` | `docs/english-kriolu-dictionary.pdf` | `data/extraction-stage1.json` | **yes**                  |
| `build`   | the artifact + curator sources       | `alupec-wordlist.json`        | no                       |

The source PDF is **not in version control** — it is a third-party dictionary whose redistribution has not been cleared. `data/extraction-stage1.json` is committed instead and is the versioned source-of-record. Everything downstream of it runs from checked-in state, which is what lets CI verify that the wordlist really is a build output rather than a hand-edited file.

```bash
cd packages/data-pipeline

# Regenerate the wordlist from committed inputs. This is the common case.
uv run python -m src.extract_dictionary build

# Re-extract from the PDF. Deliberate and reviewable — it rewrites the artifact,
# and the resulting diff should be reviewed before committing.
# docling is an `extract`-only extra, so it must be installed first:
uv sync --extra extract
uv run python -m src.extract_dictionary extract
```

**`alupec-wordlist.json` is generated. Never hand-edit it** — the change will be silently reverted by the next `build`, and CI rejects any file that does not match its inputs. To change the corpus, edit a curator source and rebuild.

### The ordered sources

`build` reads three inputs whose precedence is **declared**, in the `SOURCES` table in `src/extract_dictionary.py`. Rank decides conflicts; the order that merge calls happen to appear in does not.

<!-- sources-table:start -->

| Rank | Source                                | Policy             | What it is for                                                             |
| ---- | ------------------------------------- | ------------------ | -------------------------------------------------------------------------- |
| -1   | `data/supplemental-words.json`        | `fill-gaps`        | Restore a headword the PDF has but the parser missed. Loses to extraction. |
| 0    | `data/extraction-stage1.json`         | `base`             | Nothing by hand — regenerated only by `extract`.                           |
| 1    | `arkhe/audit/wordlist-additions.json` | `curator-override` | Add or correct a normative entry. Wins over extraction.                    |

<!-- sources-table:end -->

The two curator sources sit on **opposite** sides of extraction on purpose: supplementing an extraction and correcting one are different acts. Under `CURATOR_OVERRIDE`, only fields you actually write are applied — omit a field to leave the existing value alone.

Every record carries a `_source_note` explaining why it exists. `_`-prefixed keys are curator metadata and never reach the published wordlist.

## Why this exists

Kriolu has very little publicly labeled audio. Without a reproducible data pipeline, the ASR model can't improve beyond the Whisper baseline — see [ADR-0007](../../docs/adr/0007-asr-web-first-hybrid.md) for context.

## Setup

From the repo root:

```bash
uv sync
```

Regenerate `packages/text-core/src/alupec/alupec-wordlist.json` from committed inputs:

```bash
cd packages/data-pipeline
uv run python -m src.extract_dictionary build
```

See [The two-command build](#the-two-command-build) for when to run `extract` instead.

## Dependencies

Pinned in `pyproject.toml`:

- **Audio**: `yt-dlp`, `librosa`, `soundfile`
- **Web**: `requests`, `beautifulsoup4`
- **Validation**: `pydantic`
- **PDF**: `docling` — **optional `[extract]` extra only.** A plain `uv sync` omits it, which is what lets the CI reproducibility gate prove the wordlist rebuilds from checked-in inputs alone.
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
