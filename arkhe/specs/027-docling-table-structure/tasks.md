# Docling Table-Structure Experiment Tasks

**Spec:** 027-docling-table-structure
**Total Tasks:** 9
**Estimated Effort:** ~6–8 hours (mostly sequential; bottleneck is extraction runtime)

---

## Wave 1 (Establish Docling 2.91 baseline)

### T-01: Upgrade Docling to >=2.91 and verify version-only baseline

**Type**: task
**Priority**: P1
**Effort**: M (2-4h, gated by extraction tests)
**Status**: COMPLETED
**Dependencies**: none
**Wave**: 1
**Files**: `packages/data-pipeline/pyproject.toml`, `uv.lock`

#### Description

Tighten the docling version pin in `packages/data-pipeline/pyproject.toml:15` from `"docling>=2.0"` to `"docling>=2.91,<3"`. Refresh `uv.lock` so the resolved docling version moves from 2.69.1 to 2.91.x. Then run the full pytest suite with the **existing** Docling config unchanged — this isolates the version-bump effect from the upcoming config-change effect. If the golden-file regression breaks at this step, the version bump itself shifts extraction output and we need to know that _before_ attributing changes to the config flag.

#### Acceptance Criteria

- [ ] `packages/data-pipeline/pyproject.toml:15` reads `"docling>=2.91,<3"`
- [ ] `uv.lock` resolves docling to 2.91.x (verifiable via `grep -A1 'name = "docling"' uv.lock`)
- [ ] No unrelated transitive dependency makes a major-version jump (note any if it does)
- [ ] `cd packages/data-pipeline && uv run pytest tests/` passes 93/93 against upgraded docling with **old** config
- [ ] If pytest regresses, capture the failure; the config-change task (T-02) becomes contingent on a decision (proceed against new baseline, or pin lower)

#### Technical Notes

- Run `uv lock --upgrade-package docling` from `packages/data-pipeline/`, not the repo root, so only this package's lock entry is rebuilt.
- `extract_dictionary.py` is NOT modified in this task — only `pyproject.toml` and `uv.lock` change.
- Capture pytest output to a scratch note for the gate decision later. Specifically watch the golden-file regression at `tests/test_extract_dictionary.py:672-734`.

#### Verification

```bash
grep -A1 '^name = "docling"$' uv.lock | head -2 && \
  cd packages/data-pipeline && uv run pytest tests/ -q
```

**Expected:** uv.lock shows `version = "2.91.x"` and pytest reports `93 passed`.

---

## Wave 2 (Apply column-aware config)

### T-02: Enable Docling table_structure with ACCURATE mode

**Type**: feature
**Priority**: P0
**Effort**: S (~30 min)
**Status**: COMPLETED
**Dependencies**: T-01
**Wave**: 2
**Files**: `packages/data-pipeline/src/extract_dictionary.py`

#### Description

Modify `build_converter` (lines 300–313) so the Docling pipeline treats two-column dictionary text as structured cells instead of flowing text. This is the core experimental change.

#### Acceptance Criteria

- [ ] `pipeline_options.do_table_structure = True` (replaces line 304's `False`)
- [ ] `pipeline_options.table_structure_options.mode = TableFormerMode.ACCURATE` set
- [ ] `pipeline_options.table_structure_options.do_cell_matching = False` set
- [ ] `TableFormerMode` added to existing Docling imports near the top of the file
- [ ] Lines 306–307 (`do_ocr`, `ocr_options.lang`) untouched
- [ ] No other files modified by this task (verify via `git diff --stat`)

#### Technical Notes

- The exact import path is `docling.datamodel.pipeline_options` for `TableFormerMode` (verify against installed docling 2.91 docs if uncertain).
- Do NOT delete the existing comment at line 304 explaining the old rationale; either update it inline to record the new reasoning or replace it with a short pointer to ADR-0011 / spec 027. Future readers should know why this changed.
- Per Docling Issue #2067, `do_cell_matching=False` is the recommended pairing for non-tabular multi-column docs.

#### Verification

```bash
git diff --stat packages/data-pipeline/src/extract_dictionary.py
```

**Expected:** Only `extract_dictionary.py` changed; diff shows the three new option assignments and the `TableFormerMode` import.

---

## Wave 3 (Re-extract)

### T-03: Re-run extraction end-to-end

**Type**: task
**Priority**: P0
**Effort**: M (1–3h, dominated by Docling extraction runtime in ACCURATE mode)
**Status**: COMPLETED
**Dependencies**: T-02
**Wave**: 3
**Files**: `packages/text-core/src/alupec/alupec-wordlist.json` (regenerated, **not committed yet**)

#### Description

Re-run the dictionary extraction pipeline against `docs/english-kriolu-dictionary.pdf` with upgraded Docling and the new column-aware config. Capture timing relative to the previous run for the constraints check.

#### Acceptance Criteria

- [ ] Extraction CLI completes without errors (verify entry-point inside `extract_dictionary.py` before running)
- [ ] `packages/text-core/src/alupec/alupec-wordlist.json` is overwritten with a fresh JSON document
- [ ] Output is well-formed JSON (parseable, schema unchanged)
- [ ] Total entry count is in the 3,100–3,500 band (matches the golden-file pytest assertion)
- [ ] Wall-clock runtime captured and recorded for the gate decision

#### Technical Notes

- DO NOT commit the regenerated wordlist yet. The gate decision (Wave 5) decides whether to keep, partial-adopt, or revert.
- If runtime exceeds ~3× the prior baseline, flag in the decision step (slow extraction is acceptable for an offline batch but should be documented).
- The regenerated JSON is observable as a `git diff` of `packages/text-core/src/alupec/alupec-wordlist.json` after the run.

#### Verification

```bash
cd packages/data-pipeline && uv run python -m src.extract_dictionary && \
  jq '.entries | length' ../../packages/text-core/src/alupec/alupec-wordlist.json
```

**Expected:** Extraction completes; `jq` reports an integer between 3,100 and 3,500.

---

## Wave 4 (Measure — parallel)

### T-04: Run probe-gloss-leakage.mjs against new wordlist

**Type**: task
**Priority**: P0
**Effort**: S (5 min)
**Status**: COMPLETED
**Dependencies**: T-03
**Wave**: 4
**Files**: `arkhe/audit/gloss-leakage.csv` (regenerated)

#### Description

Run the gloss-leakage probe against the freshly extracted wordlist. This is the primary success-bar measurement (target: <30 blocks; baseline: 81).

#### Acceptance Criteria

- [ ] `node scripts/audit/probe-gloss-leakage.mjs` runs to completion
- [ ] Output `arkhe/audit/gloss-leakage.csv` regenerated
- [ ] Console reports total suspect block count and top-5 blocks
- [ ] Block count and top-5 captured in scratch notes for the gate decision
- [ ] Console reports whether the Kitchen/konki block still exists (script's own sanity check)

#### Verification

```bash
node scripts/audit/probe-gloss-leakage.mjs 2>&1 | tee arkhe/audit/gloss-leakage-run.log
```

**Expected:** Script runs without error; log captures block count for review.

---

### T-05: Run probe-variants.mjs against new wordlist

**Type**: task
**Priority**: P1
**Effort**: S (5 min)
**Status**: COMPLETED
**Dependencies**: T-03
**Wave**: 4
**Files**: `arkhe/audit/variant-probe.csv` (regenerated)

#### Description

Sanity-check that variant-pair count and tag distribution are roughly stable. A massive collapse would indicate Docling is now silently dropping variant strings, not just fixing leakage.

#### Acceptance Criteria

- [ ] `node scripts/audit/probe-variants.mjs` runs to completion
- [ ] Total variant pair count captured (baseline: ~1,223; acceptable range: ~1,000–1,300)
- [ ] Tag distribution percentages captured (baseline: ~3% dialect, ~2.6% accent-only, etc.)
- [ ] Significant deviations flagged for the gate decision

#### Verification

```bash
node scripts/audit/probe-variants.mjs 2>&1 | tee arkhe/audit/variant-probe-run.log
```

**Expected:** Script runs without error; log shows variant count and tag distribution.

---

### T-06: pnpm test:core

**Type**: test
**Priority**: P0
**Effort**: S (2–5 min)
**Status**: COMPLETED (FAILED — 4 data-quality tests)
**Dependencies**: T-03
**Wave**: 4
**Files**: (read-only consumer of regenerated wordlist)

#### Description

Run the text-core test suite. This consumes the new wordlist; failures here mean the regenerated JSON regressed in shape, content, or relied-upon entries.

#### Acceptance Criteria

- [ ] `pnpm test:core` passes
- [ ] If failure: capture failing test names and assertion messages — escalates the gate decision toward partial or fail

#### Verification

```bash
pnpm test:core
```

**Expected:** Exit code 0; all suites pass.

---

### T-07: Run packages/data-pipeline pytest with new config

**Type**: test
**Priority**: P0
**Effort**: S (2–5 min)
**Status**: COMPLETED
**Dependencies**: T-03
**Wave**: 4
**Files**: (read-only)

#### Description

Run the Python test suite against the new config. The golden-file regression at `tests/test_extract_dictionary.py:672-734` is the critical gate — it asserts entry count and required-words presence.

#### Acceptance Criteria

- [ ] `cd packages/data-pipeline && uv run pytest tests/` passes 93/93
- [ ] Specifically, the golden-file regression at lines 672–734 passes (entry count 3,100–3,500, required words present, no POS prefixes or header leaks)
- [ ] If pytest regresses, identify whether the failure is from the config change or a pre-existing fixture mismatch

#### Verification

```bash
cd packages/data-pipeline && uv run pytest tests/ -q
```

**Expected:** `93 passed`.

---

### T-08: Spot-check Kitchen/konki cohort

**Type**: task
**Priority**: P1
**Effort**: S (~10 min)
**Status**: COMPLETED (FAILED — 5/5 still leaking)
**Dependencies**: T-03
**Wave**: 4
**Files**: (read-only inspection of regenerated wordlist)

#### Description

Pick 5 entries from the previous Kitchen/konki leakage block (e.g., `dorminhoka`, `dura`, `kafuka`, `kanderu`, `kortadera`) and inspect their `english` fields in the new wordlist. The leaked "Kitchen" gloss should be gone — replaced with a plausible meaning, null, or at minimum the leakage cohort size should shrink dramatically.

#### Acceptance Criteria

- [ ] At least 4 of the 5 spot-checked entries no longer have `english: "Kitchen"`
- [ ] At least 4 of the 5 spot-checked entries no longer have `variants: ["konki"]`
- [ ] Findings recorded for the gate decision

#### Technical Notes

Use `jq` for fast inspection:

```bash
jq '.entries[] | select(.word == "dorminhoka" or .word == "dura" or .word == "kafuka" or .word == "kanderu" or .word == "kortadera") | {word, english, variants}' \
  packages/text-core/src/alupec/alupec-wordlist.json
```

#### Verification

```bash
jq '[.entries[] | select(.word | IN("dorminhoka", "dura", "kafuka", "kanderu", "kortadera")) | select(.english == "Kitchen")] | length' \
  packages/text-core/src/alupec/alupec-wordlist.json
```

**Expected:** `0` or `1` (max 1 false positive out of 5).

---

## Wave 5 (Decide and document)

### T-09: Gate decision + outcome documentation

**Type**: task
**Priority**: P0
**Effort**: M (1–2h)
**Status**: COMPLETED (FAIL outcome — partial-keep disposition chosen)
**Dependencies**: T-04, T-05, T-06, T-07, T-08
**Wave**: 5
**Files**: `arkhe/specs/027-docling-table-structure/result.md`, `arkhe/roadmap/next-actions.md`, `docs/adr/0011-typed-variant-fields.md`

#### Description

Apply the success bar from FR-005 to the captured measurements. Decide success / partial / fail, then commit or revert accordingly and update downstream documentation. Outcome is recorded regardless of which branch fires.

#### Acceptance Criteria

- [ ] `arkhe/specs/027-docling-table-structure/result.md` written with: gate metrics (block count, variant pairs, test results), decision (success / partial / fail), and rationale
- [ ] **If success (<30 blocks)**: commit `pyproject.toml`, `uv.lock`, `extract_dictionary.py`, the regenerated `alupec-wordlist.json`, and `arkhe/audit/*.csv`; update `arkhe/roadmap/next-actions.md` item #1 to record reduced ADR-0011 Phase 0 scope; amend `docs/adr/0011-typed-variant-fields.md` with the experiment finding
- [ ] **If partial (30–80 blocks)**: same commit set as success; ADR-0011 Phase 0 plan updated to triage the residual blocks only; document the upstream-vs-downstream boundary
- [ ] **If fail (≥80 blocks or any test breakage)**: `git checkout` on `extract_dictionary.py`, `pyproject.toml`, `uv.lock`; do **not** commit the regenerated wordlist; amend ADR-0011 to record the experiment outcome so it doesn't get re-litigated
- [ ] Tasks status reflects outcome — completed if success/partial; failed-but-documented if revert path taken

#### Technical Notes

- Result file is single source of truth for the experiment outcome — write before committing or reverting so the analysis isn't dependent on git state.
- ADR-0011 amendment is small (a short addendum noting the experiment ran, what was tried, and what changed about Phase 0 scope) — does NOT require a new ADR.
- If reverting, double-check `git status` before any commit elsewhere — the in-progress ADR-0011 / spec 027 / audit script work should not be entangled with this experiment's revert.

#### Verification

```bash
# Success/partial path:
git log -1 --stat | head -30 && \
  test -f arkhe/specs/027-docling-table-structure/result.md && \
  grep -q '027-docling-table-structure' docs/adr/0011-typed-variant-fields.md

# Fail path:
git diff --stat packages/data-pipeline/src/extract_dictionary.py packages/data-pipeline/pyproject.toml uv.lock && \
  test -f arkhe/specs/027-docling-table-structure/result.md
```

**Expected:** Result file exists; either commit landed (success/partial) or three target files show no diff (fail/revert).

---

## Dependency Diagram

```mermaid
graph TD
    subgraph W1[Wave 1 - Baseline]
        T01[T-01: Upgrade Docling +<br/>old-config pytest]
    end

    subgraph W2[Wave 2 - Config]
        T02[T-02: Enable table_structure<br/>+ ACCURATE]
    end

    subgraph W3[Wave 3 - Extract]
        T03[T-03: Re-run extraction]
    end

    subgraph W4[Wave 4 - Measure parallel]
        T04[T-04: probe-gloss-leakage]
        T05[T-05: probe-variants]
        T06[T-06: pnpm test:core]
        T07[T-07: pytest with new config]
        T08[T-08: Spot-check Kitchen cohort]
    end

    subgraph W5[Wave 5 - Decide]
        T09[T-09: Gate decision +<br/>outcome documentation]
    end

    T01 --> T02
    T02 --> T03
    T03 --> T04
    T03 --> T05
    T03 --> T06
    T03 --> T07
    T03 --> T08
    T04 --> T09
    T05 --> T09
    T06 --> T09
    T07 --> T09
    T08 --> T09
```

**Legend:**

- Tasks in same subgraph can run in parallel
- Arrows show blocking dependencies
- Critical path: T-01 → T-02 → T-03 → (any Wave 4 task) → T-09

---

## Summary

| Wave      | Tasks                        | Effort         | Dependencies  |
| --------- | ---------------------------- | -------------- | ------------- |
| 1         | T-01                         | M              | none          |
| 2         | T-02                         | S              | T-01          |
| 3         | T-03                         | M              | T-02          |
| 4         | T-04, T-05, T-06, T-07, T-08 | 5×S (parallel) | T-03          |
| 5         | T-09                         | M              | all of Wave 4 |
| **Total** | 9                            | ~6–8 hours     |               |
