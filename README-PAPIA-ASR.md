# Papia ASR

**"Bu ta papia. Nu ta skrebe."**

Offline speech recognition for Cape Verdean Kriolu.

Papia ASR is part of the [Papia Studio](README.md) suite.

---

## About

Papia ASR is an offline speech recognition system for Cape Verdean Kriolu. The name "papia" means "speech" in Kriolu.

Standard multilingual ASR models like Whisper struggle with creole languages, often producing translations instead of transcriptions. Papia ASR addresses this through targeted fine-tuning and local-first inference.

---

## Why Local Inference?

All transcription runs locally on your machine using mlx-whisper (Apple Silicon) or faster-whisper (Windows/Linux). No cloud APIs, no data leaving your device.

---

## Architecture

```
┌─────────────────────────────────────────────────────────────┐
│                        Desktop App                          │
│  ┌─────────────────┐      IPC      ┌─────────────────────┐  │
│  │    React UI     │◄────────────►│   Electron Main     │  │
│  └─────────────────┘               └──────────┬──────────┘  │
└───────────────────────────────────────────────┼─────────────┘
                                                │ TCP
┌───────────────────────────────────────────────▼─────────────┐
│                      Python Backend                         │
│  ┌─────────────────────────┐    ┌─────────────────────────┐ │
│  │   ZeroMQ Server :5555   │───►│  mlx-whisper /          │ │
│  └─────────────────────────┘    │  faster-whisper         │ │
│                                 └─────────────▲───────────┘ │
└───────────────────────────────────────────────┼─────────────┘
                                                │ model weights
┌───────────────────────────────────────────────┼─────────────┐
│                       ML Pipeline             │             │
│  ┌─────────────────────────┐    ┌─────────────┴───────────┐ │
│  │     Data Pipeline       │───►│    LoRA Fine-tuning     │ │
│  └─────────────────────────┘    └─────────────────────────┘ │
└─────────────────────────────────────────────────────────────┘
```

---

## Tech Stack

| Layer | Technologies |
|-------|--------------|
| UI | Electron, React 19, TypeScript, Tailwind CSS 4, Vite |
| Backend | Python 3.11+, mlx-whisper, faster-whisper, ZeroMQ |
| Training | PyTorch, LoRA/PEFT, Optuna, Weights & Biases |
| Data | yt-dlp, librosa, soundfile, Montreal Forced Aligner |

---

## Prerequisites

- Node.js >= 20.0.0
- pnpm >= 9.0.0
- Python >= 3.11
- [uv](https://docs.astral.sh/uv/) (Astral's Python package manager)
- macOS with Apple Silicon (recommended for mlx-whisper)

---

## Quick Start

```bash
# Install dependencies
pnpm install
uv sync

# Start development
pnpm dev

# Build for production
pnpm build
```

---

## Project Structure

```
papia-studio/
├── packages/
│   ├── desktop/         # Electron + React UI (ASR)
│   ├── inference/       # Python ASR server (mlx-whisper)
│   ├── training/        # LoRA fine-tuning scripts
│   ├── data-pipeline/   # Data collection & preparation
│   ├── skrebe-web/      # Next.js web app (Skrebe)
│   └── text-core/       # Shared text utilities
├── docs/                # Research & architecture docs
├── data/                # Audio files (gitignored)
├── package.json         # Root monorepo config (pnpm)
└── pyproject.toml       # Root Python config (uv workspace)
```

---

## Development Commands

| Command | Description |
|---------|-------------|
| `pnpm dev` | Start Electron in dev mode |
| `pnpm build` | Build production app |
| `pnpm lint` | Run ESLint (TS) + Ruff (Python) |
| `pnpm test` | Run pytest on Python packages |

### Running the Python server standalone

```bash
cd packages/inference
uv run python -m src.server --port 5555
```

---

## Documentation

- [Kriolu ASR Research](docs/papia-asr/30-research/kriolu-asr-research.md) — Linguistic analysis, model evaluation, training strategy
- [Technical Strategy](docs/papia-asr/20-architecture/technical-strategy.md) — Architecture decisions, risk management
- [All Docs](docs/) — Top-level docs index

---

## Status

- [x] Monorepo scaffold (pnpm + uv workspaces)
- [x] Electron + React UI shell
- [x] Python inference server (mlx-whisper)
- [x] ZeroMQ IPC integration
- [ ] Audio recording in React
- [ ] Full UI <-> backend integration
- [ ] Data collection pipeline
- [ ] Model fine-tuning (LoRA + Optuna)
- [ ] Production packaging (PyInstaller)

---

## License

MIT
