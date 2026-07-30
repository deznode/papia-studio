# Papia Studio

Tools for Cape Verdean Kriolu language preservation.

[![Eval](https://github.com/deznode/papia-studio/actions/workflows/eval.yml/badge.svg?branch=main)](https://github.com/deznode/papia-studio/actions/workflows/eval.yml)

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

**Communication flows:**

- **Skrebe:** Browser → Next.js API routes → Vercel AI SDK → Google Gemini
- **Papia ASR:** Browser → FastAPI (local) or Modal (cloud) → mlx-whisper / faster-whisper

Both products share a monorepo (pnpm + uv), `@papia/text-core` utilities, and ALUPEC-first design.

See [Architecture Decision Records](docs/adr/) for key design decisions.

---

## Quick Start

**Live app:** [papia.studio](https://papia.studio)

### Prerequisites

- Node.js >= 20.0.0
- pnpm >= 9.0.0
- Python >= 3.11 and [uv](https://docs.astral.sh/uv/) _(optional — only for local ASR inference)_

### Install & Run

```bash
pnpm install      # Installs JS deps + auto-builds text-core (via postinstall)
pnpm dev:web      # Starts Next.js on port 3001
```

That's it for Skrebe development. For local ASR inference (optional):

```bash
uv sync               # Python dependencies (auto-installs mlx-whisper on Apple Silicon)
pnpm dev:inference    # FastAPI on port 8000
```

> **Non-Apple-Silicon hosts** (Linux, Windows, Intel Mac): `mlx-whisper` won't install. Opt in to the CPU/CUDA backend with `uv sync --extra fallback` to pull `faster-whisper`.

| Command              | What it runs                            | Port | Required for    |
| -------------------- | --------------------------------------- | ---- | --------------- |
| `pnpm dev:web`       | Next.js web app (Skrebe + Papia ASR UI) | 3001 | All development |
| `pnpm dev:inference` | FastAPI ASR server (local mode)         | 8000 | Local ASR only  |

For deployment, see [Fly.io deployment docs](docs/skrebe/20-architecture/flyio-deployment.md).

---

## Packages

| Package                                             | Status                                                                      | Description                                                                                         |
| --------------------------------------------------- | --------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------- |
| [`skrebe-web`](packages/skrebe-web/README.md)       | **Active**                                                                  | Next.js web app — Skrebe translation editor + Papia ASR UI                                          |
| [`text-core`](packages/text-core/README.md)         | **Active**                                                                  | Shared TypeScript utilities (ALUPEC linter, wordlist, QC, bundle/sidecar schemas)                   |
| [`text-cli`](packages/text-cli/README.md)           | **Active**                                                                  | `papia` CLI — `lint` / `fix` / `suggest` for ALUPEC orthography                                     |
| [`llm-core`](packages/llm-core/README.md)           | **Active**                                                                  | LLM client + Kriolu prompt builders (Gemini-backed)                                                 |
| [`vscode-papia`](packages/vscode-papia/README.md)   | **Active**                                                                  | VS Code / Cursor extension — inline ALUPEC squiggles + quick-fixes                                  |
| [`cspell-kea`](packages/cspell-kea/README.md)       | **Sunset** ([ADR-0018](docs/adr/0018-sunset-cspell-kea-npm-publication.md)) | Frozen at npm `2.0.2`; source stays as `vscode-papia` build input                                   |
| [`inference`](packages/inference/README.md)         | **Active**                                                                  | Python FastAPI server for local ASR inference                                                       |
| [`data-pipeline`](packages/data-pipeline/README.md) | Scaffold                                                                    | Dictionary extraction (live) + audio pipeline (TBD)                                                 |
| [`training`](packages/training/README.md)           | Scaffold                                                                    | LoRA fine-tuning for Whisper (deps only)                                                            |
| [`desktop`](packages/desktop/README.md)             | **Deprioritized**                                                           | Electron app — superseded by web-first approach ([ADR-0007](docs/adr/0007-asr-web-first-hybrid.md)) |

---

## Documentation

| Area                   | Link                                 |
| ---------------------- | ------------------------------------ |
| Papia ASR docs         | [docs/papia-asr/](docs/papia-asr/)   |
| Skrebe docs            | [docs/skrebe/](docs/skrebe/)         |
| Architecture decisions | [docs/adr/](docs/adr/)               |
| Kriolu glossary        | [docs/glossary.md](docs/glossary.md) |

---

## License

TBD
