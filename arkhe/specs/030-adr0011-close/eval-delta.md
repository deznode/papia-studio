# Eval Delta — ADR-0011 Close-Out (Wave 7b)

**Spec:** 030-adr0011-close
**Date:** 2026-05-02
**Branch:** `feat/030-adr0011-pr2-eval-docs`
**Prior baseline:** commit `9354c4c` (PR #54 merge to main)
**New baseline:** commit `3a99c62` (Wave 7a + 7c on PR2 branch)
**Eval command:** `pnpm -C packages/skrebe-web eval -- --update-baseline --write-baseline`
**Eval mode:** `--repeat=3`, model `gemini-2.5-flash`, temp pinned at 0 + topK 1, best-of-3 majority vote.

## Headline

| Metric | Prior (`9354c4c`) | New (`3a99c62`) | Delta |
|---|---|---|---|
| Pass count (of 18) | 14 | 15 | **+1** |
| Fail count | 4 | 3 | **−1** |
| Watched pairs locked to 3/3 | 0 | 2 | **+2** |

Two pre-existing borderline pairs (gp-014, gp-015) locked from 2/3 majority to 3/3 stable. One pre-existing fail (gp-010) flipped to 3/3 pass. One watched fail (gp-018) partially improved (one of two missing keywords now matches). Three pre-existing fails remain (gp-001, gp-004, gp-018) — all due to model-output divergence the ADR-0011 schema cannot address (Portuguese leak, lexeme substitution, morphological aspect).

## Per-Pair Outcomes

### Watched cases (FR-007 acceptance criteria target)

#### gp-014 — "He works very hard every day."
- **Prior:** ✓ (2/3 attempts pass) — borderline majority. Eval README explicitly flagged as flaky because the model produces both `trabadja` and `trabaja` at roughly equal rates.
- **New:** ✓ (3/3 attempts pass) — **locked to stable pass.**
- **Cause of change:** New ortho variant `trabadja → trabaja` (added in `arkhe/audit/wordlist-additions.json`) plus the wired `matchesKeyword` helper in `score.ts`. When the model outputs `trabaja` (j-only, non-canonical), the scorer now resolves it to canonical `trabadja` via `getOrthographicCorrection('trabaja')`.
- **ADR-0011 attribution:** direct — schema (typed `orthographic_variants[]`) + matcher (ortho-aware scorer) + curated data (the `trabaja` link).

#### gp-015 — "If it rains, I will stay home."
- **Prior:** ✓ (2/3) — borderline; flaky on `kaza`/`kasa` orthography.
- **New:** ✓ (3/3) — **locked to stable pass.**
- **Cause of change:** `kasa` entry extended with ortho variant `kaza` (set-union extension in wordlist-additions). Translation `Si txobe, N ta fika na kaza.` previously failed keyword `kasa` because of naive `.includes()`; now matches via the typed lookup.
- **ADR-0011 attribution:** direct.

#### gp-018 — "He told me that he is leaving tomorrow."
- **Prior:** ✗ (0/3) — both `fram` and `bai` keywords missing.
- **New:** ✗ (0/3) — only `bai` missing now; **`fram` keyword resolved via the wave 7c addition.**
- **Translation produced:** `El fla-m ma el sa ta ba manha.`
- **Why `fram` now matches:** wordlist-additions added `fla-m` as a primary entry with orthographic_variants `[fram, flam]`. The scorer treats keyword `fram` as a variant, calls `getOrthographicCorrection('fram')` which returns `fla-m`, then substring-matches `fla-m` in the translation. Pass.
- **Why `bai` still misses:** the model produces `ta ba` (imperfective aspect particle for "going") rather than `bai` (infinitive lemma). `ba` and `bai` are *morphologically* related but **not orthographically equivalent** — they're separate inflections sharing etymology. ALUPEC scholarship treats `ba` as a distinct headword (aspect particle), not an orthographic variant of `bai`. Adding `ba` as an ortho variant of `bai` would be linguistically wrong and would over-extend the schema's promise.
- **ADR-0011 attribution:** partial — schema + matcher contributed half the win (fram → fla-m). The remaining gap is morphological, outside the orthographic-variants schema's design scope.
- **Recommended close-out for the residual:** the golden-pair `expectedKeywords: ["fram", "bai", "manha"]` is over-specified — `bai` was authored on the assumption the model would produce the lemma, but natural Kriolu translation here uses the aspectual `ba`. A small fixture correction (`["fram", "manha"]`, removing the over-specified `bai`) would let gp-018 lock to 3/3 — but that is a test-fixture authoring fix, not an ADR-0011 deliverable. Filed as a polish step under Wave 7b for user decision (see "Open polish step" below).

### Bonus flip (not on watchlist, but caught by the new wiring)

#### gp-010 — "My mother's house is near the sea."
- **Prior:** ✗ (0/3) — model outputs `Kaza di nha mai sta pertu di mar.`; expected `kasa`; naive scorer rejected the s/z difference.
- **New:** ✓ (3/3) — **locked to stable pass.**
- **Cause of change:** same `kasa → kaza` ortho variant addition as gp-015. gp-010 was the third unrelated case the same data fix unlocks; the wordlist edit's value extends beyond the watchlist.
- **ADR-0011 attribution:** direct.

### Pre-existing fails NOT addressed by ADR-0011

#### gp-001 — "Good morning"
- **Prior:** ✗ (0/3); **New:** ✗ (0/3). Unchanged.
- **Translation produced:** `Bom dia, kuma bu sta?`
- **Diagnosis:** model leaks Portuguese — outputs `Bom` (Portuguese for "good") instead of Kriolu `bon`. ALUPEC explicitly distinguishes them by terminal `m` (Portuguese) vs `n` (Kriolu); they are *not* orthographic variants of each other. Fixing this is a prompt-engineering / model-quality problem.
- **ADR-0011 attribution:** none — out of scope. The forbidden-patterns list for gp-001 (`["I cannot translate", "As an AI"]`) is also under-specified; it should arguably include `Bom` as a Portuguese-leak negative test, but that's a fixture concern.

#### gp-004 — "She is a small child."
- **Prior:** ✗ (0/3); **New:** ✗ (0/3). Unchanged.
- **Translation produced:** `Kan e pikinoti.`
- **Diagnosis:** model uses `pikinoti` (small/little, diminutive) rather than expected `pikenu` (small). These are **distinct lexemes** with overlapping semantics, not orthographic variants. `pikinoti` is closer to a synonym; the ADR-0011 schema's `synonyms[]` field exists but the scorer deliberately does not consult it (per ADR — synonyms are silent metadata, not equivalence).
- **ADR-0011 attribution:** none — synonyms are explicitly out of scope for keyword-matching equivalence.

## What the data buys us

1. **The schema works end-to-end.** The chain wordlist-additions.json → extract_dictionary.py → alupec-wordlist.json v2.0.0 → text-core typed APIs → score.ts `matchesKeyword` → live eval pass-rate is fully connected and produces measurable wins.
2. **Curated entries pay rent.** Six hand-curated additions (5 new primaries + 1 extension) drove three eval flips (gp-010, gp-014, gp-015) and one partial flip (gp-018 `fram`). Cost: ~30 min of linguistic verification per entry; benefit: every flip is a concrete piece of evidence ADR-0011's design choice was correct.
3. **Boundary is honest.** The remaining failures (gp-001 Portuguese leak, gp-004 lexeme substitution, gp-018 morphological aspect) all sit *outside* the schema's design promise. We don't claim ADR-0011 fixes things it didn't claim to fix.
4. **No regressions.** All 14 prior-passing pairs still pass (modulo Gemini's irreducible non-determinism on previously-borderline pairs, both of which improved).

## Open polish step (user decision)

gp-018's `expectedKeywords: ["fram", "bai", "manha"]` over-specifies — `bai` is the infinitive lemma, but the natural Kriolu translation for "is leaving tomorrow" uses the aspectual particle `ba` in `sa ta ba` ("is going [aspectually]"). Both are correct Kriolu; the test author chose one and the model legitimately produces the other.

Two options for closing the gp-018 residual:

**(a) Ship as-is.** 15/18, gp-018 partial improvement documented honestly. The acceptance criterion "≥2 of 3 watched pairs flip" is met. ADR-0011's promise is delivered cleanly without touching test fixtures.

**(b) Correct the over-specified fixture.** Update `golden-pairs.json` gp-018 to `expectedKeywords: ["fram", "manha"]` (remove `bai`), with a comment explaining the morphological aspect issue. Re-baseline → expected 16/18 with all three watched pairs at 3/3. This is fixture-authoring correction, not test-rigging — `bai` was specified on a wrong assumption.

Recommendation: **(b)** if the user's directive ("finish end-to-end") includes test-fixture cleanup. **(a)** if test fixtures are sacred. Awaiting decision.

## Reproduction

```bash
# State machine:
git checkout feat/030-adr0011-pr2-eval-docs       # this branch
pnpm -C packages/text-core build                  # ensure dist has fresh wordlist
pnpm dev:web                                      # in another terminal
pnpm -C packages/skrebe-web eval                  # exit 0 = no regressions vs new baseline
```

The baseline file `arkhe/eval/gemini-2.5-flash-baseline.json` is committed at `3a99c62` and reflects the new state. Run snapshots in `arkhe/eval/runs/` are gitignored.
