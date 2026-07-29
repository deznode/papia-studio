# Wave 3 Context — Docling Table-Structure Experiment

**Spec:** 027-docling-table-structure
**Wave:** 3 of 5
**Generated:** 2026-04-29
**Session:** completed

---

## Feature Summary

Re-extract the Cape Verdean Kriolu dictionary with corrected Docling configuration to test whether multi-column reading-order leakage (currently 81 suspect blocks affecting 654 entries) can be fixed at the source rather than cleaned up downstream.

**Spec path:** `arkhe/specs/027-docling-table-structure/`

---

## Architecture Overview

Wave 3 ran the actual re-extraction against `docs/english-kriolu-dictionary.pdf` using the upgraded Docling 2.92 + ACCURATE table-structure config from Waves 1+2. Output regenerated at `packages/text-core/src/alupec/alupec-wordlist.json` — kept uncommitted pending Wave 5's gate decision. Wave 4 measurement and Wave 5 gate decision now proceed against this fresh wordlist.

---

## Completed Wave 3 Summary

### Tasks Completed

| Task | Title                        | Effort                         | Status    |
| ---- | ---------------------------- | ------------------------------ | --------- |
| T-03 | Re-run extraction end-to-end | M (estimated 1–3h, actual 45s) | COMPLETED |

### Files Changed

```
packages/text-core/src/alupec/alupec-wordlist.json  (regenerated, uncommitted)
arkhe/audit/extraction-run-wave3.log                (new, run log)
```

### Acceptance Criteria — Evidence

- ✅ Extraction CLI completes without errors — `arkhe/audit/extraction-run-wave3.log` final line: `--- EXIT 0 ---`
- ✅ `alupec-wordlist.json` overwritten with fresh JSON — log line: `Word list saved to: /Users/.../alupec-wordlist.json`
- ✅ Output is well-formed JSON — `jq '.entries | length'` returned `3220` without parse error
- ✅ Total entry count in 3,100–3,500 band — **3,220** (baseline was 3,239; delta −19 entries)
- ✅ Wall-clock runtime captured — **44.91s** total (24.36s user + 3.72s system, 62% CPU)

### Test Status

- **Tests run in this wave:** 0 (re-extraction only; pytest deferred to Wave 4 T-07 to verify against the regenerated wordlist)
- **Sanity:** `jq '.entries | length'` parses output as 3220 entries; no JSON syntax error

### Commits

No commits. Per spec, the regenerated wordlist stays uncommitted until Wave 5's gate decision.

### Key Decisions

- **Used default CLI args** (input: `docs/english-kriolu-dictionary.pdf`, output: `packages/text-core/src/alupec/alupec-wordlist.json`). Verified before launch by reading `main()` in `extract_dictionary.py:533-561`. No CLI overrides needed.
- **Captured timing via `time` shell builtin** rather than instrumenting the Python script. Output went to `arkhe/audit/extraction-run-wave3.log`. The audit dir was the natural home — Wave 4 probes write there too.

### Notes

- **Runtime came in dramatically below estimate**: 45 seconds vs. the spec's "1–3h, dominated by Docling extraction runtime in ACCURATE mode". On a 1 MB PDF (175,077 chars extracted, 1,754 logical entries), ACCURATE TableFormer mode is fast — the 1–3h spec estimate was conservative or written against larger corpora. Worth flagging in the gate decision: the runtime constraint check (FR-005 "If runtime exceeds ~3× the prior baseline...") is moot — runtime is well within bounds. No need to document a slow-extraction caveat in the result.
- **Pipeline statistics from this run** (for Wave 4 / Wave 5 reference):
  - Raw extraction: 1,754 logical entries → 3,966 parsed entries
  - Quality flags from `verify_entries`: 1,680 total flags — `semicolon_in_english: 114`, `accented_in_english: 134`, `header_leak: 42`, `high_freq_duplicate: 1008`, `multi_word: 382`
  - Post-supplemental: 4,002 entries
  - Post-deduplication: 3,220 entries (final)
  - POS distribution: noun 1,688 / verb 926 / adj 514 / adv 51 / pron 14 / prep 14 / intj 6 / conj 3 / other 3 / art 1
  - Variants present on 1,143 of 3,220 entries
- **header_leak flag dropped to 42** in this run (vs. the 81 suspect blocks in the baseline gloss-leakage probe). Note: `header_leak` from `verify_entries` and the suspect-block count from `probe-gloss-leakage.mjs` are not the same metric — the former is per-entry POS-prefix detection inside `extract_dictionary.py`, the latter is cohort-level repeated-gloss detection in `scripts/audit/probe-gloss-leakage.mjs`. Treating this as a positive directional signal but not a gate result.
- **OCR backend swap** (Wave 1's `ocrmac → rapidocr` lock churn): no observable error in extraction; total character count (175k) is in the expected ballpark. Will know more from Wave 4 spot-checks of accented entries.

---

## Confessions — Wave 3

### T-03: Re-run extraction end-to-end

- **Shortcuts**: None. Used default CLI args after verifying them in source. Captured runtime + full stdout to `arkhe/audit/extraction-run-wave3.log`.
- **Assumptions**: That `--input` defaults to the same PDF used in prior baselines (`docs/english-kriolu-dictionary.pdf`). Verified by reading `main()` in `extract_dictionary.py:536-540`. PDF mtime/size unchanged from the original commit (`Jan 12 14:45, 1,092,199 bytes`).
- **Uncertainties**:
  - Why did the runtime come in at 45s when the spec planned for 1–3h? Three plausible explanations: (a) the PDF is small (1 MB) and ACCURATE TableFormer scales superlinearly with page area; (b) `rapidocr` (new OCR backend post-Wave 1 lock churn) is faster than `ocrmac`; (c) the spec estimate was a conservative ceiling. No way to disambiguate without reverting the lock change and re-running, which isn't worth the cost. Documenting as a positive surprise; the gate decision's runtime check (FR-005) trivially passes.
  - Whether the −19 entry delta (3,220 vs 3,239 baseline) is "good leakage cleanup" or "silent dropping". Wave 4 T-04 (gloss-leakage probe) and T-08 (spot-check) will disambiguate. If T-04 shows large reduction in suspect blocks AND T-06 (`pnpm test:core`) passes, we know the missing 19 entries were leakage, not real words.
- **Deviations**: None from plan.md. Did not commit the wordlist (per AC). Wrote the run log to `arkhe/audit/` (audit dir created if missing) — same convention Wave 4 probes use.

---

## Wave Review Result

**Stage 1 (Spec Compliance)**: PASS — implementer self-review against the 5 acceptance criteria; all 5 verified with file:line evidence (see above).
**Stage 2 (Code Quality)**: PASS — implementer self-review. Two-stage agent review still skipped at this wave: T-03 produced no code change (only a regenerated artifact + a run log). The actual review of the _behavioral_ outcome happens in Wave 4 via the probes and pytest, plus Wave 5's gate decision. Reserving agent review for Wave 4 where there is real comparative output to evaluate.
**Verdict**: PASS
**Notes**: All quality gates passed with fresh evidence. Will run two-stage agent review at Wave 4 close, when probes + pytest results are in hand and there's a meaningful "did this fix the leakage?" question to evaluate.
**Fix cycles**: 0

---

## Next Wave: Wave 4 (parallel measurement)

### Tasks

| Task | Title                                             | Effort | Dependencies Met?   |
| ---- | ------------------------------------------------- | ------ | ------------------- |
| T-04 | Run probe-gloss-leakage.mjs against new wordlist  | S      | Yes (T-03 complete) |
| T-05 | Run probe-variants.mjs against new wordlist       | S      | Yes (T-03 complete) |
| T-06 | pnpm test:core                                    | S      | Yes (T-03 complete) |
| T-07 | Run packages/data-pipeline pytest with new config | S      | Yes (T-03 complete) |
| T-08 | Spot-check Kitchen/konki cohort                   | S      | Yes (T-03 complete) |

### Files to Modify (Wave 4)

```
arkhe/audit/gloss-leakage.csv        (regenerated by T-04)
arkhe/audit/variant-probe.csv        (regenerated by T-05)
arkhe/audit/gloss-leakage-run.log    (new, T-04 stdout tee)
arkhe/audit/variant-probe-run.log    (new, T-05 stdout tee)
```

### Prerequisites

- Both probe scripts confirmed present: `scripts/audit/probe-gloss-leakage.mjs`, `scripts/audit/probe-variants.mjs`.
- All five tasks are read-only against the regenerated wordlist; they can run in parallel.
- Critical metric for the gate: T-04's suspect block count (target <30 vs. baseline 81).

---

## Git State

- **Branch:** `main`
- **Last commit:** `95d9d13 feat: Phase 4 closure - eval harness and TM gutter visibility (#41)` (HEAD; T-01/T-02/T-03 changes are unstaged on top)
- **Diff stat (cumulative experiment changes):** `pyproject.toml`, `uv.lock`, `extract_dictionary.py`, `alupec-wordlist.json` (regenerated). Only the JSON is the artifact under gate review; the rest are the controls.
- **Pre-existing in-flight work** (not part of this experiment, untouched by Wave 3): `arkhe/roadmap/next-actions.md`, `docs/PROJECT-PLAN.md` (staged), `docs/PROJECT-STATUS.md` (staged), `docs/adr/README.md`, plus untracked `arkhe/audit/` (now also holds Wave 3 log), `arkhe/specs/027-docling-table-structure/`, `docs/adr/0011-typed-variant-fields.md`, `scripts/audit/`.

---

## Resume Instructions

To continue from Wave 4:

```bash
/core:develop @arkhe/specs/027-docling-table-structure/
```

The skill will auto-detect this context file and offer to continue from Wave 4 (parallel measurement: T-04 through T-08).

---

## Session Metadata

- **Waves completed:** 3 of 5
- **Total tasks completed:** 3 of 9
- **Tasks deferred:** 0
- **Elapsed waves:** 3
- **Remaining waves:** 4-5
