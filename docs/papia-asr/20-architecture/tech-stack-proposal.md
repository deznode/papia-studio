# Tech Stack Proposal

> **Partially superseded** — [ADR-0007](../../adr/0007-asr-web-first-hybrid.md) pivoted ASR from Electron desktop to web-first hybrid.
>
> **Still current:** Inference engine comparison (`mlx-whisper`, `faster-whisper`), training pipeline (Optuna-LoRA, W&B), data processing stack (MFA, normalization).
> **Outdated:** Electron + Python sidecar pattern, PyInstaller packaging, ZeroMQ bridge, SQLite local DB — replaced by FastAPI HTTP server + Next.js `/papia` route + IndexedDB.
>
> _Original note — Updated December 2025: research-backed best practices for Apple Silicon Macs._

This technology stack proposal is designed for a **solo technical founder**. It prioritizes **development speed**, **macOS-first deployment** (M4 MacBook), and **offline privacy**, while minimizing the "DevOps tax" (complex infrastructure management).

The architecture follows a **"Local-First AI"** pattern: the heavy lifting happens on the user's device, not in the cloud.

## High-Level Architecture: The "Sidecar" Pattern

Instead of embedding the AI directly into the application logic, we separate the GUI (Frontend) from the AI Engine (Backend) but package them together.

- **Frontend (The Face):** Electron (React + TypeScript). Handles the UI, audio recording, and file management.
- **Backend (The Brain):** A Python executable running as a background process ("sidecar"). It loads the model and processes audio.
- **Communication:** ZeroMQ (ZMQ) or HTTP (`FastAPI`) over `localhost`.

## The Inference Engine (The Core)

This is the most critical decision. We need a model that is accurate for Kriolu but light enough to run on a MacBook Air or a standard Windows laptop.

**Recommendation (macOS/Apple Silicon):** `mlx-whisper`

For Apple Silicon Macs (M1/M2/M3/M4), `mlx-whisper` is significantly faster than `faster-whisper` or `insanely-fast-whisper`. It uses Apple's MLX framework, optimized for M-series chips.

| Feature      | Why this choice?    | Pros                                                                               | Cons                                                                                      |
| ------------ | ------------------- | ---------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------- |
| Base Model   | Whisper Large-v3    | Built-in multilingual support handles Kriolu/Portuguese code-switching natively.   | Prone to "hallucinations" (outputting translation instead of transcription) if not tuned. |
| Engine       | MLX (Apple Silicon) | Native Metal acceleration, ~2-3x faster than CTranslate2 on M-series.              | macOS-only (requires Apple Silicon).                                                      |
| Quantization | INT8/INT4           | Reduces memory usage significantly, making Large-v3 runnable on 8GB M-series Macs. | Slight theoretical drop in accuracy, though usually negligible for speech tasks.          |

**Sources:**

- [Modal.com: Choosing between Whisper variants](https://modal.com/blog/choosing-whisper-variants) (Nov 2025)
- [mlx-whisper on PyPI](https://pypi.org/project/mlx-whisper/)
- [Mac M4 Whisper Benchmarks](https://dev.to/theinsyeds/whisper-speech-recognition-on-mac-m4-performance-analysis-and-benchmarks-2dlp)

**Fallback (Windows/Linux):** `faster-whisper` (CTranslate2)

For non-Mac platforms, `faster-whisper` remains the best choice. It uses CTranslate2, a fast inference engine for Transformer models that supports 8-bit quantization.

## The Application Framework (Desktop)

**Recommendation:** Electron + Python Sidecar

- **Frontend:** Electron (using React + Tailwind CSS)
- **Backend:** Python (packaged with `PyInstaller`)
- **Bridge:** ZeroMQ (ZMQ) (Request-Reply pattern)

**How it works:**

1. User clicks "Record" in Electron.
2. Electron captures raw audio bytes.
3. Electron sends audio chunks via ZMQ to the hidden Python process.
4. Python runs the audio through `mlx-whisper` (macOS) or `faster-whisper` (fallback).
5. Python sends text back to Electron to display.

**Pros:**

- **Python Power:** You can use the entire Python data science ecosystem (Pandas, NumPy, Torch) without rewriting ML logic in JavaScript/C++.
- **macOS-First:** Optimized for Apple Silicon with `mlx-whisper`, with future Windows/Linux support via `faster-whisper`.
- **Solo-Founder Friendly:** No need to learn Swift (macOS) or C# (Windows) deep native APIs.

**Cons:**

- **Binary Size:** The installer will be large (~2GB) because it bundles the Model + Python Interpreter + Electron.
- **Memory:** Electron is RAM-heavy (Chromium based).

## The Training Pipeline (The "Factory")

This runs on your development machine (or a cloud GPU rental), not the user's device.

**Recommendation:** Hugging Face Transformers + PEFT (Optuna-LoRA)

- **Technique:** Optuna-LoRA. Combines LoRA (Low-Rank Adaptation) with Optuna hyperparameter optimization for better results on low-resource languages.
- **Hardware Req:** Fits on a single NVIDIA RTX 3090/4090 (24GB VRAM) or cloud GPU (RunPod A10G ~$0.50/hr). No need for expensive H100 clusters.
- **Tracking:** Weights & Biases (W&B) (Free for individuals). Essential to visualize loss curves and ensure the model isn't overfitting to the Brava dialect.

**Research Sources:**

- [Optuna-LoRA for Low-Resource ASR](https://www.mdpi.com/2076-3417/15/24/13090) (MDPI Dec 2025)
- [Scottish Gaelic Practitioner's Guide](https://www.isca-archive.org/interspeech_2025/klejch25_interspeech.pdf) (Interspeech 2025)

**Optuna-LoRA Configuration:**

```python
lora_config:
  r: 32  # Rank (Optuna can tune this: 8-64)
  lora_alpha: 64
  target_modules: ["q_proj", "v_proj"]  # Research-validated
  dropout: 0.05

training:
  optimizer: "adamw"
  learning_rate: 1e-4  # Research-recommended starting point
  use_optuna: true     # Hyperparameter optimization
  optuna_trials: 20    # Tune lr, rank, dropout
```

**Pros:**

- **Cost:** Fine-tuning costs pennies per hour on rental clouds (e.g., Lambda Labs, RunPod).
- **Modularity:** You can train different "adapters" for different dialects (e.g., `brava_adapter.bin`, `santiago_adapter.bin`) and let the user switch between them in the app without downloading a new 3GB base model.
- **Optimized:** Optuna automatically finds the best hyperparameters for your specific dataset.

## Data Processing Stack

Before training, you need to clean and align data.

**Recommendation:**

- **Alignment:** Montreal Forced Aligner (MFA)
  - _Use:_ Forces audio to align with text timestamps. Critical for chopping long radio archives into 10-second training chunks.

- **Normalization:** Custom Python Script (Regex)
  - _Use:_ Enforce ALUPEC standards (e.g., converting "casa" -> "kaza") before the AI sees the text.

- **Labeling:** Label Studio
  - _Use:_ A simple UI to manually correct transcripts. You will spend 50% of your time here.

## Summary of the Stack

| Component            | Technology                           | Role                                                |
| -------------------- | ------------------------------------ | --------------------------------------------------- |
| Frontend UI          | Electron (React)                     | The visual interface and audio capture.             |
| App Backend          | Python (packaged with `PyInstaller`) | The hidden worker that runs the AI.                 |
| Package Manager      | `uv` (Python), `pnpm` (Node)         | Fast, modern package management.                    |
| IPC Bridge           | ZeroMQ                               | Fast communication between UI and Python.           |
| Inference (macOS)    | `mlx-whisper`                        | Apple Silicon optimized speech-to-text.             |
| Inference (fallback) | `faster-whisper`                     | CTranslate2-based for Windows/Linux.                |
| Model Format         | MLX / CTranslate2 (INT8)             | Optimized model weights for consumer hardware.      |
| Training             | PyTorch + Optuna-LoRA                | Hyperparameter-optimized fine-tuning on Brava data. |
| Database             | SQLite (Local)                       | Storing user transcripts and history locally.       |

## Risk Mitigation: The "Update" Problem

**Problem:** A 2GB app is hard to update frequently.

**Solution:** Build a "Model Manager" in the app.

- Ship the app with a small "Base" model.
- The app checks a JSON file on GitHub/S3 for new LoRA adapters.
- It downloads _only_ the new adapter (~50MB) rather than the full app.

## Why This Fails (and How to Fix It)

- **Failure Mode:** The Python backend fails to launch on user machines due to missing AVX instructions or OS nuances.
- **Fix:** Use GitHub Actions to build the `PyInstaller` binaries on clean Windows/Mac runners to ensure compatibility. Do not ship binaries built on your personal dev machine.
