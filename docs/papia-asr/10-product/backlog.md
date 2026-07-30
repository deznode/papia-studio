# Papia ASR — Backlog

All deferred work, open questions, and future capabilities for Papia ASR, organized into actionable themes. Each theme includes cross-references to source documents.

**Purpose:** Capture everything so nothing is lost. Themes are roughly ordered by dependency but not strictly prioritized.

**Last reviewed:** 2026-03-02

---

## Theme 1: E2E Integration Validation

The highest-priority gap: the full recording-to-transcript pipeline has never been tested end-to-end.

### What

- Start the FastAPI inference server locally
- Open `/papia` in the browser, click Record, speak, stop, receive a transcript
- Diagnose and fix any bugs in the pipeline (audio format, CORS, API contract mismatches)
- Validate error states: mic permission denied, backend unavailable, transcription failure

### Key Facts

- All UI components exist: RecordButton, TranscriptPanel, BackendToggle, AudioVisualizer, RecordingTimer, ErrorState
- All hooks exist: `useAudioRecorder`, `useTranscribe`, `useAudioAnalysis`
- FastAPI server exists with `POST /api/transcribe` and `GET /api/health` endpoints
- **Nothing has been wired together and tested as a complete flow**

### Open Questions

- Does the audio format from `MediaRecorder` match what the FastAPI endpoint expects?
- Are CORS headers configured correctly for `localhost:3001` → `localhost:8000`?
- Does the waveform visualizer work with live audio input?

### Source Documents

- [`20-architecture/web-first-plan.md`](../20-architecture/web-first-plan.md) — Implementation plan with phase breakdown
- [`20-architecture/ui-design-papia-asr.md`](../20-architecture/ui-design-papia-asr.md) — UI spec with component states and error flows
- [P1-001 to P1-004](../../stories/asr-integration.md) — User stories for ASR integration validation

---

## Theme 2: Inference Testing

Add test coverage to `packages/inference`, which currently has zero tests.

### What

- pytest suite for the FastAPI HTTP server
- Health endpoint test: `GET /api/health` returns model info and status
- Transcribe endpoint test: `POST /api/transcribe` with a fixture `.wav` file returns valid JSON
- Transcriber unit tests: mock the model, verify audio processing logic
- CI integration: tests run on PR via GitHub Actions

### Key Facts

- `packages/inference/src/http_server.py` — FastAPI server
- `packages/inference/src/transcriber.py` — Platform-aware wrapper
- No existing test files in the inference package
- The `whisper-large-v3-mlx` model is ~3GB — tests must mock the model or use a tiny fixture

### Open Questions

- Fixture audio: use a short `.wav` of silence, or a real speech sample?
- Should tests require a GPU/Apple Silicon, or mock the inference layer?
- Integration test: spin up the server in a subprocess and hit it with `httpx`?

### Source Documents

- [P1-003](../../stories/asr-integration.md) — "Inference package needs test coverage" story

---

## Theme 3: Cloud ASR (Modal)

Deploy a serverless GPU inference endpoint on Modal so users without local Python can use ASR.

### What

- Modal function wrapping `faster-whisper` with GPU acceleration
- HTTPS endpoint accepting audio uploads, returning JSON transcripts
- Wire the `BackendToggle` component ("Local / Cloud" switch) to route requests
- Health check / availability probe for the cloud endpoint
- Cost monitoring (Modal charges per second of GPU use)

### Key Facts

- ADR-0007 specifies Modal as the cloud backend
- `BackendToggle` component already exists in the UI
- `faster-whisper` (not `mlx-whisper`) for Modal since it runs on NVIDIA GPUs
- Modal supports `gpu="T4"` or `gpu="A10G"` for Whisper inference

### Open Questions

- Cold start latency: acceptable for the UX? (Modal cold starts can be 10-30s)
- Authentication: how to prevent abuse of the public endpoint?
- Model size: `whisper-large-v3` vs. `whisper-small` for cost tradeoff?
- Should the endpoint accept streaming audio or only complete files?

### Source Documents

- [ADR-0007](../../adr/0007-asr-web-first-hybrid.md) — Web-first hybrid decision (specifies Modal)
- [`20-architecture/web-first-plan.md`](../20-architecture/web-first-plan.md) — Phase 2: cloud inference
- [P3-001 to P3-003](../../stories/asr-cloud.md) — Cloud ASR user stories

---

## Theme 4: Data Collection Pipeline

Build the data preparation pipeline for fine-tuning a Kriolu-specific ASR model.

### What

- Download and segment GRN Bible audio (Gold Standard: ~20 hours aligned Kabuverdianu)
- Montreal Forced Aligner (MFA) for sentence-level segmentation using Portuguese acoustic model
- ALUPEC text normalization script (etymological → ALUPEC spelling)
- Pronunciation dictionary for MFA (Kriolu phoneme mappings)
- Audio processing: resampling, noise reduction, VAD-based splitting

### Key Facts

- `packages/data-pipeline` exists as a scaffold with `yt-dlp`, `librosa`, `soundfile`, and MFA dependencies
- GRN provides "Words of Life" and Bible stories in Kabuverdianu (Sotavento variety)
- Portuguese acoustic model is the closest available proxy for forced alignment
- The [technical strategy](../20-architecture/technical-strategy.md) outlines a 4-step bootstrapping protocol

### Open Questions

- GRN data licensing: can we use it for model training? (check terms)
- MFA quality with Portuguese model on Kriolu: how much manual correction needed?
- Synthetic data via MMS-TTS: worth the effort for vocabulary expansion?
- Storage and versioning for audio datasets (DVC? plain directories?)

### Source Documents

- [`20-architecture/technical-strategy.md`](../20-architecture/technical-strategy.md) — Data bootstrapping protocol (§3)
- [`30-research/kriolu-asr-research.md`](../30-research/kriolu-asr-research.md) — Research on data sources and alignment

---

## Theme 5: Model Fine-tuning

Fine-tune a Whisper model for Brava Kriolu using LoRA, producing a dialect-specific ASR model.

### What

- LoRA fine-tuning on `whisper-small` with Optuna hyperparameter optimization
- Evaluation harness: CER (not just WER) on held-out podcast data + native speaker review
- INT8 quantization for deployment (model size reduction from ~500MB to ~150MB)
- Dialect adapter pattern: separate `brava_adapter.bin` that can be swapped
- Experiment tracking with Weights & Biases

### Key Facts

- `packages/training` exists as a scaffold with PyTorch, PEFT, Optuna, and W&B dependencies
- Current inference uses generic `whisper-large-v3` with `pt` (Portuguese) language token
- LoRA reduces VRAM requirement from ~48GB to ~10GB (trainable on RTX 3090/4090 or cloud A10G)
- Research recommends targeting `q_proj` and `v_proj` modules with rank 32

### Open Questions

- Training data volume: is the Gold Standard (~20 hours) sufficient for `whisper-small`?
- Evaluation: automated metrics (CER/chrF) vs. human review vs. ALUPEC compliance?
- Cloud GPU rental: RunPod vs. Lambda Labs vs. Modal for training workloads?
- Model distribution: ship with the app or download on first use?

### Source Documents

- [`20-architecture/technical-strategy.md`](../20-architecture/technical-strategy.md) — Training strategy (§6), Optuna-LoRA config
- [`20-architecture/tech-stack-proposal.md`](../20-architecture/tech-stack-proposal.md) — Training pipeline stack, Optuna-LoRA config
- [`20-architecture/stack-recommendation.md`](../20-architecture/stack-recommendation.md) — Risk mitigation for model updates

---

## Theme 6: ASR-Skrebe Handoff

Connect Papia ASR output to Skrebe for a speak-then-edit workflow.

### What

- "Open in Editor" button on the transcript panel: creates a new `.papia.json` bundle from the transcript
- Transcript becomes the `source` (Kriolu speech → Kriolu text) or `target` depending on workflow
- Shared glossary: ASR output can be checked against the same ALUPEC word list as Skrebe
- Cross-product navigation: `/papia` → `/editor/[new-bundle-id]`

### Key Facts

- This is the original "separate products, shared platform" vision
- Skrebe already stores bundles in IndexedDB via Dexie
- The `.papia.json` bundle format has `source`, `target`, `segments`, `annotations`, `glossary` fields
- This theme depends on Theme 1 (E2E must work first)

### Open Questions

- Should ASR → Skrebe be an explicit user action ("Open in Editor") or automatic?
- What happens to the audio recording? Store it in the bundle? Download only?
- Is the transcript Kriolu-to-Kriolu (transcription polish) or Kriolu-to-English (translation)?
- How to handle partial transcripts (user stops mid-sentence)?

### Source Documents

- [Skrebe backlog Theme 7](../../skrebe/10-product/backlog.md#theme-7-asr-skrebe-integration) — Cross-reference: ASR-Skrebe integration from the Skrebe side
- [P1-001 to P1-004](../../stories/asr-integration.md) — User stories for ASR integration
- [`90-archive/merger-v0.md`](../../skrebe/90-archive/merger-v0.md) — Original vision for ASR + Skrebe as complementary products

---

## Cross-Reference: Skrebe Backlog

Several Skrebe backlog themes overlap with Papia ASR work:

| Skrebe Theme                                                                                         | Overlap                            |
| ---------------------------------------------------------------------------------------------------- | ---------------------------------- |
| [Theme 7: ASR-Skrebe Integration](../../skrebe/10-product/backlog.md#theme-7-asr-skrebe-integration) | Direct counterpart to Theme 6 here |
| [P1 Stories: ASR Integration](../../stories/asr-integration.md)                                      | E2E validation, inference tests    |
| [P3 Stories: ASR Cloud](../../stories/asr-cloud.md)                                                  | Modal deployment                   |

---

## Cross-Reference: Architecture Documents

| Document                                                                | Supports Themes                    |
| ----------------------------------------------------------------------- | ---------------------------------- |
| [`web-first-plan.md`](../20-architecture/web-first-plan.md)             | 1, 3                               |
| [`ui-design-papia-asr.md`](../20-architecture/ui-design-papia-asr.md)   | 1                                  |
| [`technical-strategy.md`](../20-architecture/technical-strategy.md)     | 4, 5 (linguistics, data, training) |
| [`tech-stack-proposal.md`](../20-architecture/tech-stack-proposal.md)   | 5 (training pipeline)              |
| [`stack-recommendation.md`](../20-architecture/stack-recommendation.md) | 5 (inference engines)              |

---

## Cross-Reference: Research Documents

| Document                                                          | Supports Themes |
| ----------------------------------------------------------------- | --------------- |
| [`kriolu-asr-research.md`](../30-research/kriolu-asr-research.md) | 4, 5            |
