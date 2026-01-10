# Skrebe Documentation

**Skrebe** (from Kriolu "skrebe" = to write) is a Markdown translation editor for English→Kriolu (ALUPEC orthography). It's part of the **Papia Studio** suite alongside Papia ASR (speech recognition). The MVP is a single-user, local-first web app with IndexedDB storage and `.papia.json` bundle export/import.

## Quick Start

1. **Building now?** Start with [`00-mvp/phase0.md`](./00-mvp/phase0.md) for the 3-step checklist
2. **Need the full spec?** See [`00-mvp/roadmap.md`](./00-mvp/roadmap.md) for phases 0–3
3. **Where does code go?** See [`20-architecture/project-structure.md`](./20-architecture/project-structure.md)

## Folder Structure

| Folder | Purpose |
|--------|---------|
| `00-mvp/` | Immediate work: phase0, roadmap, requirements, next-steps |
| `10-product/` | Product decisions: branding, features, priorities |
| `20-architecture/` | Technical decisions: structure, stack, integration |
| `30-research/` | Reference material: Kriolu resources, strategy alternatives |
| `90-archive/` | Historical docs preserved for context |

## MVP vs Later

**MVP (Phase 0–1):**
- Document bundle schema + IndexedDB storage
- CodeMirror split-view editor with autosave
- ALUPEC linter + glossary enforcement
- Export/import `.papia.json` bundles

**Later (Phase 2+):**
- Suggestions engine (LLM-powered alternatives)
- Translation memory from approvals
- Collaboration features
- Electron desktop app
- Fine-tuning pipeline

## Key Documents

- [`00-mvp/requirements.md`](./00-mvp/requirements.md) — Non-negotiable constraints
- [`00-mvp/next-steps.md`](./00-mvp/next-steps.md) — Action item checklist
- [`10-product/priority-framework.md`](./10-product/priority-framework.md) — What to build first
- [`20-architecture/integration-strategy.md`](./20-architecture/integration-strategy.md) — Web-first architecture
- [`30-research/kriolu-resources.md`](./30-research/kriolu-resources.md) — ALUPEC references
