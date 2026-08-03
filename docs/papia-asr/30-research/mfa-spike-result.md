# MFA Alignment Quality Spike — Result

> Decision artifact for the Theme 4-lite spike (un-park gate for Papia ASR Theme 4 + 5).
> Cross-references: `docs/papia-asr/roadmap.md#parked-themes`, `arkhe/roadmap/next-actions.md`

**Date executed:** _TBD — pending GRN download_
**Executor:** Joaquim Costa
**Total time spent:** _TBD_
**Branch / PR:** [PR #80](https://github.com/deznode/papia-studio/pull/80) · branch `asr-data-pipeline`

---

## 0. Known prerequisites — validate BEFORE running MFA

These are gaps known at scaffolding time. Resolve (or consciously accept) each
before kicking off step 1, otherwise the spike result will be biased.

- [ ] **Input contract: transcripts MUST be in ALUPEC before
      `asr-prepare-corpus`.** The normalizer applies only surgical defensive
      cleanups (`c → k` before `a/o/u`, `ç → s`, `ss → s`, `rr → r`,
      `gu → g` before `e/i`, `m\b → n`, `ão → on`, `ch → tx`, silent `h`
      drop, plus the closed-set pronoun exceptions `ele → el` and `nós → nu`).
      It does **NOT** apply intervocalic `s → z` or word-final unstressed
      `e → i` — both were removed because they over-fire on valid ALUPEC
      (`kabesa → kabeza`, `faze → fazi`, `konxe → konxi`); see
      `packages/asr-data-pipeline/src/asr_data_pipeline/alupec_normalize.py:66-73`
      for the rationale and the regression tests at lines 300-320 that guard
      against re-adding them.

  Implication for the spike: feeding Portuguese-spelled transcripts will
  produce high OOV against `kriolu_lexicon.dict` and risks an OOV-cascade
  failure mode that confounds the GREEN/YELLOW/RED verdict (see § 3
  failure-mode breakdown). Convert PT-spelled GRN scripts to ALUPEC by
  hand (or via the `vscode-papia` extension's quick-fix flow) before
  saving them to the transcript directory. Spot-check a 20-30 token
  sample of each cleaned transcript for residual PT orthography
  (`casa`, `grande`, `hoje`, `faze`, `cabeça`) before kicking off
  `asr-prepare-corpus`. The lexicon includes a small set of defensive
  dual-entry rows (PT-residue keys pointing to ALUPEC phones) as a
  catch-net, not as the contract — anything that OOVs in `mfa validate`
  is either genuinely missing vocabulary (expand the lexicon) or a
  contract violation (fix the transcript).

- [x] **Phoneset matches your installed `portuguese_mfa` version.** Verified
      empirically 2026-05-22 against `portuguese_mfa` model version
      `2.0.0rc4.dev19+ged818cb.d20220404` (train date 2022-05-28), captured via
      `mfa model inspect acoustic portuguese_mfa`. Full 44-phone inventory:

      ```
              a ɐ ɐ̃ b β c d dʒ ð e ẽ ɛ f ɡ ɣ ɟ i ĩ j j̃ k l ʎ m n ɲ
              o õ ɔ p ɾ ʁ s ʃ t tʃ u ũ v w w̃ x z ʒ  (plus ɨ — unused in Kriolu)
              ```

              Cross-reference against `kriolu_lexicon.dict` surfaced three lexicon
              issues, all fixed in this PR:

              1. **Hard error:** `ã` (open front nasal) → `ɐ̃` (open-mid central nasal).
                 8 entries. Model uses Portuguese convention `ɐ̃`, not `ã`.
              2. **Hard error:** ASCII `g` (U+0067) → IPA `ɡ` (U+0261). 9 entries.
                 Model encodes plosive g as IPA script g.
              3. **Audit recommendation:** affricate re-encoding. `t ʃ` → `tʃ`
                 (2 entries) and `d ʒ` → `dʒ` (7 entries) as single phones, not splits.
                 portuguese_mfa has both as single tokens; the splits worked syntactically
                 but trained alignment against the wrong acoustic targets — exactly the
                 "choppy boundaries cluster around dj/tx" failure mode anticipated in
                 § 3 below.

              Post-fix audit: 35 unique phones in lexicon, all present in model
              (verified via `comm -23 lexicon-phones model-phones` → empty). See
              [`mfa-install.md` § 3](./mfa-install.md) for the inspection workflow.

- [x] **`kriolu_lexicon.dict` parses cleanly through MFA's dictionary
      loader.** Verified empirically 2026-05-22 by running
      `mfa validate /tmp/fake_corpus packages/asr-data-pipeline/src/asr_data_pipeline/lexicons/kriolu_lexicon.dict --ignore_acoustics --output_directory /tmp/mfa_val --clean`
      against a 1-utterance fake corpus (in-vocab transcript
      "mi ta papia ku bu na kaza" + 2s silent 16 kHz mono WAV). Result:
      0 missing words, 0 sound-file errors, 0 transcription mismatches,
      MFA reported `Done! Everything took 2.322 seconds`.

      Surfaced during this validation: MFA's `DictionaryModel` parser
              (`montreal_forced_aligner/models.py:1172`) crashes on `#` comment
              lines and blank lines with `ValueError: not enough values to unpack`.
              All design notes / phoneset header / caveats that used to live inline
              in `kriolu_lexicon.dict` were moved to
              `packages/asr-data-pipeline/src/asr_data_pipeline/lexicons/README.md`.
              The `.dict` is now 170 lines of pure `word<TAB>phones` entries.

---

## 1. Audio source

| Field              | Value                                                      |
| ------------------ | ---------------------------------------------------------- |
| Source             | GRN Words of Life — Kabuverdianu (`kea`, language ID 3069) |
| URL                | https://globalrecordings.net/en/language/3069              |
| Specific program   | _e.g. "Words of Life 1"_                                   |
| Files used         | _N files, total duration_                                  |
| Speaker count      | _typically 1 (studio narrator)_                            |
| License confirmed? | _yes / no — paste the relevant clause_                     |

**License notes:** _verbatim of the relevant GRN terms section, or link to the page._

---

## 2. Pipeline run

Steps actually executed, in order. Mark deviations from the plan.

- [ ] `download_grn.py prepare` — \_N WAVs produced, total _\_\_ minutes_
- [ ] Raw transcripts captured from GRN scripts — \_source: _\_\_ , N files_
- [ ] `prepare_corpus.py --strict` — _all WAVs paired? deviations?_
- [ ] MFA installed via conda — \_version: **\_ , platform: _** \_
- [ ] `portuguese_mfa` acoustic model + dictionary downloaded
- [ ] `kriolu_lexicon.dict` validated (`mfa validate`) — \_OOV count: _\_\_ _
- [ ] `mfa align` ran to completion — \_wall time: **\_ , exit code: _** \_
- [ ] `verify_alignment.py --sample-size 30 --granularity phrase` — _N clips written_
- [ ] Manual scoring — _hh:mm spent listening_

**Anomalies:** _e.g. MFA flagged 47 OOV words; phone "ʁ" not in model phoneset; etc._

---

## 3. Scoring summary

Sample size: **30 clips** (phrase granularity, ~3s each).

| Judgment         | Count  | %        |
| ---------------- | ------ | -------- |
| PASS             | _n_    | _%_      |
| CHOPPY           | _n_    | _%_      |
| WRONG            | _n_    | _%_      |
| NOISE            | _n_    | _%_      |
| SKIP             | _n_    | _%_      |
| **Total scored** | **30** | **100%** |

**PASS rate: \_\_%**

### Per-clip notes (only for non-PASS rows)

| Clip              | Judgment | Notes                                         |
| ----------------- | -------- | --------------------------------------------- |
| _wol01_s003_...\_ | _CHOPPY_ | _word "kasa" cut at ~50ms before vowel onset_ |
| ...               | ...      | ...                                           |

### Failure-mode breakdown

What patterns dominate the failures?

- [ ] Word boundaries shifted by consistent offset (≈systematic latency, fixable in post)
- [ ] Choppy boundaries cluster around specific phones (e.g. nasal codas, dj/tx)
- [ ] OOV words cause cascade misalignment in nearby segments
- [ ] Long silence intervals get absorbed into adjacent words
- [ ] Other: _describe_

---

## 4. Decision

Per the spike plan's gate (see `docs/papia-asr/roadmap.md` Theme 4-lite):

| PASS rate | Verdict                                                            |
| --------- | ------------------------------------------------------------------ |
| ≥ 80%     | **GREEN** — un-park Theme 4 + 5; commit to the full arc            |
| 60–80%    | **YELLOW** — viable with manual cleanup; recompute effort          |
| < 60%     | **RED** — pivot to Wav2Vec2 / MMS, or train Kriolu MFA model first |

**Verdict: \_\_\_ (GREEN / YELLOW / RED)**

**Rationale:** _2-3 sentences explaining the verdict, particularly if it's borderline._

---

## 5. Recommendations

### If GREEN

- Un-park Theme 4 in roadmap; assign owner.
- Move forward with the bootstrapping protocol (full GRN ingest, expanded
  pronunciation dict, weak-supervision loop with pseudo-labeled Radio Brava).
- Update Risk Register: "No Kriolu-specific model" still Open, mitigation
  active.

### If YELLOW

- Recompute the Theme 5 effort estimate. Rough heuristic:
  - Cleanup hours per usable hour of audio = `(1 - PASS_rate) × 4` _(empirical from low-resource ASR work)_
  - At PASS rate 70%: ~1.2 cleanup hours per usable hour → 24h on top of the 20h GRN target.
- Decide: still un-park, or stay parked pending one of the original triggers
  (partner data, grant funding, PMF signal).

### If RED

- Do NOT proceed with MFA + Portuguese path. Two alternatives:
  1. **Wav2Vec2 / MMS exploration spike.** Try Meta's MMS or XLS-R as the
     alignment substrate. Different cost profile (more compute, less linguistic
     prep). Estimate: another ~15h spike.
  2. **Train a Kriolu MFA acoustic model.** Requires ~10h of pre-aligned
     audio to bootstrap, which is a chicken-and-egg problem. Realistically a
     6+ month arc.
- Keep `kriolu_lexicon.dict` and `alupec_normalize.py` — they're substrate-
  independent and stay useful.

---

## 6. Open questions for follow-up

_Things you noticed during the spike that aren't urgent enough to block the
decision but should be tracked somewhere._

- _e.g. GRN's "Words of Life 2" includes a different speaker — should multi-
  speaker corpus be standard from the start?_
- _e.g. how does MFA handle the Brava-specific palatalization in "fidju"?_
- _..._

---

## 7. Artifacts

Links to everything produced by the spike (commit SHA + paths):

- `kriolu_lexicon.dict` — _path, line count, OOV warnings from MFA validate_
- `alupec_normalize.py` — _coverage, any new rules added during the spike_
- `data/corpus/grn-wol/manifest.json`
- `data/aligned/grn-wol/*.TextGrid` (NOT committed; gitignored)
- `data/clips/grn-wol/scoring.csv` (committed for posterity)
- This file: `docs/papia-asr/30-research/mfa-spike-result.md`
