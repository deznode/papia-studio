# Papia Studio

Tools for Cape Verdean Kriolu language preservation.

---

## Products

### Papia ASR

**"Bu ta papia. Nu ta skrebe."**

Offline speech recognition for Cape Verdean Kriolu.

[Full documentation →](README-PAPIA-ASR.md)

### Skrebe

**"Skrebe Kriolu."**

Markdown translation editor for English → Kriolu (ALUPEC).

[Full documentation →](README-SKREBE.md)

---

## Architecture

Per [ADR-0007](docs/adr/0007-asr-web-first-hybrid.md), both products are web-first:

```
┌─────────────────────────────────────────────────────────────┐
│                       Papia Studio                          │
├─────────────────────────────┬───────────────────────────────┤
│         Papia ASR           │           Skrebe              │
│                             │                               │
│  ┌───────────────────────┐  │  ┌─────────────────────────┐  │
│  │ Next.js /papia route  │  │  │   Next.js Web App       │  │
│  └───────────┬───────────┘  │  └───────────┬─────────────┘  │
│              │ HTTP         │              │                │
│  ┌───────────▼───────────┐  │  ┌───────────▼─────────────┐  │
│  │ FastAPI / Modal Cloud │  │  │   text-core utilities   │  │
│  └───────────────────────┘  │  └─────────────────────────┘  │
└─────────────────────────────┴───────────────────────────────┘
              │                              │
              └──── future: transcript ──────┘
                       handoff
```

Both products share:
- **Monorepo structure** (pnpm + uv workspaces)
- **Shared utilities** (`@papia/text-core`)
- **ALUPEC-first design** for consistent Kriolu orthography

---

## Quick Start

### Prerequisites

- Node.js >= 20.0.0
- pnpm >= 9.0.0
- Python >= 3.11 (for Papia ASR local inference)
- [uv](https://docs.astral.sh/uv/) (for Papia ASR local inference)
- macOS with Apple Silicon recommended (for mlx-whisper)

### Install

```bash
pnpm install    # JS dependencies
uv sync         # Python dependencies (skip if not using local ASR)
```

### Run

```bash
# Skrebe + Papia ASR web app (port 3001)
pnpm dev:web

# Local ASR inference server (port 8000) — run in separate terminal
pnpm dev:inference
```

| Command | What it runs | Port |
|---------|--------------|------|
| `pnpm dev:web` | Next.js web app (Skrebe + Papia ASR UI) | 3001 |
| `pnpm dev:inference` | FastAPI ASR server (local mode) | 8000 |

> **Note:** `pnpm dev:inference` is only needed for Papia ASR with "Local" backend. Skrebe works without it.

---

## Project Structure

```
papia-studio/
├── packages/
│   ├── desktop/         # Electron app (scaffolding, deprioritized)
│   ├── inference/       # Python ASR server
│   ├── training/        # LoRA fine-tuning scripts
│   ├── data-pipeline/   # Data collection & preparation
│   ├── skrebe-web/      # Next.js web app (Skrebe)
│   └── text-core/       # Shared text utilities
├── docs/                # Product & research docs
├── package.json         # Root monorepo config (pnpm)
└── pyproject.toml       # Root Python config (uv workspace)
```

---

## Documentation

| Area | Link |
|------|------|
| Papia ASR docs | [docs/papia-asr/](docs/papia-asr/) |
| Skrebe docs | [docs/skrebe/](docs/skrebe/) |
| Architecture decisions | [docs/adr/](docs/adr/) |
| Kriolu glossary | [docs/glossary.md](docs/glossary.md) |

---

## License

TBD
