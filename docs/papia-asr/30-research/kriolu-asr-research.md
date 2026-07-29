# Blueprint for a Brava-First ASR Engine for Cape Verdean Kriolu

> **Updated December 2025**: This research has been updated to reflect the latest best practices, including `mlx-whisper` for Apple Silicon inference, `uv` for Python package management, and Optuna-LoRA for training optimization.

## Executive Summary and Strategic Alignment

The initiative to develop an Automatic Speech Recognition (ASR) system for Cape Verdean Creole (Kriolu), with a beachhead focus on the Brava dialect, represents a technically complex but strategically viable venture for a solo technical founder. This report serves as a comprehensive technical and strategic manual, analyzing the intersection of low-resource computational linguistics, edge computing, and sociolinguistic sensitivity required to execute this project.

The current landscape of ASR is dominated by hyperscale models that perform exceptionally well on high-resource languages like English and Mandarin but degrade significantly when applied to creole languages. For Kriolu, the challenge is compounded by diglossia—the coexistence with Portuguese—and the lack of a universally enforced orthographic standard. While large multilingual models like OpenAI's Whisper have seen vast amounts of training data, their performance on Kriolu is often characterized by "hallucination," where the model outputs the translation (in Portuguese or English) rather than the transcription, or collapses into phonetic gibberish due to a lack of dialect-specific fine-tuning.1

A "Brava-First" strategy is not merely a constraint to reduce scope; it is a tactical advantage. The Brava dialect (Bravense), belonging to the Sotavento group, exhibits a phonological stability that makes it an ideal starting point for acoustic modeling before expanding to the more phonetically reductive dialects of Santiago or the variable Barlavento varieties.3 By focusing on a specific, coherent dialect, a solo founder can achieve high accuracy with a smaller dataset, creating a "minimum viable model" that can then be iteratively expanded.

This report argues for a system architecture that prioritizes **local, offline inference** using quantized models. For Apple Silicon Macs (the primary target), we use `mlx-whisper` which leverages Apple's MLX framework for optimal performance. The training strategy relies on **Optuna-LoRA (Low-Rank Adaptation with hyperparameter optimization)** to fine-tune massive foundational models on consumer-grade hardware or affordable cloud GPUs (RunPod ~$0.50/hr), mitigating the need for expensive H100 clusters. Furthermore, the data strategy moves beyond simple collection to "data alchemy"—using weak supervision, synthetic data generation from existing lexicons, and forced alignment of religious texts to bootstrap a training corpus from near zero.

**Key Technology Decisions (December 2025):**

- **Inference:** `mlx-whisper` for Apple Silicon (2-3x faster than alternatives)
- **Training:** Optuna-LoRA for hyperparameter-optimized fine-tuning
- **Package Manager:** `uv` (10-100x faster than pip)
- **Platform:** macOS-first (M4 MacBook), with future Windows/Linux support

The following sections detail the linguistic parameters of Bravense, the mathematical and architectural decisions for the machine learning pipeline, and the ethical framework required to build trust within the Cape Verdean diaspora.

## Linguistic and Dialectal Analysis: The Brava Specifics

The success of an ASR model is fundamentally determined by its ability to map acoustic features to linguistic units. For a low-resource language like Kriolu, where "off-the-shelf" phoneme sets do not exist, the founder must understand the specific phonetic and morphological structure of the target dialect to design appropriate tokenizers and normalization rules.

### Phonological Inventory and Acoustic Modeling

The Cape Verdean archipelago is linguistically divided into the Barlavento (Windward) and Sotavento (Leeward) groups. Brava, the smallest inhabited island, belongs to the Sotavento group along with Fogo, Santiago, and Maio. However, Bravense is distinct from the dominant Santiago dialect (Badiu) in ways that directly impact ASR performance.

#### The Vowel System: Stability vs. Reduction

A critical differentiator for Bravense is its conservative treatment of vowels. In the Santiago dialect, unstressed vowels are frequently elided or reduced to a schwa /ə/ or deleted entirely (e.g., _kusa_ becoming _ksa_), creating complex consonant clusters that are difficult for ASR models to segment without massive training data.4

Brava, by contrast, maintains a clearer nine-vowel oral system, which provides a more robust acoustic signal for training:

| Vowel Class | Phonemes | ASR Implication                                                                       |
| ----------- | -------- | ------------------------------------------------------------------------------------- |
| High        | /i/, /u/ | Stable anchors for segmentation.                                                      |
| Mid-Close   | /e/, /o/ | Must be distinguished from open counterparts to preserve meaning.                     |
| Mid-Open    | /ɛ/, /ɔ/ | Critical for lexical differentiation (e.g., _avó_ vs _avô_ distinction in loanwords). |
| Low         | /a/      | The most frequent vowel, serving as a syllabic peak.                                  |
| Central     | /ɐ/, /ə/ | Variation here is high; the model must learn context to distinguish /a/ from /ɐ/.     |

In addition to these oral vowels, Bravense features a phonemic nasal contrast. The distinction between _mã_ (mother) and a hypothetical oral _ma_ is meaningful. In ASR terms, the acoustic model must learn to detect suprasegmental nasality—where the nasal feature spreads across the vowel—rather than looking for a distinct nasal consonant segment like /n/ or /m/ at the end of the syllable.3 This requires a training set that explicitly maps nasal audio features to the ALUPEC representation (tilde or vowel+n), preventing the model from outputting Portuguese spellings like _mãe_.

#### Diphthongs and Glides

Bravense is rich in diphthongs, which are often interpreted as sequences of two vowels. The dialect features falling diphthongs such as _ai_, _au_, _ei_, _eu_, _oi_, _ou_, _ui_. For an ASR tokenizer, specifically one based on Byte Pair Encoding (BPE), these should ideally be learned as single sub-word units. If the tokenizer splits _pai_ (father) into _p_ + _a_ + _i_, the model may hallucinate a hiatus that doesn't exist acoustically. The Bravense dialect also includes triphthongs and semi-vowels /w/ and /j/, often realized in rapid speech. The presence of English loanwords in Brava (due to the intense relationship with the American diaspora) introduces non-native phonemes like /æ/ (as in _cat_) or /ɪ/ (as in _pig_), which the model must be prepared to handle alongside the traditional Portuguese-African substrate.4

#### Consonantal Features and Variation

The consonant inventory largely mirrors standard Portuguese but with key shifts. A major dialectal marker is the realization of the palatal lateral /ʎ/ (written _lh_ in Portuguese). In many creole varieties, this shifts to the affricate /dʒ/ (written _dj_). However, in Brava, the influence of 19th-century Portuguese education and ongoing contact often preserves the /ʎ/ in certain sociolects, or creates free variation between _fidju_ and _filhu_ (son).4

An ASR system for Brava must be "polymorphic" in its acoustic reception—accepting both /ʎ/ and /dʒ/ as valid inputs for the same lexical item—but "monomorphic" in its output if adherence to the ALUPEC standard (which standardizes on _dj_ for creole roots) is desired. Furthermore, the rhotic system involves a uvular /ʀ/ (or alveolar trill) in word-initial positions and a tap /ɾ/ in intervocalic positions. The ASR must not confuse the tap /ɾ/ with the voiced dental stop /d/, a common error in low-resource models training on fast speech.6

### Morphology and Syntax: The "Grammar of Hearing"

Modern ASR systems are hybrid: they combine acoustic modeling (hearing sounds) with language modeling (predicting probable word sequences). Understanding Bravense grammar allows the founder to evaluate whether the model is learning the language's structure or merely memorizing phrases.

#### Tense-Mood-Aspect (TMA) Markers

Kriolu verbs are generally invariant; time and aspect are carried by pre-verbal particles (_ta_, _sa ta_, _dja_).

- **The Anterior Suffix _-ba_:** A defining feature of the Sotavento group (including Brava) is the anterior marker _-ba_, which is suffixed to the verb (_N kantaba_ - I had sung). This differs from Barlavento dialects where anteriority might be marked differently or less frequently.8
- **ASR Strategy:** The tokenizer must be capable of handling agglutination. If the vocabulary size is too small, _kantaba_ might be split into _kanta_ + _ba_. This is acceptable, provided the language model understands that _ba_ is a valid suffix and not a separate word in this context.

#### Pronominal Systems and Clitics

Bravense distinguishes between strong (stressed) and weak (clitic) pronouns.

- _Subject:_ _Ami_ (strong) vs _N_ (weak).
- _Object:_ _Ami_ (strong) vs _m_ (weak).

The acoustic duration of _N_ (I) is extremely short, often realized as simple pre-nasalization of the following verb. A model trained on European Portuguese (where _o_ or _a_ are common object clitics) will struggle here. The system must be fine-tuned to recognize that a subtle nasal hum before a verb indicates the first-person subject.3

### The Orthographic Gap: ALUPEC vs. Etymological

The single most significant barrier to a high-quality text output is the lack of standardized spelling adoption among speakers.

- **ALUPEC (Alfabeto Unificado para a Escrita do Caboverdiano):** This is the official decree-law standard.6 It is phonetic. _Casa_ (house) is written _kaza_. _Hoje_ (today) is written _oji_.
- **Etymological (Portuguese-based):** Most users, educated in Portuguese, write _casa_ and _hoje_.
- **The Conflict:** If the ASR trains on web-scraped data (Facebook comments, forums), it will encounter a chaotic mix: _kaza_, _casa_, _caza_, _kasa_.
- **Strategic Resolution:** The ASR must be trained to map acoustic signals to **ALUPEC** to ensure internal consistency and alignment with government standards. Training on mixed data without normalization results in a model that outputs inconsistent spelling (randomly switching between _k_ and _c_). However, to serve the user, the application layer should include a "Style Transfer" post-processor that allows the user to choose "Traditional (Portuguese-style)" output, converting _k_ back to _c_ based on heuristics or a lightweight seq2seq model.10

### Code-Switching and the Matrix Language

Bravense speakers, particularly in the diaspora, frequently engage in code-switching with Portuguese and English.

- **Matrix Language Frame (MLF):** In a typical sentence, Kriolu provides the morpho-syntactic frame (the Matrix Language), while Portuguese or English provides content words (Embedded Language).
  - _Example:_ "N ta _drive_ pa _work_." (I drive to work).
- **ASR Consequence:** The ASR model must have a vocabulary that includes common English/Portuguese loanwords but treats them within the Kriolu syntactic framework. Purely monolingual models often fail here, trying to coerce _drive_ into a phonetically similar Kriolu word. Utilizing a multilingual base model like Whisper is essential because it already possesses the acoustic representations for English and Portuguese words, allowing it to transcribe the "embedded" words correctly while maintaining the Kriolu "matrix".3

## Data Availability and Bootstrapping Strategy

For a solo founder, the "Big Data" approach (collecting 10,000 hours of labeled speech) is impossible. The strategy must rely on **Smart Data**: high-quality anchors, synthetic expansion, and weak supervision.

### Existing Data Landscape

There is no ready-made "Brava Speech Corpus." The founder must assemble one from disparate sources.

#### Gold Standard: Religious Texts

The most reliable source of aligned audio and text for low-resource languages is often religious material due to the imperative for accurate translation.

- **Global Recordings Network (GRN):** Contains "Words of Life" and Bible stories in "Kabuverdianu" (Sotavento variety). These recordings are typically studio-quality, single-speaker, and come with corresponding scripts.13
- **Digital Bible Society:** Provides the text of the New Testament in Kabuverdianu.15
- **Utility:** This data serves as the **Anchor Set**. Even 10-20 hours of this data, aligned at the sentence level, is sufficient to fine-tune a pre-trained model to learn the specific phoneme-to-grapheme mapping of Kriolu.

#### Silver Standard: Broadcast Archives

- **Radio Brava / RCV:** These stations stream online and maintain archives. The audio is natural, conversational, and features the specific Brava accent.17
- **Utility:** This is **Unlabeled Data**. It cannot be used for supervised fine-tuning initially but is crucial for "Self-Supervised Pre-training" (in Wav2Vec 2.0) or "Pseudo-Labeling" (in Whisper).
- **Volume:** Potentially hundreds of hours.

#### Bronze Standard: Diaspora Content

- **Podcasts:** Programs like "Speaking Tongues" or "CVAMS" feature interviews. These are high-risk/high-reward sources due to extreme code-switching and variable recording quality.19
- **Utility:** Evaluation Set. This data represents the "real world" usage of the app. It should be reserved for testing, not training, to ensure the model generalizes to messy, bilingual environments.

### The Bootstrapping Protocol

The following step-by-step pipeline transforms these raw sources into a training dataset.

#### Step 1: Text Normalization Pipeline

Before any audio is touched, the text must be sanitized.

1. **Ingestion:** Collect text from dictionaries (Mili Mila, Kriolish), Bible translations, and poetry (Eugénio Tavares).21
2. **ALUPEC Enforcement:** Run a Python script using `re` (regex) to convert non-standard spellings to ALUPEC.
   - _Rules:_ qu -> k (before e/i), c -> k (before a/o/u), ç -> s, ão -> on (or ã depending on dialect).
   - _Validation:_ Use a library like `cerberus` to validate the schema of the JSONL training files, ensuring no "null" transcripts or metadata errors enter the pipeline.23

#### Step 2: Forced Alignment (The "Aligner")

To create the Gold Set from the Bible audio:

1. **Tool:** Montreal Forced Aligner (MFA).
2. **Acoustic Model:** Use a pre-trained **Portuguese** acoustic model. Since phonemes overlap significantly, a Portuguese aligner can successfully segment Kriolu audio into sentence-level chunks with >80% accuracy.
3. **Output:** A directory of `.wav` clips (3-10 seconds) with corresponding `.txt` files.
4. **Manual Verification:** The founder should manually verify a random 5% sample to ensure the aligner isn't chopping words in half.

#### Step 3: Synthetic Data Generation (TTS-Augmentation)

To expand the vocabulary beyond biblical terms:

1. **Lexicon:** Take the 40,000 words from the Kriolu-English dictionary.7
2. **Synthesis:** Use **Meta's MMS-TTS** (Massively Multilingual Speech - TTS) or **Coqui TTS**.
   - _Technique:_ Fine-tune a Portuguese TTS model on the 20 hours of Bible audio to clone the "Kriolu prosody."
   - _Generation:_ Have this TTS model "read" the dictionary and generated sentences.
   - _Result:_ 50+ hours of perfectly aligned, albeit synthetic, speech covering the full vocabulary. This helps the ASR model learn rare words that don't appear in the Bible.24

#### Step 4: Weak Supervision (The "Teacher-Student" Loop)

1. **Train Teacher:** Fine-tune `whisper-small` on the Gold (Bible) + Synthetic data.
2. **Transcribe:** Run this Teacher model on the Radio Brava archives.
3. **Filter:** Keep only transcripts where the model's average log-probability (confidence) is > -0.8 (approx 45% confidence) and the "no_speech_prob" is < 0.1.
4. **Train Student:** Train a new model on this expanded dataset.
5. **Iterate:** The Student becomes the new Teacher.25

## Model & Framework Evaluation

Selecting the right architecture is a trade-off between accuracy, inference cost, and ease of fine-tuning.

### Comparative Analysis of Architectures

| Feature            | OpenAI Whisper (v3)                                                         | Wav2Vec 2.0 (XLS-R)                                     | NVIDIA NeMo                                       | SpeechBrain                                |
| ------------------ | --------------------------------------------------------------------------- | ------------------------------------------------------- | ------------------------------------------------- | ------------------------------------------ |
| Architecture Type  | Encoder-Decoder Transformer (Seq2Seq)                                       | Encoder-only Transformer + Quantization Module (CTC)    | Modular (supports Conformer, Transducer, CTC)     | Modular (PyTorch-native, Research focused) |
| Pre-training Data  | 680k hours (Weakly Supervised)                                              | 436k hours (Self-Supervised)                            | Varies (often trained from scratch or fine-tuned) | Varies                                     |
| Language Modeling  | Implicit (Decoder learns grammar)                                           | Explicit (Requires external KenLM)                      | Explicit or Implicit depending on head            | Explicit or Implicit                       |
| Punctuation/Casing | Native (predicts tokens with casing)                                        | None (outputs raw lowercase stream)                     | Requires separate Punctuation Restoration model   | Requires separate model                    |
| Fine-Tuning cost   | High (Large model) - mitigated by LoRA                                      | Moderate                                                | High (Enterprise focus)                           | Moderate                                   |
| Low-Resource Risk  | **Hallucination:** May output English translation instead of transcription. | **Gibberish:** May output phonetic soup if uncertain.   | High setup complexity for solo founder.           | Good for research, hard for product.       |
| Verdict            | **Primary Choice** (Best UX)                                                | **Secondary Choice** (Best for alignment/data cleaning) | Too complex for solo founder.                     | Good for research, hard for product.       |

### Why Whisper is the Choice for Product

For a consumer application, users expect punctuation, capitalization, and robustness to background noise. Whisper provides this "batteries included."

- **Robustness:** Whisper's training on noisy web data makes it resilient to the low-fidelity recording conditions of podcasts and radio archives.1
- **Code-Switching:** Whisper's multilingual nature means it has latent representations for English and Portuguese. When a Kriolu speaker drops a Portuguese number or English tech term, Whisper is statistically more likely to recognize it than a monolingual Wav2Vec2 model.27

### Why Wav2Vec 2.0 is the Choice for Data

Wav2Vec 2.0 (specifically the XLS-R variant) uses a Contrastive Predictive Coding (CPC) objective. It learns to distinguish phonemes based on raw audio.

- **Utility:** It is an excellent "phoneme recognizer." For the task of **Forced Alignment** (creating the dataset) or cleaning noisy radio data, Wav2Vec 2.0 is often more precise in time-alignment than Whisper, which can struggle with exact timestamps due to its sequence-to-sequence nature.28

## Training and Adaptation Strategy

The core challenge is fine-tuning a massive model (Whisper Large = 1.55B parameters) on a consumer GPU without overfitting to the small dataset.

### Parameter-Efficient Fine-Tuning (PEFT) with Optuna-LoRA

Full fine-tuning is impossible on typical hardware (requires ~48-80GB VRAM). We use **Optuna-LoRA**, which combines LoRA (Low-Rank Adaptation) with Optuna hyperparameter optimization for better results on low-resource languages.

- **Mathematics:** LoRA freezes the pre-trained weights W₀ ∈ ℝ^(d×k) and injects trainable rank decomposition matrices A ∈ ℝ^(d×r) and B ∈ ℝ^(r×k), where r ≪ min(d, k). The forward pass becomes h = W₀x + BAx.
- **Optuna-LoRA Configuration:**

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

- **Research Sources:**
  - [Optuna-LoRA for Low-Resource ASR](https://www.mdpi.com/2076-3417/15/24/13090) (MDPI Dec 2025)
  - [Scottish Gaelic Practitioner's Guide](https://www.isca-archive.org/interspeech_2025/klejch25_interspeech.pdf) (Interspeech 2025)
- **Result:** Reduces trainable parameters to < 1% of the total, allowing training on a 24GB RTX 3090/4090 or cloud GPU (RunPod A10G ~$0.50/hr).30

### Hyperparameters and Training Dynamics

- **Learning Rate:** 1e-3 or 1e-4 (LoRA allows higher LR than full fine-tuning).
- **Scheduler:** Linear decay with warm-up. Warm-up is crucial (first 10% of steps) to prevent the gradients from destroying the pre-trained features.
- **Batch Size:** 8 or 16 (using Gradient Accumulation to simulate larger batches like 128).
- **Precision:** Mixed Precision (FP16 or BF16) is mandatory to save memory.32

### Dialect Adaptation Techniques

- **Prompt Engineering:** During training, prefix the transcript with a prompt token: `<|startoftranscript|><|lang:pt|><|task:transcribe|>` (Kriolu transcription):. Note: We utilize the "Portuguese" language token because Whisper doesn't have a "Kriolu" token. We rely on the model adapting the Portuguese weights to the Kriolu distribution.
- **Vocabulary Augmentation:** If specific Kriolu terms (e.g., _batuku_, _funana_, _morabeza_) are consistently transcribed incorrectly, they can be added as explicit tokens to the tokenizer, though this requires resizing the embedding layer and is complex. A better approach is simply ensuring these words are over-represented in the synthetic training data.

### Evaluation Methodology

Standard Word Error Rate (WER) is flawed for Kriolu due to spelling variants.

- **Metric 1: Character Error Rate (CER):** Better reflects phonetic accuracy.
- **Metric 2: Phonetic Distance:** Convert both reference and hypothesis to IPA (using a rule-based G2P converter) and calculate Levenshtein distance. This avoids penalizing _casa_ vs _kaza_.
- **Metric 3: Downstream Utility:** Can a native speaker read the transcript and understand it? (Qualitative testing with the beta group).28

## System Architecture: A Desktop-First Sanctuary

The target user profile suggests a need for privacy, offline capability, and zero marginal cost per minute of audio. Cloud APIs are rejected.

### The "Local Stack" Blueprint

- **Frontend:** Electron.
  - _Role:_ Provides the GUI, manages audio recording devices, handles file system access (drag-and-drop audio files), and displays the real-time transcript.
  - _Tech:_ React.js for the view layer, IPC Main/Renderer for communication.
  - _Package Manager:_ `pnpm` (fast, efficient).34
- **Backend:** Python Sidecar.
  - _Role:_ Loads the ML model, processes audio, handles VAD.
  - _Package Manager:_ `uv` (10-100x faster than pip, better dependency resolution).
  - _Packaging:_ Compiled with `PyInstaller` into a single binary/folder included in the Electron app bundle.
  - _Communication:_ ZeroMQ (ZMQ) REQ/REP pattern over a local TCP port or named pipes. This is more robust than parsing stdout.35
- **Inference Engine (macOS):** `mlx-whisper`.
  - _Why:_ For Apple Silicon Macs (M1/M2/M3/M4), `mlx-whisper` uses Apple's MLX framework for significantly faster inference (2-3x) than alternatives. It leverages Metal acceleration and is optimized for M-series chips.
  - _Sources:_ [Modal.com: Choosing Whisper variants](https://modal.com/blog/choosing-whisper-variants), [mlx-whisper PyPI](https://pypi.org/project/mlx-whisper/)
- **Inference Engine (fallback):** `faster-whisper` (CTranslate2).
  - _Why:_ For Windows/Linux, CTranslate2 remains the best choice. It is a custom C++ inference engine for Transformer models supporting weight quantization and layer fusion.36

### Inference Optimization (Quantization)

To run on a typical MacBook Air or Windows laptop:

- **Format:** INT8 (8-bit integer) quantization.
- **Impact:**
  - _Whisper Small (INT8):_ ~500MB VRAM/RAM. Real-time on modern CPU.
  - _Whisper Medium (INT8):_ ~1.5GB VRAM/RAM. Real-time on GPU or M1/M2/M3 Neural Engine.
  - _Whisper Large (INT8):_ ~3GB VRAM/RAM. Requires GPU for reasonable latency.
- **Strategy:** The app should auto-detect hardware. If GPU is present -> Load "Large-v3". If only CPU -> Load "Small" or "Base".2

### Pipeline Logic

1. **Audio Input:** Captured by Electron at 16kHz mono.
2. **VAD Gate:** Silero VAD (running in Python or ONNX in JS) filters out silence. This prevents Whisper from hallucinating during quiet periods.
3. **Buffer:** Audio is buffered into 30-second chunks (Whisper's native window).
4. **Inference:** `mlx-whisper` (macOS) or `faster-whisper` (Windows/Linux) processes the chunk.
5. **Stream Handling:** Partial results are emitted for UI responsiveness, then replaced by the final "committed" transcript.

## Risks, Constraints, and Ethical Framework

### The "Dialect War" Risk

Kriolu is not monolithic. Promoting a "Brava" model might trigger backlash from Barlavento speakers (e.g., São Vicente) who view their dialect as the cultural standard (due to Cesária Évora).

- **Mitigation:** Transparency in naming. Do not call the model "Universal Kriolu." Call it **"Kriolu ASR - Brava/Sotavento Edition v1."** Explicitly state in the roadmap that Barlavento dialects are the next priority. This frames the limitation as a "stage of development" rather than an "exclusion".3

### Data Sovereignty and Biopiracy

There is a rising consciousness regarding the extraction of indigenous and creole data by large tech entities without benefit sharing.39

- **Risk:** The community may view the founder as "mining" their culture for profit.
- **Ethical License:** Adopt a **Community Data License**.
  - _Code:_ Open Source (MIT/Apache) for the app structure.
  - _Model Weights:_ Open Access (Hugging Face) to democratize the tool.
  - _Training Data:_ **Restricted.** The founder pledges _not_ to sell the raw audio/text pairs to third parties (like hyperscalers). The data remains under the stewardship of the project or a partner NGO.

### The Hallucination Hazard

In a low-resource setting, Whisper might confidently transcribe a Kriolu sentence as an English translation ("I am going home" instead of "N sa ta bai kaza").

- **Mitigation:**
  - **Temperature Fallback:** Configure the decoding to increase temperature only if log-probability drops.
  - **Language Forcing:** Hard-code the `<|pt|>` token (since Kriolu is closest to Portuguese) or fine-tune a custom `<|cv|>` token if possible, to anchor the model in the correct linguistic latent space.41

## Actionable Roadmap: From Research to Release

This roadmap assumes a 6-month timeline for a solo founder.

### Phase 1: Data Scavenging & Preparation (Weeks 1-8)

- **Week 1-2:** Infrastructure. Set up local Python env and Cloud GPU (Lambda Labs).
- **Week 3-4:** Collection. Write scrapers for Radio Brava. Download GRN Bible audio. Clean text from dictionaries.
- **Week 5-6:** Alignment. Run Montreal Forced Aligner on Bible data. Generate 20 hours of "Gold" segments.
- **Week 7-8:** Synthesis. Use MMS-TTS to generate 50 hours of synthetic speech from the dictionary.

### Phase 2: Model Training & Evaluation (Weeks 9-16)

- **Week 9-10:** Baseline. Fine-tune `whisper-small` (LoRA, r=32) on Gold Data. Evaluate CER.
- **Week 11-12:** Pseudo-Labeling. Transcribe Radio Brava with Baseline. Filter high-confidence clips.
- **Week 13-14:** Scale Up. Fine-tune `whisper-large-v3` (Optuna-LoRA) on Gold + Synthetic + Pseudo-labeled data.
- **Week 15-16:** Optimization. Convert model to MLX format (macOS) and CTranslate2 format (fallback). Test quantization (INT8) impact on CER.

### Phase 3: Application Development (Weeks 17-22)

- **Week 17-18:** Backend. Build the Python sidecar with `mlx-whisper` (macOS) / `faster-whisper` (fallback) and Silero VAD. Implement ZMQ interface.
- **Week 19-20:** Frontend. Build Electron UI. Implement audio visualizer and settings menu (Model size selection).
- **Week 21-22:** Packaging. Build installer for macOS (`.dmg`) first. Windows/Linux as future expansion.

### Phase 4: Release & Community Loop (Week 23+)

- **Week 23:** Beta Launch. Release to a closed group of Brava speakers.
- **Week 24:** Data Flywheel. Implement a "Correct & Submit" feature in the app. Users correct transcripts and opt-in to send data back.
- **Week 25:** Open Source. Release the Optuna-LoRA weights on Hugging Face and the App code on GitHub.

## Conclusion

The path to a viable ASR for Cape Verdean Kriolu does not lie in competing with Google or OpenAI on data volume. It lies in **specificity** and **architecture**. By narrowing the initial focus to the Brava dialect, the founder reduces the linguistic variance to a manageable level. By utilizing **LoRA**, the training becomes computationally affordable. By deploying **local, quantized models**, the product respects user privacy and circumvents the connectivity challenges of the archipelago. This is not just a software project; it is an act of digital preservation, creating a technological bridge for a language that has historically been marginalized. The tools are available; the strategy is defined. The execution now rests on the rigorous application of these engineering principles.

## Detailed Analysis

### Phonetics & Phonology: The Brava Signature

The success of an ASR model depends on its ability to map acoustic features (Mel-frequency cepstral coefficients) to phonemes. The Brava dialect (Bravense) presents a unique acoustic profile within the Cape Verdean archipelago.

**The Vowel Space:**

Unlike the Santiago dialect, which is famous for its "glottophagist" tendency (swallowing vowels), Bravense maintains a clearer articulation of unstressed vowels, a trait likely inherited from its proximity to Fogo and the specific settlement history involving Portuguese exiles.3

- **Phonemic Inventory:** Brava possesses 9 oral vowels and a parallel nasal set.
  - _High:_ /i/, /u/
  - _Mid-Close:_ /e/, /o/
  - _Mid-Open:_ /ɛ/, /ɔ/
  - _Low:_ /a/
  - _Central:_ /ɐ/, /ə/
- **Diphthongs:** The dialect is characterized by falling diphthongs (e.g., _kâi_ - to fall). A common ASR error in related Creoles is transcribing diphthongs as two separate vowels (e.g., _ka i_). The model must be trained to recognize the transition duration typical of a diphthong versus a hiatus.4
- **Nasalization:** This is the highest risk area for ASR error. In the word _mã_ (mother), the nasality is suprasegmental. In Portuguese-based orthography, this is often written _mãe_ or _mai_. In ALUPEC, it is _mã_. The ASR must learn that the acoustic feature of nasality maps to the tilde (~) or the syllable-final 'n' depending on the orthographic rule applied.42

**Consonant Clusters & Palatalization:**

Bravense shares the Sotavento characteristic of preserving the palatal lateral /ʎ/ (written 'lh') in words like _fidju_ (son - from Portuguese _filho_), although the realization often shifts towards the affricate /dʒ/ (written 'dj').

- _Key Insight:_ The variation between _filho_ -> _fidju_ is consistent. However, intermediate realizations exist. The ASR tokenizer should ideally treat 'dj' as a single token to align with the acoustic reality of the affricate /dʒ/.7

### Morphology and Syntax: The Grammar of Prediction

Modern ASR systems (like Whisper) are implicitly also Language Models (LMs). They predict the next word based on context. Therefore, understanding Brava grammar is crucial for minimizing Word Error Rate (WER).

- **TMA Markers (Tense-Mood-Aspect):**
  - Kriolu uses pre-verbal particles. _Ta_ (present/habitual), _Sa ta_ (progressive), _Dja_ (perfective).
  - _Brava Specific:_ The anterior marker _-ba_ is a suffix. _N kantaba_ (I had sung).
  - _Comparison:_ In some Barlavento varieties, the anterior marker might be realized differently or placed differently in complex clauses.
  - _ASR Implication:_ The tokenizer must not split _kantaba_ into _kanta_ (sing) and _ba_ (particle) if the goal is standard morphological representation, unless sub-word tokenization (BPE) naturally learns this suffix.8
- **Negation:** The double negative is standard: \*N **ka** sabe **nada\*** (I don't know anything). The ASR must not "correct" this to a single negative based on English/Portuguese logic.3
- **Pronominal System:**
  - Subject/Object flexibility: _El_ can be subject or object.
  - Gender: Only animate nouns carry gender (_gatu/gata_), whereas inanimate nouns do not (_mesa_ is not feminine in the grammatical sense of agreement, though it ends in 'a').
  - _ASR Implication:_ The LM component of the ASR will be less reliant on gender agreement rules (unlike Portuguese ASR) to predict word endings, making the acoustic signal more important than the grammatical context for inanimate objects.4

### Orthography: The ALUPEC vs. Etymological Conflict

This is the single biggest "User Experience" (UX) risk.

- **ALUPEC:** The official standard. It is phonemic.
  - _Advantage:_ Consistent. One sound = One letter.
  - _Disadvantage:_ Alien to users educated in standard Portuguese.
- **Etymological:** Spontaneous spelling based on Portuguese cognition.
  - _User Input:_ "M' kre bai casa."
  - _ALUPEC:_ "N kre bai kaza."
- **The Conflict:** If the ASR outputs ALUPEC (_kaza_), a user might think it is "wrong" or "informal." If it outputs Etymological (_casa_), it violates the standardized trajectory of the language.
- **Strategic Decision:** The ASR must be trained on **ALUPEC** to ensure internal consistency. However, the application layer can implement a "Portuguese-Lookalike" mode (a simple regex/lookup post-processor) that converts _k_ -> _c_ and _z_ -> _s_ in specific environments to appease traditionalists.6

## Data Availability & Strategy

### The Scarcity Reality

There is no "Kriolu Common Voice." The founder must build a **Virtual Corpus**.

### Source Identification

- **Text Data (for Language Modeling):**
  - _Dictionaries:_ "Mili Mila" and "Kriolish" provide lexical baselines (~40k words).21
  - _Social Media:_ Scraping public comments on CV-related pages. _Risk:_ Highly noisy, code-switching, non-standard spelling. Requires heavy filtering using language identification (LID) tools to separate Portuguese from Kriolu.12
  - _Literature:_ Poetry by Eugénio Tavares (Brava native). This is high-quality, culturally relevant text, though archaic.43
- **Audio Data (for Acoustic Modeling):**
  - _The "Gold" Set:_ Audio Bibles (Sotavento dialect). Usually ~20 hours of single-speaker, high-fidelity audio perfectly aligned with text. This is the **bootstrap key**.13
  - _The "Silver" Set:_ Radio Brava / RCV archives. Multi-speaker, noisy, conversational. Ideal for robustness training but lacks transcripts.17
  - _The "Bronze" Set:_ Podcasts like "Speaking Tongues" or "CVAMS" content. High code-switching (English/Kriolu/Portuguese), making it hard to train on but essential for testing the final app's ability to handle real-world diaspora speech.19

### Bootstrapping: The "Teacher-Student" Method

Since we lack labeled audio, we use a technique called **Pseudo-Labeling** (or Self-Training).25

1. **Step 1 (The Teacher):** Fine-tune a pre-trained model (e.g., Whisper) on the small "Gold Set" (Bible). This model will be decent but fragile.
2. **Step 2 (Inference):** Use this Teacher model to transcribe the "Silver Set" (Radio Brava).
3. **Step 3 (Filtering):** Filter the generated transcripts based on **Confidence Scores**. Keep only the sentences where the model was >90% confident.
4. **Step 4 (The Student):** Train a _new_ model on the combined Gold Set + Pseudo-labeled Silver Set.
5. **Step 5 (Loop):** Repeat. The model gets better at transcribing, allowing it to "unlock" more of the radio archives in the next round.

### Transfer Learning

Kriolu is a "Portuguese-Lexified" language. This is a massive advantage.

- **Acoustic Transfer:** A model trained on European Portuguese already knows how to detect the phonemes /a/, /b/, /d/, /f/. It struggles with the specific _prosody_ and _syntax_ of Kriolu.
- **Strategy:** Start with a checkpoint of Whisper or Wav2Vec2 that has been heavily trained on Portuguese (e.g., `openai/whisper-large-v3` or `facebook/wav2vec2-large-xlsr-53-portuguese`). This reduces the data requirement from ~1000 hours to ~10-20 hours for acceptable intelligibility.24

## Model & Framework Evaluation (Extended)

### The Contenders

#### OpenAI Whisper (v3)

- **Pros:** State-of-the-art robustness. Handles noise, music, and accents incredibly well. The Transformer Encoder-Decoder architecture implicitly handles the "acoustic-to-text" and "text-to-text" (grammar correction) tasks simultaneously.26
- **Cons:** "Hallucinations." In low-resource settings, Whisper sometimes ignores the audio and outputs a translation (e.g., hearing Kriolu but writing English) or gets stuck in a repetition loop.
- **Verdict:** **Winner for the End Product.** The UX of Whisper (punctuation, capitalization, robustness) is unmatched.

#### Wav2Vec 2.0 (XLS-R)

- **Pros:** Extremely data-efficient. The contrastive loss pre-training makes it excellent at learning distinct phonemes from small data. Less prone to semantic hallucinations (it will output "gibberish" rather than a fake English sentence, which is easier to debug).28
- **Cons:** Requires an external Language Model (KenLM) for best results. Does not handle punctuation or capitalization natively (outputs raw lowercase text).
- **Verdict:** **Winner for Alignment.** Use this to create the dataset (aligning Bible audio to text), but not for the final app.

#### Meta MMS (Massively Multilingual Speech)

- **Pros:** Trained on 1,100+ languages, including many African languages. Might have better "zero-shot" transfer for the African substrate of Kriolu than Whisper.27
- **Cons:** Ecosystem is less mature than Whisper's. Less optimized for consumer hardware inference.
- **Verdict:** Backup option if Whisper fails.

### The "Brava-First" Tuning Strategy: Optuna-LoRA

We cannot retrain the full Whisper model (1.5 billion params). We use **Optuna-LoRA (Low-Rank Adaptation with hyperparameter optimization)**.

- **Concept:** Instead of updating the massive weight matrix W, we learn two tiny matrices A and B such that ΔW = A × B. Optuna automatically finds optimal hyperparameters.
- **Application:** We apply LoRA adapters to the query and value projection layers (`q_proj`, `v_proj`) of the Attention mechanism in Whisper.
- **Hardware:** This allows fine-tuning `whisper-large-v3` on a single 24GB GPU (RTX 3090/4090) or cloud GPU (RunPod A10G ~$0.50/hr) with a batch size of roughly 8-16.
- **Data Requirement:** With Optuna-LoRA, ~10 hours of high-quality data (Bible) + ~50 hours of pseudo-labeled data (Radio) can yield a usable model.30

## System Architecture (Extended)

The target is a **Desktop Application** (macOS-first, with future Windows/Linux support) for a "Solo Technical Founder" to distribute. It must be **local** (privacy/cost) and **easy to install**.

### The Stack

- **UI Framework:** Electron.
  - Why: Allows building a sleek UI with React/Tailwind. Manages cross-platform windowing and audio permissions easily.
- **Inference Backend:** Python executable (`PyInstaller`).
  - Package Manager: `uv` (10-100x faster than pip).
  - Why: ML libraries are Python-native.
  - Communication: The Electron app spawns the Python script as a sidecar process. They communicate via **ZeroMQ** or standard stdin/stdout (JSON-RPC).35
- **Inference Engine (macOS):** `mlx-whisper`.
  - _Performance:_ For Apple Silicon Macs (M1/M2/M3/M4), `mlx-whisper` is 2-3x faster than alternatives, using Apple's MLX framework with Metal acceleration.
  - _Quantization:_ Supports INT8/INT4 quantization, allowing Whisper Large-v3 to run efficiently on 8GB M-series Macs.
- **Inference Engine (fallback):** `faster-whisper` (CTranslate2).
  - _Performance:_ For Windows/Linux, `faster-whisper` implements the Whisper model in C++ (CTranslate2) with a Python wrapper. It is 4x faster than the original OpenAI PyTorch implementation.37
  - _Quantization:_ Supports on-the-fly 8-bit quantization (int8_float16). This allows the "Large" model to run on ~3-4GB of VRAM.36

### Offline Capability & Privacy

The app downloads the model weights (`adapter.bin` + base model) upon first launch (~2GB). After that, **no internet connection is required**. This is a massive selling point for users in Cape Verde where internet data can be expensive or unstable, and for diaspora users concerned about privacy.45

### Code-Switching Handling

Kriolu speakers often switch to Portuguese for numbers, dates, or technical terms.

- _Whisper's Advantage:_ Being multilingual, Whisper handles code-switching natively. If a speaker says "N tem _vinte e cinco_ anus," Whisper (unlike a monolingual Wav2Vec2) will likely transcribe the Portuguese number correctly because it recognizes the acoustic signature of Portuguese within the stream.1
- _Risk:_ It might switch the _transcription language_ entirely to Portuguese.
- _Fix:_ Force the language token to [Kriolu] (or a custom token if added) or prompt the model with "Transcript in Cape Verdean Creole (ALUPEC):" to bias it towards staying in the target language.

## Risks, Constraints & Ethics (Extended)

### Ethical Data Usage

Using the Bible or community data requires consent frameworks.

- **The "Extractive" Risk:** Diaspora researchers often "mine" languages for papers/tech without giving back.
- **Solution:** The "Open Core" Pledge. The founder pledges that the **weights** of the model will be released under an open license (Apache 2.0 or MIT) so the community owns the tool. The **source audio** from individuals remains their property, not to be resold.39

### Dialect Bias

Starting with Brava creates a "Brava Bias." If the model works well for Brava speakers but fails for Badiu (Santiago) speakers (who are the majority), the app might be rejected as "elitist" or "regional."

- **Mitigation:** Be transparent. "Version 1.0: Optimized for Brava/Fogo variants. Santiago support coming in v2.0." Use the roadmap to solicit Santiago data explicitly.

### Technical Debt of "Hacked" Orthography

If the model is trained on "noisy" web text, it might learn to output inconsistent spellings (_kaza_ in one sentence, _casa_ in the next).

- **Mitigation:** The **Normalization Layer** in the training pipeline is non-negotiable. All training text must be passed through a strict ALUPEC normalizer (Python script using regex substitutions) before the model sees it. This forces the model to learn the _standard_ spelling even if the original data was non-standard.41

## Actionable Roadmap (Extended)

### Phase 1: The Foundation (Months 1-2)

1. **Data Ingestion:**
   - Write scrapers for RCV/Radio Brava.
   - Align Audio Bibles (Sotavento) using forced-alignment-tools (MFA or similar).
   - **Goal:** 20 hours of high-quality aligned audio.
2. **Environment Setup:**
   - Rent a cloud GPU instance (e.g., Lambda Labs A10, $0.60/hr) for training.
   - Set up Hugging Face `peft` and `bitsandbytes` environment.

### Phase 2: The Model (Months 3-4)

1. **Baseline Training:**
   - Fine-tune `whisper-small` and `whisper-large-v3` on the 20h dataset using LoRA.
   - **Metric:** Evaluate CER on a held-out test set (e.g., a manually transcribed podcast segment).
2. **Iterative Improvement:**
   - Use the baseline model to transcribe 50 hours of Radio Brava.
   - Filter high-confidence segments.
   - Retrain (Student Model).

### Phase 3: The App (Month 5)

1. **Wrapper Construction:**
   - Build the Electron shell.
   - Integrate `mlx-whisper` (macOS) / `faster-whisper` (fallback) Python backend.
   - Implement "quantization selection" (allow user to choose Speed vs. Accuracy).
2. **UI/UX:**
   - Add a simple "Editor" interface where users can correct the text.
   - Add a "Submit Correction" button (Critical for Phase 4).

### Phase 4: Launch & Iterate (Month 6+)

1. **Soft Launch:** Release to specific community groups (Brava diaspora associations).
2. **Data Flywheel:** Use the "Submit Correction" data to fine-tune v1.1.
3. **Expansion:** Begin collecting Santiago/Badiu data for the next major model update.

## Final Conclusion

This report outlines a feasible path for a solo founder to digitize Cape Verdean Kriolu. By avoiding the trap of "big data" competition and focusing on **Brava-specific vertical integration**, **LoRA-based efficiency**, and **local-first architecture**, the project can deliver a tool that is not only technically viable but culturally transformative. The technology exists; the challenge is the respectful and rigorous curation of the language itself.

## References

- 3 Cape Verdean Creole Phonology & Grammar
- 4 APiCS Survey: Brava Dialect Features
- 6 ALUPEC Orthography Standards
- 27 Multilingual Model Performance (MMS vs Wav2Vec2)
- 1 Whisper Architecture & Robustness
- 17 Radio Brava Archives
- 13 Global Recordings Network (Audio Bible)
- 24 Bootstrapping ASR with Synthetic Data
- 36 Faster-Whisper & Quantization Benchmarks
- 31 LoRA Fine-tuning on Consumer GPUs
- 35 Electron + Python Architecture
- 41 Text Normalization Importance
- 39 Indigenous Data Sovereignty
- 7 Kriolu Vocabulary & Phrases
- 8 Anterior Marker _-ba_ in Sotavento Dialects

## Works Cited

1. Whisper : A multilingual and multitask robust ASR model | Shaped Blog, accessed December 12, 2025, [https://www.shaped.ai/blog/whisper-a-multilingual-and-multitask-robust-asr-model](https://www.shaped.ai/blog/whisper-a-multilingual-and-multitask-robust-asr-model)
2. Quantization for OpenAI's Whisper Models: A Comparative Analysis - arXiv, accessed December 12, 2025, [https://arxiv.org/html/2503.09905v1](https://arxiv.org/html/2503.09905v1)
3. Olá - This week's language of the week: Cape Verdean Creole : r/languagelearning - Reddit, accessed December 12, 2025, [https://www.reddit.com/r/languagelearning/comments/4sb8o1/olá_this_weeks_language_of_the_week_cape_verdean/](https://www.reddit.com/r/languagelearning/comments/4sb8o1/olá_this_weeks_language_of_the_week_cape_verdean/)
4. Survey chapter: Cape Verdean Creole of Brava - APiCS Online -, accessed December 12, 2025, [https://apics-online.info/surveys/31](https://apics-online.info/surveys/31)
5. Survey chapter: Cape Verdean Creole of Santiago - APiCS Online -, accessed December 12, 2025, [https://apics-online.info/surveys/30](https://apics-online.info/surveys/30)
6. ALUPEC - Wikipedia, accessed December 12, 2025, [https://en.wikipedia.org/wiki/ALUPEC](https://en.wikipedia.org/wiki/ALUPEC)
7. CAPE VERDEAN CREOLE:, accessed December 12, 2025, [https://www.imiaweb.org/uploads/pages/466_2.doc](https://www.imiaweb.org/uploads/pages/466_2.doc)
8. Selection and Competition in Creole Formation: A Case Study\* Marlyse Baptista 1 Introduction1, accessed December 12, 2025, [https://repository.upenn.edu/bitstreams/b20ac18d-6292-432b-b312-a7d0c0bdfb6f/download](https://repository.upenn.edu/bitstreams/b20ac18d-6292-432b-b312-a7d0c0bdfb6f/download)
9. Appendix:Cape Verdean Swadesh list - Wiktionary, the free dictionary, accessed December 12, 2025, [https://en.wiktionary.org/wiki/Appendix:Cape_Verdean_Swadesh_list](https://en.wiktionary.org/wiki/Appendix:Cape_Verdean_Swadesh_list)
10. Cape Verdean Creole - Wikipedia, accessed December 12, 2025, [https://en.wikipedia.org/wiki/Cape_Verdean_Creole](https://en.wikipedia.org/wiki/Cape_Verdean_Creole)
11. Cape Verde: Creole and Portuguese Languages, an Unofficial Pair - Global Voices, accessed December 12, 2025, [https://globalvoices.org/2011/05/19/cape-verde-creole-and-portuguese-languages-an-unofficial-pair/](https://globalvoices.org/2011/05/19/cape-verde-creole-and-portuguese-languages-an-unofficial-pair/)
12. Teaching a Language to Machines — Data Gaps, AI Sovereignty, and Kriolu | by Kriolish | Oct, 2025 | Medium, accessed December 12, 2025, [https://medium.com/@kriolish/️-teaching-a-language-to-machines-data-gaps-ai-sovereignty-and-kriolu-3507f4388353](https://medium.com/@kriolish/️-teaching-a-language-to-machines-data-gaps-ai-sovereignty-and-kriolu-3507f4388353)
13. Criolo: Cabo Verde language - Global Recordings Network, accessed December 12, 2025, [https://globalrecordings.net/en/language/3069](https://globalrecordings.net/en/language/3069)
14. Kabuverdianu language - Global Recordings Network, accessed December 12, 2025, [https://globalrecordings.net/en/language/kea](https://globalrecordings.net/en/language/kea)
15. Kabuverdianu | Digital Bible Society, accessed December 12, 2025, [https://dbs.org/en/research/languages/kea/](https://dbs.org/en/research/languages/kea/)
16. The Bible in Kabuverdianu[kea] - Scripture Earth, accessed December 12, 2025, [https://www.scriptureearth.org/00i-Scripture_Index.php?iso=kea](https://www.scriptureearth.org/00i-Scripture_Index.php?iso=kea)
17. S1-E3: Cape Verde: Tyrannical Masters – A Voyage Round the World (Audio-Podcast), accessed December 12, 2025, [https://www.youtube.com/watch?v=XkkgRU4wUYk](https://www.youtube.com/watch?v=XkkgRU4wUYk)
18. RCV - Rádio de Cabo Verde Radio – Listen Live & Stream Online, accessed December 12, 2025, [https://www.radio.net/s/rcv](https://www.radio.net/s/rcv)
19. Speaking Tongues Podcast: Celebrating Voices, Stories, and Flavors From Around the Globe, accessed December 12, 2025, [https://podcasts.apple.com/us/podcast/speaking-tongues-podcast-celebrating-voices-stories/id1476940040](https://podcasts.apple.com/us/podcast/speaking-tongues-podcast-celebrating-voices-stories/id1476940040)
20. Podcasts / Webinars - Cabo Verdean American Medical Society, accessed December 12, 2025, [https://cvaphysicians.org/podcasts-webinars/](https://cvaphysicians.org/podcasts-webinars/)
21. English-Creole online dictionary - Discover Cape Verde, accessed December 12, 2025, [https://www.discover-cape-verde.com/english-creole-online-dictionary/](https://www.discover-cape-verde.com/english-creole-online-dictionary/)
22. Cape Verdean Creole - English Dictionary | milimila, accessed December 12, 2025, [https://www.mili-mila.com/product-page/cape-verdean-creole-english-dictionary](https://www.mili-mila.com/product-page/cape-verdean-creole-english-dictionary)
23. Normalization Rules - Cerberus — Data validation for Python, accessed December 12, 2025, [https://docs.python-cerberus.org/normalization-rules.html](https://docs.python-cerberus.org/normalization-rules.html)
24. Bootstrap an End-to-end ASR System by Multilingual Training, Transfer Learning, Text-to-text Mapping and Synthetic Audio - Amazon Science, accessed December 12, 2025, [https://assets.amazon.science/8a/e9/5416cdae4d37ba9c1441eb4c3166/bootstrap-an-end-to-end-asr-system-by-multilingual-training-transfer-learning-text-to-text-mapping-and-synthetic-audio.pdf](https://assets.amazon.science/8a/e9/5416cdae4d37ba9c1441eb4c3166/bootstrap-an-end-to-end-asr-system-by-multilingual-training-transfer-learning-text-to-text-mapping-and-synthetic-audio.pdf)
25. Self-Training for Low-Resource ASR - Emergent Mind, accessed December 12, 2025, [https://www.emergentmind.com/topics/self-training-approach-for-low-resource-asr](https://www.emergentmind.com/topics/self-training-approach-for-low-resource-asr)
26. Robust Speech Recognition via Large-Scale Weak Supervision - OpenAI, accessed December 12, 2025, [https://cdn.openai.com/papers/whisper.pdf](https://cdn.openai.com/papers/whisper.pdf)
27. Multilingual Models for ASR in Chibchan Languages - ACL Anthology, accessed December 12, 2025, [https://aclanthology.org/2024.naacl-long.471/](https://aclanthology.org/2024.naacl-long.471/)
28. Whisper Turns Stronger: Augmenting Wav2Vec 2.0 for Superior ASR in Low-Resource Languages - arXiv, accessed December 12, 2025, [https://arxiv.org/html/2501.00425v1](https://arxiv.org/html/2501.00425v1)
29. Fine-Tune XLSR-Wav2Vec2 for low-resource ASR with Transformers - Hugging Face, accessed December 12, 2025, [https://huggingface.co/blog/fine-tune-xlsr-wav2vec2](https://huggingface.co/blog/fine-tune-xlsr-wav2vec2)
30. LoRA Fine-Tuning for Dummies: How to Adapt 70B Models on a Laptop - Michiel Horstman, accessed December 12, 2025, [https://michielh.medium.com/lora-fine-tuning-for-dummmies-4af64f096b4d](https://michielh.medium.com/lora-fine-tuning-for-dummmies-4af64f096b4d)
31. fast-whisper-finetuning/README.md at main - GitHub, accessed December 12, 2025, [https://github.com/Vaibhavs10/fast-whisper-finetuning/blob/main/README.md](https://github.com/Vaibhavs10/fast-whisper-finetuning/blob/main/README.md)
32. Fine-Tune W2V2-Bert for low-resource ASR with Transformers - Hugging Face, accessed December 12, 2025, [https://huggingface.co/blog/fine-tune-w2v2-bert](https://huggingface.co/blog/fine-tune-w2v2-bert)
33. How can I fine-tune large language models on a budget using LoRA and QLoRA on cloud GPUs? - Runpod, accessed December 12, 2025, [https://www.runpod.io/articles/guides/how-to-fine-tune-large-language-models-on-a-budget](https://www.runpod.io/articles/guides/how-to-fine-tune-large-language-models-on-a-budget)
34. Local Speech-to-Speech App for near real-time translation in voice calls (Discord, Zoom, etc.) : r/electronjs - Reddit, accessed December 12, 2025, [https://www.reddit.com/r/electronjs/comments/1lmkk7n/local_speechtospeech_app_for_near_realtime/](https://www.reddit.com/r/electronjs/comments/1lmkk7n/local_speechtospeech_app_for_near_realtime/)
35. Building a Desktop App with Electron, Create-React-App and Python - Medium, accessed December 12, 2025, [https://medium.com/geekculture/building-a-desktop-app-with-electron-create-react-app-and-python-e02bb1c47227](https://medium.com/geekculture/building-a-desktop-app-with-electron-create-react-app-and-python-e02bb1c47227)
36. The Ultimate Guide to the Speech Interface (Faster Whisper) MCP Server - Skywork.ai, accessed December 12, 2025, [https://skywork.ai/skypage/en/ultimate-guide-speech-interface/1981178536838221824](https://skywork.ai/skypage/en/ultimate-guide-speech-interface/1981178536838221824)
37. Showdown of Whisper Variants - Quids, accessed December 12, 2025, [https://quids.tech/blog/showdown-of-whisper-variants/](https://quids.tech/blog/showdown-of-whisper-variants/)
38. Understanding Cape Verdean Creole - RITELL, accessed December 12, 2025, [https://www.ritell.org/Resources/Documents/language%20project/Cape%20Verdean.pdf](https://www.ritell.org/Resources/Documents/language%20project/Cape%20Verdean.pdf)
39. New report and guidelines for indigenous data sovereignty in artificial intelligence developments | Global AI Ethics and Governance Observatory - UNESCO, accessed December 12, 2025, [https://www.unesco.org/ethics-ai/en/articles/new-report-and-guidelines-indigenous-data-sovereignty-artificial-intelligence-developments](https://www.unesco.org/ethics-ai/en/articles/new-report-and-guidelines-indigenous-data-sovereignty-artificial-intelligence-developments)
40. Indigenous Copyright Concepts and Indigenous Data Sovereignty: How Libraries and Archives Can Support It - Digital Commons @ University at Buffalo School of Law, accessed December 12, 2025, [https://digitalcommons.law.buffalo.edu/cgi/viewcontent.cgi?article=1066&context=law_librarian_articles](https://digitalcommons.law.buffalo.edu/cgi/viewcontent.cgi?article=1066&context=law_librarian_articles)
41. What is lost in Normalization? Exploring Pitfalls in Multilingual ASR Model Evaluations, accessed December 12, 2025, [https://arxiv.org/html/2409.02449v4](https://arxiv.org/html/2409.02449v4)
42. Cape Verdean Creole alphabet, prounciation and language - Omniglot, accessed December 12, 2025, [https://www.omniglot.com/writing/kriol.php](https://www.omniglot.com/writing/kriol.php)
43. Cape Verdean Kriolu: É Meste Ofisialisazon? - Speaking Migration - WordPress.com, accessed December 12, 2025, [https://speakingmigration.wordpress.com/2010/11/16/cape-verdean-kriolu-e-meste-ofisialisazon/](https://speakingmigration.wordpress.com/2010/11/16/cape-verdean-kriolu-e-meste-ofisialisazon/)
44. Get Raw Subtitles for Any Video or Audio with Faster Whisper - WellWells, accessed December 12, 2025, [https://wellstsai.com/en/post/whisper/](https://wellstsai.com/en/post/whisper/)
45. Digital Transformation in Cabo Verde: The New Horizon - World Bank, accessed December 12, 2025, [https://www.worldbank.org/en/news/feature/2024/10/23/afw-digital-transformation-in-cabo-verde-the-new-horizon](https://www.worldbank.org/en/news/feature/2024/10/23/afw-digital-transformation-in-cabo-verde-the-new-horizon)
