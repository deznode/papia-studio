# Project Vision — Papia Studio

---

## Overview

**Papia Studio** is a suite of tools for Cape Verdean Kriolu language preservation. The name combines two Kriolu words: _papia_ (speak/talk) and _skrebe_ (write).

**Mission:** Help people speak, write, fix, and share Kriolu text.

---

## Products

### Papia ASR

**"Bu ta papia. Nu ta skrebe."** — _You speak. We write._

Offline speech recognition for Cape Verdean Kriolu (Brava dialect).

- **Platform:** Electron desktop app (macOS-first, Apple Silicon optimized)
- **Engine:** mlx-whisper (Apple Silicon) / faster-whisper (fallback)
- **Model:** `mlx-community/whisper-large-v3-mlx` with Portuguese (`pt`) language token
- **Architecture:** React UI → Electron IPC → ZeroMQ → Python inference server

### Skrebe

**"Skrebe Kriolu."** — _Write Kriolu._

Markdown translation editor for English → Kriolu (ALUPEC).

- **Platform:** Next.js 15 web app (local-first, runs on port 3001)
- **Editor:** CodeMirror 6 with markdown mode, decorations, and tooltips
- **Storage:** IndexedDB via Dexie, `.papia.json` document bundles
- **Quality:** ALUPEC linting, glossary enforcement, preservation checks
- **Shared:** `@papia/text-core` for text processing utilities

---

## Target Users

| User | Need |
|------|------|
| **Diaspora speakers** | Write Kriolu correctly, share with family |
| **Language preservationists** | Document and standardize Kriolu text |
| **Translators** | English → Kriolu with quality assurance |
| **Linguists & researchers** | Corpus building, dialect documentation |
| **Community members** | Access Kriolu content in their preferred dialect |

---

## Architecture

```
┌─────────────────────────────────────────────────────────────┐
│                       Papia Studio                          │
├─────────────────────────────┬───────────────────────────────┤
│         Papia ASR           │           Skrebe              │
│                             │                               │
│  ┌───────────────────────┐  │  ┌─────────────────────────┐  │
│  │ Electron Desktop App  │  │  │   Next.js Web App       │  │
│  └───────────┬───────────┘  │  └───────────┬─────────────┘  │
│              │ ZeroMQ       │              │                │
│  ┌───────────▼───────────┐  │  ┌───────────▼─────────────┐  │
│  │ Python Inference      │  │  │   text-core utilities   │  │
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

> Full architecture details: [`CLAUDE.md`](../../CLAUDE.md)

---

## Language Context

**Kriolu** (Kabuverdianu) is the Cape Verdean Creole language (ISO 639-3: `kea`).

**ALUPEC** (Alfabeto Unificado para a Escrita do Caboverdiano) is the unified alphabet for writing Kriolu, officially recognized by Resolução n.º 48/2005.

**Challenges:**
- Low-resource language — limited digital tools and training data
- Multiple dialects across islands (Brava, Badiu, Sampadjudu)
- Portuguese influence creates calque risk in translations
- Community needs tools that respect linguistic diversity

> Full terminology: [`docs/glossary.md`](../../docs/glossary.md)

---

## Roadmap

> Detailed roadmap: [`docs/skrebe/00-mvp/roadmap.md`](../../docs/skrebe/00-mvp/roadmap.md)

### Current State

- **Phase 1 (Trust Guards): Complete** — ALUPEC linting, glossary enforcement, preservation checks
- Skrebe editor functional with split-view, local storage, and quality highlighting

### Upcoming

- Phase 2: Suggestions engine + version snapshots
- Phase 3: Segment approvals + translation memory
- Future: Community features, Papia ASR → Skrebe transcript handoff
