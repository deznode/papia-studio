# Papia ASR Documentation

Offline speech recognition for Cape Verdean Kriolu (Brava dialect).

## Folder Structure

| Folder | Purpose |
|--------|---------|
| `20-architecture/` | Tech stack, strategy, implementation plans |
| `30-research/` | Linguistic analysis, ecosystem research |
| `90-archive/` | Historical docs preserved for context |

## Start Here

- [`20-architecture/technical-strategy.md`](./20-architecture/technical-strategy.md) — Overall technical approach
- [`20-architecture/stack-recommendation.md`](./20-architecture/stack-recommendation.md) — Technology recommendations
- [`30-research/kriolu-asr-research.md`](./30-research/kriolu-asr-research.md) — Kriolu ASR research

## Key Architecture

```
React UI <--IPC--> Electron Main <--ZeroMQ TCP:5555--> Python Inference Server
```

- **Desktop app**: Electron + React (packages/desktop)
- **Inference**: Python + mlx-whisper/faster-whisper (packages/inference)
- **Communication**: ZeroMQ request-reply pattern

See [`20-architecture/`](./20-architecture/) for detailed documentation.
