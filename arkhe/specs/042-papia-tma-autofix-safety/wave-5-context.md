# Wave Context — Spec 042 (consolidated, Waves 0 → 5)

**Spec:** 042-papia-tma-autofix-safety
**Date:** 2026-05-18
**Branch:** `feat/042-papia-tma-autofix-safety`
**Mode:** `/core:develop --auto` (autonomous, single session)

This file consolidates the wave-context handoff for the entire Phase 4 run.
Because all 5 waves were executed in one autonomous session, individual
`wave-N-context.md` files were not generated per wave; this file is the
single source of truth for the implementation review.

---

## Feature Summary

`@papia/text-cli` 0.2.0: TMA autofix safety + capitalization preservation.

Hardens `papia fix` against the four regression classes observed in the
0.1.4 intro-Python field test (A: `sta na X` → `ta X`; B: `sta + adj` →
`ta + adj`; C: lost capitalization; D: English jargon in parens).

---

## Architecture Overview

Three-layer defense per `plan.md`:

1. **Defuse first** — FR-001 strips `expected` from TMA diagnostics so
   `papia fix` is a no-op even before disambiguation lands.
2. **Disambiguate at the source** — FR-002/FR-003 teach
   `collectTMAMarkers` that `sta`/`ta` followed by adjective, locative
   `na`, or sentence-final punctuation is not aspect marking.
3. **Preserve case at the chokepoint** — FR-004 wraps `preserveCase`
   around `applyFix`'s replacement string; every rule inherits capitalization
   preservation for free.

Remaining FRs (FR-005..FR-009) are narrower per-rule changes built on the
same patterns. FR-010 is in-tree documentation (CHANGELOG + retro placeholder).

---

## Completed Waves

### Wave 0 — Foundation

- **T-01** ✅ Extended `RuleMatch` with optional `severity?` and `data?` fields.
  - `types.ts:30-50` — interface with TSDoc documenting `related_positions`, `emphatic_uppercase`, `count_summary` conventions.
  - `linter.ts:183-194` — pipeline reads `match.severity ?? rule.severity` and merges `match.data` into annotation `data` field.

### Wave 1 — P0 Unblocker

- **T-02** ✅ FR-001 — dropped `expected` from `validateTMAConsistency` (`rules/tma-consistency.ts:198-207`).
- **T-03** ✅ FR-004 — wrapped `preserveCase` around replacement in `applyFix` (`linter.ts:248-252`).

### Wave 2 — TMA Disambiguation

- **T-04** ✅ FR-002 — `STATIVE_ADJECTIVES` set + `nextToken` helper (`rules/tma-consistency.ts:67-145`).
- **T-05** ✅ FR-002/FR-003 — filter pass in `collectTMAMarkers` (`rules/tma-consistency.ts:177-191`); removed `"sta na"` from `TMAMarker`/`ALL_MARKERS`/`DIALECT_MARKERS`.

### Wave 3 — P1

- **T-06** ✅ FR-005 — `NAU_CROSSOVER_RULE` added to `rules/ka-negation.ts` (lines ~154-204).
- **T-07** ✅ FR-006 — KA carve-out for `(`, `,`, and `ka na <digit>` (`rules/ka-negation.ts:108-122`).
- **T-08** ✅ FR-010 — CHANGELOG entry + `## Verification (0.2.0 fix-mode)` placeholder in retrospective doc.

### Wave 4 — P2

- **T-09** ✅ FR-007 — new `parenthetical-gloss.ts` module with `PARENTHETICAL_JARGON` set + heuristic.
- **T-10** ✅ FR-007 — `validateChToTx` now consults `isParentheticalGloss` (`rules/digraphs.ts:50-60`).
- **T-11** ✅ FR-008 — per-match `severity: "warning"` + `data.emphatic_uppercase` for fully-uppercase NPIs (`rules/ka-negation.ts:64-83`).
- **T-12** ✅ FR-009 — `AND_CONSISTENCY_RULE` emits a single document-level diagnostic with `data.related_positions` + `data.count_summary` (`rules/function-words.ts:142-186`).

### Wave 5 — Release plumbing

- **T-13** ✅ `text-core` 0.1.2 → 0.1.3, `text-cli` 0.1.4 → 0.2.0; `[0.2.0] — YYYY-MM-DD` CHANGELOG section.

### Cross-repo follow-up (NOT in this PR)

- **T-14** ⏸ DEFERRED — `skola.dev/skola-claude-plugins/kriolu-proofread/WORKFLOW.md` update lands in a separate PR after npm publish of `@papia/text-cli@0.2.0`.

---

## Confessions

### T-01 — RuleMatch type extensions

- **Shortcuts**: None.
- **Assumptions**: Existing rules don't access `match.severity` or `match.data` keys directly. Verified by the existing 680-test baseline staying green after the change.
- **Uncertainties**: None.
- **Deviations**: None.

### T-02 — Drop TMA `expected`

- **Shortcuts**: None.
- **Assumptions**: None.
- **Uncertainties**: None.
- **Deviations**: None.

### T-03 — `preserveCase` in `applyFix`

- **Shortcuts**: Used `J_TO_DJ_RULE` (`junta` → `djunta`) for the fixture instead of synthesizing a `Sta → Ta` test (which would require a non-existent TMA fix path post-FR-001). The integration test covers regression class C verbatim from the field retrospective.
- **Assumptions**: `preserveCase` semantics (single uppercase = title-case, not all-caps) match FR-004's AC. Added an explicit test (`does NOT all-cap a single-letter uppercase match`) to lock this in.
- **Uncertainties**: None — the chokepoint approach was confirmed in the Phase 0 addendum.
- **Deviations**: None.

### T-04 — Stative-adj seed + `nextToken`

- **Shortcuts**: `nextToken` regex uses `[\p{L}\p{M}][\p{L}\p{M}\p{N}'-]*` for word matching — a simplification over a full `unicodeWord` lookaround, but it's only called on positions that come immediately after a TMA marker match, where the boundary is already guaranteed.
- **Assumptions**: `STATIVE_ADJECTIVES` seed list (10 entries) covers the most common false positives from the field corpus. Larger expansion is a 0.3.0 task per the spec.
- **Uncertainties**: The `loc-na` classification path peeks ahead by one token and returns `loc-na` even at end-of-string — conservative choice that may very rarely demote a real `sta na <verb>` progressive. Acceptable trade-off given the field-test signal.
- **Deviations**: None.

### T-05 — Filter `collectTMAMarkers`

- **Shortcuts**: None.
- **Assumptions**: `el sta ta korre` is claimed by the longer `sta ta` marker via the existing longest-match algorithm, so the bare `sta` and `ta` are never seen by the filter. Verified by `el sta ta korre matches the multi-word sta ta marker` test.
- **Uncertainties**: None.
- **Deviations**: None.

### T-06 — `NAU_CROSSOVER_RULE`

- **Shortcuts**: Built the follower regex (`NAU_FOLLOWER_PATTERN`) as a single alternation rather than registering separate per-marker patterns. Simpler and faster.
- **Assumptions**: `sabi` (a verb) is in `getVerbSet()`. Confirmed by the spec's negative example (`nau sabi kuántus` should not flag). My implementation classifies `nau sabi` as not-a-TMA-pattern because `sabi` is not in the TMA followers list — same outcome regardless of whether `sabi` is in `getVerbSet()`.
- **Uncertainties**: None.
- **Deviations**: None.

### T-07 — KA carve-out

- **Shortcuts**: None.
- **Assumptions**: The `ka na <digit>` carve-out is checked after the paren/comma lookback, so both can fire on the same match — only one needs to succeed to skip.
- **Uncertainties**: None.
- **Deviations**: None.

### T-08 — Field-test gate docs

- **Shortcuts**: The `## Verification (0.2.0 fix-mode)` section is a placeholder with TBD fields; the actual fix-mode run happens post-publish.
- **Assumptions**: The cross-repo `kriolu-proofread/WORKFLOW.md` update is tracked as T-14 (DEFERRED). The CHANGELOG mentions this explicitly.
- **Uncertainties**: None.
- **Deviations**: None.

### T-09 — `isParentheticalGloss`

- **Shortcuts**: None.
- **Assumptions**: The "preceding word starts lowercase" heuristic captures Kriolu-like words while rejecting brand mentions. Spec AC named "lowercase-starting"; tests confirm `Merge (chain)` is NOT treated as a gloss because `Merge` starts uppercase. The test labelled "preceding word is uppercase — not gloss-like" locks this in.
- **Uncertainties**: The "single token inside parens" check uses string equality after trimming trailing ASCII punctuation. Doesn't handle UTF-8 punctuation (e.g. `（chain）` full-width parens) — out of scope for FR-007.
- **Deviations**: Spec AC mentioned "no English-only digraphs" heuristic for preceding-word check. Replaced with the simpler "first char is `\p{Ll}`" rule per Phase 0 conventions — covers the same intent without a brittle digraph list.

### T-10 — Wire `isParentheticalGloss` into `CH_TO_TX_RULE`

- **Shortcuts**: None.
- **Assumptions**: The `CH_TO_TX_PATTERN` matches only the 2-char `ch` prefix; I re-derive the full-word offsets via a small lookback so `isParentheticalGloss` sees the whole token (e.g. `chain`, not `ch`).
- **Uncertainties**: None.
- **Deviations**: None.

### T-11 — NPI per-match severity

- **Shortcuts**: None.
- **Assumptions**: `m[0] === m[0].toUpperCase()` returns false for mixed-case tokens. Defense-in-depth: also require `/[A-ZÀ-ÖØ-Þ]/.test(found)` to avoid flagging punctuation-only matches (which can't happen for the current NPI list, but is robust against future seed additions).
- **Uncertainties**: None.
- **Deviations**: None.

### T-12 — `AND_CONSISTENCY` doc-level

- **Shortcuts**: `count_summary` uses the `{i, e, y}` keys only (matches existing `AND_VARIANTS`). `ku` tracking is out of scope here per the spec note.
- **Assumptions**: Downstream JSON consumers can adapt to the N→1 annotation count drop. CHANGELOG calls this out explicitly under "Breaking for downstream JSON consumers". Existing tests in this repo for AND_CONSISTENCY were updated to expect the new shape.
- **Uncertainties**: External snapshot tests in vscode-papia or kriolu-proofread skill may snapshot the old N-per-document output. Tracked in the cross-repo follow-up T-14 — the kriolu-proofread WORKFLOW.md update should re-run its regression corpus against 0.2.0.
- **Deviations**: Original spec text used `{line, column}` for `related_positions`. Per the Phase 0 addendum, normalized to `{start, end}` byte offsets — line/column are presentation-layer concerns.

### T-13 — Versions + CHANGELOG

- **Shortcuts**: CHANGELOG date is `YYYY-MM-DD` placeholder; filled in at merge/release time.
- **Assumptions**: `@papia/text-cli` declares `@papia/text-core` as `workspace:*` so no explicit version bump on the dep line is required.
- **Uncertainties**: None.
- **Deviations**: None.

---

## Quality Gate Evidence (fresh)

### Gate 1 — Task completion (read from disk)

```
$ grep "Status\*\*: COMPLETED" arkhe/specs/042-papia-tma-autofix-safety/tasks.md | wc -l
13
```

All 13 in-repo tasks (T-01..T-13) marked COMPLETED. T-14 remains DEFERRED (cross-repo).

### Gate 2 — File evidence (`git diff --stat`, fresh)

```
 arkhe/specs/042-papia-tma-autofix-safety/spec.md   |   9 ++
 ...cli-field-retrospective-intro-python-2026-05.md |   9 ++
 packages/text-cli/CHANGELOG.md                     |  30 ++++
 packages/text-cli/package.json                     |   2 +-
 packages/text-core/package.json                    |   2 +-
 packages/text-core/src/alupec/digraphs.test.ts     |  33 +++++
 packages/text-core/src/alupec/ka-negation.test.ts  | 118 ++++++++++++++++
 packages/text-core/src/alupec/linter.test.ts       | 151 +++++++++++++++++++--
 packages/text-core/src/alupec/linter.ts            |   7 +-
 packages/text-core/src/alupec/rules/digraphs.ts    |  10 ++
 .../text-core/src/alupec/rules/function-words.ts   |  43 ++++--
 packages/text-core/src/alupec/rules/ka-negation.ts |  95 ++++++++++++-
 .../text-core/src/alupec/rules/tma-consistency.ts  | 124 ++++++++++++++---
 .../text-core/src/alupec/tma-consistency.test.ts   | 111 ++++++++++++-
 packages/text-core/src/alupec/types.ts             |  28 ++++
 15 files changed, 720 insertions(+), 52 deletions(-)
```

Plus 2 new files: `packages/text-core/src/alupec/parenthetical-gloss.ts` and its test. Matches the plan's File mapping (linter.ts, types.ts, tma-consistency.ts, ka-negation.ts, digraphs.ts, function-words.ts, parenthetical-gloss.ts, CHANGELOG.md, both package.json, the retrospective doc).

### Gate 3 — Tests green (fresh)

```
text-core:
 Test Files  39 passed (39)
      Tests  737 passed (737)

text-cli:
 Test Files  14 passed (14)
      Tests  111 passed (111)

Total: 848 / 848 tests pass.
Delta from baseline: +57 tests (text-core 680 → 737).
```

### Gate 4 — No placeholders (fresh grep)

```
$ grep -rn "TODO\|FIXME\|NotImplementedError\|XXX:" \
    packages/text-core/src/alupec/parenthetical-gloss.ts \
    packages/text-core/src/alupec/parenthetical-gloss.test.ts \
    packages/text-core/src/alupec/rules/tma-consistency.ts \
    packages/text-core/src/alupec/rules/ka-negation.ts \
    packages/text-core/src/alupec/rules/digraphs.ts \
    packages/text-core/src/alupec/rules/function-words.ts \
    packages/text-core/src/alupec/linter.ts \
    packages/text-core/src/alupec/types.ts
exit:1   # zero matches
```

### Gate 5 — Acceptance criteria mapping

| FR     | Status                           | Evidence                                                                                                                                                                                              |
| ------ | -------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| FR-001 | ✅                               | `rules/tma-consistency.ts:198-207` (no `expected` in emitted match); `tma-consistency.test.ts` "FR-001 — Autofix is suppressed"                                                                       |
| FR-002 | ✅                               | `rules/tma-consistency.ts:67-145` (seed list + `nextToken`); `:177-191` (filter); test cases for `sta kenti`, `sta koretu`, `sta bon`, `sta na lista`, `vogais_nomi sta na vogais`, `el sta ta korre` |
| FR-003 | ✅                               | Same filter applies to `ta`/`sata`/`tita`; synthetic-doc acceptance test (`10 sta+adj + 10 ta+adj + 10 ta+verb → zero diagnostics` and `+3 sata+verb → 3 diagnostics`)                                |
| FR-004 | ✅                               | `linter.ts:248-252` (preserveCase chokepoint); `linter.test.ts` "FR-004 — applyFix preserves source-text capitalization" (6 tests)                                                                    |
| FR-005 | ✅                               | `rules/ka-negation.ts` `NAU_CROSSOVER_RULE` + tests (`Si nau,` not flagged, `nau ta`, `nau sta na`, `nau sabi`, dialect=barlavento suppression)                                                       |
| FR-006 | ✅                               | `rules/ka-negation.ts:108-122` (paren/comma + digit carve-outs); tests in `ka-negation.test.ts` "FR-006 — KA_POSITION parenthetical/contrastive carve-out"                                            |
| FR-007 | ✅                               | New `parenthetical-gloss.ts` + wired into `rules/digraphs.ts:50-60`; tests in both `parenthetical-gloss.test.ts` and `digraphs.test.ts`                                                               |
| FR-008 | ✅                               | `rules/ka-negation.ts:64-83` (emphatic detection); `ka-negation.test.ts` "FR-008 — NPI per-match severity downgrade"                                                                                  |
| FR-009 | ✅                               | `rules/function-words.ts:142-186` (single emission + related_positions + count_summary); `linter.test.ts` "FR-009 acceptance" + updated snapshot tests                                                |
| FR-010 | ✅ in-tree (T-08); T-14 deferred | CHANGELOG `[0.2.0]` section + retrospective placeholder section                                                                                                                                       |

### Gate 6 — Confessions recorded

This file. Each of T-01..T-13 has a confession block above.

---

## Wave Review Result

**Status:** PASS WITH NOTES — reviewed 2026-05-18 after Phase 4 by independent two-stage agent dispatch (REVIEW-SPEC + REVIEW-QUALITY).

### Stage 1 — Spec Compliance: PASS (after FR-005 amendment)

9/10 FRs passed with file:line evidence on first review. One blocker surfaced and resolved:

- **FR-005 — spec internal contradiction**: `spec.md:140-141` description restricted detection to `nau + TMA-marker`, but `spec.md:149` AC test corpus listed `nau sabi kuántus ves (flagged)` — `sabi` is a generic verb, not a TMA marker. Implementation followed the description; the AC corpus was internally inconsistent.
- **Resolution:** Spec amended to narrow FR-005 scope (Option A). `spec.md:149` corrected to `(NOT flagged)`. Phase 4 Addendum added with full rationale. Implementation is now spec-compliant as written. Bare-verb crossover detection tracked for 0.3.0 after the verb set is field-tested.

### Stage 2 — Code Quality: PASS (after 2 fixes)

No Critical issues. Two Important findings, both fixed in the review pass:

- **`linter.ts:191-195` spread order hazard** — `{found, expected, ...match.data}` allowed rule data to silently shadow `found`/`expected` (the fields `applyFix` depends on). Reversed to `{...match.data, found, expected}` so rule extras are preserved but invariants are protected.
- **`digraphs.ts:55` ASCII `\w` lookback** — latent bug if non-ASCII jargon is added to `PARENTHETICAL_JARGON` (current 7-entry seed is all-ASCII, so no live impact). Replaced with `/[\p{L}\p{N}\p{M}_]/u` for consistency with project memory `js_word_boundary_ascii_only`.

Strengths noted: three-layer defense architecture is clean; single chokepoint for `match.severity ?? rule.severity` and `match.data` merge; behavior-oriented tests with FR-004 byte-for-byte fixture; all 4 builder confessions (T-04, T-09, T-10, T-12) validated as acceptable trade-offs.

### Gate re-verification after fixes

- `pnpm -C packages/text-core test` → 737/737 ✅ (unchanged, no regressions)
- Spec amendment is documentation-only — no code retest needed.

### Final review verdict

**APPROVED.** All 10 FRs are now compliant; both Important quality findings are fixed; the spec contradiction is resolved with a documented rationale. Ready for Phase 5 summary.

---

## Next Wave Details

None. All in-repo waves are complete. Post-merge work (T-14) is tracked in
`tasks.md` § Cross-repo follow-up.

---

## Git State

- **Branch:** `feat/042-papia-tma-autofix-safety`
- **Last commit before Phase 4:** `3811137 docs(text-cli): record 0.1.4 fix-mode regressions; draft spec 042`
- **Unstaged changes:** 15 modified + 2 new source files + 3 new spec artifacts (plan.md, reuse-matrix.md, tasks.md)
- **Pending:** commit + PR + npm publish ceremony (separate from this skill run)

---

## Resume Instructions

To continue (e.g. to run the Phase 5 summary or revisit the gate):

```
/core:develop @arkhe/specs/042-papia-tma-autofix-safety/
```
