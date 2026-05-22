# MFA 3.x Runbook: Install, Validate, Iterate

> Operator runbook for the Theme 4-lite alignment quality spike. Pairs with
> [`mfa-spike-template.md`](./mfa-spike-template.md) (decision artifact) and
> [`mfa-spike-audit.md`](./mfa-spike-audit.md) (pre-spike risk audit).
>
> Target: macOS Apple Silicon, MFA 3.3.9 (Feb 2026 release), `portuguese_mfa`
> v2.0.0 as substrate acoustic model, custom `kriolu_lexicon.dict` for
> Cape Verdean Kriolu (Kabuverdianu, ISO 639-3 `kea`).

**Researched:** 2026-05-22 · **Re-verify by:** 2026-06-22 ·
**Sources:** see § Sources at bottom.

---

## Strategic context

Kriolu has no native MFA acoustic model. The substrate strategy:

1. Use `portuguese_mfa` (combined Brazil + Portugal, GMM-HMM, v2.0.0) as the acoustic model — Kriolu phonology is directly descended from 15th–17th-century Portuguese.
2. Supply a custom Kriolu pronunciation lexicon that uses **only** phones present in `portuguese_mfa`'s phoneset.
3. Optionally `mfa adapt` the model on Kriolu data after a first alignment pass (documented 2–4% PER reduction for cross-language adaptation, per ACL 2025 Pacific Creoles work).

The published consensus (3 independent 2025 papers, cited below) is that **adapting a large cross-language model is generally better than or equal to training a small language-specific model** for under-resourced languages. The Portuguese→Kriolu genealogical relationship makes this even more favorable than the English→Tok Pisin baseline that paper studies.

---

## 1. Install on macOS Apple Silicon

### Why conda and not uv/pip

MFA depends on Kaldi, which is distributed as a compiled binary through conda-forge only. There is no pip/uv path that avoids conda for the Kaldi binary.

### Miniforge3 (Mambaforge is deprecated)

Mambaforge was deprecated July 2024, retired January 2025 — **do not install Mambaforge**. Use Miniforge3 (ships conda-forge as default channel, first-class Apple Silicon arm64 support).

```bash
curl -L -O "https://github.com/conda-forge/miniforge/releases/latest/download/Miniforge3-MacOSX-arm64.sh"
bash Miniforge3-MacOSX-arm64.sh
source ~/.zshrc
conda --version   # expect 24.x or later
```

### Create the MFA env

```bash
# Use mamba (faster solver) — install once into base
conda install -n base -c conda-forge mamba

# Dedicated env — do NOT install MFA into base
mamba create -n aligner -c conda-forge montreal-forced-aligner

conda activate aligner
mfa version   # expect 3.3.9 or newer
```

### Update path

```bash
# From inside the aligner env:
mfa_update                    # MFA's built-in helper (added v3.0.5)
# or manually:
mamba update -c conda-forge montreal-forced-aligner kalpy 'kaldi=*=cpu*' --update-deps
```

### Troubleshooting

- Conda solver hangs → use `mamba`, not `conda`.
- Env wedged → faster to delete and recreate than to debug: `conda remove -n aligner --all && mamba create -n aligner -c conda-forge montreal-forced-aligner`.
- MFA temp dir defaults to `~/Documents/MFA/` — disposable, delete to clear state.
- Add `--clean` to any `mfa` subcommand to clear leftover temp files.

---

## 2. Model download

```bash
conda activate aligner

# Acoustic model (required)
mfa model download acoustic portuguese_mfa

# Reference dictionary (optional — we use kriolu_lexicon.dict for alignment)
mfa model download dictionary portuguese_mfa

# G2P (recommended Brazilian variant — vowels pattern closer to Kriolu)
mfa model download g2p portuguese_brazil_mfa

mfa model list acoustic   # confirm install
```

**Model facts:**

- `portuguese_mfa` v2.0.0 — **one** acoustic model, trained on Brazil + Portugal combined. There is **no** `portuguese_brazil_mfa` or `portuguese_portugal_mfa` acoustic variant (those names only apply to dictionaries and G2P models).
- Architecture: GMM-HMM with MFCC + pitch features.
- License: CC BY 4.0.
- Cache location: `~/Documents/MFA/pretrained_models/{acoustic,dictionary,g2p}/`.

---

## 3. Phoneset inspection

```bash
mfa model inspect acoustic portuguese_mfa
mfa model inspect dictionary portuguese_mfa
```

**`portuguese_mfa` v2.0.0 phone inventory (~45 phones):**

```
a ɐ ɐ̃ b β c d dʒ ð e ẽ ɛ f ɡ ɣ ɟ i ĩ j j̃ k l ʎ m n ɲ
o õ ɔ p ɾ ʁ s ʃ t tʃ u ũ v w w̃ x z ʒ
```

(Plus `sil` and `spn` — silence and spoken-noise markers, not phonemic.)

### Kriolu lexicon constraint

**Every phone in `kriolu_lexicon.dict` must be in the model's set above.** Otherwise `mfa validate` aborts with `ERROR - Phone 'X' in dictionary entry 'Y' is not in the acoustic model phone set.`

Quick consistency check:

```bash
cd packages/asr-data-pipeline
awk -F'\t' '$0 !~ /^#/ && NF>=2 {for(i=2;i<=NF;i++) print $i}' \
  src/asr_data_pipeline/lexicons/kriolu_lexicon.dict \
  | tr ' ' '\n' | grep -v '^$' | sort -u > /tmp/kriolu_phones.txt

mfa model inspect acoustic portuguese_mfa \
  | awk '/Phones:/{flag=1; sub(/Phones: /,""); print; flag=0; next}' \
  | tr ' ' '\n' | sort -u > /tmp/model_phones.txt

# Phones in our lexicon NOT in the model — must be zero
comm -23 /tmp/kriolu_phones.txt /tmp/model_phones.txt
```

### Phoneset gotchas for our lexicon (as of 2026-05-22)

| Issue            | Wrong         | Right        | Affected entries                                                                 |
| ---------------- | ------------- | ------------ | -------------------------------------------------------------------------------- |
| Open nasal vowel | `ã`           | `ɐ̃`          | 8 (kantu, sinta, manda, kriansa, panha, manha, labanta, amanhan)                 |
| Affricates split | `t ʃ` / `d ʒ` | `tʃ` / `dʒ`  | ~11 (intxi, kwentchi, odja, djubi, djuda, fidju, fidja, djanela, bedju, oja, ja) |
| ASCII g vs IPA g | `g` (U+0067)  | `ɡ` (U+0261) | ~9 (agu, amigu, amiga, gosta, grandi, grande, libru, gosi, pega)                 |

Phones in `portuguese_mfa` that should NOT appear in a Kriolu lexicon: `/ɨ/` (European Portuguese schwa — Kriolu uses /e/ or /i/), `/β ɣ ð/` (lenition allophony, not phonemic in ALUPEC), `/c ɟ/` (palatal stops, marginal).

---

## 4. `mfa validate` workflow

### Corpus directory layout

MFA expects paired `<basename>.wav` + `<basename>.lab` files. Subdirectories = speakers. Audio: 16-bit PCM WAV, 16 kHz recommended.

```
corpus_dir/
  speaker_01/
    wol01.wav
    wol01.lab     # one line, ALUPEC text
    wol02.wav
    wol02.lab
```

(`asr-prepare-corpus` already produces this layout.)

### Fast lexicon-only validation (recommended first pass)

```bash
mfa validate \
  /path/to/corpus_dir \
  packages/asr-data-pipeline/src/asr_data_pipeline/lexicons/kriolu_lexicon.dict \
  --ignore_acoustics \
  --output_directory /tmp/mfa_val \
  --clean
```

`--ignore_acoustics` skips Kaldi feature generation and the trial monophone alignment — minutes instead of an hour. Use this while iterating on OOVs.

### Full validation (after OOVs are clean)

```bash
mfa validate \
  /path/to/corpus_dir \
  packages/asr-data-pipeline/src/asr_data_pipeline/lexicons/kriolu_lexicon.dict \
  --acoustic_model_path portuguese_mfa \
  --output_directory /tmp/mfa_val \
  --clean
```

### Output to inspect

```
/tmp/mfa_val/
  oov.txt              # one OOV word per line
  oov_counts.txt       # word→count, sorted by frequency
  validation_errors.txt  # alignment trial errors
```

OOV-word remediation: every line in `oov.txt` needs a pronunciation entry in `kriolu_lexicon.dict` before alignment, or MFA substitutes `spn` (spoken-noise) for the missing word and corrupts adjacent phone boundaries.

OOV rate over ~10% will produce unreliable alignments — focus on coverage before tuning beam width.

### Key flags

| Flag                    | Default | Purpose                                                           |
| ----------------------- | ------- | ----------------------------------------------------------------- |
| `--ignore_acoustics`    | off     | Skip feature generation + trial alignment; fast lexicon-only pass |
| `--test_transcriptions` | off     | Use per-speaker LMs to flag transcription errors                  |
| `--num_jobs`            | 3       | Parallel jobs                                                     |
| `--clean`               | off     | Wipe previous run's temp dirs before starting                     |
| `--acoustic_model_path` | none    | Required for full acoustic validation                             |

---

## 5. `mfa align` — cross-language alignment

### Direct alignment (start here)

```bash
mfa align \
  /path/to/corpus_dir \
  packages/asr-data-pipeline/src/asr_data_pipeline/lexicons/kriolu_lexicon.dict \
  portuguese_mfa \
  /path/to/output_textgrids \
  --clean \
  --beam 100 \
  --retry_beam 400 \
  --num_jobs 4
```

### Why widen the beam for cross-language

MFA's default `--beam 10` / `--retry_beam 40` is intentionally narrow: only high-confidence alignments feed the fMLLR speaker-adaptation feature transform, keeping the feature space clean. That assumes the acoustic model **natively** speaks the corpus language.

For cross-language (`portuguese_mfa` → Kriolu) the per-frame acoustic likelihoods are lower across the board because the model is not a native fit. With a narrow beam, more files fall through to retry or fail outright. Widening to `--beam 100 --retry_beam 400` recovers them at the cost of slightly noisier speaker adaptation — an acceptable trade for the spike.

(Quote from the MFA troubleshooting docs: _"The beam width is intentionally set low so that the fMLLR feature space transform for speaker adaptation is using quality alignments."_ For single-file failures: _"increase the beam width via `--beam 100`."_)

### `mfa adapt` for a second-pass model

After the initial alignment lands, adapt the Portuguese model to your Kriolu data and realign:

```bash
# 1) Initial alignment with portuguese_mfa (produces TextGrids)
mfa align \
  /path/to/corpus_dir \
  kriolu_lexicon.dict \
  portuguese_mfa \
  /path/to/initial_aligned \
  --clean --beam 100 --retry_beam 400

# 2) Adapt the acoustic model on Kriolu data
mfa adapt \
  /path/to/corpus_dir \
  kriolu_lexicon.dict \
  portuguese_mfa \
  /path/to/kriolu_adapted.zip \
  --output_directory /path/to/adapted_aligned \
  --clean --num_jobs 4

# 3) Realign with the adapted model
mfa align \
  /path/to/corpus_dir \
  kriolu_lexicon.dict \
  /path/to/kriolu_adapted.zip \
  /path/to/final_aligned \
  --clean
```

This is **post-spike** work — defer until after the GREEN/YELLOW/RED decision lands.

---

## 6. G2P fallback for OOV words

### `mfa align`'s inline G2P (not recommended for primary use)

```bash
mfa align /corpus kriolu_lexicon.dict portuguese_mfa /out \
  --g2p_model_path portuguese_brazil_mfa --clean
```

**Why not primary:** the Brazilian Portuguese G2P model was trained on Portuguese orthography. It will mishandle ALUPEC digraphs: `tx` becomes `t s`, `dj` becomes `d ʒ` (split), `nh`/`lh` are interpreted as PT graphemes, etc. The inline path is a footgun for ALUPEC corpora.

### Recommended pattern: offline G2P bootstrap, hand-correct, then add to lexicon

```bash
# 1) Get the OOV list
mfa validate /corpus kriolu_lexicon.dict --ignore_acoustics \
  --output_directory /tmp/mfa_val --clean

# 2) Generate up to 3 candidate pronunciations per OOV word
mfa g2p portuguese_brazil_mfa /tmp/mfa_val/oov.txt \
  /tmp/oov_candidates.txt --num_pronunciations 3

# 3) Open /tmp/oov_candidates.txt, hand-correct ALUPEC digraphs, paste into lexicon
```

The Brazilian variant is preferred over EP because Kriolu vowels pattern closer to BP (no `/ɨ/` reduction).

---

## Quick reference (copy-paste)

```bash
# Install (one-time)
curl -L -O "https://github.com/conda-forge/miniforge/releases/latest/download/Miniforge3-MacOSX-arm64.sh"
bash Miniforge3-MacOSX-arm64.sh
source ~/.zshrc
conda install -n base -c conda-forge mamba
mamba create -n aligner -c conda-forge montreal-forced-aligner
conda activate aligner

# Models (one-time)
mfa model download acoustic portuguese_mfa
mfa model download dictionary portuguese_mfa
mfa model download g2p portuguese_brazil_mfa

# Phoneset audit
mfa model inspect acoustic portuguese_mfa

# Fast lexicon-only validate
mfa validate /corpus packages/asr-data-pipeline/src/asr_data_pipeline/lexicons/kriolu_lexicon.dict \
  --ignore_acoustics --output_directory /tmp/mfa_val --clean

# OOV bootstrap (review before merging into lexicon)
mfa g2p portuguese_brazil_mfa /tmp/mfa_val/oov.txt /tmp/oov_candidates.txt --num_pronunciations 3

# Full validate with acoustics
mfa validate /corpus packages/asr-data-pipeline/src/asr_data_pipeline/lexicons/kriolu_lexicon.dict \
  --acoustic_model_path portuguese_mfa --output_directory /tmp/mfa_val --clean

# Align (cross-language: widen beam)
mfa align /corpus packages/asr-data-pipeline/src/asr_data_pipeline/lexicons/kriolu_lexicon.dict \
  portuguese_mfa /path/to/output --clean --beam 100 --retry_beam 400 --num_jobs 4

# Adapt + realign (post-spike, optional)
mfa adapt /corpus kriolu_lexicon.dict portuguese_mfa /path/to/kriolu_adapted.zip \
  --output_directory /path/to/adapted_aligned --clean
mfa align /corpus kriolu_lexicon.dict /path/to/kriolu_adapted.zip /path/to/final_aligned --clean
```

---

## Sources

- [MFA 3.x install docs](https://montreal-forced-aligner.readthedocs.io/en/latest/installation.html)
- [Portuguese MFA acoustic model v2.0.0](https://mfa-models.readthedocs.io/en/latest/acoustic/Portuguese/Portuguese%20MFA%20acoustic%20model%20v2_0_0.html)
- [Portuguese MFA dictionary v2.0.0](https://mfa-models.readthedocs.io/en/latest/dictionary/Portuguese/Portuguese%20MFA%20dictionary%20v2_0_0.html)
- [MFA validate workflow](https://montreal-forced-aligner.readthedocs.io/en/latest/user_guide/data_validation.html)
- [MFA global config — beam, retry_beam](https://montreal-forced-aligner.readthedocs.io/en/latest/user_guide/configuration/global.html)
- [MFA cross-language adaptation example](https://montreal-forced-aligner.readthedocs.io/en/latest/first_steps/remapping_example.html)
- [MFA GitHub — v3.3.9 (Feb 2026)](https://github.com/MontrealCorpusTools/Montreal-Forced-Aligner)
- [ACL 2025 — English-based acoustic models on Pacific Creoles](https://aclanthology.org/2025.acl-long.1505.pdf)
- [Tosolini & Bowern 2025 — Multilingual MFA on low-resource related languages](https://arxiv.org/abs/2504.07315)
- [Data Augmentation and Hyperparameter Tuning for Low-Resource MFA (2025)](https://arxiv.org/abs/2504.07024)
- [jhdeov/interlingual-MFA — cross-language phone-remapping workflow](https://github.com/jhdeov/interlingual-MFA)
