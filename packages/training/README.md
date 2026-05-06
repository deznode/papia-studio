# papia-training

LoRA fine-tuning for the Whisper ASR model on Cape Verdean Kriolu (Brava dialect).

> **Scaffold — not yet implemented.** Only `pyproject.toml` and an empty `src/__init__.py` exist today. Dependencies are pinned, but no training loop, evaluation harness, or hyperparameter search is in place.

## Intended scope

- **PyTorch + PEFT** — parameter-efficient LoRA fine-tuning of Whisper.
- **Optuna** — hyperparameter search (learning rate, batch size, LoRA rank).
- **Weights & Biases** — experiment tracking.
- **Hugging Face `transformers` + `datasets`** — model and dataset plumbing.
- **`jiwer`** — WER / CER evaluation against held-out validation.

Inputs come from [`packages/data-pipeline`](../data-pipeline/README.md) (also a scaffold). Outputs are weights deployed via [`packages/inference`](../inference/README.md).

## Why this exists

Out-of-the-box Whisper handles Kriolu by treating it as Portuguese (the closest token). The transcripts are usable but lossy — see [ADR-0007](../../docs/adr/0007-asr-web-first-hybrid.md). Fine-tuning on Brava-dialect audio is the planned path to better accuracy.

## Setup (when implemented)

From the repo root:

```bash
uv sync
```

The package is registered in the root `pyproject.toml` workspace.

## Status

- [x] Package metadata + dependency pins
- [ ] Training loop (PyTorch + PEFT)
- [ ] Optuna hyperparameter search
- [ ] W&B logging integration
- [ ] WER/CER evaluation
- [ ] Data ingestion from `data-pipeline`
- [ ] Export pipeline → `inference` deploy

## Related

- [`README-PAPIA-ASR.md`](../../README-PAPIA-ASR.md) — product overview.
- [ADR-0007](../../docs/adr/0007-asr-web-first-hybrid.md) — ASR architecture decision.
- [`packages/data-pipeline`](../data-pipeline/README.md) — training data source.
- [`packages/inference`](../inference/README.md) — deployment target.
