# Kriolu ASR: Phase 1 & Phase 2 Ecosystem Research

## December 2025 Research Synthesis

This document synthesizes current research on the tooling ecosystem for building a Cape Verdean Kriolu (Brava dialect) ASR system. It complements the existing linguistic analysis in `kriolu-asr-research.md` and architectural decisions in `technical-strategy.md`.

---

## 1. Executive Summary

### Research Scope

This research investigated the current state of tools and data sources for:

- **Phase 1**: Data collection and alignment pipeline
- **Phase 2**: Model fine-tuning on Apple Silicon

### Key Findings

| Category                    | Recommendation                             | Readiness   |
| --------------------------- | ------------------------------------------ | ----------- |
| Forced alignment            | Montreal Forced Aligner + Portuguese model | Ready       |
| Data augmentation           | Coqui TTS with voice cloning               | Ready       |
| Primary data source         | GRN Bible audio (10-20h)                   | Available   |
| Secondary data              | Learn Kabuverdianu YouTube (3-5h)          | Available   |
| Training framework          | MLX + LoRA on Apple Silicon                | Ready       |
| Target model                | whisper-small (242MB FP16)                 | Compatible  |
| Hyperparameter optimization | Optuna with Successive Halving             | Ready       |
| Evaluation                  | CER preferred over WER for ALUPEC          | Established |

### Recommended Approach

1. Start with permission-free data sources (GRN Bible + YouTube podcasts)
2. Use Portuguese MFA model adapted with Kriolu pronunciation dictionary
3. Augment with 50% synthetic TTS data for diversity
4. Fine-tune whisper-small with LoRA on Apple Silicon
5. Quantize to INT8 for production deployment

---

## 2. Phase 1: Data Collection Pipeline

### 2.1 Data Sources (Prioritized)

#### Tier 1: Permission-Free (Start Here)

| Source                 | Est. Hours | Quality | Access Method                             |
| ---------------------- | ---------- | ------- | ----------------------------------------- |
| **GRN Bible Audio**    | 10-20h     | High    | Direct download from globalrecordings.net |
| **Learn Kabuverdianu** | 3-5h       | High    | YouTube (@LearnKabuverdianu)              |
| **Kriolish Podcast**   | 2-3h       | High    | Apple Podcasts, Spotify                   |

**GRN Bible Audio**

- URL: `globalrecordings.net/en/language/3069`
- Language code: `kea` (Kabuverdianu/Cape Verdean Kriolu)
- Content: "Words of Life" Bible stories, evangelistic messages
- Format: MP3 archives (64-128 kbps)
- Note: No aligned transcripts provided; requires MFA alignment

**Learn Kabuverdianu**

- YouTube: `youtube.com/@LearnKabuverdianu`
- Podbean: `podbean.com/podcast-detail/qf4eg-27dedb/Learn-Kabuverdianu`
- Content: Children's stories in Kriolu with English translations
- Advantage: Native speaker, clear enunciation, educational content

**Kriolish Podcast**

- Apple Podcasts: Search "Kriolish"
- Content: Kriolu language discussions, heritage preservation
- Recent: Episode on "AI and Creole Language" (Sept 2025)

#### Tier 2: Future Expansion (Requires Permission)

| Source                 | Est. Hours | Quality  | Barrier                                |
| ---------------------- | ---------- | -------- | -------------------------------------- |
| **RCV Radio Archives** | 100h+      | Variable | No public API; requires formal request |
| **Music with Lyrics**  | 50h+       | Variable | Alignment challenges; copyright        |
| **Diaspora Podcasts**  | 10-20h     | Variable | Discovery and curation needed          |

**RCV (Rádio de Cabo Verde)**

- Live streams available via aggregators (zeno.fm, radio.net)
- No historical archive API exists
- Recommendation: Contact RCV directly for research access
- Legal: Broadcast content requires explicit permission for ML training

---

### 2.2 Montreal Forced Aligner (MFA)

#### Overview

MFA is the recommended tool for creating audio-text alignments from long audio files. It segments audio into word and phoneme-level boundaries.

#### Installation on Apple Silicon

```bash
# Conda installation (recommended for MFA)
conda create -n mfa -c conda-forge montreal-forced-aligner
conda activate mfa

# Verify installation
mfa version
```

**Notes:**

- MFA v2.x+ supports Apple Silicon via Conda
- Full Anaconda distribution works better than miniforge
- Kaldi binaries are included in Conda package

#### Using Portuguese Acoustic Model for Kriolu

MFA does not have a pretrained Kriolu model. The recommended approach is to use the Portuguese acoustic model as a starting point:

```bash
# Download Portuguese model
mfa model download acoustic portuguese_mfa

# Download Portuguese dictionary
mfa model download dictionary portuguese_mfa
```

**Adaptation Workflow:**

1. Create a Kriolu pronunciation dictionary mapping words to Portuguese-compatible phones
2. Use Portuguese phoneset with Kriolu-specific adjustments
3. Run MFA with Portuguese model on Kriolu corpus
4. Optionally: Train a Kriolu-adapted model if alignment quality is insufficient

**Kriolu-Portuguese Phone Mapping (Example):**

| Kriolu Sound    | IPA | Portuguese Phone | Notes                |
| --------------- | --- | ---------------- | -------------------- |
| Palatal lateral | /ʎ/ | lh               | As in _fidju_ (son)  |
| Palatal nasal   | /ɲ/ | nh               | As in _manhã_        |
| Velar nasal     | /ŋ/ | n                | Approximate with 'n' |
| Mid-open back   | /ɔ/ | ɔ                | Same as Portuguese   |

#### MFA Alignment Command

```bash
mfa align \
  <corpus_directory> \
  <dictionary_path> \
  portuguese_mfa \
  <output_directory> \
  --output_format json
```

**Corpus Structure:**

```
corpus/
├── speaker1/
│   ├── audio1.wav
│   ├── audio1.txt  # Orthographic transcription
│   ├── audio2.wav
│   └── audio2.txt
└── speaker2/
    └── ...
```

**Output Format (JSON):**

```json
{
  "words": [{ "text": "ola", "begin": 0.0, "end": 0.45 }],
  "phones": [
    { "text": "o", "begin": 0.0, "end": 0.15 },
    { "text": "l", "begin": 0.15, "end": 0.35 },
    { "text": "a", "begin": 0.35, "end": 0.45 }
  ]
}
```

#### Data Requirements

| Scenario            | Minimum Data | Quality     |
| ------------------- | ------------ | ----------- |
| Basic alignment     | 30 minutes   | Acceptable  |
| Stable alignment    | 2+ hours     | Good        |
| Custom Kriolu model | 10+ hours    | Recommended |

---

### 2.3 Synthetic TTS for Data Augmentation

#### Why Synthetic Data?

Research shows that combining real and synthetic speech can improve ASR performance by 11-35% relative WER reduction. Key principles:

- **Diversity matters more than volume**: Augment multiple speech attributes (speaker, tempo, pitch)
- **Include dissimilar samples**: Don't just generate similar-sounding data
- **Recommended ratio**: 50% real + 50% synthetic

#### MMS-TTS (Meta's Massively Multilingual Speech)

MMS-TTS supports 1107 languages. While Kriolu (`kea`) is not directly supported, related models can serve as proxies:

| Model ID               | Language            | Similarity to Kriolu      |
| ---------------------- | ------------------- | ------------------------- |
| `facebook/mms-tts-kri` | Krio (West African) | High (creole family)      |
| `facebook/mms-tts-por` | Portuguese          | High (lexical base)       |
| `facebook/mms-tts-rop` | Kriol (Bislama)     | Medium (creole structure) |

**Usage:**

```python
from transformers import pipeline

tts = pipeline("text-to-speech", model="facebook/mms-tts-kri")
speech = tts("Ola, kumustá?")
```

**Limitations:**

- Single voice per language
- Fixed prosody (less natural variation)
- Encoder-decoder architecture (not as expressive as VITS)

#### Coqui TTS (Recommended for Quality)

Coqui TTS offers voice cloning and multilingual synthesis, making it ideal for generating diverse training data:

**Models:**

- `xtts_v2`: 17-language multilingual model with voice cloning
- `your_tts`: Designed for low-resource language adaptation

**Advantages:**

- Voice cloning from reference audio
- Better prosody (VITS-based architecture)
- Fine-tunable on custom Kriolu data

**Voice Cloning Workflow:**

1. Extract 10-30 seconds of clean Kriolu speaker audio
2. Use as reference for TTS generation
3. Generate thousands of utterances with consistent voice
4. Add variation through pitch/tempo augmentation

---

### 2.4 Audio Processing Architecture

#### Pipeline Overview

```
Download (yt-dlp)
    ↓
Normalize (librosa + soundfile)
    ↓
Segment (Silero VAD)
    ↓
Align (Montreal Forced Aligner)
    ↓
Dataset (JSON/JSONL)
```

#### Audio Extraction with yt-dlp

```bash
# Install
brew install yt-dlp ffmpeg

# Download YouTube channel as 16kHz mono WAV
yt-dlp -x --audio-format wav \
  --postprocessor-args "-ar 16000 -ac 1" \
  "https://www.youtube.com/@LearnKabuverdianu" \
  -o "%(title)s.%(ext)s"
```

**Key Flags:**

- `-x`: Extract audio only
- `--audio-format wav`: Lossless output
- `-ar 16000 -ac 1`: Resample to 16kHz mono (Whisper requirement)

#### Audio Normalization

Target format for Whisper:

- Sample rate: 16,000 Hz
- Channels: Mono
- Bit depth: 16-bit PCM
- Amplitude: Normalized to [-1, 1]

**Libraries:**

- `librosa`: Loading and resampling
- `soundfile`: WAV file I/O

#### Speech Segmentation with Silero VAD

Silero VAD detects speech segments in audio, enabling automatic segmentation of long recordings:

**Input Requirements:**

- 16kHz sample rate
- 32-bit float normalized to [-1, 1]
- Chunk size: 32ms (512 samples)

**Output:**

- List of (start_ms, end_ms) tuples for speech segments
- Minimum segment duration configurable (default: 300ms)

---

## 3. Phase 2: Training Pipeline

### 3.1 MLX Ecosystem on Apple Silicon

#### Overview

MLX is Apple's machine learning framework optimized for Apple Silicon, providing:

- Unified memory architecture (no CPU/GPU transfer overhead)
- Native ARM64 performance
- Memory efficiency for large models

#### Key Libraries

| Library       | Purpose           | Install                   |
| ------------- | ----------------- | ------------------------- |
| `mlx`         | Core framework    | `pip install mlx`         |
| `mlx-lm`      | LLM/LoRA training | `pip install mlx-lm`      |
| `mlx-whisper` | Whisper inference | `pip install mlx-whisper` |

#### Model Conversion: HuggingFace → MLX

```bash
mlx_lm.convert \
  --hf-path openai/whisper-small \
  --mlx-path ./whisper-small-mlx \
  -q --q-bits 8  # INT8 quantization
```

#### Quantization Options

| Format | Size (small) | Speed    | WER Impact | Use Case                 |
| ------ | ------------ | -------- | ---------- | ------------------------ |
| FP32   | 484 MB       | Baseline | None       | Development              |
| FP16   | 242 MB       | +10-15%  | Minimal    | M2+                      |
| INT8   | 121 MB       | +30-40%  | 1-3%       | Production (recommended) |
| INT4   | 61 MB        | +50-60%  | 3-8%       | Memory-constrained       |

#### Memory Requirements

| Model            | FP16   | INT8   | Training RAM | Min Mac    |
| ---------------- | ------ | ------ | ------------ | ---------- |
| whisper-tiny     | 75 MB  | 40 MB  | 4 GB         | M1 8GB     |
| whisper-small    | 242 MB | 121 MB | 8 GB         | M1/M2 16GB |
| whisper-medium   | 768 MB | 384 MB | 12 GB        | M2 24GB    |
| whisper-large-v3 | 1.5 GB | 750 MB | 16 GB        | M2/M3 32GB |

**Note:** Training overhead adds 30-50% to VRAM for gradients and optimizer states.

---

### 3.2 Whisper LoRA Fine-tuning

#### Why LoRA?

LoRA (Low-Rank Adaptation) reduces trainable parameters by 10-100x while maintaining performance:

| Approach       | Trainable Params | Memory | Quality   |
| -------------- | ---------------- | ------ | --------- |
| Full fine-tune | 244M (small)     | 16GB+  | Best      |
| LoRA (r=16)    | ~10M             | 8GB    | Near-best |
| LoRA (r=8)     | ~5M              | 6GB    | Good      |

#### Recommended Configuration for Kriolu (5-10h data)

| Parameter      | Value          | Rationale                              |
| -------------- | -------------- | -------------------------------------- |
| LoRA rank (r)  | 8-16           | Low-rank sufficient for small datasets |
| LoRA alpha     | 16-32          | Typically 2x rank                      |
| LoRA dropout   | 0.05-0.10      | Prevents overfitting                   |
| Target modules | q_proj, v_proj | Attention layers                       |
| Learning rate  | 1e-4 to 2e-4   | LoRA is sensitive to LR                |
| Batch size     | 2-4            | Apple Silicon VRAM constraint          |
| Warmup steps   | 10-20%         | Gradual LR ramp                        |
| Epochs         | 3-5            | Monitor for overfitting                |

#### Training Command (MLX)

```bash
mlx_lm.lora \
  --model ./whisper-small-mlx \
  --train \
  --data ./data/kriolu \
  --batch-size 4 \
  --iters 1000 \
  --learning-rate 1e-4 \
  --adapter-path ./adapters \
  --save-every 100
```

#### Data Format

JSONL with audio paths and transcriptions:

```json
{ "audio": "path/to/segment.wav", "text": "transcription in ALUPEC" }
```

---

### 3.3 Optuna Hyperparameter Optimization

#### Key Parameters to Tune

| Parameter     | Search Range  | Type        |
| ------------- | ------------- | ----------- |
| Learning rate | 1e-5 to 1e-3  | Log-uniform |
| LoRA rank     | 4, 8, 16, 32  | Categorical |
| LoRA alpha    | 8, 16, 32, 64 | Categorical |
| Batch size    | 1, 2, 4, 8    | Categorical |
| Warmup steps  | 0-200         | Integer     |

#### Optimization Strategy

**Pruner:** Successive Halving

- Aggressively prunes poorly performing trials
- Efficient for expensive training runs

**Budget:** 8-20 trials

- 1-3 days on M2/M3
- Each trial: ~1-2 hours for 5h dataset

#### Objective Function

```python
def objective(trial):
    lora_rank = trial.suggest_int("lora_rank", 4, 32)
    learning_rate = trial.suggest_float("lr", 1e-5, 1e-3, log=True)

    # Train and return validation CER
    model = train_with_params(lora_rank, learning_rate)
    val_cer = evaluate(model)

    return val_cer  # Minimize CER
```

---

### 3.4 Evaluation Metrics

#### CER vs WER for Kriolu

**Character Error Rate (CER)** is preferred for Kriolu because:

- ALUPEC orthography is phonemic (consistent sound-letter mapping)
- Low-resource vocabulary makes word-level errors harsh
- CER is more stable with morphologically rich language

**Tools:**

- `jiwer`: Standard WER/CER computation
- `evaluate`: HuggingFace evaluation library

#### ALUPEC Normalization

Before computing metrics, normalize text to ALUPEC standard:

- Lowercase
- Remove extra whitespace
- Handle orthographic variations (e.g., `ç` → `s` if needed)

#### Expected Performance

| Stage                        | WER    | CER    |
| ---------------------------- | ------ | ------ |
| Whisper baseline (untrained) | 15-25% | 10-18% |
| After LoRA fine-tuning (10h) | 5-12%  | 3-8%   |
| With INT8 quantization       | 6-13%  | 4-9%   |

---

## 4. Implementation Roadmap

### Phase 1 Milestones

| #   | Task                                   | Est. Time |
| --- | -------------------------------------- | --------- |
| 1   | Download GRN Bible audio               | 1 day     |
| 2   | Download Learn Kabuverdianu YouTube    | 1 day     |
| 3   | Set up MFA with Portuguese model       | 1 day     |
| 4   | Create Kriolu pronunciation dictionary | 2-3 days  |
| 5   | Align all audio (generate segments)    | 2 days    |
| 6   | Generate synthetic TTS data (Coqui)    | 2-3 days  |
| 7   | Quality filter and create dataset      | 1-2 days  |

**Phase 1 Total:** ~10-14 days

### Phase 2 Milestones

| #   | Task                                      | Est. Time |
| --- | ----------------------------------------- | --------- |
| 1   | Convert whisper-small to MLX format       | 1 hour    |
| 2   | Prepare dataset in JSONL format           | 1 day     |
| 3   | Run baseline evaluation                   | 1 day     |
| 4   | Execute Optuna hyperparameter search      | 2-3 days  |
| 5   | Train final model with best params        | 1 day     |
| 6   | Quantize to INT8 for production           | 1 hour    |
| 7   | Integration testing with inference server | 1 day     |

**Phase 2 Total:** ~7-8 days

---

## 5. Tool Summary

| Category      | Tool                    | Purpose               | Install            |
| ------------- | ----------------------- | --------------------- | ------------------ |
| **Alignment** | Montreal Forced Aligner | Audio-text alignment  | Conda              |
| **TTS**       | Coqui TTS               | Data augmentation     | pip                |
| **TTS Alt**   | MMS-TTS                 | Data augmentation     | pip (transformers) |
| **Download**  | yt-dlp                  | Audio extraction      | Homebrew           |
| **Audio**     | librosa + soundfile     | Normalization         | pip (uv)           |
| **VAD**       | Silero VAD              | Speech detection      | pip (uv)           |
| **Training**  | mlx-lm                  | LoRA fine-tuning      | pip (uv)           |
| **Inference** | mlx-whisper             | ASR inference         | pip (uv)           |
| **HPO**       | Optuna                  | Hyperparameter search | pip (uv)           |
| **Eval**      | jiwer                   | WER/CER metrics       | pip (uv)           |

---

## 6. References & Resources

### Data Sources

- GRN Kriolu: https://globalrecordings.net/en/language/3069
- Learn Kabuverdianu: https://youtube.com/@LearnKabuverdianu
- Kriolish Podcast: Apple Podcasts / Spotify
- ALUPEC Resources: https://funana.org/language.php

### Documentation

- MLX: https://ml-explore.github.io/mlx
- MFA: https://montreal-forced-aligner.readthedocs.io
- Coqui TTS: https://tts.readthedocs.io
- Optuna: https://optuna.readthedocs.io

### Project Documentation

- Linguistic Analysis: `docs/papia-asr/30-research/kriolu-asr-research.md`
- Technical Strategy: `docs/papia-asr/20-architecture/technical-strategy.md`

---

_Last updated: December 2025_
