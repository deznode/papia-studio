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
- Python >= 3.11 (for Papia ASR)
- [uv](https://docs.astral.sh/uv/) (for Papia ASR)
- macOS with Apple Silicon recommended (for mlx-whisper)

### Install & Run

```bash
# Install all dependencies
pnpm install
uv sync

# Run Skrebe + Papia ASR (Next.js web app)
pnpm dev:web
```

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
