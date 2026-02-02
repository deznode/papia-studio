# Papia ASR

**"Bu ta papia. Nu ta skrebe."**

Offline speech recognition for Cape Verdean Kriolu.

Papia ASR is part of the [Papia Studio](README.md) suite.

---

## About

Papia ASR is an offline speech recognition system for Cape Verdean Kriolu. The name "papia" means "speech" in Kriolu.

Standard multilingual ASR models like Whisper struggle with creole languages, often producing translations instead of transcriptions. Papia ASR addresses this through targeted fine-tuning and local-first inference.

---

## Web-First Hybrid Architecture

Per [ADR-0007](docs/adr/0007-asr-web-first-hybrid.md), Papia ASR uses a **web-first hybrid architecture**:

- **Local mode**: Run FastAPI server on your machine with mlx-whisper (Apple Silicon) or faster-whisper (CUDA/CPU). No data leaves your device.
- **Cloud mode**: Use Modal serverless GPU for frictionless access — no local setup required.

The Electron desktop app is scaffolding-only and deprioritized.

---

## Architecture

```
┌─────────────────────────────────────────────────────────────┐
│                     Web App (skrebe-web)                    │
│  ┌─────────────────────────────────────────────────────┐    │
│  │              /papia route (ASR UI)                  │    │
│  │   useAudioRecorder ─── MediaRecorder API            │    │
│  │   useTranscribe ────── fetch to backend             │    │
│  └───────────────────────────┬─────────────────────────┘    │
└──────────────────────────────┼──────────────────────────────┘
                               │ HTTP
           ┌───────────────────┴───────────────────┐
           │                                       │
           ▼                                       ▼
┌─────────────────────────┐          ┌─────────────────────────┐
│      Local Mode         │          │      Cloud Mode         │
│  FastAPI localhost:8000 │          │   Modal HTTPS endpoint  │
│  mlx-whisper /          │          │   faster-whisper (GPU)  │
│  faster-whisper         │          │                         │
└─────────────────────────┘          └─────────────────────────┘
           │ model weights
┌──────────┴──────────────────────────────────────────────────┐
│                       ML Pipeline                            │
│  ┌─────────────────────────┐    ┌─────────────────────────┐  │
│  │     Data Pipeline       │───►│    LoRA Fine-tuning     │  │
│  └─────────────────────────┘    └─────────────────────────┘  │
└─────────────────────────────────────────────────────────────┘
```

---

## Tech Stack

| Layer | Technologies |
|-------|--------------|
| UI | Next.js, React 19, TypeScript, Tailwind CSS 4 |
| Local Backend | Python 3.11+, FastAPI, mlx-whisper, faster-whisper |
| Cloud Backend | Modal, faster-whisper (GPU) |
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

# Start web app (includes /papia ASR route)
pnpm dev:web

# (Optional) Start local inference server
cd packages/inference
uv run python -m src.http_server --port 8000
```

---

## Project Structure

```
papia-studio/
├── packages/
│   ├── desktop/         # Electron app (scaffolding, deprioritized)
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
| `pnpm dev:web` | Start Next.js web app (includes /papia) |
| `pnpm build:web` | Build production web app |
| `pnpm lint` | Run ESLint (TS) + Ruff (Python) |
| `pnpm test` | Run pytest on Python packages |

### Running the local inference server

```bash
# Option 1: From root with pnpm script
pnpm dev:inference

# Option 2: Directly from packages/inference
cd packages/inference
uv run python -m src.http_server
```

The FastAPI server runs on port 8000 by default. The legacy ZeroMQ server (`server.py`) remains for potential Electron revival.

---

## Documentation

- [Web-First Plan](docs/papia-asr/20-architecture/web-first-plan.md) — Implementation plan for web-first ASR
- [ADR-0007](docs/adr/0007-asr-web-first-hybrid.md) — Web-first hybrid architecture decision
- [Kriolu ASR Research](docs/papia-asr/30-research/kriolu-asr-research.md) — Linguistic analysis, model evaluation
- [All Docs](docs/) — Top-level docs index

---

## Status

- [x] Monorepo scaffold (pnpm + uv workspaces)
- [x] Web-first architecture decision (ADR-0007)
- [x] Python transcriber (mlx-whisper / faster-whisper)
- [x] FastAPI HTTP server (local mode)
- [ ] Modal cloud endpoint (cloud mode)
- [x] /papia route in skrebe-web
- [x] Audio recording hooks (useAudioRecorder)
- [ ] Data collection pipeline
- [ ] Model fine-tuning (LoRA + Optuna)

---

## License

TBD
