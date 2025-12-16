This technology stack proposal is designed for a **solo technical founder**. It prioritizes **development speed**, **cross-platform compatibility**, and **offline privacy**, while minimizing the "DevOps tax" (complex infrastructure management).

The architecture follows a **"Local-First AI"** pattern: the heavy lifting happens on the user's device, not in the cloud.

---

###**High-Level Architecture: The "Sidecar" Pattern**Instead of embedding the AI directly into the application logic, we separate the GUI (Frontend) from the AI Engine (Backend) but package them together.

* **Frontend (The Face):** Electron (React + TypeScript). Handles the UI, audio recording, and file management.
* **Backend (The Brain):** A Python executable running as a background process ("sidecar"). It loads the model and processes audio.
* **Communication:** ZeroMQ (ZMQ) or HTTP (FastAPI) over `localhost`.

---

###**1. The Inference Engine (The Core)**This is the most critical decision. We need a model that is accurate for Kriolu but light enough to run on a MacBook Air or a standard Windows laptop.

**Recommendation:** **`faster-whisper` (CTranslate2)**
This is a reimplementation of OpenAI's Whisper using CTranslate2, a fast inference engine for Transformer models.

| Feature | **Why this choice?** | **Pros** | **Cons** |
| --- | --- | --- | --- |
| **Base Model** | **Whisper Large-v3** | Built-in multilingual support handles Kriolu/Portuguese code-switching natively. | Prone to "hallucinations" (outputting translation instead of transcription) if not tuned. |
| **Engine** | **CTranslate2** | **4x faster** than standard PyTorch. Supports 8-bit quantization with minimal accuracy loss. | Requires converting the model weights to a specific format (one-time step). |
| **Quantization** | **INT8** | Reduces VRAM usage from ~10GB to **~3GB**, making it runnable on most modern consumer hardware. | Slight theoretical drop in accuracy, though usually negligible for speech tasks. |

**Alternative Considered:** *whisper.cpp*.

* *Why we rejected it for MVP:* While lighter, its Python bindings can be clunky for a Python-centric developer, and it lacks some of the rich ecosystem features (like easy VAD integration) available in the Python `faster-whisper` wrapper. It is, however, the target for the **Mobile** phase.

---

###**2. The Application Framework (Desktop)****Recommendation:** **Electron + Python Sidecar**

* **Frontend:** **Electron** (using React + Tailwind CSS).
* **Backend:** **Python** (packaged with **PyInstaller**).
* **Bridge:** **ZeroMQ (ZMQ)** (Request-Reply pattern).

**How it works:**

1. User clicks "Record" in Electron.
2. Electron captures raw audio bytes.
3. Electron sends audio chunks via ZMQ to the hidden Python process.
4. Python runs the audio through `faster-whisper`.
5. Python sends text back to Electron to display.

**Pros:**

* **Python Power:** You can use the entire Python data science ecosystem (Pandas, NumPy, Torch) without rewriting ML logic in JavaScript/C++.
* **Cross-Platform:** One codebase covers macOS, Windows, and Linux.
* **Solo-Founder Friendly:** No need to learn Swift (macOS) or C# (Windows) deep native APIs.

**Cons:**

* **Binary Size:** The installer will be large (~2GB) because it bundles the Model + Python Interpreter + Electron.
* **Memory:** Electron is RAM-heavy (Chromium based).

---

###**3. The Training Pipeline (The "Factory")**This runs on your development machine (or a cloud GPU rental), not the user's device.

**Recommendation:** **Hugging Face Transformers + PEFT (LoRA)**

* **Technique:** **LoRA (Low-Rank Adaptation)**. Instead of retraining the whole model, you train tiny "adapter" layers.
* **Hardware Req:** Fits on a single **NVIDIA RTX 3090/4090 (24GB VRAM)**. No need for expensive H100 clusters.
* **Tracking:** **Weights & Biases (W&B)** (Free for individuals). Essential to visualize loss curves and ensure the model isn't overfitting to the Brava dialect.

**Pros:**

* **Cost:** Fine-tuning costs pennies per hour on rental clouds (e.g., Lambda Labs, RunPod).
* **Modularity:** You can train different "adapters" for different dialects (e.g., `brava_adapter.bin`, `santiago_adapter.bin`) and let the user switch between them in the app without downloading a new 3GB base model.

---

###**4. Data Processing Stack**Before training, you need to clean and align data.

**Recommendation:**

* **Alignment:** **Montreal Forced Aligner (MFA)**.
* *Use:* Forces audio to align with text timestamps. Critical for chopping long radio archives into 10-second training chunks.


* **Normalization:** **Custom Python Script (Regex)**.
* *Use:* Enforce ALUPEC standards (e.g., converting "casa" -> "kaza") before the AI sees the text.


* **Labeling:** **Label Studio**.
* *Use:* A simple UI to manually correct transcripts. You will spend 50% of your time here.



---

###**Summary of the Stack**| Component | Technology | Role |
| --- | --- | --- |
| **Frontend UI** | **Electron (React)** | The visual interface and audio capture. |
| **App Backend** | **Python (PyInstaller)** | The hidden worker that runs the AI. |
| **IPC Bridge** | **ZeroMQ** | Fast communication between UI and Python. |
| **Inference** | **`faster-whisper`** | The actual speech-to-text engine. |
| **Model Format** | **CTranslate2 (INT8)** | Optimized model weights for consumer hardware. |
| **Training** | **PyTorch + LoRA** | Fine-tuning the model on Brava data. |
| **Database** | **SQLite (Local)** | Storing user transcripts and history locally. |

###**Risk Mitigation: The "Update" Problem****Problem:** A 2GB app is hard to update frequently.
**Solution:** Build a "Model Manager" in the app.

* Ship the app with a small "Base" model.
* The app checks a JSON file on GitHub/S3 for new LoRA adapters.
* It downloads *only* the new adapter (~50MB) rather than the full app.

###**Why this fails (and how to fix it)*** **Failure Mode:** The Python backend fails to launch on user machines due to missing AVX instructions or OS nuances.
* **Fix:** Use **GitHub Actions** to build the PyInstaller binaries on clean Windows/Mac runners to ensure compatibility. Do not ship binaries built on your personal dev machine.