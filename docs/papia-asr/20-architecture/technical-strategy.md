# Technical Strategy for Cape Verdean Kriolu ASR

> **Partially superseded** — [ADR-0007](../../adr/0007-asr-web-first-hybrid.md) pivoted ASR from Electron desktop to web-first hybrid.
>
> **Still current:** Linguistic analysis (§2), data bootstrapping strategy (§3), model & framework evaluation (§4), training strategy (§6), risks & ethics (§7).
> **Outdated:** Desktop architecture references (Electron + Python sidecar, PyInstaller, ZeroMQ) — replaced by FastAPI + web UI.
>
> _Original note — Updated December 2025: research-backed best practices including `mlx-whisper`, `uv`, and Optuna-LoRA._

## Executive Summary and Strategic Alignment

The initiative to develop an Automatic Speech Recognition (ASR) system for Cape Verdean Creole (Kriolu), with a beachhead focus on the Brava dialect, represents a technically complex but strategically viable venture for a solo technical founder. This report serves as a comprehensive technical and strategic manual, analyzing the intersection of low-resource computational linguistics, edge computing, and sociolinguistic sensitivity required to execute this project.

The current landscape of ASR is dominated by hyperscale models that perform exceptionally well on high-resource languages but degrade significantly when applied to creole languages. For Kriolu, the challenge is compounded by diglossia—the coexistence with Portuguese—and the lack of a universally enforced orthographic standard. While large multilingual models like OpenAI's Whisper have seen vast amounts of training data, their performance on Kriolu is often characterized by "hallucination," where the model outputs the translation (in Portuguese or English) rather than the transcription, or collapses into phonetic gibberish due to a lack of dialect-specific fine-tuning.

A "Brava-First" strategy is not merely a constraint to reduce scope; it is a tactical advantage. The Brava dialect (Bravense) exhibits a phonological stability that makes it an ideal starting point for acoustic modeling before expanding to the more phonetically reductive dialects of Santiago or the variable Barlavento varieties. By focusing on a specific, coherent dialect, a solo founder can achieve high accuracy with a smaller dataset, creating a "minimum viable model" that can then be iteratively expanded.

This report evaluates two distinct architectural paths for a **desktop-first** application: the industry-standard **Electron + Python** stack and the emerging **Kotlin Multiplatform (KMP)** ecosystem. While KMP offers superior long-term mobile portability, this research concludes that **Electron + Python** remains the optimal choice for a solo founder focusing on AI-heavy desktop functionality due to the maturity of the Python ML ecosystem.

**Key Technology Decisions (December 2025 Update):**

- **Inference Engine:** `mlx-whisper` for Apple Silicon Macs (significantly faster than alternatives)
- **Package Manager:** `uv` instead of `pip` (10-100x faster, better dependency resolution)
- **Training:** Optuna-LoRA for hyperparameter-optimized fine-tuning
- **Platform Focus:** macOS-first (M4 MacBook), with Windows/Linux as future expansion

## Linguistic and Dialectal Analysis: The Brava Specifics

### Phonological Inventory and Acoustic Modeling

The Cape Verdean archipelago is linguistically divided into the Barlavento (Windward) and Sotavento (Leeward) groups. Brava, the smallest inhabited island, belongs to the Sotavento group.

#### The Vowel System: Stability vs. Reduction

A critical differentiator for Bravense is its conservative treatment of vowels. In the Santiago dialect, unstressed vowels are frequently elided or reduced to a schwa /ə/ or deleted entirely, creating complex consonant clusters. Brava, by contrast, maintains a clearer nine-vowel oral system, which provides a more robust acoustic signal for training.1

| Vowel Class | Phonemes | ASR Implication                                                                   |
| ----------- | -------- | --------------------------------------------------------------------------------- |
| High        | /i/, /u/ | Stable anchors for segmentation.                                                  |
| Mid-Close   | /e/, /o/ | Must be distinguished from open counterparts to preserve meaning.                 |
| Mid-Open    | /ɛ/, /ɔ/ | Critical for lexical differentiation (e.g., _avó_ vs _avô_).                      |
| Low         | /a/      | The most frequent vowel, serving as a syllabic peak.                              |
| Central     | /ɐ/, /ə/ | Variation here is high; the model must learn context to distinguish /a/ from /ɐ/. |

#### Consonantal Features and Variation

A major dialectal marker is the realization of the palatal lateral /ʎ/ (written _lh_ in Portuguese). In many creole varieties, this shifts to the affricate /dʒ/ (written _dj_). However, in Brava, the influence of 19th-century Portuguese education and ongoing contact often preserves the /ʎ/ in certain sociolects, or creates free variation between _fidju_ and _filhu_ (son). An ASR system for Brava must be "polymorphic" in its acoustic reception—accepting both realizations—but "monomorphic" in its output if adherence to the ALUPEC standard is desired.3

### The Orthographic Gap: ALUPEC vs. Etymological

The single most significant barrier to a high-quality text output is the lack of standardized spelling adoption.

- **ALUPEC:** The official phonetic standard (e.g., _kaza_, _oji_).
- **Etymological:** Portuguese-based spelling (e.g., _casa_, _hoje_).
- **Strategic Resolution:** The ASR must be trained to map acoustic signals to **ALUPEC** to ensure internal consistency. The application layer can include a "Style Transfer" post-processor to convert _k_ back to _c_ for users who prefer traditional spelling.4

## Data Availability and Bootstrapping Strategy

For a solo founder, the "Big Data" approach is impossible. The strategy must rely on **Smart Data**.

### Existing Data Landscape

- **Gold Standard (Religious Texts):** Global Recordings Network (GRN) and Digital Bible Society provide "Words of Life" and Bible stories in "Kabuverdianu" (Sotavento variety). This ~20 hours of aligned audio is the **Anchor Set**.6
- **Silver Standard (Broadcast Archives):** Radio Brava and RCV offer hundreds of hours of natural, conversational audio. This serves as unlabeled data for self-supervised pre-training or pseudo-labeling.8
- **Bronze Standard (Diaspora Content):** Podcasts like "Speaking Tongues" or "CVAMS" feature interviews with code-switching, ideal for evaluation sets.10

### The Bootstrapping Protocol

1. **Text Normalization:** Use Python scripts to enforce ALUPEC on all training text (dictionaries, poetry).12
2. **Forced Alignment:** Use Montreal Forced Aligner (MFA) with a Portuguese acoustic model to segment Bible audio into sentence-level chunks.
3. **Synthetic Data:** Use Meta's MMS-TTS to generate synthetic speech from the dictionary to expand vocabulary coverage.
4. **Weak Supervision:** Train a "Teacher" model on the Gold set, transcribe Radio Brava, filter for high confidence, and train a "Student" model on the combined data.13

## Model & Framework Evaluation

| Feature      | OpenAI Whisper (v3)                               | Wav2Vec 2.0 (XLS-R)                             | NVIDIA NeMo                    |
| ------------ | ------------------------------------------------- | ----------------------------------------------- | ------------------------------ |
| Architecture | Encoder-Decoder Transformer                       | Encoder-only (CTC)                              | Modular (Conformer/Transducer) |
| Strengths    | Robust to noise, handles code-switching natively. | Excellent phoneme recognition with little data. | Enterprise-grade optimization. |
| Weaknesses   | Can "hallucinate" translations.                   | Outputs raw text (no punctuation).              | High complexity for solo dev.  |
| Verdict      | **Primary Choice (Product)**                      | **Secondary Choice (Alignment)**                | Too complex.                   |

**Why Whisper?** Its multilingual pre-training allows it to handle the frequent Portuguese/English code-switching in Kriolu better than monolingual models [25].

## System Architecture Comparison: Electron/Python vs. Kotlin/KMP

This section evaluates two distinct technology stacks for building the desktop application.

### Option A: The "Standard" Stack (Electron + Python)

- **Frontend:** Electron (React/TypeScript).
- **Backend:** Python executable (packaged via `PyInstaller`).
- **Package Manager:** `uv` (Python), `pnpm` (Node).
- **AI Engine (macOS):** `mlx-whisper` (Apple MLX framework, optimized for M-series chips).
- **AI Engine (fallback):** `faster-whisper` (Python wrapper for CTranslate2, for Windows/Linux).
- **Inter-Process Communication (IPC):** ZeroMQ or HTTP (`FastAPI`) over localhost.15

**Pros:**

- **Native AI Ecosystem:** Python is the first-class citizen for PyTorch, Hugging Face, and data processing. No "bridge" code is needed for model logic.
- **Apple Silicon Optimization:** `mlx-whisper` is 2-3x faster than CTranslate2 on M-series Macs.
- **Mature Audio Libraries:** Libraries like `sounddevice` and `silero-vad` are battle-tested and cross-platform.
- **Speed of Iteration:** A solo founder can prototype, train, and deploy using a single language (Python) for the core logic.
- **Modern Tooling:** `uv` provides 10-100x faster package installation than pip with better dependency resolution.

**Cons:**

- **Binary Size:** Electron + Python bundle is heavy (~200MB+).
- **Resource Usage:** Electron is RAM-hungry.

### Option B: The "Modern Native" Stack (Kotlin Multiplatform)

- **Frontend:** Compose Multiplatform (Desktop).
- **Backend:** Kotlin/JVM or Kotlin/Native.
- **AI Engine:** `whisper.cpp` (accessed via JNI/JNA or KMP cinterop).
- **IPC:** Direct function calls (if JVM) or C-interop.

**Pros:**

- **Performance:** A pure Kotlin/Native or JVM app is significantly lighter and faster than Electron.
- **Mobile Readiness:** Business logic and UI code can be shared with future Android/iOS apps (up to 90% code sharing).
- **Type Safety:** Robust, statically typed architecture across the entire stack.

**Cons:**

- **The "AI Gap":** There is no native Kotlin version of Whisper. You must wrap the C++ library `whisper.cpp`. This introduces complex build chains (CMake, JNI, .dylib/.dll management) across Windows, Mac, and Linux [26].
- **Audio Fragmentation:** Audio capture in KMP Desktop often relies on `javax.sound.sampled` (old API) or requires writing platform-specific code for each OS, whereas Python libraries handle this abstraction automatically.
- **DevOps Tax:** Debugging native crashes (SIGSEGV) in JNI code is painful and time-consuming for a solo founder.17

### Recommendation

**Go with Option A (Electron + Python) for the MVP.** The friction of managing C++ bindings and native audio drivers in KMP will slow down the primary goal: shipping a working ASR model. KMP is excellent for the future mobile app, but for a desktop-first AI tool, the Python ecosystem provides unbeatable velocity[15].

**Note:** The KMP analysis has been moved to `docs/papia-asr/90-archive/kotlin-kmp-analysis.md` for reference.

## Training & Adaptation Strategy

The core challenge is fine-tuning a 1.5B parameter model (Whisper Large) on consumer hardware.

1. **Technique:** Optuna-LoRA (Low-Rank Adaptation with hyperparameter optimization). Freezes the main model weights and trains tiny adapter layers. Optuna automatically finds optimal hyperparameters (learning rate, rank, dropout). Reduces VRAM requirement from ~48GB to ~10GB, allowing training on a single RTX 3090/4090 or cloud GPU (RunPod A10G ~$0.50/hr).18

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
     use_optuna: true
     optuna_trials: 20
   ```

   **Research Sources:**
   - [Optuna-LoRA for Low-Resource ASR](https://www.mdpi.com/2076-3417/15/24/13090) (MDPI Dec 2025)
   - [Scottish Gaelic Practitioner's Guide](https://www.isca-archive.org/interspeech_2025/klejch25_interspeech.pdf) (Interspeech 2025)

2. **Quantization:** Use INT8 quantization for the inference model. This reduces the model size by 4x with negligible accuracy loss, making it runnable on standard laptops.
3. **Evaluation:** Do not rely solely on Word Error Rate (WER). Use Character Error Rate (CER) to account for spelling variations and conduct qualitative testing with native speakers.20

## Risks, Constraints & Ethical Considerations

- **Dialect Bias:** Starting with Brava may alienate Badiu (Santiago) speakers. **Mitigation:** Explicitly brand the release as "Brava/Sotavento Edition" and include a roadmap for other dialects.21
- **Data Sovereignty:** Communities are wary of data extraction. **Mitigation:** Release the _model weights_ as open-source (Apache 2.0) but keep the _raw audio data_ private or under a community data license.22
- **Hallucination:** The model might translate instead of transcribe. **Mitigation:** Use a VAD filter to silence non-speech segments and force specific language tokens during inference.24

## Actionable Roadmap

### Phase 1: Research & Data

- Scrape and align Bible audio (GRN).
- Build the ALUPEC normalization script in Python.
- Generate synthetic data using TTS.

### Phase 2: Model Training

- Fine-tune `whisper-small` with LoRA on the prepared dataset.
- Evaluate CER on held-out podcast data.
- Iterate with `whisper-large-v3` if hardware permits.

### Phase 3: Desktop App MVP

- Build the Electron shell.
- Implement the Python sidecar with `mlx-whisper` (macOS) / `faster-whisper` (fallback).
- Package and code-sign for macOS first (Windows as future expansion).

### Phase 4: Release & Feedback

- Soft launch to Brava community groups.
- Implement a "Correct & Submit" feature to gather human-corrected data for future retraining.

This roadmap prioritizes speed to market and leverages existing tools to overcome the low-resource barrier, ensuring the founder can deliver a functional, culturally significant product within 3-4 months.

## Works Cited

1. A great example of the Cape Verdean Portuguese variant - Reddit, accessed December 12, 2025, [https://www.reddit.com/r/Portuguese/comments/1spz30/a_great_example_of_the_cape_verdean_portuguese/](https://www.reddit.com/r/Portuguese/comments/1spz30/a_great_example_of_the_cape_verdean_portuguese/)
2. Difference between PT-PT accent and Cabo Verdeano? : r/Portuguese - Reddit, accessed December 12, 2025, [https://www.reddit.com/r/Portuguese/comments/ygls5v/difference_between_ptpt_accent_and_cabo_verdeano/](https://www.reddit.com/r/Portuguese/comments/ygls5v/difference_between_ptpt_accent_and_cabo_verdeano/)
3. Brava Creole - Wikipedia, accessed December 12, 2025, [https://en.wikipedia.org/wiki/Brava_Creole](https://en.wikipedia.org/wiki/Brava_Creole)
4. ALUPEC - Wikipedia, accessed December 12, 2025, [https://en.wikipedia.org/wiki/ALUPEC](https://en.wikipedia.org/wiki/ALUPEC)
5. Cape Verdean Kriolu: É Meste Ofisialisazon? - Speaking Migration - WordPress.com, accessed December 12, 2025, [https://speakingmigration.wordpress.com/2010/11/16/cape-verdean-kriolu-e-meste-ofisialisazon/](https://speakingmigration.wordpress.com/2010/11/16/cape-verdean-kriolu-e-meste-ofisialisazon/)
6. Criolo: Cabo Verde language - Global Recordings Network, accessed December 12, 2025, [https://globalrecordings.net/en/language/3069](https://globalrecordings.net/en/language/3069)
7. The Bible in Kabuverdianu[kea] - Scripture Earth, accessed December 12, 2025, [https://www.scriptureearth.org/00i-Scripture_Index.php?iso=kea](https://www.scriptureearth.org/00i-Scripture_Index.php?iso=kea)
8. S1-E3: Cape Verde: Tyrannical Masters – A Voyage Round the World (Audio-Podcast), accessed December 12, 2025, [https://www.youtube.com/watch?v=XkkgRU4wUYk](https://www.youtube.com/watch?v=XkkgRU4wUYk)
9. RCV - Rádio de Cabo Verde Radio – Listen Live & Stream Online, accessed December 12, 2025, [https://www.radio.net/s/rcv](https://www.radio.net/s/rcv)
10. Speaking Tongues Podcast: Celebrating Voices, Stories, and Flavors From Around the Globe, accessed December 12, 2025, [https://podcasts.apple.com/us/podcast/speaking-tongues-podcast-celebrating-voices-stories/id1476940040](https://podcasts.apple.com/us/podcast/speaking-tongues-podcast-celebrating-voices-stories/id1476940040)
11. Podcasts / Webinars - Cabo Verdean American Medical Society, accessed December 12, 2025, [https://cvaphysicians.org/podcasts-webinars/](https://cvaphysicians.org/podcasts-webinars/)
12. Appendix:Cape Verdean Swadesh list - Wiktionary, the free dictionary, accessed December 12, 2025, [https://en.wiktionary.org/wiki/Appendix:Cape_Verdean_Swadesh_list](https://en.wiktionary.org/wiki/Appendix:Cape_Verdean_Swadesh_list)
13. Robust Speech Recognition via Large-Scale Weak Supervision - OpenAI, accessed December 12, 2025, [https://cdn.openai.com/papers/whisper.pdf](https://cdn.openai.com/papers/whisper.pdf)
14. Rapid Building of an ASR System for Under-Resourced Languages Based on Multilingual Unsupervised Training. | Request PDF - ResearchGate, accessed December 12, 2025, [https://www.researchgate.net/publication/221485649_Rapid_Building_of_an_ASR_System_for_Under-Resourced_Languages_Based_on_Multilingual_Unsupervised_Training](https://www.researchgate.net/publication/221485649_Rapid_Building_of_an_ASR_System_for_Under-Resourced_Languages_Based_on_Multilingual_Unsupervised_Training)
15. Local Speech-to-Speech App for near real-time translation in voice calls (Discord, Zoom, etc.) : r/electronjs - Reddit, accessed December 12, 2025, [https://www.reddit.com/r/electronjs/comments/1lmkk7n/local_speechtospeech_app_for_near_realtime/](https://www.reddit.com/r/electronjs/comments/1lmkk7n/local_speechtospeech_app_for_near_realtime/)
16. Building a Desktop App with Electron, Create-React-App and Python - Medium, accessed December 12, 2025, [https://medium.com/geekculture/building-a-desktop-app-with-electron-create-react-app-and-python-e02bb1c47227](https://medium.com/geekculture/building-a-desktop-app-with-electron-create-react-app-and-python-e02bb1c47227)
17. Understanding Cape Verdean Creole - RITELL, accessed December 12, 2025, [https://www.ritell.org/Resources/Documents/language%20project/Cape%20Verdean.pdf](https://www.ritell.org/Resources/Documents/language%20project/Cape%20Verdean.pdf)
18. LoRA Fine-Tuning for Dummies: How to Adapt 70B Models on a Laptop - Michiel Horstman, accessed December 12, 2025, [https://michielh.medium.com/lora-fine-tuning-for-dummmies-4af64f096b4d](https://michielh.medium.com/lora-fine-tuning-for-dummmies-4af64f096b4d)
19. fast-whisper-finetuning/README.md at main - GitHub, accessed December 12, 2025, [https://github.com/Vaibhavs10/fast-whisper-finetuning/blob/main/README.md](https://github.com/Vaibhavs10/fast-whisper-finetuning/blob/main/README.md)
20. Whisper Turns Stronger: Augmenting Wav2Vec 2.0 for Superior ASR in Low-Resource Languages - arXiv, accessed December 12, 2025, [https://arxiv.org/html/2501.00425v1](https://arxiv.org/html/2501.00425v1)
21. Cabo Verde Languages - FamilySearch, accessed December 12, 2025, [https://www.familysearch.org/en/wiki/Cabo_Verde_Languages](https://www.familysearch.org/en/wiki/Cabo_Verde_Languages)
22. New report and guidelines for indigenous data sovereignty in artificial intelligence developments | Global AI Ethics and Governance Observatory - UNESCO, accessed December 12, 2025, [https://www.unesco.org/ethics-ai/en/articles/new-report-and-guidelines-indigenous-data-sovereignty-artificial-intelligence-developments](https://www.unesco.org/ethics-ai/en/articles/new-report-and-guidelines-indigenous-data-sovereignty-artificial-intelligence-developments)
23. Can small language models revitalize Indigenous languages? - Brookings Institution, accessed December 12, 2025, [https://www.brookings.edu/articles/can-small-language-models-revitalize-indigenous-languages/](https://www.brookings.edu/articles/can-small-language-models-revitalize-indigenous-languages/)
24. Learning Cape Verdean Creole : r/CapeVerde - Reddit, accessed December 12, 2025, [https://www.reddit.com/r/CapeVerde/comments/1cbpsyl/learning_cape_verdean_creole/](https://www.reddit.com/r/CapeVerde/comments/1cbpsyl/learning_cape_verdean_creole/)
25. Whisper : A multilingual and multitask robust ASR model | Shaped Blog, accessed December 12, 2025, [https://www.shaped.ai/blog/whisper-a-multilingual-and-multitask-robust-asr-model](https://www.shaped.ai/blog/whisper-a-multilingual-and-multitask-robust-asr-model)
26. Survey chapter: Cape Verdean Creole of Brava - APiCS Online -, accessed December 12, 2025, [https://apics-online.info/surveys/31](https://apics-online.info/surveys/31)
