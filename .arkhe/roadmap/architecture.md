# Architecture

## Tech Stack

| Layer | Technology |
|-------|-----------|
| Frontend | Next.js 15, React 19, TypeScript strict |
| Editor | CodeMirror 6 with @lezer/markdown |
| Styling | Tailwind CSS 4, oklch() color system |
| Storage | IndexedDB via Dexie (local-first) |
| LLM | Google Gemini via Vercel AI SDK |
| ASR Backend | FastAPI, mlx-whisper (Apple Silicon) / faster-whisper |
| ASR Cloud | Modal serverless GPU (planned) |
| Deployment | Fly.io (containerized, auto-stop) |
| JS Package Manager | pnpm workspaces |
| Python Package Manager | uv workspaces |
| Testing | Vitest (TS), pytest (Python), Playwright (E2E) |
| Linting | ESLint (TS), Ruff (Python) |

## Modules

| Package | Status | Purpose |
|---------|--------|---------|
| `packages/skrebe-web` | Production Ready | Next.js web app (Skrebe + Papia ASR UI) |
| `packages/text-core` | Tested | Shared TS lib: bundle types, ALUPEC linter, QC pipeline |
| `packages/inference` | API Ready | Python FastAPI ASR server |
| `packages/data-pipeline` | Service Layer | Dictionary extraction from PDF (Docling) |
| `packages/training` | Stub | LoRA fine-tuning scaffold (deps only) |
| `packages/desktop` | Stub (Deprioritized) | Electron app, superseded by web-first (ADR-0007) |

## Architectural Spine (Four Primitives)

Per ADR-0005, all features attach to these permanent primitives:

1. **Document Bundle** (`.papia.json` v0.2) — canonical artifact with source, target, segments, annotations, versions, glossary, review log
2. **Checks Pipeline** — pluggable linting producing structured annotations (ALUPEC, glossary, preservation)
3. **Suggestions Engine** — `suggest(span, context) -> Candidate[]` contract (heuristic + LLM sources)
4. **Review Log** — every user action logged for future TM, eval, and fine-tuning

## Communication Flows

### Skrebe (Translation Editor)
```
Browser <--> Next.js API Routes <--> Vercel AI SDK (Google Gemini)
         \--> IndexedDB (Dexie) for local storage
```

### Papia ASR (Speech Recognition)
```
Browser (/papia) --[local]--> FastAPI localhost:8000 (mlx-whisper)
                 --[cloud]--> Modal HTTPS endpoint (faster-whisper GPU)
```

## Key Patterns

- **Local-first storage**: All data in IndexedDB, export via `.papia.json` bundles
- **Server-side LLM proxy**: API routes at `/api/translate` and `/api/suggest` keep keys server-side
- **ALUPEC word list validation**: 3,653 entries from Peace Corps dictionary + user dictionary
- **Dialect-aware rules**: All linting rules respect Sotavento/Barlavento preference
- **oklch() design tokens**: Perceptual uniformity with light/dark mode via `.dark` class

## Key ADRs

| ADR | Decision |
|-----|----------|
| 0001 | Hybrid pnpm + uv monorepo |
| 0002 | CodeMirror 6 editor |
| 0004 | Local-first IndexedDB via Dexie |
| 0005 | Four Primitives architecture |
| 0006 | Word list validation for digraph rules |
| 0007 | Web-first hybrid ASR (supersedes ZeroMQ/Electron) |
| 0008 | English UI labels for MVP |
