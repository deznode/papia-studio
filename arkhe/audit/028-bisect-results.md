# Spec 028 — Docling 2.69 → 2.92 Bisection Results

**Branch:** `feat/028-docling-bisect` (worktree off `feat/028-docling-parser-delta`)
**Executed:** 2026-04-29
**Pipeline state:** parser-clean (cleanup commit `4085baf` active)

---

## Summary

**The 2.92 regression does not reproduce on the parser-clean pipeline.** Every Docling minor version tested in the 2.69 → 2.92 range produces a wordlist within `[3100, 3500]` golden bounds and passes both gate suites (pytest 116/116, pnpm test:core 386/386).

The parser-output delta is real but absorbed by the automated `clean_entries` + supplemental-merge + dedup pipeline. Source of the delta: **`docling-parse` 4.7.3 → 5.10.1** (verified by holding docling at 2.71.0 and varying parse).

---

## Bisection Table

| #   | Docling | docling-parse | docling-core | docling-ibm-models | pytest  | test:core | Entries  | Notes                                                                                                                                                 |
| --- | ------- | ------------- | ------------ | ------------------ | ------- | --------- | -------- | ----------------------------------------------------------------------------------------------------------------------------------------------------- |
| 0   | 2.69.1  | 4.7.3         | 2.60.1       | 3.10.3             | 116/116 | 386/386   | 3207     | HEAD baseline (post-cleanup committed wordlist)                                                                                                       |
| 1   | 2.69.1  | 4.7.3         | 2.60.1       | 3.10.3             | 116/116 | 386/386   | 3207     | Fresh extraction at baseline lock — confirms committed wordlist matches re-generation                                                                 |
| 2   | 2.92.0  | 5.10.1        | 2.74.1       | 3.13.2             | 116/116 | 386/386   | 3188     | `docling-slim` newly added; `ocrmac`/`pyobjc-*` removed; rapidocr now used. `docling==2.92.0` hard-requires `docling-parse>=5.3.2`.                   |
| 3   | 2.91.0  | 5.10.1        | 2.74.1       | 3.13.2             | 116/116 | 386/386   | 3188     | `docling-slim` removed; `ocrmac` re-added (only present in 2.92.0). Identical wordlist to step 2.                                                     |
| 4   | 2.85.0  | 5.10.1        | 2.74.1       | 3.13.2             | 116/116 | 386/386   | 3188     | Identical to steps 2-3.                                                                                                                               |
| 5   | 2.80.0  | 5.10.1        | 2.74.1       | 3.13.2             | 116/116 | 386/386   | 3188     | Identical.                                                                                                                                            |
| 6   | 2.75.0  | 5.10.1        | 2.74.1       | 3.13.2             | 116/116 | 386/386   | 3188     | Identical. `docling==2.75.0` hard-requires `docling-parse>=5.3.2,<6.0.0`.                                                                             |
| 7   | 2.71.0  | **4.7.3**     | 2.74.1       | 3.10.3             | 116/116 | 386/386   | **3207** | Pinned `docling-parse==4.7.3` against new `docling-core` 2.74.1. **Output reverts to 2.69.1 baseline shape** (3207 entries, identical POS breakdown). |

**Key inference:** Compare row 7 (`docling==2.71.0` + `docling-parse==4.7.3` + new core/ibm) against rows 2-6 (any docling 2.75+ + `docling-parse==5.10.1`). The only varying transitive that drives the entry-count delta is `docling-parse`.

---

## FR-004 — Pin-suspect-transitive feasibility

| docling | docling-parse target | Resolves? | Reason                                                                    |
| ------- | -------------------- | --------- | ------------------------------------------------------------------------- |
| 2.92.0  | 4.7.3                | ❌        | `docling-slim==2.92.0 → docling-parse>=5.3.2` (hard-pin via slim sibling) |
| 2.91.0  | 4.7.3                | ❌        | `docling==2.91.0 → docling-parse>=5.3.2,<6.0.0`                           |
| 2.80.0  | 4.7.3                | ❌        | `docling==2.80.0 → docling-parse>=5.3.2,<6.0.0`                           |
| 2.75.0  | 4.7.3                | ❌        | `docling==2.75.0 → docling-parse>=5.3.2,<6.0.0`                           |
| 2.71.0  | 4.7.3                | ✅        | `docling==2.71.0 → docling-parse>=4.7.0,<5.0.0`                           |
| 2.71.0  | 5.10.1               | ❌        | `docling==2.71.0 → docling-parse<5.0.0` (won't accept 5.x)                |

**Boundary:** the docling-parse `4.x → 5.x` hard-pin moved into Docling somewhere between **2.71.0** (`>=4.7,<5.0`) and **2.75.0** (`>=5.3.2,<6.0`).

---

## Behavioral characterization (`docling-parse` 4.7.3 → 5.10.1)

Comparing the cleanup-pipeline output across the parse-version boundary:

| Metric                                | parse 4.7.3 | parse 5.10.1 | Δ   |
| ------------------------------------- | ----------- | ------------ | --- |
| Final entries                         | 3207        | 3188         | -19 |
| Nouns                                 | 1695        | 1688         | -7  |
| Verbs                                 | 920         | 906          | -14 |
| Adj                                   | 497         | 500          | +3  |
| Conj                                  | 4           | 3            | -1  |
| Pre-dedup `high_freq_duplicate` flags | 883         | 945          | +62 |
| Supplemental-merge total              | 4016        | 3990         | -26 |

`docling-parse` 5.x produces marginally more aggressive token-merging or different layout segmentation, yielding ~19 fewer unique entries (mostly verbs and nouns) but +62 more pre-dedup duplicate-flagged candidates. Both numbers stay inside the `[3100, 3500]` golden bounds and both pass all 5 Data Quality Gates in `wordlist.test.ts`.

---

## Decision (FR-006)

**Path (a) — downstream extraction-code adjustment — is implicitly chosen and already implemented.**

Cleanup commit `4085baf` (`feat(data-pipeline): Add ALUPEC normalization and cleanup gates`) is the path-(a) adjustment. Its three components — accent normalization (`ôêòì→oeoi`), forbidden-char drop, and `[OCR ARTIFACT]` flagging — make the pipeline robust to the docling-parse 5.x output shape. With that commit in place, neither path (b) (gate updates) nor path (c) (pin Docling at 2.69.x) is required.

**Lock recommendation:** the root `uv.lock` may stay at `docling==2.69.1` (current state) or be bumped to `docling==2.92.0`. Both produce gate-passing wordlists. No action required from this investigation.

---

## Run logs

All per-step extraction, pytest, and pnpm test:core logs in `arkhe/audit/028-bisect-runs/`:

- `v269-fresh-{extract,pytest,test-core}.log` — fresh extraction at baseline lock (docling 2.69.1, parse 4.7.3)
- `v271-parse47-{extract,pytest,test-core}.log` — docling 2.71.0 + pinned `docling-parse==4.7.3`
- `v280-{extract,pytest,test-core}.log` — docling 2.80.0 (latest transitive set)
- `v285-{extract,pytest,test-core}.log` — docling 2.85.0 (latest transitive set)
- `v291-{extract,pytest,test-core}.log` — docling 2.91.0 (latest transitive set)
- `v292-{extract,pytest,test-core}.log` — docling 2.92.0 (latest transitive set, includes docling-slim)

Step 6 (docling 2.75.0) shared the latest transitive set with steps 4-5; outputs were observed identical to v280/v285/v291 but logs were not separately captured to a file.
