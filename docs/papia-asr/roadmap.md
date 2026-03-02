# Papia ASR — Roadmap

**Last updated:** 2026-03-02

Papia ASR is offline speech recognition for Cape Verdean Kriolu (Brava dialect). It's part of the Papia Studio suite alongside [Skrebe](../skrebe/roadmap.md) (the translation editor).

---

## Current State: Phase 1 Partial (Post-Pivot)

[ADR-0007](../adr/0007-asr-web-first-hybrid.md) pivoted ASR from an Electron desktop app to a **web-first hybrid architecture** (February 2026). The UI components and backend server are built, but the full recording-to-transcript flow has never been validated end-to-end.

### What's Built

| Layer | Component | Status |
|-------|-----------|--------|
| **Web UI** | `/papia` route in `skrebe-web` | Built |
| **Components** | RecordButton, TranscriptPanel, BackendToggle, AudioVisualizer, RecordingTimer, ErrorState | Built |
| **Hooks** | `useAudioRecorder`, `useTranscribe`, `useAudioAnalysis` | Built |
| **Inference Server** | FastAPI on port 8000 (`packages/inference/src/http_server.py`) | Built |
| **Transcriber** | Platform-aware wrapper: `mlx-whisper` (Apple Silicon) / `faster-whisper` (CUDA/CPU) | Built |
| **Legacy Server** | ZeroMQ server (`server.py`) — kept for potential Electron revival | Dormant |

### Critical Gap

**E2E never tested.** The individual pieces exist but no one has clicked Record → spoken → received a transcript through the full pipeline. This is the highest-priority gap (tracked as P1-001 in [Skrebe backlog Theme 7](../skrebe/10-product/backlog.md#theme-7-asr-skrebe-integration)).

### What's Not Built

- Cloud inference (Modal serverless GPU endpoint)
- Data collection pipeline (GRN Bible audio, MFA alignment)
- Fine-tuned model (LoRA on `whisper-small` for Brava Kriolu)
- ASR → Skrebe handoff ("Open in Editor" flow)

---

## What's Next

The immediate priority is validating the existing stack end-to-end before building new capabilities.

### Backlog Themes

All deferred work is captured in the [Papia ASR Backlog](./10-product/backlog.md):

| # | Theme | Scope |
|---|-------|-------|
| 1 | [E2E Integration Validation](./10-product/backlog.md#theme-1-e2e-integration-validation) | Live recording → transcription test, bug diagnosis |
| 2 | [Inference Testing](./10-product/backlog.md#theme-2-inference-testing) | pytest for health endpoint + transcribe with fixture audio |
| 3 | [Cloud ASR (Modal)](./10-product/backlog.md#theme-3-cloud-asr-modal) | Deploy serverless GPU endpoint, wire BackendToggle |
| 4 | [Data Collection Pipeline](./10-product/backlog.md#theme-4-data-collection-pipeline) | GRN Bible audio, MFA alignment, pronunciation dictionary |
| 5 | [Model Fine-tuning](./10-product/backlog.md#theme-5-model-fine-tuning) | LoRA on whisper-small, Optuna HPO, evaluation harness |
| 6 | [ASR-Skrebe Handoff](./10-product/backlog.md#theme-6-asr-skrebe-handoff) | "Open in Editor" flow |

Themes are roughly ordered by dependency (E2E first, fine-tuning last), but not strictly prioritized.

### Known Risks

| Risk | Impact | Status |
|------|--------|--------|
| E2E pipeline never validated | Critical | Open — Theme 1 |
| Inference package has zero tests | High | Open — Theme 2 |
| No Kriolu-specific model (using generic `pt` token) | High | Open — Theme 5 |
| Cloud endpoint not deployed | Medium | Open — Theme 3 |

---

## Architecture

Per [ADR-0007](../adr/0007-asr-web-first-hybrid.md), Papia ASR uses a web-first hybrid architecture:

```
Browser (skrebe-web /papia) ─┬─[local]─> FastAPI localhost:8000
                             │           └── mlx-whisper / faster-whisper
                             └─[cloud]─> Modal HTTPS endpoint (not yet deployed)
                                         └── faster-whisper (GPU)
```

The Electron desktop app (`packages/desktop`) is deprioritized. Pre-pivot architecture docs are preserved with "partially superseded" banners in [`20-architecture/`](./20-architecture/).

---

## Key Documents

| Document | Purpose |
|----------|---------|
| [Backlog](./10-product/backlog.md) | 6 themes with scope and cross-references |
| [Web-First Plan](./20-architecture/web-first-plan.md) | Implementation plan for the post-pivot architecture |
| [UI Design](./20-architecture/ui-design-papia-asr.md) | UI spec for the `/papia` route |
| [Kriolu ASR Research](./30-research/kriolu-asr-research.md) | Linguistic analysis and research notes |
| [ADR-0007](../adr/0007-asr-web-first-hybrid.md) | Web-first hybrid architecture decision |

### Pre-Pivot Docs (Partially Superseded)

These contain valuable research on linguistics, data strategy, and model training, but their desktop architecture sections are outdated:

| Document | Still Current | Outdated |
|----------|---------------|----------|
| [Technical Strategy](./20-architecture/technical-strategy.md) | Linguistics, data bootstrapping, training, risks | Electron/sidecar architecture |
| [Stack Recommendation](./20-architecture/stack-recommendation.md) | Inference engines, training pipeline | Electron/PyInstaller/ZeroMQ |
| [Tech Stack Proposal](./20-architecture/tech-stack-proposal.md) | Training pipeline, data processing | Electron/ZeroMQ/SQLite |

---

## Architecture Decision Records

| ADR | Decision | Impact on ASR |
|-----|----------|---------------|
| 0001 | Hybrid pnpm + uv monorepo | Active — ASR uses both package managers |
| 0003 | ZeroMQ IPC | Superseded by 0007 |
| 0007 | Web-first hybrid ASR | Active — defines current architecture |
