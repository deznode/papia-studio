# `asr-data-pipeline`

Spike-grade utilities for measuring **Montreal Forced Aligner (MFA) quality on Cape Verdean Kriolu audio**, using GRN Bible recordings as a Tier-1 permission-free source. The output of running these tools end-to-end is a single go/no-go decision: should we un-park Themes 4 and 5 of the Papia ASR roadmap?

> **Cross-references**
>
> - `docs/papia-asr/roadmap.md` — Theme 5 (parked) and Theme 4 (prereq)
> - `docs/papia-asr/20-architecture/technical-strategy.md` — full ML pipeline strategy
> - `docs/papia-asr/30-research/kriolu-asr-research.md` — phonology background
> - `packages/data-pipeline/` — the _other_ "data-pipeline" (ALUPEC dictionary, not audio)

## What's in here

| Module                                                           | Purpose                                                                   |
| ---------------------------------------------------------------- | ------------------------------------------------------------------------- |
| `alupec_normalize`                                               | Etymological → ALUPEC text normalization (regex-based)                    |
| `download_grn`                                                   | Fetch/prepare GRN MP3s; resample to 16 kHz mono WAV                       |
| `prepare_corpus`                                                 | Pair WAVs with ALUPEC transcripts; apply surgical defensive normalization |
| `verify_alignment`                                               | Random-sample MFA output; generate scoring CSV                            |
| `lexicons/kriolu_lexicon.dict`                                   | MFA pronunciation dictionary (starter, ~115 entries)                      |
| `docs/papia-asr/30-research/mfa-spike-template.md` _(repo root)_ | Decision artifact template for the spike's outcome                        |

## Quickstart

### 1. Install

```bash
cd packages/asr-data-pipeline
uv sync
```

This creates `.venv/` with all Python deps. MFA itself is **not** a Python pip dependency — see step 4.

### 2. Get GRN audio

Manually download Kabuverdianu audio from **https://globalrecordings.net/en/language/3069**. Pick one program (e.g. "Words of Life 1") for the spike. **Confirm the licensing terms on that page** — paste the relevant clause into `docs/papia-asr/30-research/mfa-spike-template.md` § 1 (at the repo root).

Save MP3s anywhere, e.g. `~/Downloads/grn-kabuverdianu/`.

### 3. Prepare the corpus

```bash
uv run asr-download-grn prepare \
  --src ~/Downloads/grn-kabuverdianu \
  --out data/corpus/grn-wol/speaker_grn
```

Produces:

- `data/corpus/grn-wol/speaker_grn/wol01.wav` (16 kHz mono), `wol02.wav`, ...
- `data/corpus/grn-wol/speaker_grn/wol01.txt` (empty stubs), ...
- `data/corpus/grn-wol/manifest.json` (durations, SHA256s, sources)

### 4. Fill in transcripts, then normalize

**Input contract: transcripts must be in ALUPEC orthography before this step.** GRN Bible scripts are often in Portuguese-influenced spelling (`casa`, `hoje`, `grande`, `faze`); convert to ALUPEC (`kaza`, `oji`, `grandi`, `fazi`) by hand or via the [`vscode-papia`](https://marketplace.visualstudio.com/items?itemName=papia.vscode-papia) extension's quick-fix flow before saving them to the transcript directory. The normalizer only applies surgical defensive cleanups (`c→k` before `a/o/u`, `ç→s`, `ss→s`, `rr→r`, `gu→g`, `m\b→n`, `ão→on`, `ch→tx`, silent `h` drop, `ele→el`, `nós→nu`) — it will NOT rescue PT-shaped input. See `alupec_normalize.py:66-73` for why the over-firing rules were removed.

Put raw transcripts from GRN's scripts into a separate directory, filenames matching the WAVs (`wol01.txt`, `wol02.txt`, ...).

```bash
uv run asr-prepare-corpus \
  --raw-transcripts ~/Documents/grn-scripts \
  --corpus data/corpus/grn-wol/speaker_grn \
  --strict
```

`--strict` exits non-zero if any WAV lacks a transcript. Use `--dry-run` first to preview ALUPEC normalization changes.

### 5. Install MFA and run alignment

MFA installs via conda (NOT pip — it depends on Kaldi binaries):

```bash
conda create -n mfa python=3.11 montreal-forced-aligner -c conda-forge
conda activate mfa
mfa model download acoustic portuguese_mfa
mfa model download dictionary portuguese_mfa
```

Validate first (catches OOV words against the lexicon):

```bash
mfa validate data/corpus/grn-wol \
  src/asr_data_pipeline/lexicons/kriolu_lexicon.dict \
  portuguese_mfa
```

Then align:

```bash
mfa align data/corpus/grn-wol \
  src/asr_data_pipeline/lexicons/kriolu_lexicon.dict \
  portuguese_mfa \
  data/aligned/grn-wol
```

Output: `data/aligned/grn-wol/speaker_grn/wol01.TextGrid`, etc.

### 6. Sample and score

Back in the asr-data-pipeline env:

```bash
uv run asr-verify-alignment \
  --audio data/corpus/grn-wol/speaker_grn \
  --textgrids data/aligned/grn-wol/speaker_grn \
  --out data/clips/grn-wol \
  --sample-size 30 --granularity phrase
```

Produces 30 short WAV clips in `data/clips/grn-wol/` and a `scoring.csv`. Open the CSV in a spreadsheet, listen to each clip, fill the `judgment` column with one of: `PASS`, `CHOPPY`, `WRONG`, `NOISE`, `SKIP`.

### 7. Decide

Tally the PASS rate. Per the spike plan:

| PASS rate | Verdict                                                   |
| --------- | --------------------------------------------------------- |
| ≥ 80%     | **GREEN** — un-park Theme 4 + 5                           |
| 60–80%    | **YELLOW** — viable with manual cleanup; recompute effort |
| < 60%     | **RED** — pivot to Wav2Vec2/MMS or train Kriolu MFA model |

Open `docs/papia-asr/30-research/mfa-spike-result.md` (pre-staged with header metadata) and fill in the TBD fields as you work through the spike.

## Expected timing

Total: ~10–15 hours, evening-paced over a week.

| Step                                          | Effort |
| --------------------------------------------- | ------ |
| 1. Install + GRN download + license confirm   | 1–2 h  |
| 2. Raw transcript capture (manual)            | 2–3 h  |
| 3. Prepare corpus (script time + spot-checks) | 1 h    |
| 4. MFA install + model download               | 1 h    |
| 5. Lexicon expansion against OOVs (iterative) | 2–3 h  |
| 6. MFA align run                              | < 1 h  |
| 7. Score 30 clips by ear                      | 2–3 h  |
| 8. Write result.md                            | 1 h    |

## Known limitations

This is a spike, not a production pipeline.

- **Lexicon coverage.** `kriolu_lexicon.dict` is a ~115-word starter. Real GRN Bible vocabulary will produce OOVs (proper nouns, archaic terms, dialect-specific forms). Expand iteratively from MFA validate output.
- **Portuguese MFA phoneset assumption.** The dictionary maps Kriolu to European Portuguese MFA phones. Verify your installed phoneset with `mfa model inspect dictionary portuguese_mfa`. If phones in `kriolu_lexicon.dict` aren't in the model, MFA errors loudly — fix as you go.
- **`dj` and `tx` digraphs are split.** /dʒ/ → `d ʒ`, /tʃ/ → `t ʃ`. PT lacks these as single phones; this is a known potential failure mode for alignment quality at digraph boundaries.
- **Sotavento/Brava dialect bias.** Default settings target Sotavento phonology (`ão` → `on`, `filhu` form). For Barlavento, set `NormalizerConfig(nasal_ao_to_on=False)` or pass `--barlavento` to `prepare_corpus`.
- **No automatic transcript-to-audio segmentation.** Each WAV needs a matching transcript file. Pre-split GRN scripts manually.

## What this spike doesn't do

Explicitly **out of scope** to keep the surface area honest:

- Whisper LoRA fine-tuning (Theme 5)
- Optuna hyperparameter optimization
- INT8 quantization / MLX deployment
- Pseudo-labeling Radio Brava (weak supervision)
- Native-speaker evaluation coordination
- GPU rental

Those all live downstream of a GREEN verdict on this spike.

## After the spike

- **If GREEN:** un-park Theme 4 in `docs/papia-asr/roadmap.md`. The `packages/training/` directory is where Theme 5 lives; nothing in this package overlaps with it. Expand the lexicon, run on the full ~10–20 h GRN corpus, then begin the LoRA prep work.
- **If YELLOW:** `docs/papia-asr/30-research/mfa-spike-template.md` § 5 (repo root) has cleanup-cost heuristics. Either un-park with the inflated effort estimate or stay parked pending one of the original triggers (partner data, grant funding, PMF signal).
- **If RED:** keep `alupec_normalize.py` and `kriolu_lexicon.dict` — they're substrate-independent and stay useful if you later pivot to Wav2Vec2/MMS. Discard the alignment-specific scripts.
