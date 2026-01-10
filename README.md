# Papia Studio

Tools for Cape Verdean Kriolu language preservation — offline ASR and Markdown-first translation.

## Products

### Papia ASR
Offline speech recognition for Cape Verdean Kriolu (starting with Brava dialect).
[Details below](#papia-asr-1)

### Skrebe
Markdown translation editor for drafting and polishing English → Kriolu in ALUPEC orthography.
[README-SKREBE.md](README-SKREBE.md) | [docs/skrebe/](docs/skrebe/)

---

## Papia ASR

**Cape Verdean Kriolu (Brava dialect) Automatic Speech Recognition** `[MVP/Prototype]`

### About

Papia ASR is an offline speech recognition system for Cape Verdean Kriolu, starting with the Brava (Bravense) dialect. The name "papia" means "speech" in Kriolu.

### Why Brava First?

Standard multilingual ASR models like Whisper struggle with creole languages, often producing translations instead of transcriptions. The Brava dialect offers a strategic starting point:

- **Phonological stability** - More conservative vowel system, clearer consonant patterns
- **Data availability** - Bible recordings, radio archives, diaspora content
- **Smaller scope** - Allows focused fine-tuning before expanding to other islands

### Why Local Inference?

All transcription runs locally on your machine using mlx-whisper (Apple Silicon) or faster-whisper (Windows/Linux). No cloud APIs, no data leaving your device.

### Architecture

```mermaid
graph TB
    subgraph Desktop["Desktop App"]
        Electron[Electron Main]
        React[React UI]
    end

    subgraph Backend["Python Backend"]
        ZMQ[ZeroMQ Server :5555]
        Transcriber[mlx-whisper / faster-whisper]
    end

    subgraph Pipeline["ML Pipeline"]
        Data[Data Pipeline]
        Training[LoRA Fine-tuning]
    end

    React <-->|IPC| Electron
    Electron <-->|TCP| ZMQ
    ZMQ --> Transcriber
    Data --> Training
    Training -.->|Model weights| Transcriber
```

### Tech Stack

| Layer | Technologies |
|-------|--------------|
| UI | Electron, React 19, TypeScript, Tailwind CSS 4, Vite |
| Backend | Python 3.11+, mlx-whisper, faster-whisper, ZeroMQ |
| Training | PyTorch, LoRA/PEFT, Optuna, Weights & Biases |
| Data | yt-dlp, librosa, soundfile, Montreal Forced Aligner |

### Prerequisites

- Node.js >= 20.0.0
- pnpm >= 9.0.0
- Python >= 3.11
- [uv](https://docs.astral.sh/uv/) (Astral's Python package manager)
- macOS with Apple Silicon (recommended for mlx-whisper)

### Quick Start

```bash
# Install dependencies
pnpm install
uv sync

# Start development
pnpm dev

# Build for production
pnpm build
```

### Project Structure

```
papia-asr/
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

### Development Commands

| Command | Description |
|---------|-------------|
| `pnpm dev` | Start Electron in dev mode |
| `pnpm build` | Build production app |
| `pnpm lint` | Run ESLint (TS) + Ruff (Python) |
| `pnpm test` | Run pytest on Python packages |

#### Running the Python server standalone

```bash
cd packages/inference
uv run python -m src.server --port 5555
```

### Documentation

- [Kriolu ASR Research](docs/papia-asr/30-research/kriolu-asr-research.md) - Linguistic analysis, model evaluation, training strategy
- [Technical Strategy](docs/papia-asr/20-architecture/technical-strategy.md) - Architecture decisions, risk management
- [Skrebe Docs](docs/skrebe/) - Skrebe product specs, roadmap, architecture
- [All Docs](docs/) - Top-level docs index

### Status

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
