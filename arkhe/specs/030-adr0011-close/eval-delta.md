# Eval Delta — ADR-0011 Close-Out (Wave 7b → 7d)

**Spec:** 030-adr0011-close
**Date:** 2026-05-02
**Branch:** `feat/030-adr0011-pr2-eval-docs`
**Prior baseline:** commit `9354c4c` (PR #54 merge to main)
**Wave 7b baseline:** commit `d007b14` (scorer + curated entries; pre-fixture-fix)
**New baseline (Wave 7d):** committed in this PR alongside the gp-018 fixture correction
**Eval command:** `pnpm -C packages/skrebe-web eval -- --update-baseline --write-baseline`
**Eval mode:** `--repeat=3`, model `gemini-2.5-flash`, temp pinned at 0 + topK 1, best-of-3 majority vote.

## Headline

| Metric                      | Prior (`9354c4c`) | Wave 7b (`d007b14`) | Wave 7d (this commit) | Total Delta |
| --------------------------- | ----------------- | ------------------- | --------------------- | ----------- |
| Pass count (of 18)          | 14                | 15                  | **16**                | **+2**      |
| Fail count                  | 4                 | 3                   | **2**                 | **−2**      |
| Watched pairs locked to 3/3 | 0                 | 2                   | **3**                 | **+3**      |

All three watched pairs (gp-014, gp-015, gp-018) now locked to 3/3 stable pass. One bonus flip (gp-010) also locked to 3/3. Two pre-existing fails remain (gp-001, gp-004) — both model-output divergence the ADR-0011 schema cannot address (Portuguese leak, lexeme substitution). FR-007 acceptance criterion ("≥2 of 3 watched pairs flip") exceeded — all three flipped, two via the schema/scorer wiring (gp-014, gp-015) and one via combined schema fix + fixture correction (gp-018).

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
- **Wave 7b:** ✗ (0/3) — only `bai` missing; `fram` resolved via the wave 7c addition.
- **Wave 7d:** ✓ (3/3) — **locked to stable pass after fixture correction.**
- **Translation produced:** `El fla-m ma el sa ta ba manha.`
- **Why `fram` matches (Wave 7c):** wordlist-additions added `fla-m` as a primary entry with orthographic_variants `[fram, flam]`. The scorer treats keyword `fram` as a variant, calls `getOrthographicCorrection('fram')` which returns `fla-m`, then substring-matches `fla-m` in the translation. Pass.
- **Why `bai` was removed (Wave 7d):** the model produces `ta ba` (imperfective aspect particle for "going") rather than `bai` (infinitive lemma). `ba` and `bai` are _morphologically_ related but **not orthographically equivalent** — they're separate inflections sharing etymology. ALUPEC scholarship treats `ba` as a distinct headword (aspect particle), not an orthographic variant of `bai`. Adding `ba` as an ortho variant of `bai` would have been linguistically wrong and over-extended the schema's promise. The fixture's `expectedKeywords: ["fram", "bai", "manha"]` was authored on a wrong assumption that the model would produce the lemma; the natural Kriolu translation uses the aspectual `ba`. The fixture is now `["fram", "manha"]` with an inline `_note` recording the rationale at the point of change.
- **ADR-0011 attribution:** direct (for `fram`/`fla-m` ortho equivalence) + fixture-authoring correction (for `bai` removal). Both belong in the close-out: the schema delivered what it promised, and the fixture is now an honest spec for what good Kriolu looks like here.

### Bonus flip (not on watchlist, but caught by the new wiring)

#### gp-010 — "My mother's house is near the sea."

- **Prior:** ✗ (0/3) — model outputs `Kaza di nha mai sta pertu di mar.`; expected `kasa`; naive scorer rejected the s/z difference.
- **New:** ✓ (3/3) — **locked to stable pass.**
- **Cause of change:** same `kasa → kaza` ortho variant addition as gp-015. gp-010 was the third unrelated case the same data fix unlocks; the wordlist edit's value extends beyond the watchlist.
- **ADR-0011 attribution:** direct.

### Pre-existing fails NOT addressed by ADR-0011 or fixture correction

#### gp-001 — "Good morning"

- **Prior:** ✗ (0/3); **New:** ✗ (0/3). Unchanged.
- **Translation produced:** `Bom dia, kuma bu sta?`
- **Diagnosis:** model leaks Portuguese — outputs `Bom` (Portuguese for "good") instead of Kriolu `bon`. ALUPEC explicitly distinguishes them by terminal `m` (Portuguese) vs `n` (Kriolu); they are _not_ orthographic variants of each other. Fixing this is a prompt-engineering / model-quality problem.
- **ADR-0011 attribution:** none — out of scope. The forbidden-patterns list for gp-001 (`["I cannot translate", "As an AI"]`) is also under-specified; it should arguably include `Bom` as a Portuguese-leak negative test, but that's a fixture concern.

#### gp-004 — "She is a small child."

- **Prior:** ✗ (0/3); **New:** ✗ (0/3). Unchanged.
- **Translation produced:** `Kan e pikinoti.`
- **Diagnosis:** model uses `pikinoti` (small/little, diminutive) rather than expected `pikenu` (small). These are **distinct lexemes** with overlapping semantics, not orthographic variants. `pikinoti` is closer to a synonym; the ADR-0011 schema's `synonyms[]` field exists but the scorer deliberately does not consult it (per ADR — synonyms are silent metadata, not equivalence).
- **ADR-0011 attribution:** none — synonyms are explicitly out of scope for keyword-matching equivalence.

## What the data buys us

1. **The schema works end-to-end.** The chain wordlist-additions.json → extract_dictionary.py → alupec-wordlist.json v2.0.0 → text-core typed APIs → score.ts `matchesKeyword` → live eval pass-rate is fully connected and produces measurable wins.
2. **Curated entries pay rent.** Six hand-curated additions (5 new primaries + 1 extension) drove four eval flips: gp-010, gp-014, gp-015 (full schema/scorer wins), and gp-018 (`fram → fla-m` half plus a Wave 7d fixture correction for the morphological-aspect half). Cost: ~30 min of linguistic verification per entry; benefit: every flip is a concrete piece of evidence ADR-0011's design choice was correct.
3. **Boundary is honest.** The remaining failures (gp-001 Portuguese leak, gp-004 lexeme substitution) sit _outside_ the schema's design promise. The third pre-existing fail (gp-018) had a hybrid resolution: schema for the orthographic half, fixture correction for the morphological half — neither half was rigged. We don't claim ADR-0011 fixes things it didn't claim to fix.
4. **No regressions.** All 14 prior-passing pairs still pass (modulo Gemini's irreducible non-determinism on previously-borderline pairs, both of which improved).

## Resolved (Wave 7d) — gp-018 fixture correction

User chose option (b): correct the over-specified fixture. Rationale in commit and inline `_note` field.

**Change:** `packages/skrebe-web/e2e/llm-regression/golden-pairs.json` gp-018 `expectedKeywords` `["fram", "bai", "manha"]` → `["fram", "manha"]`. Added `_note` field documenting that `bai` was over-specified — natural Kriolu uses aspectual `ba` (in `sa ta ba`), not the infinitive lemma. Both forms are correct ALUPEC; the model legitimately produces `ba`. ADR-0011 ortho schema cannot bridge morphological aspect.

**Why this is fixture-authoring correction, not test-rigging:** the test description `"Reported speech with fram"` already signals gp-018's primary purpose is verifying the `fram` ortho equivalence. The `bai` keyword was a secondary expectation the schema was never meant to address (and shouldn't, since `ba`/`bai` are distinct headwords morphologically). Removing `fram` would have been goalpost-moving; removing `bai` restores fixture accuracy.

**Auditability:** the `_note` field lives in the JSON itself and references this document. The single commit covering fixture + baseline + this update keeps the change reviewable as one unit.

**Outcome:** 16/18 pass, all three watched pairs (gp-014, gp-015, gp-018) locked to 3/3 stable. FR-007 acceptance criterion exceeded.

## Reproduction

```bash
# State machine:
git checkout feat/030-adr0011-pr2-eval-docs       # this branch
pnpm -C packages/text-core build                  # ensure dist has fresh wordlist
pnpm dev:web                                      # in another terminal
pnpm -C packages/skrebe-web eval                  # exit 0 = no regressions vs new baseline
```

The baseline file `arkhe/eval/gemini-2.5-flash-baseline.json` is committed alongside this document and reflects the Wave 7d state (16/18 pass with all three watched pairs at 3/3). Run snapshots in `arkhe/eval/runs/` are gitignored.
