# Papia ASR Documentation

Offline speech recognition for Cape Verdean Kriolu.

## Start Here

- [**Roadmap**](./roadmap.md) — Current state, what's built, what's next, known risks
- [**Backlog**](./10-product/backlog.md) — 6 themes: E2E validation, testing, cloud, data, fine-tuning, handoff
- [ADR-0007](../adr/0007-asr-web-first-hybrid.md) — Web-first hybrid architecture decision

## Architecture

Per [ADR-0007](../adr/0007-asr-web-first-hybrid.md), Papia ASR uses a **web-first hybrid architecture**:

```
Browser (skrebe-web /papia) ─┬─[local]─> FastAPI localhost:8000
                             │           └── mlx-whisper / faster-whisper
                             └─[cloud]─> Modal HTTPS endpoint
                                         └── faster-whisper (GPU)
```

- **Web UI**: Next.js route at `/papia` inside `skrebe-web`
- **Local mode**: FastAPI + mlx-whisper (Apple Silicon) or faster-whisper (CUDA/CPU)
- **Cloud mode**: Modal serverless GPU inference (not yet deployed)

The Electron desktop app (`packages/desktop`) is deprioritized — see ADR-0007 for rationale.

## Folder Structure

| Folder             | Purpose                                    |
| ------------------ | ------------------------------------------ |
| `10-product/`      | Backlog, product-level planning            |
| `20-architecture/` | Tech stack, strategy, implementation plans |
| `30-research/`     | Linguistic analysis, ecosystem research    |
| `90-archive/`      | Historical docs preserved for context      |

## Key Documents

### Active

| Document                                                                             | Role                                                 |
| ------------------------------------------------------------------------------------ | ---------------------------------------------------- |
| [`roadmap.md`](./roadmap.md)                                                         | Post-pivot roadmap with current state and next steps |
| [`10-product/backlog.md`](./10-product/backlog.md)                                   | 6 backlog themes with cross-references               |
| [`20-architecture/web-first-plan.md`](./20-architecture/web-first-plan.md)           | Web-first implementation plan (3 phases)             |
| [`20-architecture/ui-design-papia-asr.md`](./20-architecture/ui-design-papia-asr.md) | UI design spec for `/papia` route                    |
| [`30-research/kriolu-asr-research.md`](./30-research/kriolu-asr-research.md)         | Kriolu ASR research notes                            |

### Partially Superseded (Pre-Pivot)

These contain valuable research but their desktop architecture sections are outdated per ADR-0007:

| Document                                                                               | Still Current                                          |
| -------------------------------------------------------------------------------------- | ------------------------------------------------------ |
| [`20-architecture/technical-strategy.md`](./20-architecture/technical-strategy.md)     | Linguistics, data bootstrapping, model training, risks |
| [`20-architecture/stack-recommendation.md`](./20-architecture/stack-recommendation.md) | Inference engine recommendations, training pipeline    |
| [`20-architecture/tech-stack-proposal.md`](./20-architecture/tech-stack-proposal.md)   | Training pipeline, data processing stack               |
