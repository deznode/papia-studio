# Stack Recommendation

> **Partially superseded** — [ADR-0007](../../adr/0007-asr-web-first-hybrid.md) pivoted ASR from Electron desktop to web-first hybrid.
>
> **Still current:** Inference engine recommendations (`mlx-whisper`, `faster-whisper`), training pipeline (Optuna-LoRA), risk mitigation.
> **Outdated:** Electron + Python sidecar architecture, PyInstaller packaging, ZeroMQ IPC — replaced by FastAPI HTTP server + Next.js `/papia` route.
>
> _Original note — Updated December 2025: research-backed best practices including `mlx-whisper`, `uv`, and Optuna-LoRA._

Based on the deep research into both the **Electron/Python** (original proposal) and **Kotlin Multiplatform (KMP)** stacks, I strongly recommend the **Electron + Python** stack for your Minimum Viable Product (MVP).

While KMP is architecturally superior for _mobile_ code sharing, the **Electron + Python** stack is significantly better suited for an **AI-heavy, desktop-first** application built by a **solo founder**.

The following analysis details why this is the case and how to execute it.

## The Verdict: Choose Electron + Python

### Why not KMP? (The "AI Friction" Problem)

Kotlin Multiplatform is excellent for sharing _business logic_ (networking, databases), but it struggles with _local AI inference_.

- **The Ecosystem Gap:** The machine learning world speaks Python. To run Whisper in KMP, you would have to use **JNI (Java Native Interface)** to wrap C++ libraries (`whisper.cpp`). This forces you to manage complex native build chains for Windows (`.dll`), macOS (`.dylib`), and Linux (`.so`).
- **The Iteration Tax:** You will be fine-tuning your models in Python (using PyTorch/LoRA). If you use KMP, every time you update your model, you must convert it to a C++ compatible format (GGUF/CoreML) and test it across three operating systems. With a Python backend, you simply swap the model file.
- **Audio Complexity:** As research snippet highlights, audio capture in KMP Desktop is fragmented (often falling back to `javax.sound`), whereas Python has battle-tested, cross-platform wrappers like `sounddevice` or `PyAudio`.

### Why Electron + Python? (The "Solo Founder" Advantage)

- **Native ML Support:** You can run `mlx-whisper` (for Apple Silicon) or `faster-whisper` (for other platforms) directly. These libraries are the "sweet spot" for performance and ease of use, supporting INT8 quantization (low memory) out of the box.
- **Apple Silicon Optimization:** For your M4 MacBook, `mlx-whisper` uses Apple's MLX framework for significantly faster inference than any other option.
- **Rich UI:** Electron allows you to build a modern, reactive interface (React/Vue) that looks professional with minimal effort compared to the stricter layout rules of Compose Desktop.
- **Community Blueprints:** There are thousands of open-source examples of "Electron wrappers for Python AI scripts." You are walking a well-trodden path.

## Recommended Tech Stack: The "Sidecar" Architecture

This architecture separates your UI from your AI, preventing the heavy ML model from freezing your interface.

### The Frontend (The User Interface)

- **Framework:** Electron (using React + Vite)
- **Language:** TypeScript
- **Responsibility:**
  - Audio recording (Microphone access)
  - Visualizing audio (waveforms)
  - Displaying the transcript in real-time
  - Managing settings (Language switching, Model selection)

### The Backend (The AI Engine)

- **Language:** Python 3.11+
- **Package Manager:** `uv` (10-100x faster than pip, better dependency resolution)
- **Packaging:** `PyInstaller`. This compiles your Python script and all dependencies into a single executable file included in your installer.
- **Core Libraries:**
  - `mlx-whisper`: For inference on Apple Silicon (primary target)
  - `faster-whisper`: For inference on Windows/Linux (fallback)
  - `sounddevice`: For handling audio streams
  - `silero-vad`: To detect when the user stops speaking (Voice Activity Detection)

### The Bridge (IPC)

- **Protocol:** ZeroMQ (ZMQ) or HTTP (`FastAPI`) over `localhost`
- _Why:_ Electron's native IPC cannot talk directly to a Python subprocess efficiently. A local socket is robust and fast.
- _Flow:_ Electron sends "Start Recording" → Python captures Audio → Python yields Text → Electron displays Text

## Implementation Roadmap (Brava-First Focus)

### Phase 1: The "Walking Skeleton"

- **Goal:** A "Hello World" app where you click a button, speak, and see text.
- **Tasks:**
  - Set up an Electron boilerplate
  - Write a Python script that runs `mlx-whisper` (macOS) on a dummy audio file
  - Spawn the Python script from Electron using `child_process.spawn`
- **Crucial Step:** Ensure `PyInstaller` can successfully package `mlx-whisper` and its MLX dependencies (test early on clean machine).

### Phase 2: The Data Pipeline

- **Goal:** A model that understands _basic_ Brava Kriolu.
- **Tasks:**
  - **Data Scrape:** Download Audio Bibles (GRN) and Radio Brava streams
  - **Normalization:** Write a Python script to convert Portuguese-style spelling to ALUPEC (e.g., `coração` -> `kurason`)
  - **Alignment:** Use Montreal Forced Aligner (Python) to chop long radio audio into 10-second sentence chunks mapped to text
  - **Fine-Tuning:** Use Optuna-LoRA on the `whisper-small` model. Optuna automatically finds optimal hyperparameters (learning rate, rank, dropout). You can do this on a rented cloud GPU (e.g., RunPod A10G at ~$0.50/hr) for ~$10-20 total.

### Phase 3: The "Local" Optimization

- **Goal:** Making it run on a user's laptop, not just your dev machine.
- **Tasks:**
  - **Quantization:** Convert your fine-tuned model to INT8 format. This reduces the model size from ~500MB to ~150MB and cuts RAM usage in half with minimal accuracy loss.
  - **VAD Tuning:** Tune the "Silence Detection" so the app doesn't cut off speakers mid-sentence (a common issue with Creole languages which may have different prosody/pausing than English).

## Risk Mitigation Strategy

| Risk               | Mitigation Strategy                                                                                                                                                                                                                                                      |
| ------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| **Installer Size** | Electron + Python + PyTorch is heavy (>1GB). **Solution:** Use the CPU-only version of PyTorch for the installer (`torch --extra-index-url https://download.pytorch.org/whl/cpu`). If users have GPUs, offer a separate "Pro" installer or download CUDA libs on demand. |
| **Updates**        | Re-downloading a 1GB app for a typo fix is bad. **Solution:** Use Electron-Updater for the UI code. For the ML model, implement a logic where the Python script checks a URL for a new `model.bin` and downloads it separately.                                          |
| **Antivirus**      | `PyInstaller` binaries are often flagged as false positives. **Solution:** You **must** code-sign your application (buy a certificate for Windows/macOS). Unsigned AI apps are often blocked instantly by Windows Defender.                                              |

## Summary

Do not over-engineer the stack with KMP yet. **Electron + Python** gives you the fastest path to a working product that leverages the best-in-class AI libraries. Once you have a working model and a user base, you can look at KMP for a dedicated mobile app in the future.
