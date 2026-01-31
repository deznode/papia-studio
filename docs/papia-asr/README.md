# Papia ASR Documentation

Offline speech recognition for Cape Verdean Kriolu (Brava dialect).

## Folder Structure

| Folder | Purpose |
|--------|---------|
| `20-architecture/` | Tech stack, strategy, implementation plans |
| `30-research/` | Linguistic analysis, ecosystem research |
| `90-archive/` | Historical docs preserved for context |

## Start Here

- [`20-architecture/web-first-plan.md`](./20-architecture/web-first-plan.md) — Implementation plan for web-first ASR
- [`30-research/kriolu-asr-research.md`](./30-research/kriolu-asr-research.md) — Kriolu ASR research
- [ADR-0007](../adr/0007-asr-web-first-hybrid.md) — Web-first hybrid architecture decision

## Key Architecture

Per [ADR-0007](../adr/0007-asr-web-first-hybrid.md), Papia ASR uses a **web-first hybrid architecture**:

```
Browser (skrebe-web /papia) ─┬─[local]─> FastAPI localhost:8000
                             │           └── mlx-whisper / faster-whisper
                             └─[cloud]─> Modal HTTPS endpoint
                                         └── faster-whisper (GPU)
```

- **Web UI**: Next.js route at `/papia` inside `skrebe-web`
- **Local mode**: FastAPI + mlx-whisper (Apple Silicon) or faster-whisper (CUDA/CPU)
- **Cloud mode**: Modal serverless GPU inference

The Electron desktop app (`packages/desktop`) is deprioritized — see ADR-0007 for rationale.

See [`20-architecture/`](./20-architecture/) for detailed documentation.
