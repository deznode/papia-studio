# Papia ASR — Roadmap

**Last updated:** 2026-05-05

Papia ASR is offline speech recognition for Cape Verdean Kriolu. It's part of the Papia Studio suite alongside [Skrebe](../skrebe/roadmap.md) (the translation editor).

---

## Current State: Phase 1 Complete (Post-Pivot)

[ADR-0007](../adr/0007-asr-web-first-hybrid.md) pivoted ASR from an Electron desktop app to a **web-first hybrid architecture** (February 2026). Phase 1 (local FastAPI + web UI) is complete and validated end-to-end (spec 018).

### What's Built

| Layer                | Component                                                                                 | Status  |
| -------------------- | ----------------------------------------------------------------------------------------- | ------- |
| **Web UI**           | `/papia` route in `skrebe-web`                                                            | Built   |
| **Components**       | RecordButton, TranscriptPanel, BackendToggle, AudioVisualizer, RecordingTimer, ErrorState | Built   |
| **Hooks**            | `useAudioRecorder`, `useTranscribe`, `useAudioAnalysis`                                   | Built   |
| **Inference Server** | FastAPI on port 8000 (`packages/inference/src/http_server.py`)                            | Built   |
| **Transcriber**      | Platform-aware wrapper: `mlx-whisper` (Apple Silicon) / `faster-whisper` (CUDA/CPU)       | Built   |
| **Legacy Server**    | ZeroMQ server (`server.py`) — kept for potential Electron revival                         | Dormant |

### What's Not Built

- **Cloud inference** (Modal serverless GPU endpoint) — Theme 3
- **Audio data pipeline** (GRN Bible audio download, MFA alignment, ALUPEC transcript normalization, MMS-TTS synthesis, weak-supervision loop) — Theme 4. **0% built.** See [Important Nuance](#important-nuance-asr-data-pipeline-vs-alupec-dictionary-pipeline) below.
- **Fine-tuned model** (LoRA on `whisper-small` or `whisper-large-v3` for Brava Kriolu) — Theme 5. `packages/training/src/` contains only `__init__.py`. **Parked** as of 2026-05-05 — see [Parked Themes](#parked-themes) below.
- **ASR → Skrebe handoff** ("Open in Editor" flow) — Theme 6

#### Important Nuance: ASR data pipeline vs ALUPEC dictionary pipeline

The package `packages/data-pipeline/` exists and has 1209 lines of Python plus 1505 lines of tests, but it is **not** the Theme 4 audio pipeline. It is the **ALUPEC dictionary** pipeline:

- **Actual scope:** Docling-based PDF extraction of the Peace Corps Kriolu→English dictionary, ALUPEC normalization, POS tagging, gloss-leakage cleanup, typed-variant classification (ADR-0011 Phase 0/1/2). Produces `alupec-wordlist.json` consumed by `@papia/text-core` for the linter.
- **Vestigial deps:** `pyproject.toml` lists `librosa`, `soundfile`, `pydub`, and an optional `mfa` extra with `montreal-forced-aligner`. **None of these are imported anywhere in the codebase** — confirmed via repo-wide grep on 2026-05-05. They were declared during the original Electron-era roadmap and never wired up.
- **Implication:** Future Theme 4 audio work should either (a) live in a new `packages/asr-data-pipeline/` to avoid the naming collision, or (b) clearly partition `packages/data-pipeline/src/` with `audio/` and `dictionary/` subdirectories. Either way, none of the existing dictionary code is reusable for audio bootstrapping.

---

## What's Next

The immediate priority is validating the existing stack end-to-end before building new capabilities.

### Backlog Themes

All deferred work is captured in the [Papia ASR Backlog](./10-product/backlog.md):

| #   | Theme                                                                                    | Scope                                                      |
| --- | ---------------------------------------------------------------------------------------- | ---------------------------------------------------------- |
| 1   | [E2E Integration Validation](./10-product/backlog.md#theme-1-e2e-integration-validation) | Live recording → transcription test, bug diagnosis         |
| 2   | [Inference Testing](./10-product/backlog.md#theme-2-inference-testing)                   | pytest for health endpoint + transcribe with fixture audio |
| 3   | [Cloud ASR (Modal)](./10-product/backlog.md#theme-3-cloud-asr-modal)                     | Deploy serverless GPU endpoint, wire BackendToggle         |
| 4   | [Data Collection Pipeline](./10-product/backlog.md#theme-4-data-collection-pipeline)     | GRN Bible audio, MFA alignment, pronunciation dictionary   |
| 5   | [Model Fine-tuning](./10-product/backlog.md#theme-5-model-fine-tuning)                   | LoRA on whisper-small, Optuna HPO, evaluation harness      |
| 6   | [ASR-Skrebe Handoff](./10-product/backlog.md#theme-6-asr-skrebe-handoff)                 | "Open in Editor" flow                                      |

Themes are roughly ordered by dependency (E2E first, fine-tuning last), but not strictly prioritized.

### Parked Themes

#### Theme 5: Model Fine-tuning — **Parked (2026-05-05)**

**Decision:** Parked, not abandoned. The `pt`-token Whisper baseline is "demo-grade" — good enough for spec 018's live E2E validation, not good enough to ship as a Brava-dialect ASR product. Quality gap is real (the model literally has no Kriolu language token; it pattern-matches to Portuguese), but the path to close it is the longest single arc in the project and isn't currently the rational next thing.

**Honest current state (as of 2026-05-05):**

- `packages/training/src/` contains only `__init__.py`. Zero training code, zero harness, zero W&B project, zero baseline.
- Theme 4 (audio data pipeline) is also 0% built and is a hard prerequisite — see "Important Nuance" above for the package-name confusion.
- `packages/training/pyproject.toml` declares `torch`, `peft`, `optuna`, `datasets`, `evaluate`, `jiwer`, `wandb` deps but nothing imports them.

**What "Theme 5 done" would mean concretely:**

A binary `brava_adapter.bin` (≤150MB after INT8 quant) loaded by `transcriber.py` instead of vanilla `whisper-large-v3` with the `pt` token, producing transcripts that:

- Output ALUPEC orthography (not Portuguese-style spellings)
- Don't hallucinate English/Portuguese translations
- Hit acceptable CER on a held-out set + pass native-speaker review on a Brava-dialect podcast

**Realistic effort breakdown** (stripping the rosy phrasing from `kriolu-asr-research.md`'s 6-month solo-founder roadmap):

| Workstream                                                                                         | Coding effort                          | Wall-clock             | $ cost (GPU rental)         | Non-engineering blockers                                   |
| -------------------------------------------------------------------------------------------------- | -------------------------------------- | ---------------------- | --------------------------- | ---------------------------------------------------------- |
| **Theme 4 prerequisite** (GRN download, MFA, ALUPEC text normalizer, MMS-TTS synth, manual MFA QA) | ~50–85h                                | 2–4 weeks              | $0 until rental             | GRN license clarification                                  |
| Cloud GPU env setup (RunPod/Lambda)                                                                | ~4h                                    | 1 day                  | ~$0–10                      | Account + payment                                          |
| Optuna-LoRA harness on `whisper-small`                                                             | ~16–24h                                | 1 week                 | ~$10–30                     | None                                                       |
| Baseline run + CER eval                                                                            | ~8–16h coding + 12–24h GPU             | 1 week                 | ~$15–40                     | None                                                       |
| Pseudo-labeling Teacher→Student loop                                                               | ~16–24h                                | 2 weeks (iterative)    | ~$50–150                    | None                                                       |
| Scale-up to `whisper-large-v3` Optuna-LoRA                                                         | ~16–24h coding + 24–48h GPU            | 1–2 weeks              | ~$50–120                    | None                                                       |
| Quantize INT8 + MLX format conversion                                                              | ~4–8h                                  | 2 days                 | ~$5                         | None                                                       |
| **Native-speaker eval round**                                                                      | engineering ~4h, **human time: weeks** | weeks                  | $0 (or compensation budget) | **Coordination with Brava community — real and unscoped**  |
| Wire fine-tuned weights into `transcriber.py`                                                      | ~2–4h                                  | half day               | $0                          | None                                                       |
| **Model release ceremony**                                                                         | ~8h                                    | 1 week                 | $0                          | **Community license, dialect-bias messaging, attribution** |
| **Theme 5 subtotal (no Theme 4)**                                                                  | **~70–110h coding**                    | **6–10 weeks elapsed** | **~$130–350**               | Two big non-engineering items                              |
| **Combined Theme 4 + Theme 5**                                                                     | **~120–195h coding**                   | **2–3 months elapsed** | **~$130–350 + storage**     | License, MFA QA, community eval, bias messaging            |

**Cost figures don't cover:**

- **Iteration count.** Above assumes 2–3 training cycles total. Real low-resource ASR work typically needs 5–10 cycles to stabilize CER. Triple the GPU spend.
- **Storage.** ~70–100GB of aligned audio + intermediates. Negligible if local; DVC + cloud bucket ~$5–10/mo if remote.
- **Native-speaker compensation.** The roadmap's "soft launch to Brava community groups" implies unpaid evaluation. If you compensate evaluators (which you should for rigor), that's a real budget line not in the GPU number.

**What deferring buys:**

1. The "no Kriolu-specific model" risk stays Open at High impact in the register. That's an honest acknowledgement, not new debt.
2. `/papia` route stays a tech demo, not a product. Acceptable if Skrebe is the main product and ASR is a side-experiment.
3. Preserves optionality — Theme 5 can come off the shelf when one of the trigger conditions below fires.

**Trigger conditions to un-park:**

| Trigger                                                                           | Why it matters                                                                               |
| --------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------- |
| Partner / NGO with audio data + community ties                                    | Unlocks Theme 4 prerequisite without solo data scraping; addresses data sovereignty concerns |
| Grant or sponsor covering GPU + native-speaker eval costs                         | Removes the $130–350+ / weeks-of-coordination friction                                       |
| Clear product-market signal that ASR quality is the actual blocker for adoption   | E.g., a translator pulling for it, a content team requesting batch transcription             |
| ASR becomes the primary product surface (e.g., podcast or radio archive use case) | Currently Skrebe is the primary surface; ASR is `/papia` adjacent                            |

**What does NOT trigger un-parking:**

- "It would be nice to have" — that level of pull doesn't justify a 2–3 month arc.
- ASR-2 or ASR-3 shipping — neither improves transcription quality; both run the same `pt`-token Whisper baseline.

### Known Risks

| Risk                                                | Impact | Status                                                                                                       |
| --------------------------------------------------- | ------ | ------------------------------------------------------------------------------------------------------------ |
| ~~E2E pipeline never validated~~                    | —      | **Closed** — spec 018 live E2E test                                                                          |
| ~~Inference package has zero tests~~                | —      | **Closed** — 2 pytest files (spec 018)                                                                       |
| No Kriolu-specific model (using generic `pt` token) | High   | **Open — Theme 5 parked 2026-05-05.** See [Parked Themes](#parked-themes) for trigger conditions to un-park. |
| Cloud endpoint not deployed                         | Medium | Open — Theme 3                                                                                               |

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

| Document                                                    | Purpose                                             |
| ----------------------------------------------------------- | --------------------------------------------------- |
| [Backlog](./10-product/backlog.md)                          | 6 themes with scope and cross-references            |
| [Web-First Plan](./20-architecture/web-first-plan.md)       | Implementation plan for the post-pivot architecture |
| [UI Design](./20-architecture/ui-design-papia-asr.md)       | UI spec for the `/papia` route                      |
| [Kriolu ASR Research](./30-research/kriolu-asr-research.md) | Linguistic analysis and research notes              |
| [ADR-0007](../adr/0007-asr-web-first-hybrid.md)             | Web-first hybrid architecture decision              |

### Pre-Pivot Docs (Partially Superseded)

These contain valuable research on linguistics, data strategy, and model training, but their desktop architecture sections are outdated:

| Document                                                          | Still Current                                    | Outdated                      |
| ----------------------------------------------------------------- | ------------------------------------------------ | ----------------------------- |
| [Technical Strategy](./20-architecture/technical-strategy.md)     | Linguistics, data bootstrapping, training, risks | Electron/sidecar architecture |
| [Stack Recommendation](./20-architecture/stack-recommendation.md) | Inference engines, training pipeline             | Electron/PyInstaller/ZeroMQ   |
| [Tech Stack Proposal](./20-architecture/tech-stack-proposal.md)   | Training pipeline, data processing               | Electron/ZeroMQ/SQLite        |

---

## Architecture Decision Records

| ADR  | Decision                  | Impact on ASR                           |
| ---- | ------------------------- | --------------------------------------- |
| 0001 | Hybrid pnpm + uv monorepo | Active — ASR uses both package managers |
| 0003 | ZeroMQ IPC                | Superseded by 0007                      |
| 0007 | Web-first hybrid ASR      | Active — defines current architecture   |
