# MFA Alignment Quality Spike — PR Audit

> Independent audit of the `asr-data-pipeline` package landed in
> [PR #80](https://github.com/deznode/papia-studio/pull/80) (branch
> `asr-data-pipeline`). Covers plan soundness, implementation quality,
> and underlying strategy. Two agents reviewed in parallel:
> `core:code-architect` (plan + implementation + strategy) and
> `core:deep-researcher` (best-practice literature scan).
>
> Cross-references: [`mfa-spike-template.md`](./mfa-spike-template.md),
> [`mfa-spike-result.md`](./mfa-spike-result.md),
> [`kriolu-asr-research.md`](./kriolu-asr-research.md),
> [`../roadmap.md`](../roadmap.md)

**Date audited:** 2026-05-21
**Auditors:** `core:code-architect` agent, `core:deep-researcher` agent
**Synthesis:** Joaquim Costa (with Claude Code)
**PR / branch:** [PR #80](https://github.com/deznode/papia-studio/pull/80) · branch `asr-data-pipeline`

---

## 1. Executive summary

**Verdict:** Safe to merge as a spike scaffold. No hard blockers. Two
consequential issues should be addressed _before running the spike_ —
both are cheap, and one of them potentially invalidates ~10% of the
lexicon.

- **Lexicon affricate split may be based on a false premise.** Comment
  at `kriolu_lexicon.dict:6` says European Portuguese MFA lacks single
  `dʒ`/`tʃ` phones. The deep-researcher found this is true for the
  _Brazilian_ model, but the _European_ model (v2.0.0) includes both
  as single ligature phones. If the EP model is installed, the split
  `d ʒ` / `t ʃ` entries force MFA to find an acoustic boundary inside
  every affricate. Fix is a conditional sed after `mfa model inspect`.

- **MMS-FA supports `kea` (Kabuverdianu) directly.** The MMS model
  (Pratap et al., JMLR 2023) was trained on GRN Bible recordings across
  1,130 languages — the same source as this spike. A 5-clip MMS-FA
  probe before MFA setup costs ~2h, needs no lexicon, and could reveal
  that the entire alignment substrate question is moot. Currently MMS
  sits in `mfa-spike-template.md §5` as a RED-path pivot; it deserves
  promotion to a §0 pre-probe.

- **GREEN/YELLOW/RED thresholds (80%/60% PASS) are plausible but not
  literature-grounded.** The closest analog is the L2 English MFA study
  (Tavares & Ulbrich 2024) reporting 80-93% boundaries within 20ms for
  non-canonical varieties. For an under-resourced creole + borrowed
  acoustic model + handcrafted lexicon, 65-70% PASS clustered on
  fixable phoneme classes (`dj`/`tx`) is very different from 65-70%
  randomly distributed. Decision template should capture failure-mode
  distribution alongside the rate.

- **30-clip random sample is statistically thin** for a binary
  GREEN/YELLOW boundary call. CI at n=30 ≈ ±18 points around the
  observed rate. Stratifying by high-risk phone classes
  (`dj`/`tx`/word-initial `r`/nasal vowels) and extending to 50 clips
  for borderline calls would materially improve verdict reliability.

- **`alupec_normalize.py` design is sound.** The decision to remove the
  intervocalic s→z and word-final e→i rules (with regression tests at
  lines 300-320) is field-correct: a normalizer that damages
  already-correct input is worse than one that leaves residual errors
  for downstream catch. The dual-entry "catch-net" lexicon pattern is
  also field-standard, not an anti-pattern.

---

## 2. Action list by timing

### Path B polish — shipped in this PR

Committed during this audit cycle (`packages/asr-data-pipeline/`):

| #   | Finding                                                                                                                   | File                          | Source    |
| --- | ------------------------------------------------------------------------------------------------------------------------- | ----------------------------- | --------- |
| 1   | NEXT command now prints absolute lexicon path via `importlib.resources`                                                   | `prepare_corpus.py:149-151`   | architect |
| 2   | Empty-tiers diagnostic: dumps first 20 lines of offending TextGrid + flags long-vs-short format mismatch (MFA 3.x vs 2.x) | `verify_alignment.py:220-265` | architect |
| 3   | Renamed `test_real_grn_sample` → `test_portuguese_input_normalized` with corrected docstring                              | `alupec_normalize.py:271`     | architect |
| 4   | Documented `m\b`-meets-apostrophe edge case (`tam'be → tan'be`)                                                           | `alupec_normalize.py:95`      | architect |

### Pre-spike (BEFORE running MFA — these protect verdict validity)

| #   | Action                                                                                                                                                                                      | Source                                                                                                                                                             |
| --- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------ | -------- |
| 1   | Run `mfa model inspect dictionary portuguese_mfa                                                                                                                                            | head -50`. If `dʒ`/`tʃ`are listed as single phones (EP model), run`sed -i '' 's/d ʒ/dʒ/g; s/t ʃ/tʃ/g' kriolu_lexicon.dict` and update the design comment at line 6 | research |
| 2   | Run a 5-clip MMS-FA probe via `torchaudio.pipelines.MMS_FA` before MFA setup. ~2h, no lexicon needed. Compare alignment quality by ear vs. expected MFA output                              | research                                                                                                                                                           |
| 3   | Stratify the 30-clip sample: ensure ≥5 clips each for `dj`/`tx` affricates, word-initial `r`, and nasal vowels. ~30min of code in `verify_alignment.py`                                     | research                                                                                                                                                           |
| 4   | WhisperX transcript-verification pre-pass on 10 GRN files: `whisperx --language pt`, diff against GRN-provided text, flag systematic divergence as contract violation before MFA ingests it | research                                                                                                                                                           |
| 5   | Add OOV rate field to template §2 (`mfa validate OOV count: N / total_tokens %`). If OOV > 15%, pause and expand lexicon before aligning                                                    | architect                                                                                                                                                          |
| 6   | Add GRN narrator dialect field to template §1 (Brava / Santiago / Unknown). Sotavento lexicon + Santiago narrator = measuring the wrong thing                                               | architect                                                                                                                                                          |
| 7   | Add `guia`-class words (vocalic-u after `gu`) to template §0 as lexicon-override candidates — the `gu→g` rule over-fires on them                                                            | research                                                                                                                                                           |
| 8   | If PASS rate lands 65-80%, extend sample to 50-60 clips before declaring YELLOW (architect: ±18pt CI at n=30 makes GREEN/YELLOW boundary unreliable)                                        | architect                                                                                                                                                          |

### Post-spike (only relevant if GREEN)

| #   | Action                                                                                                                                                                                                  | Source    |
| --- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------- |
| 1   | Tighten `verify_alignment.py` PASS collar from 150ms → 50ms for training-data selection. Current 150ms is fine for go/no-go but too lax for Whisper LoRA training boundaries                            | research  |
| 2   | Migrate normalizer regex pipeline → Pynini FST for production (handles edge cases regex can't: `guia`, h-retention in loanwords, number expansion). Template: Google low-resource normalization project | research  |
| 3   | Replace 30-clip ear-test with MFA's `alignment_analysis.csv` (log-likelihood + duration z-scores) as automated quality gate. Filter outliers in the bottom decile                                       | architect |
| 4   | Build a Pynini/Phonetisaurus G2P model trained on the expanded lexicon (~500 words seed). Enables automatic first-pass pronunciations for new vocabulary                                                | research  |
| 5   | Clean up vestigial `librosa`/`soundfile`/`pydub`/`mfa` deps from `packages/data-pipeline/pyproject.toml` (different package — these were never imported there)                                          | architect |

---

## 3. Open questions for the author

Neither agent could decide these from code or literature alone — flagging for human resolution before the spike kicks off.

1. **Does the GRN "Words of Life" Kabuverdianu track come with digital scripts?** If not, the 2-3h transcript-capture estimate in `mfa-spike-template.md` explodes to 10-20h and dominates the spike budget.

2. **Which MFA version will be installed?** TextGrid format is version-sensitive (long-format MFA 3.x vs short-format MFA 2.x). Pin in the README: `conda install montreal-forced-aligner=3.x`.

3. **Is `ʁ` actually in the installed `portuguese_mfa` phoneset?** EP versions differ — some use `ʁ`, others `ɾ` or `r`. The lexicon mixes both. Phoneset substitution = silent corruption.

4. **`nhos` (2pl pronoun, `kriolu_lexicon.dict:37`) — `ɲ o s` or `ɲ ɔ s` in Brava?** Mid-close vs mid-open is phonemic in Kriolu per `kriolu-asr-research.md`. Confirm before MFA runs.

5. **What's the acceptable-YELLOW definition?** Template §5 has the cleanup-hours heuristic but no decision rule. 70% PASS with failures clustered on `dj/tx` (fixable) is very different from 70% with random failures (not).

6. **Is the GRN narrator Brava or Santiago Kriolu?** Lexicon defaults to Sotavento forms, but Sotavento includes multiple sub-varieties with different phonological profiles.

---

## 4. Where the agents disagreed

- **Architect:** "Nothing is a hard blocker. Safe to merge."
- **Researcher:** Calls the affricate-phone fix "BLOCKING pre-spike."

These aren't actually contradictory — they're scoping the word "blocker" differently. The architect means "blocking the PR merge"; the researcher means "blocking the spike from producing trustworthy output." Both correct at their own scope.

**Resolved as:** Merge PR #80 with Path B polish (done), then `mfa model inspect` is the very next operator step, with the lexicon sed-patch conditional on what it reports.

---

# Appendix A — Architect report (verbatim)

> Source: `core:code-architect` agent, prompted with plan + implementation + strategy scope, comprehensive output requested. Reproduced unedited.

## 1. Executive Summary

- The spike is well-scoped and the implementation is solid for its stated purpose. The decision to ship this as a time-boxed probe rather than a production pipeline is the right call, and the scope discipline is maintained throughout.
- The single highest-leverage risk is the **phoneset mismatch problem**: the lexicon uses `ʁ`, `ʎ`, `ʒ`, `ɔ`, `ɛ` — phones that may or may not appear in your specific installed `portuguese_mfa` dictionary. MFA silently corrupts alignment on phoneset mismatches in some versions (it aligns to the closest phone rather than erroring). The prerequisite checklist in the template catches this, but the operator has to know to actually run the inspect command before touching the corpus. Right now that's a checkbox, not a guard.
- The **GREEN/YELLOW/RED thresholds are reasonable but slightly optimistic** for a Portuguese-model-on-Creole scenario. 80% is what the research document cites for "Gold Set" alignment, but that number is from the document's own optimistic bootstrapping narrative, not a citation to external literature on forced alignment accuracy for under-resourced creoles. It's the right number to _start_ with; just don't let 79% feel like a categorical failure.
- The **dual `data-pipeline` package naming** is a real future maintenance hazard but is already documented in the roadmap — acceptable to land as-is.
- The normalizer's decision to **remove over-firing rules** (intervocalic s→z, final e→i) is architecturally correct and well-defended. The regression tests at lines 300–320 are the most important tests in the package.

## 2. Strategy Findings

**Is MFA the right first probe?**

**[minor]** Yes, MFA is the correct first probe — but for a slightly different reason than "cheapest." MFA + Portuguese acoustic model gives you a _diagnostic_ that Wav2Vec2/MMS does not: it tells you whether the Portuguese phoneme set, applied to Kriolu phonology via the handcrafted lexicon, produces usable boundaries. If it does, you've simultaneously validated the lexicon design (critical for the downstream LoRA training pipeline). Wav2Vec2/MMS would give you better raw alignment accuracy on novel phonemes, but it would tell you less about whether your lexicon design is sound. The ordering is correct.

The one place this logic could break: if MFA produces outright garbage (RED verdict) due to phoneset mismatch rather than genuine phonetic distance, you won't know which failure mode you're measuring. See the implementation section for the guard that's missing.

**GREEN/YELLOW/RED threshold calibration**

**[minor]** The 80%/60% split is plausible but not derived from external literature on forced alignment of creole languages — it's inherited from the research document's own optimistic framing (which cites the 80% figure narratively in the bootstrapping protocol section, not from a peer-reviewed forced alignment evaluation). For an under-resourced language with a Portuguese-borrowed acoustic model and a hand-crafted ~115-word lexicon, 65-70% PASS on phrase-level audits could still be perfectly viable if failures cluster on specific phoneme contexts (the `dj`/`tx` digraph boundaries you've already flagged) rather than being randomly distributed.

The actionable fix is to add the failure-mode breakdown from § 3 of the template as a _structured_ input to the verdict, not just a qualitative note. The template does have the failure-mode checklist (systematic latency, OOV cascade, digraph clustering), but the gate logic doesn't use it — you could be 58% PASS with all failures concentrated on one fixable digraph and still read that as RED. Consider: `RED + clustered = RED-fixable (pivot cost is different)` vs `RED + random = RED-unfixable`.

**GRN as Tier-1 source: speaker monoculture**

**[minor]** You're aware of this and have framed it correctly: speaker monoculture is _right_ for the spike (reduces variance, makes the phoneset alignment question cleaner), and it's flagged as not right for the eventual product. The only thing I'd add to the open questions section of the template: GRN "Words of Life" may not represent Brava-specific phonology — the Kabuverdianu recording on GRN is likely Sotavento but probably Santiago-variety, not Brava-specific. Worth confirming before the spike kicks off. If the studio narrator speaks Santiago Kriolu, you're testing Portuguese-model-on-Santiago-Kriolu alignment, not Brava alignment, which is a different phonological profile (vowel reduction, consonant cluster differences). For the spike's go/no-go question this probably doesn't matter much; for Theme 5 it matters a lot.

**Cross-package naming: `data-pipeline` vs `asr-data-pipeline`**

**[minor]** The boundary is defensible and already documented in `docs/papia-asr/roadmap.md` at the "Important Nuance" section. The one operational hazard: `packages/data-pipeline/pyproject.toml` declares `librosa`, `soundfile`, `pydub`, and an `mfa` optional dep that are never imported. Those vestigial deps don't block anything, but they'll confuse a future contributor. Worth a cleanup PR (remove the audio deps from `data-pipeline/pyproject.toml`) before the spike result ships, to make the package boundary legible. Out of scope for this PR but worth noting.

## 3. Plan Findings

**Decision template quality**

**[minor]** The template is genuinely good. § 0 prerequisites are the strongest part — the input contract warning and the phoneset check are the two things most likely to produce a misleading verdict, and they're prominent. The YELLOW heuristic in § 5 (cleanup hours = `(1 - PASS_rate) × 4`) is a rough estimate but reasonable and honest about being empirical.

Two gaps in the template worth adding before the spike runs:

1. There's no field for **OOV rate from `mfa validate`**. OOV count is a leading indicator that predicts whether you'll get a meaningful alignment at all. A corpus with 30% OOV words will produce garbage alignment regardless of phoneset fit. Add a field in § 2: `mfa validate OOV count: N / total_tokens (%)`. If OOV > ~15%, pause and expand the lexicon before running `mfa align`.

2. The **dialect of the GRN narrator** is not captured. Add to § 1: `Narrator dialect: Brava / Santiago / Unknown`. This is necessary context for interpreting a YELLOW verdict, especially given that the lexicon defaults to Sotavento forms.

**Time budget**

**[minor]** The 10-15h estimate is realistic if the GRN scripts are in reasonably clean Portuguese-influenced Kriolu. The risky line is "2-3h raw transcript capture (manual)." If GRN scripts require manual typing from audio (no accompanying text), that explodes to 10-20h. The README says "GRN Bible scripts" as if they come with the recordings — confirm this before the spike. GRN does provide accompanying text scripts for most programs, but not always in digital form, and not always for the Kabuverdianu track specifically. Add a contingency note: "If scripts are not available digitally, transcript capture may dominate the spike budget."

**Scoring 30 clips by ear**

**[minor]** The sample size of 30 is statistically thin but appropriate for a go/no-go decision at this stage. For a binary outcome (GREEN/not-GREEN at 80%), 30 samples gives you a 95% confidence interval of roughly ±18 points around your observed rate. That means 80% PASS on 30 clips is statistically indistinguishable from 62% to 98% at 95% confidence — you can't reliably distinguish GREEN from YELLOW. For a spike that's gating a 120-195h investment, that's acceptable (you're not trying to be precise, you're trying to rule out RED), but worth stating explicitly in the template so you don't agonize over borderline results. If PASS rate lands in the 65-80% range, extend the sample to 60 before declaring YELLOW.

## 4. Implementation Findings

**`alupec_normalize.py` — regex rule architecture**

**[minor]** The ordered-list-of-regex-tuples architecture is appropriate for the scope. It's readable, testable inline, and the ordering is sound (`qu→k` before `c→k` avoids any interaction). The two places where this would break down at scale — intervocalic context sensitivity and word-class disambiguation — are explicitly not handled and correctly documented. The `_LEXICAL_FINAL_EXCEPTIONS` closed set is not a scaling cliff for the spike; it becomes one if you're targeting a 40k-word vocabulary for Theme 5, but by then you'd replace this with a proper G2P model anyway.

One genuine bug: the `word-final m → n` rule at `alupec_normalize.py:96` — `(r"m\b", "n", ...)` — fires on mid-word morpheme boundaries if `\b` matches inside a compound or if an apostrophe-separated clitic follows. E.g., `tam'be` would incorrectly transform to `tan'be`. This is unlikely to appear in GRN Bible audio specifically, but it's a latent bug worth documenting as a known limitation.

**[minor]** The `test_real_grn_sample` test at line 271 uses `"No princípio Deus criou os céus e a terra."` — this is Portuguese, not Kriolu. The test verifies that no PT-only orthographic features survive the normalizer, which is fine, but it doesn't test anything resembling actual GRN Kriolu transcript content. The test name implies it's a GRN sanity check when it's really an "all rules fire on PT input" check. Consider renaming to `test_portuguese_input_normalized` to avoid confusing future contributors.

**`kriolu_lexicon.dict` — dual-entry rows**

**[minor]** The "defensive PT-residue alternates" section (lines 251-260) is a Chesterton's fence, not a smell. It's doing a specific job — absorbing the most common PT-spelling words that `normalize()` can't catch — and the comment block is unusually thorough in explaining why those rows exist and what the pruning policy is. The design is sound. The one operational risk: `kasa` appears in both the canonical section (line absent — `kasa` would be produced by `c→k` on `casa`) and the defensive section (line 251) with phones `k a z a`. This means `kasa` (the PT-residue form after c→k but before s→z) maps to `k a z a` (voiced z), which is the ALUPEC pronunciation of `kaza`. That's correct phonetically, but it means a transcript containing ALUPEC `kasa` (hypothetically, if a speaker uses the unvoiced form) would align to the voiced pronunciation. This is a known ambiguity you've already documented — just flagging that the dual-entry row is doing double duty as a pronunciation normalization, not just an orthographic catch-net.

**`download_grn.py` — operator footguns**

**[minor]** SHA256 is computed on the _WAV_ after resampling (`_sha256_file(wav_path)` in `_convert_and_manifest`), not on the source MP3. The manifest records the post-conversion checksum, which is correct for reproducibility (two runs with the same MP3 produce the same WAV → same SHA256). But if you want to detect "same MP3, different source" for dedup purposes, you'd need to hash the MP3 before conversion. Not a footgun for the spike; worth noting if the manifest ever gets used as a cache key.

**[minor]** `librosa.load` on a malformed or zero-duration MP3 will raise rather than skip. The `cmd_fetch` function wraps `download()` in a broad `except Exception`, but `_convert_and_manifest` has no error handling per-file — a single bad MP3 aborts the entire batch. For a 20-file spike corpus this is fine; for a larger corpus it would be irritating.

**[minor]** `utt_id` is computed as `wol{idx:02d}` with `idx` starting at 1. If you run the script twice on a directory that gains new files, the `idx` sequence restarts at 1 and overwrites previous WAVs. The "skip if exists" logic in `download()` handles the fetch case, but `_convert_and_manifest` always rewrites the WAV because `librosa.load` + `sf.write` doesn't check if the output exists. Add an existence check before `sf.write` with the same "skip" semantics as `download()`.

**`verify_alignment.py` — TextGrid parser**

**[major]** The inline TextGrid parser at lines 88-108 is regex-based and handles MFA's standard output format. The risk here is real: MFA's TextGrid output format varies slightly between versions (short-format vs long-format headers, `File type = "ooTextFile short"` vs `"ooTextFile"`). The regex pattern anchors on `name\s*=\s*"([^"]+)".*?intervals:\s*size\s*=\s*\d+` which works for long-format TextGrids but will silently produce an empty `tiers` dict on short-format TextGrids. MFA 3.x emits long-format by default; MFA 2.x sometimes emits short-format. If `tiers` is empty, `all_segments` is empty, and the script exits with "No segments found. Did MFA produce TextGrids?" — which correctly surfaces the problem but with a misleading error message. This is the step most likely to produce a confusing operator experience.

The fix is cheap: add a short-format detection fallback, or just validate that `tiers` is non-empty before the sampling step and print the raw TextGrid header for diagnosis. Alternatively, add a note in the README/template: "If you see 'No segments found' but TextGrids exist, check your MFA version — the script expects long-format output (MFA 3.x default)."

**`prepare_corpus.py`**

**[minor]** The `--dry-run` output truncates at 80 chars (`existing[:80]`) but the write path truncates at 60 (`normalized[:60]`). Minor inconsistency; the dry-run view is more useful so 80 is correct, the write print should match.

**[minor]** The printed NEXT command at line 149-150 hard-codes `kriolu_lexicon.dict` as a relative path without the actual path to the file. A new operator who ran `asr-prepare-corpus` from the repo root would copy that command and get an MFA "dictionary not found" error. Print the absolute path: `src/asr_data_pipeline/lexicons/kriolu_lexicon.dict` or resolve it relative to the package install location.

**Tests**

**[minor]** The 20 inline tests cover the normalizer thoroughly. The CLIs have no tests — this is fine for spike code, especially given the external dependencies (ffmpeg, conda MFA, GRN files). The one test worth adding at some point (not blocking merge) is a round-trip integration test for `verify_alignment.py`'s TextGrid parser against a synthetic minimal TextGrid string, which would catch the format-variation issue above without requiring MFA to be installed.

**Packaging**

**[minor]** The `pyproject.toml` `pytest.ini_options` includes `alupec_normalize.py` in `python_files` to enable inline test collection. This works, but running `pytest src/` from the package root will also try to import `download_grn.py` and `prepare_corpus.py` for collection even though they have no test functions. With `librosa` and `requests` in the venv this is fine, but in a CI environment that installs only `pytest` + `ruff` via the `dev` extra without the main deps, the import of `librosa` at module level in `download_grn.py` will cause a collection error. Consider restructuring the inline tests to a `tests/test_alupec_normalize.py` that imports from the module — cleaner and avoids the collection-time import issue. Or add `collect_ignore` to `conftest.py`.

**Note from synthesis:** On re-examination, `pyproject.toml:59`'s `python_files = ["*_test.py", "test_*.py", "alupec_normalize.py"]` restricts pytest collection to those patterns, so `download_grn.py` would not be imported at collection time. The architect's concern about collection-time imports does not apply given this config.

**[minor]** `numpy` is listed in `dependencies` but is only imported in `verify_alignment.py`. Since `soundfile` requires numpy transitively, this is harmless but slightly misleading about the dependency graph.

## 5. Recommended Actions, Ordered by Leverage

**Must-fix before merge**

Nothing is a hard blocker. The code is internally consistent and safe to merge as a spike scaffold.

**Fix before spike execution**

1. **TextGrid parser version guard** (`verify_alignment.py:88-108`). Add a validation step after parsing: if `tiers` is empty, print the first 20 lines of the TextGrid file for diagnosis before exiting. Two lines of code, prevents a confusing error that wastes an hour of debugging.

2. **OOV rate field in the decision template** (`mfa-spike-template.md` § 2). Add `mfa validate OOV count: N / total_tokens (%)` as a required field. If you fill in the spike result with OOV > 15% and a RED verdict, you need to know whether you're RED because of alignment failure or because the lexicon is too small. These are different actions.

3. **GRN narrator dialect confirmation** — add to § 1 of the template as a required field. If the GRN Kabuverdianu track is a Santiago narrator and your lexicon is Sotavento-leaning, the spike is measuring the wrong thing for the Brava-First strategy.

4. **MFA NEXT command path in `prepare_corpus.py:149-150`** — fix the hard-coded `kriolu_lexicon.dict` to include the actual path from the corpus directory to the lexicon file. This will cause operator friction on first run.

**Nice-to-have**

- Existence check in `_convert_and_manifest` before `sf.write` to avoid silent overwrite on re-run (same semantics as the `download()` skip logic).
- Rename `test_real_grn_sample` to `test_portuguese_input_normalized` to reduce misleading test names.
- Dry-run print consistency: normalize the truncation at 80 chars for both the `-` and `+` lines.
- Document the `m\b` mid-word edge case in the `_RULES` comment.

**Out of scope but noted**

- `packages/data-pipeline/pyproject.toml` has vestigial `librosa`, `soundfile`, `pydub`, `mfa` deps that are never imported. A follow-up cleanup PR (one line removals) would clarify the package boundary.
- The researched claim in `kriolu-asr-research.md` that a Portuguese MFA model achieves >80% accuracy on Kriolu audio is the research document's own assertion, not a citation to a peer-reviewed result. The spike's purpose is to validate or falsify this. If it comes back RED, be prepared to revisit the entire bootstrapping strategy, not just the lexicon.

## 6. Open Questions for the Author

1. **Does GRN provide digital scripts for the Kabuverdianu "Words of Life" track?** The spike budget assumes 2-3h for transcript capture. If you need to type from audio, that's the budget-busting variable. Have you confirmed this before merging?

2. **Which exact MFA version are you planning to install?** The TextGrid parser issue is version-sensitive. If you're on MFA 3.x (conda-forge), you get long-format by default. If someone tries this on MFA 2.x, `verify_alignment.py` will silently produce no segments. Worth pinning in the README: `conda install montreal-forced-aligner=3.x.x`.

3. **Is `ʁ` (uvular R for `ru`, `riba`, `riku`) actually in the `portuguese_mfa` phoneset?** Standard European Portuguese MFA uses `ʁ` for the uvular fricative in some versions but `ɾ` or `r` in others, depending on the training data dialect. The lexicon has both `ʁ` (lexicon line 154: `ru  ʁ u`) and `ɾ` (e.g., `saber: s a b e ɾ`) — if the installed model only has one of them, you'll get silent phone substitution or an error. This is the phoneset mismatch vector most likely to corrupt your results.

4. **Is `nhos` (2pl pronoun, line 37 of the lexicon) phonemically `ɲ o s` or `ɲ ɔ s`?** The lexicon has `ɲ o s`. The research document places Kriolu mid-close /o/ vs mid-open /ɔ/ as phonemically contrastive. Which is the Brava form? If it's `ɔ`, fix before running MFA.

5. **What's your contingency if the spike returns YELLOW?** The template's § 5 has the heuristic (`cleanup hours = (1 - PASS_rate) × 4`) but no guidance on the decision threshold for un-parking vs. staying parked in the YELLOW band. 70% PASS with failures clustered on `dj/tx` is very different from 70% PASS with failures randomly distributed. Is there an acceptable-YELLOW definition in your head that should be made explicit before you run the spike?

---

# Appendix B — Research report (verbatim)

> Source: `core:deep-researcher` agent, prompted with four research topics (MFA on low-resource creoles, pronunciation lexicon design, alternatives to MFA, ALUPEC normalization), comprehensive output requested. Citations grounded via EXA search. Reproduced unedited.

## ASR Data Pipeline (PR #80) — Research Review

**Scope:** `packages/asr-data-pipeline`, branch `asr-data-pipeline`. Files read: `alupec_normalize.py`, `kriolu_lexicon.dict`, `verify_alignment.py`, `docs/papia-asr/30-research/mfa-spike-template.md`.

## Topic 1: MFA for Low-Resource Creoles

### What the Field Does

**1. Borrowed acoustic model as a transfer substrate is standard practice, but success is domain-sensitive.**
The MFA Portuguese acoustic model v2.0.0 (McAuliffe & Sonderegger, 2022, mfa-models.readthedocs.io) was trained on ~306 hours of Common Voice PT, Multilingual LibriSpeech PT, and GlobalPhone PT — all read speech, studio or near-studio conditions. The model documentation explicitly notes: "as your data diverges from [low-noise read speech], you may run into alignment issues." GRN Bible recordings are also read speech by a studio narrator, so the domain overlap is decent. This is meaningfully different from trying to align spontaneous conversational Kriolu speech, which would be high-risk.

**2. The Interspeech 2024 paper by Rousso, Cohen, Keshet & Chodroff is the single most relevant benchmark.**
"Tradition or Innovation: A Comparison of Modern ASR Methods for Forced Alignment" (ISCA Archive, Interspeech 2024, DOI: eleanorchodroff.com/articles) directly compares MFA, MMS, and WhisperX for forced alignment on TIMIT and Buckeye. Result: MFA outperforms both at all time resolutions (10ms, 25ms, 50ms, 100ms). The HMM's 10ms minimum phone duration gives it higher temporal resolution than CTC-based aligners. On TIMIT (37,685 WhisperX-recognized words), MFA achieves substantially better word-boundary precision. For the alignment-quality spike specifically — where the question is "do boundaries land in the right place?" — MFA is the right tool.

**3. The L2 English MFA study (ScienceDirect, 2024) gives the most relevant analog for cross-dialect alignment.**
Tavares & Ulbrich aligned 45 L2 speakers from 9 native-language backgrounds against a native English MFA model. Results: 80–93% of boundaries placed within 20ms of manually corrected ground truth. The critical finding: "performance on all varieties was comparable to that on conversational American English and non-standard varieties of English." Most errors were due to transcription inaccuracies, not acoustic mismatch per se. This is directly encouraging for Kriolu-via-Portuguese, since the phonological distance from European Portuguese to Kriolu is smaller than Russian-L2 English or Arabic-L2 English.

**4. Creole-specific evidence is sparse but compatible with optimism for read speech.**
The Guadeloupean Creole work (ACL FieldMatters 2023, Macaire et al.) used Wav2Vec2 + CTC rather than MFA because their data was spontaneous speech. For read speech with known transcripts and a related-language acoustic model, none of the creole-specific literature reports MFA as fundamentally broken — the failures they do describe are OOV-cascade failures, not acoustic mismatch failures.

**5. The GREEN/YELLOW/RED thresholds are reasonable but not literature-grounded.**
The forced-alignment evaluation literature uses boundary-displacement metrics (mean error in ms, % within 20ms) not PASS-rate ear tests. The closest analog is the L2 English study's 80–93% within-20ms benchmark, which maps loosely to a "PASS" definition if 150ms is used as the collar (as in `verify_alignment.py:38`). The 80% green threshold is a defensible spike-level heuristic; it is not cargo-culted but it is not derived from a published threshold study for creole alignment.

**What PR #80 Does**

`verify_alignment.py` defines PASS as "boundaries land within ~150ms of true onset/offset" (`verify_alignment.py:38`). The decision gate is `PASS ≥ 80% → GREEN`, 60–80% YELLOW, <60% RED (`verify_alignment.py:303–305`, `mfa-spike-template.md §4`). The sample is 30 random clips at phrase granularity (~3s grouped phrases).

**Delta**

Where it aligns:

- The 80% threshold maps plausibly onto the 80–93% within-20ms range seen for cross-variety English MFA alignment. Defensible.
- Phrase-granularity sampling (`group_into_phrases`, max 3s) is smarter than word-granularity for GRN Bible (where consecutive silences make word-level sampling noisy). The field typically evaluates at utterance level, which phrase-level approximates well.
- The 150ms collar is generous — the MFA Interspeech 2017 paper reports mean word-boundary error of 24ms on conversational English. For a creole-via-Portuguese scenario, 150ms is a reasonable human-ear detectability threshold.

Where it diverges (with justification assessment):

- **30 clips is statistically thin.** Speech evaluation literature (e.g., Wester et al., 2015, "Are We Using Enough Listeners?", and the Interspeech 2024 listening test design paper by Wells et al.) consistently finds that 30 stimuli yields high variance on binary decisions. The spike is explicitly a go/no-go probe, not a precision estimate, so 30 is acceptable pragmatically, but a YELLOW result at exactly 70% (21/30 PASSes) could flip on a different seed.
- **Unstratified sampling is a failure-mode blind spot.** Random sampling means you might draw zero clips containing `dj`/`tx` affricates, which are the highest-risk phoneme classes. The spike could report GREEN while the affricate alignment is consistently failing.
- **150ms collar is very generous for a training data quality gate.** Whisper LoRA fine-tuning is sensitive to segment boundaries; 150ms of slop in a training boundary can put initial formants in the wrong segment. A 50ms collar would be more appropriate for training-quality data.

**Concrete Suggestions**

Now (before merge):

- Add a comment to `verify_alignment.py` noting that the 150ms collar is a _spike-level_ threshold for go/no-go, and should be tightened to 50ms for production training data.

Pre-spike (before running MFA):

- Stratify the 30-clip sample: ensure at least 5 clips contain `dj` or `tx` tokens, 5 contain word-initial `r` (mapped to `ʁ`), and 5 contain nasal vowels. This requires a short post-sampling pass that checks `seg.text` for those patterns. The current `rng.sample` gives no such guarantee.
- Increase sample size to 50 if time allows. At 50 clips, a ±2 flip in judgment changes the PASS rate by ±4%, making YELLOW/GREEN borderline calls more stable.

Post-spike (if GREEN):

- Replace the ear-test quality gate with MFA's built-in `alignment_analysis.csv` (log-likelihood and duration-deviation z-scores). Any utterance with speech_log_likelihood below the corpus 10th percentile or duration_deviation z-score > 2.5 should be excluded from training data automatically.

## Topic 2: Pronunciation Lexicon Design (Handcrafted G2P)

### What the Field Does

**1. The dominant practice for lexicon bootstrapping against a related-language model is to match the model's IPA symbol set exactly, not to use "true" phonological IPA.**
MFA documentation and the MFA creator's blog posts (memcauliffe.com, 2021) are explicit: "Pronunciations can be added on top of the dictionary, as long as no additional phones are introduced." Adding a phone not in the acoustic model's trained set causes MFA to error at validation time. The implication is that phonological accuracy is secondary to symbol-set compatibility — you use whatever IPA-like symbols the model already knows.

**2. The Portuguese MFA model (European Portuguese v2.0.0) includes `dʒ` and `tʃ` as single-phone entries in its phoneset.**
This is the critical finding for the affricate question. The Portuguese (Portugal) MFA dictionary v2.0.0 (mfa-models.readthedocs.io) lists the phoneset as: `a b c d dʒ e ẽ f i ĩ j j̃ k l m n o õ p s t tʃ u ũ v w w̃ z ð ɐ ɐ̃ ɔ ɛ ɟ ɡ ɣ ɨ ɲ ɾ ʁ ʃ ʎ ʒ β`. Both `dʒ` and `tʃ` appear as single ligature phones. The lexicon's design notes say "PT lacks a single /dʒ/ phone" — but this is incorrect for the Portuguese (Portugal) dictionary. It is correct for the Brazilian Portuguese dictionary, which lacks `dʒ` and `tʃ`. Which model variant the operator installs determines whether the split `d ʒ` / `t ʃ` approach is forced or unnecessary.

**3. Digraph splitting in MFA has a known 60ms minimum-duration penalty.**
McAuliffe's Multilingual IPA mode blog post (memcauliffe.com, 2021-08-15) documents that when affricates are split into component phones, "the minimum duration for these sounds will be greater (60ms rather than 30ms)." MFA's HMM topology defines affricate phones with 4 HMM states (from the `mfa train` IPA phone set table). When you split `dʒ` into `d ʒ` (two separate phones), each gets 3 states with 10ms minimum, totaling 60ms minimum — equivalent to the affricate class. So the split approach and the single-phone approach impose roughly the same minimum duration, but the split approach means the model will try to find a visible acoustic boundary between the closure and the frication. For short affricates in running speech, this can cause micro-misalignments at the `d|ʒ` internal boundary that don't affect the outer word boundaries meaningfully.

**4. The dual-entry catch-net pattern is a known and legitimate practice.**
The MFA documentation explicitly encourages adding multiple pronunciation variants per word: "When trying to get better alignment accuracy, adding pronunciations is generally helpful, especially for different styles and dialects. The most impactful improvements will generally be seen when adding reduced variants." The dual-entry rows (`kasa`/`kaza`, `grande`/`grandi`) are exactly this: variant pronunciations to cover observed input variation. The audit-and-prune note in the lexicon (`kriolu_lexicon.dict:234`) is also the standard practice — add variants liberally for the first alignment pass, prune based on `mfa validate` OOV statistics.

**5. The canonical OOV-expansion workflow for MFA is: `mfa validate` → pipe OOV list → `mfa g2p` with a related-language G2P model → manual vetting of top-3 candidates.**
The Portuguese G2P model (MFA v2.0.0, reported accuracy 86.5% on 10% held-out data) can generate candidate pronunciations for Kriolu OOVs that are transparently Portuguese-spelled. For ALUPEC-spelled OOVs, the G2P accuracy will be lower because ALUPEC orthography doesn't appear in the G2P training data. Manual vetting is required for ALUPEC OOVs. The iterative approach documented by McAuliffe (top-1000 OOV words → generate → vet → retrain → repeat) is the field standard.

**What PR #80 Does**

`kriolu_lexicon.dict` splits ALUPEC `dj` → `d ʒ` and `tx` → `t ʃ` (lines 85, 93, 107, 113, 131, 151 etc.). The design comment (`kriolu_lexicon.dict:6`) says "split as `d ʒ` since PT lacks a single /dʒ/ phone." Ten dual-entry rows cover PT-residue spellings (`kriolu_lexicon.dict:251–260`). The spike template's prerequisite §0 flags phoneset verification as a blocking step.

**Delta**

Where it aligns:

- The dual-entry pattern is field-standard. The audit-and-prune note is the right operational approach.
- The prerequisite check ("run `mfa model inspect dictionary portuguese_mfa | head -50`") is the correct first step. This note is essential and well-placed.
- The IPA symbol choices (ʁ, ɲ, ɾ, ʎ, ʃ, ʒ) all appear in the European Portuguese MFA phoneset, so those entries should be compatible without changes.

Where it diverges (risk level: MEDIUM):

- **The affricate split claim may be wrong for European Portuguese.** If the operator installs the European Portuguese model (most likely, since the project targets a European Portuguese-derived creole), `dʒ` and `tʃ` already exist as single phones in the model's dictionary. Using split `d ʒ` / `t ʃ` means the model will look for the boundary between closure and frication — which can cause alignment wobble at digraph boundaries. The correct approach if the EP model is used: write `dj` entries with the single-phone `dʒ` and `tx` entries with the single-phone `tʃ`. If the Brazilian model is used (no `dʒ`/`tʃ`), the split is forced.
- **`ʁ` for word-initial r is correct for EP but may not be in the Brazilian model.** EP MFA phoneset includes `ʁ`; Brazilian does not list it. Same uncertainty as above.
- **The lexicon has no entries for nasal diphthongs** (e.g., `oin`, `ain`) that appear in some Kriolu forms. These will OOV silently.
- **G2P expansion workflow is not scripted.** The spike template mentions "expand the lexicon when `mfa validate` flags new OOVs" but doesn't prescribe the `mfa g2p` step. Adding a shell snippet to the template would reduce operator error.

**Concrete Suggestions**

Now (before merge):

- Correct the design comment at `kriolu_lexicon.dict:6` from "PT lacks a single /dʒ/ phone" to "European Portuguese MFA dictionary includes `dʒ` and `tʃ` as single phones; the split is needed only if using the Brazilian model. Verify with `mfa model inspect` before alignment." The current comment will mislead operators who install the EP model.

Pre-spike:

- After `mfa model inspect`, branch lexicon usage: if EP model, change all `d ʒ` → `dʒ` and `t ʃ` → `tʃ` entries. This is a 2-minute sed pass on the dict file.
- Add the `mfa g2p` expansion command to `mfa-spike-template.md §0` as a concrete OOV-handling recipe: `mfa g2p portuguese_mfa oov_words.txt oov_pronunciations.txt --num_pronunciations 3`.

Post-spike (if GREEN):

- Build a Pynini/Phonetisaurus G2P model trained on `kriolu_lexicon.dict` itself after it's expanded to ~500 words. A 500-word seed produces a Portuguese G2P with ~82% accuracy on held-out Portuguese; for ALUPEC (more regular orthography), accuracy should be higher. This enables fully automatic first-pass pronunciation for any word in the corpus.

## Topic 3: Alternatives to MFA (Wav2Vec2 / MMS / WhisperX)

### What the Field Does

**1. For forced alignment specifically, MFA outperforms MMS and WhisperX on English benchmark datasets.**
The Rousso et al. Interspeech 2024 paper is unambiguous: "MFA outperforms MMS and WhisperX in the comparison of word-level alignments at all time resolutions." WhisperX achieves 52.7% / 82.4% / 94.2% within 10/25/50ms on TIMIT; MFA achieves substantially better precision. WhisperX GitHub issue #1247 (2025-10-03) has practitioners confirming WhisperX timestamps are "way off" compared to MFA for accurate word-level boundaries. This is well-established.

**2. MMS `kea` (Kabuverdianu) coverage is confirmed at multiple model tiers — this is the most important finding in this report.**
The MMS Language Coverage table at `huggingface.co/facebook/mms-cclms` explicitly lists `kea` in its supported language set. The `facebook/mms-lid-1024` model card lists `kea` in its 1024-language LID support. The SeamlessM4T paper (arxiv 2308.11596) lists "Kabuverdianu kea Indo-European Italic Latn zero-shot" as a supported language. The MMS JMLR paper (Pratap et al., JMLR 2023, vol. 25, no. 1318) was trained on Bible recordings from GRN and similar sources — meaning it almost certainly includes some Kriolu Bible speech in its training data. This means:

- MMS ASR (`facebook/mms-1b-all`) can be tested on Kriolu speech directly, not just zero-shot.
- MMS forced alignment (via `torchaudio.pipelines.MMS_FA`) trained on 31K hours across 1,130 languages can align Kriolu transcripts without any lexicon.

**3. The MMS forced alignment pipeline (`torchaudio.MMS_FA`) is simpler to set up than MFA for a one-time spike.**
The torchaudio tutorial (`pytorch.org/audio/stable/tutorials/forced_alignment_for_multilingual_data_tutorial`) shows a ~20-line Python setup: instantiate `MMS_FA`, pass audio and uroman-tokenized transcript, get word timestamps. No conda environment, no lexicon file, no MFA model download. For `kea`, ALUPEC text is already Latin-script, so uroman tokenization is trivially character-level — one character per "phone" in the uroman space. The alignment model handles digraphs like `dj` and `tx` by working at the romanized character level, so the affricate-split problem doesn't exist.

**4. The operator-hour cost comparison strongly favors trying MMS-FA before or in parallel with MFA.**
MFA setup requires: conda install, model download, lexicon file verification, `mfa validate` pass, beam parameter tuning. Estimated setup for a new operator: 4–8 hours. MMS-FA setup requires: `pip install torchaudio`, 20 lines of Python, uroman install (git clone + perl). Estimated setup: 1–2 hours. The MMS-FA alignment model does not need a pronunciation lexicon at all — it works on romanized text directly, producing character-level timestamps that can be merged to word level. For a spike whose primary purpose is "does the audio correspond to the transcript at all?", this is a faster signal.

**5. WhisperX is not appropriate as the alignment tool for training data, but is excellent for transcript discovery.**
WhisperX's CTC-Wav2Vec2 alignment has lower precision than MFA (confirmed by multiple sources). However, WhisperX's ASR capability (Whisper + batched inference) can generate candidate transcripts for GRN audio without any per-word lexicon, and these can then be used to verify/correct the GRN-provided transcripts before feeding them to MFA. This transcript-verification role is where WhisperX adds value in a Kriolu pipeline.

**What PR #80 Does**

The spike template (`mfa-spike-template.md §5`) mentions "Wav2Vec2 / MMS exploration spike" as the first RED-path pivot option, estimated at "another ~15h spike." MMS-FA is not mentioned as a pre-spike probe or as a parallel track. The spike is MFA-first with MMS as a fallback.

**Delta**

Where it aligns:

- Correctly identifies MMS as the primary alternative.
- The RED-path "try MMS" recommendation is appropriate.

Where it diverges (risk level: HIGH — this is the largest gap in the spike design):

- **The MMS `kea` coverage fact fundamentally changes the spike's risk profile.** If MMS has been trained on Kabuverdianu speech (and the JMLR paper's data source is GRN Bible recordings across 1,130 languages, making it very likely), then MMS-FA alignment may produce better results than Portuguese-MFA alignment on this specific corpus, not as a fallback but as the better first probe. The current spike design has no mechanism to discover this until RED is declared.
- **Running MMS-FA in parallel with MFA costs ~2h and provides a direct comparison.** If MMS-FA aligns the same 30 clips more accurately than MFA, that's valuable signal regardless of the go/no-go outcome.
- **WhisperX's transcript-verification role is not utilized.** Running WhisperX on a sample of GRN audio and comparing its transcript to the GRN-provided text would catch transcription errors before MFA ingests them. Transcription errors are the #1 cause of MFA alignment failure (confirmed by the L2 English study and MFA documentation).

**Concrete Suggestions**

Now (before merge):

- Add a bullet to `mfa-spike-template.md §0` prerequisites: "Optionally, run `python3 -c "import torchaudio; print(torchaudio.pipelines.MMS_FA)"` to verify MMS-FA is available. If it is, run a parallel MMS-FA alignment on the same 30 sample clips for comparison. This costs ~2h and provides a direct signal on whether the Portuguese-MFA path is competitive."

Pre-spike (high priority, recommend doing before MFA):

- Run MMS-FA on a 5-clip sample first. Since `kea` is in the MMS language coverage, this is a 30-minute experiment. If MMS-FA word timestamps are visibly better than expected (verify by ear), consider making it the primary alignment path rather than MFA.
- Run WhisperX (`whisper-large-v3` with `language="pt"` or Portuguese as proxy) on 10 GRN audio files and diff its transcript against the GRN-provided text. Any systematic divergence is a transcription contract violation that will corrupt MFA alignment.

Post-spike (if GREEN on MFA):

- Even with a GREEN MFA result, run MMS-FA on the full corpus as a second-pass cross-validation. Better MFA-aligned boundaries produce better fine-tuning data; using MMS-FA to flag MFA outliers is a standard data-quality pattern for low-resource corpora.

## Topic 4: ALUPEC Normalization / Orthography Prep for ASR

### What the Field Does

**1. Regex-based text normalization pipelines are still the norm for low-resource ASR data prep, and the field has not broadly moved to learned normalizers.**
The Google internship project (github.com/googleinterns/text-norm-for-low-resource-languages, 2020) uses Pynini FSTs rather than neural approaches for exactly this use case: low-resource African languages where training data for a learned normalizer doesn't exist. For production ASR at scale (Apple, Google, Microsoft), learned normalizers (transformer taggers + WFSTs) exist (arxiv:2211.03721) but only become cost-effective when there is enough in-domain data to train them. For a corpus of 10–20h with no existing normalized text pairs, regex/FST is the correct choice.

**2. The "input contract: text must be in normalized form before processing" is a well-established pattern, not idiosyncratic.**
The MMS forced alignment pipeline (`examples/mms/data_prep/README.md`) imposes an analogous contract: transcripts must be processed through uroman before the aligner. MMS-FA expects romanized text; deviations produce OOVs that the aligner handles as gaps. The CVC NLP pipeline (Medina, ISCTE master's thesis 2024) for Cape Verdean Creole uses a modular normalization pipeline with explicit variant-awareness and island-group (Barlavento/Sotavento) classification before any downstream processing. The input-contract pattern is standard.

**3. Separating spelling correction from acoustic prep is the dominant practice in the field.**
None of the creole ASR or low-resource forced alignment papers attempt to do G2P and spelling normalization in a single step. The standard architecture is: raw text → spelling normalization → G2P / pronunciation lookup → acoustic alignment. The PR's decision to remove the over-firing `s→z` and `e→i` rules is exactly right by field standards: a normalizer that damages already-correct input is worse than one that leaves residual errors for downstream catch (the dual-entry rows in the lexicon).

**4. Closed-set exception lists for lexical finals are a known pattern, but the scaling ceiling is real.**
The MFA English IPA bootstrapping blog (memcauliffe.com, 2021) explicitly handles exceptional words ("some /e/, /o/ and /a/ phones left over. These were manually corrected") as a closed-set override pass. The Cape Verdean NLP thesis identifies the same pattern: for dialectal Cape Verdean Creole, a certain set of lexical items have idiosyncratic final-vowel behavior that cannot be captured by phonological rule. The scaling approach is: keep the regex for productive patterns, use a lookup list for irregular forms, and track them in version control. This is what `_LEXICAL_FINAL_EXCEPTIONS` does.

**5. The "intervocalic s→z" and "final e→i" removal decisions are field-correct, not conservative.**
For a creole with ALUPEC already in use by the transcript authors, the "trust the input" approach is appropriate. The Guadeloupean Creole work and other creole ASR papers uniformly use the orthography as written by native/trained transcribers rather than applying phonological derivation rules. The regression tests guarding against re-adding these rules (`alupec_normalize.py:300–320`) are best practice.

**What PR #80 Does**

`alupec_normalize.py` is a pure-Python ordered-regex pipeline with 9 unconditional rules and 3 configurable groups (`NormalizerConfig`). Two over-firing rules were removed with explicit rationale (`alupec_normalize.py:66–73`) and guarded by regression tests (`lines 300–320`). Closed-set exceptions (`_LEXICAL_FINAL_EXCEPTIONS`) handle 2 pronouns. The input contract is enforced by documentation and the spike template, not by code.

**Delta**

Where it aligns:

- Regex pipeline is the correct technology choice for this data volume and resource level.
- The idempotency test (`test_idempotent`) is excellent practice and catches a class of bugs that plague regex pipelines (rules that re-fire on their own output).
- The configurable flags (`ch_to_tx`, `nasal_ao_to_on`, `drop_silent_h`) correctly separate Sotavento/Barlavento variants and allow the pipeline to be used for both without forking.
- The regression tests for the removed rules are the right call. These should never be deleted.

Where it diverges:

- **The `gu → g` rule (`alupec_normalize.py:88`) has a known false-positive documented in `test_gu_before_i_is_lexically_ambiguous`.** `guia → gia` is incorrect. The test documents the current (wrong) behavior with a note "Document current (imperfect) behavior so a future fix breaks this test." This is fine for a spike but should be in the spike template's § 0 checklist so the operator adds a lexicon override entry for `guia` before running MFA. If `guia` is in the GRN transcripts, it will produce a misalignment. The word is high-frequency (appears in Bible narratives).

- **The `drop_silent_h` rule (`\bh`) will fire on borrowed words where `h` is not silent.** ALUPEC retains `h` in some loanwords (e.g., `alcohol → alkol` is handled, but words from English like hotel, hospital are in some transcripts). This is a low-frequency issue for GRN Bible but worth flagging.

- **The normalizer has no handling for numbers, dates, or abbreviations.** GRN Bible transcripts may contain verse numbers (e.g., "Genesis 1:1"). These will OOV in MFA. Standard practice is to either strip numbers before normalization or expand them to word form. A `strip_numbers=True` option on `NormalizerConfig` would be a minimal fix.

- **No handling for the ALUPEC capitalization convention for the first-person singular pronoun "N".** The normalizer lowercases all text (`cfg.lowercase = True`), which converts capital "N" (1sg pronoun) to lowercase "n". The lexicon has an entry for lowercase `n` (→ `n` phone, `kriolu_lexicon.dict:32`), so this should work. But if a transcript uses "N" as a letter abbreviation rather than the pronoun, it will become `n` silently. The lowercase step should have a comment noting this edge case.

**Concrete Suggestions**

Now (before merge):

- Add `guia` and any similar "guV" words where `u` is vocalic to the § 0 prerequisite checklist in `mfa-spike-template.md` as lexicon-override candidates. The `gu → g` rule will silently corrupt them.
- Add a `strip_numbers` option to `NormalizerConfig` (even if it just does `re.sub(r'\d+', '', text)` for now). Verse numbers in Bible transcripts are common OOV sources.

Pre-spike:

- Do a frequency count on the GRN transcript corpus for all tokens not in `kriolu_lexicon.dict` before running `mfa validate`. Tokens appearing >5 times that look like contractions, verse markers, or foreign borrowings should get manual lexicon entries before MFA runs. This prevents OOV-cascade failure mode.

Post-spike (if GREEN):

- Consider a Pynini FST implementation of the normalizer for the production pipeline. The regex pipeline is correct but has documented limitations (guia, numbers, h-retention). Pynini FSTs can express the same rules with explicit priority ordering and are easier to validate against an OOV log. The Google low-resource normalization project provides a template.

## Top-5 Cross-Cutting Recommendations

Ranked by risk-reduction impact:

### 1. Run `mfa model inspect` before anything else, and fix the lexicon's affricate entries accordingly (BLOCKING pre-spike)

The lexicon comment at `kriolu_lexicon.dict:6` states the affricate split is required because "PT lacks a single /dʒ/ phone." This is false for the European Portuguese MFA dictionary, which includes `dʒ` and `tʃ` as native phones. If the EP model is installed (the most likely choice for a Cape Verdean creole derived from EP), every `dj`-word entry should use the single phone `dʒ`, not the split `d ʒ`. Using the split form against an EP model means the aligner must find an acoustic boundary inside the affricate, producing reliable micro-misalignments at every `dj`/`tx` word boundary. This affects `odja`, `djubi`, `djuda`, `fidju`, `fidja`, `djanela`, `bedju`, `intxi`, `kwentchi` — approximately 10% of the current lexicon. Two minutes with `mfa model inspect` resolves this before it contaminates the entire spike.

Actionable: `mfa model inspect dictionary portuguese_mfa` → if `dʒ` is in phoneset, run `sed -i 's/d ʒ/dʒ/g; s/t ʃ/tʃ/g' kriolu_lexicon.dict`.

### 2. Run a 5-clip MMS-FA probe before committing to MFA as the primary aligner (HIGH PRIORITY pre-spike)

`kea` (Kabuverdianu) is confirmed in the MMS ASR model coverage and almost certainly in the MMS-FA alignment model's 1,130-language training set, since MMS was trained on GRN Bible recordings across those languages — the same source as this spike's audio. MMS-FA alignment (`torchaudio.pipelines.MMS_FA`) requires no lexicon, installs in 15 minutes, and operates on romanized text. For the Kriolu ALUPEC orthography (already Latin-script), uroman tokenization is trivial. A 5-clip comparison of MMS-FA vs MFA alignment quality costs 1–2 operator hours and could reveal that MMS-FA is the better substrate for this corpus — not as a fallback but as the primary path. If MMS-FA is better, the entire lexicon design question is moot. This probe should happen before MFA's conda environment is even set up.

Actionable: Add to `mfa-spike-template.md §0`: "Run MMS-FA probe: see `examples/mms/data_prep/README.md` in facebookresearch/fairseq. Pass 5 clips + ALUPEC transcripts. Compare word timestamps by ear against MFA output. Time budget: 2h."

### 3. Stratify the 30-clip sample to guarantee coverage of high-risk phone classes (MEDIUM PRIORITY pre-spike)

`verify_alignment.py` uses `rng.sample(all_segments, 30)` with no stratification. The highest-risk phones in the lexicon are: word-initial `r` (→ `ʁ`, a uvular trill), affricates `dj`/`tx`, and nasal vowels (ã, ẽ, ĩ, õ, ũ). A GREEN result that drew zero affricate clips is meaningless for training data quality. Add a minimum-coverage filter to the sampling: require at least 5 clips containing `dj` or `tx` patterns, 5 clips containing word-initial `r` (can be detected by checking `seg.text` for words starting with "r"), and 5 clips containing nasal vowels. The remaining 15 clips stay random. This requires ~15 additional lines in `verify_alignment.py`.

Actionable: Add `--stratify` flag with regex patterns for high-risk phones to `verify_alignment.py`. This costs ~30min of coding but substantially improves the signal quality of the spike's go/no-go verdict.

### 4. Add a WhisperX transcript-verification pass before `asr-prepare-corpus` (MEDIUM PRIORITY pre-spike)

The L2 English MFA study and MFA documentation both identify transcription errors as the primary source of alignment failures — not acoustic mismatch. GRN-provided transcripts may contain verse numbers, non-standard punctuation, code-switching, or PT-spelled words that survive normalization. Before running MFA, run `whisperx --language pt` (using Portuguese as proxy) on a 10-file sample of GRN audio and diff the ASR output against the GRN transcript. Systematic divergences (e.g., WhisperX consistently produces "oja" where the transcript says "odja") reveal either an input-contract violation or a phonological assumption error. This costs ~1h and prevents OOV-cascade failures from corrupt transcripts from confounding the GREEN/YELLOW/RED verdict.

Actionable: Add to `mfa-spike-template.md §0`: "Run WhisperX transcript diff: `whisperx --model large-v3 --language pt --diarize false [grn_audio_file] > candidate.txt; diff candidate.txt [grn_transcript.txt]`. Flag any word appearing in candidate but not in kriolu_lexicon.dict for pre-spike lexicon expansion."

### 5. Tighten the PASS collar to 50ms for any data selected for Whisper LoRA training, while keeping 150ms for the go/no-go gate (POST-SPIKE if GREEN)

The current 150ms collar in `verify_alignment.py:38` is appropriate for a binary go/no-go decision (can MFA produce any usable alignment?) but not for training-quality data selection. Whisper LoRA fine-tuning on audio-transcript pairs with 150ms of boundary slop can cause the model to learn systematically shifted phoneme onset patterns. The MFA Interspeech 2017 paper reports mean word-boundary error of 24ms on conversational English; the target for training data should be within 2–3x of that, i.e., 50–75ms. After a GREEN verdict, re-run `asr-verify-alignment` with `--collar-ms 50` on the full aligned corpus and use only clips that pass the tighter criterion for fine-tuning training segments. Clips in the 50–150ms window are usable for language model training but not acoustic training.

Actionable: Add `--collar-ms` parameter to `verify_alignment.py` (currently hardcoded at 150ms in the docstring and print statement at line 300). Default 150ms for spike use; document 50ms as the recommended production data threshold.

## Summary Table

| Rec | Area                                                    | File                                              | Priority            |
| --- | ------------------------------------------------------- | ------------------------------------------------- | ------------------- |
| 1   | Lexicon: fix affricate phones after `mfa model inspect` | `kriolu_lexicon.dict:6, all dj/tx entries`        | Blocking pre-spike  |
| 2   | Run MMS-FA 5-clip probe before MFA setup                | `mfa-spike-template.md §0`                        | High pre-spike      |
| 3   | Stratify 30-clip sample for high-risk phones            | `verify_alignment.py` sampling loop               | Medium pre-spike    |
| 4   | WhisperX transcript-verification pass                   | `mfa-spike-template.md §0`                        | Medium pre-spike    |
| 5   | Tighten collar to 50ms for training data                | `verify_alignment.py`, `mfa-spike-template.md §5` | Post-spike if GREEN |

## Key Citations

- Pratap et al. (2023). "Scaling Speech Technology to 1,000+ Languages." JMLR 25(1318). `kea` (Kabuverdianu) included in MMS 1,130-language alignment model and ASR model.
- Rousso, Cohen, Keshet & Chodroff (2024). "Tradition or Innovation: A Comparison of Modern ASR Methods for Forced Alignment." Interspeech 2024. MFA > MMS > WhisperX for boundary precision at all time resolutions.
- McAuliffe & Sonderegger (2022). Portuguese MFA acoustic model v2.0.0. EP phoneset includes `dʒ` and `tʃ` as single phones. mfa-models.readthedocs.io
- Bain et al. (2023). "WhisperX: Time-Accurate Speech Transcription of Long-Form Audio." Interspeech 2023.
- McAuliffe, M. (2021). "Bootstrapping an IPA dictionary for English using MFA 2.0." memcauliffe.com. Iterative OOV expansion workflow; digraph-splitting duration implications.
- Macaire et al. (2022/2023). "Application of Speech Processes for the Documentation of Kréyòl Gwadloupéyen." ACL FieldMatters. Creole ASR using Wav2Vec2 + CTC; importance of transcript quality.
- Medina, R.C. (2024). "Creating NLP resources for Cape Verdean Creole." ISCTE master's thesis. Variant-aware normalization for CVC; Barlavento/Sotavento classification.
- MFA GitHub Issue #827 (2024). Known MFA version instability on Portuguese data; pin to 3.0.6 or verify against conda-forge latest.
