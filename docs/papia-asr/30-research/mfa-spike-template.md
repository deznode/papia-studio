# MFA Alignment Quality Spike — Result

> Decision artifact for the Theme 4-lite spike (un-park gate for Papia ASR Theme 4 + 5).
> Cross-references: `docs/papia-asr/roadmap.md#parked-themes`, `arkhe/roadmap/next-actions.md`

**Date executed:** YYYY-MM-DD
**Executor:** _your name_
**Total time spent:** _hh:mm_
**Branch / PR:** _link_

---

## 0. Known prerequisites — validate BEFORE running MFA

These are gaps known at scaffolding time. Resolve (or consciously accept) each
before kicking off step 1, otherwise the spike result will be biased.

- [ ] **Normalizer rules pending linguist review.** Two regex rules were
  added on faith and need a Kriolu-fluent sanity check before relying on
  the output for MFA:
  - Intervocalic single `s → z` (casa → kaza). Voiceless sources (`ç`, `ss`)
    correctly stay `s` per current ordering, but corner cases like loanwords
    (`kiosque`, foreign proper nouns) may be over-applied.
  - Word-final unstressed `e → i` (grande → grandi, hoje → oji). Lexical
    exceptions exist — short pronouns drop the vowel entirely (`ele → el`,
    not `eli`). The regex applies the more common transformation; manage
    exceptions via lexicon entries.

  Sample 20–30 transcript words from the GRN corpus after `prepare_corpus`
  and spot-check against a native-speaker reference (or ALUPEC dictionary
  PDF in `docs/`) before committing the normalized corpus to MFA.

- [ ] **Final-vowel drop is not implemented.** PT `ele` → ALUPEC `el`,
  PT `nós` → ALUPEC `nu`. The regex produces `eli` / `nós` (unchanged).
  Closed set; expand the lexicon to include both forms or post-process.

- [ ] **Phoneset matches your installed `portuguese_mfa` version.** Run
  `mfa model inspect dictionary portuguese_mfa | head -50` and verify all
  phones in `kriolu_lexicon.dict` are present. The `dj` and `tx` digraphs
  are split as `d ʒ` / `t ʃ` per the lexicon's design notes — confirm those
  IPA symbols are in the model's phoneset.

---

## 1. Audio source

| Field | Value |
|---|---|
| Source | GRN Words of Life — Kabuverdianu (`kea`, language ID 3069) |
| URL | https://globalrecordings.net/en/language/3069 |
| Specific program | _e.g. "Words of Life 1"_ |
| Files used | _N files, total duration_ |
| Speaker count | _typically 1 (studio narrator)_ |
| License confirmed? | _yes / no — paste the relevant clause_ |

**License notes:** _verbatim of the relevant GRN terms section, or link to the page._

---

## 2. Pipeline run

Steps actually executed, in order. Mark deviations from the plan.

- [ ] `download_grn.py prepare` — _N WAVs produced, total ___ minutes_
- [ ] Raw transcripts captured from GRN scripts — _source: ___ , N files_
- [ ] `prepare_corpus.py --strict` — _all WAVs paired? deviations?_
- [ ] MFA installed via conda — _version: ___ , platform: ___ _
- [ ] `portuguese_mfa` acoustic model + dictionary downloaded
- [ ] `kriolu_lexicon.dict` validated (`mfa validate`) — _OOV count: ___ _
- [ ] `mfa align` ran to completion — _wall time: ___ , exit code: ___ _
- [ ] `verify_alignment.py --sample-size 30 --granularity phrase` — _N clips written_
- [ ] Manual scoring — _hh:mm spent listening_

**Anomalies:** _e.g. MFA flagged 47 OOV words; phone "ʁ" not in model phoneset; etc._

---

## 3. Scoring summary

Sample size: **30 clips** (phrase granularity, ~3s each).

| Judgment | Count | % |
|---|---|---|
| PASS | _n_ | _%_ |
| CHOPPY | _n_ | _%_ |
| WRONG | _n_ | _%_ |
| NOISE | _n_ | _%_ |
| SKIP | _n_ | _%_ |
| **Total scored** | **30** | **100%** |

**PASS rate: __%**

### Per-clip notes (only for non-PASS rows)

| Clip | Judgment | Notes |
|---|---|---|
| _wol01_s003_..._ | _CHOPPY_ | _word "kasa" cut at ~50ms before vowel onset_ |
| ... | ... | ... |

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

| PASS rate | Verdict |
|---|---|
| ≥ 80% | **GREEN** — un-park Theme 4 + 5; commit to the full arc |
| 60–80% | **YELLOW** — viable with manual cleanup; recompute effort |
| < 60% | **RED** — pivot to Wav2Vec2 / MMS, or train Kriolu MFA model first |

**Verdict: ___ (GREEN / YELLOW / RED)**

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
- This file: `arkhe/specs/0XX-mfa-spike/result.md`
