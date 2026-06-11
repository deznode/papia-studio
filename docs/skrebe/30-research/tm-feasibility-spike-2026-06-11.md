# Translation Memory — End-to-End Feasibility Spike

**Date:** 2026-06-11
**Type:** Research / spike (single session)
**Question:** Trace the full TM path (approved segment → ingestion → lookup → suggestion surface), flag every gap, and produce a phased implementation plan.

---

## TL;DR — the premise inverted

**Translation Memory is not unbuilt. It shipped in PR #35 + #41** (around the Next.js 15→16 era) and is **live in production today**: the AI Draft button consults TM before every LLM call, segment approval writes TM entries, and matched paragraphs render colored gutter dots. Full unit-test coverage exists across all layers.

The project then moved on to ~17 dictionary/glossary/proofread specs and **never came back to measure or harden TM.** So the real state is:

> **TM is shipped, unmeasured, undiscoverable, and silently fragile.** The "learning loop" exists mechanically, but nobody knows if it's any good — there is no eval corpus — and several silent-failure paths likely make it feel broken in real editing.

The stale roadmap note ("Theme 1 TM + Eval Plan — ready for implementation") and backlog Theme 1 should be re-scoped from **build** to **measure + harden + surface**.

---

## The path, traced (all confirmed at source)

### 1. Storage — ✅ exists

- Dexie `translationMemory` table, schema **v5** (`db.ts`). Indexes: `sourceNormalized`, `bundleId`, `[bundleId+segmentId]`, `createdAt`, `updatedAt`.
- `TranslationMemoryService` CRUD wrapper: `packages/skrebe-web/src/lib/storage/translation-memory.ts`.
- Portability snapshot field `DocumentBundle.translationMemory?: TMEntry[]` (separate from the live table) for bundle export/import.

### 2. Ingestion (approval → TM write) — ✅ exists, ⚠️ silently fragile

- `Cmd/Ctrl+Shift+A` → `approveSegment` → `onReviewEvent({type:"approved"})` → `useTMIngestion.handleApproval` → `tmService.upsert({confidence:1.0, approved:true})`.
- `packages/skrebe-editor/src/hooks/useTMIngestion.ts`.

### 3. Pre-translate lookup — ✅ exists, ⚠️ index-fragile

- AI Draft → `TranslationMemoryService.getAll()` → `translateWithTM()` → per-paragraph `tmLookup` (exact then fuzzy, word-level Levenshtein, threshold 0.75) → unmatched paragraphs batched to the LLM → stitched back by index.
- `packages/skrebe-web/src/services/translateWithTM.ts`, `packages/text-core/src/tm/{lookup,fuzzy}.ts`.

### 4. Suggestion surface — ✅ exists, ⚠️ undiscoverable

- CM6 gutter `StateField` renders band-colored dots in the target editor after an AI Draft; hover shows `source → target`.
- `packages/skrebe-web/src/lib/editor/tm-gutter.ts`.

### 5. Export — ✅ exists

- TMX import/export: `packages/skrebe-web/src/lib/storage/tmx-export.ts`.

---

## Gaps, ranked

| #      | Gap                                                                                                                                                                                                                                                                               | Severity     | Why it matters                                                                                                                                           |
| ------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------ | -------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **G1** | **No TM eval corpus.** PR #41 claimed an "eval harness" but there is no `tm-pairs.json` analogous to `proofread-pairs.json`. Hit-rate/quality is entirely unmeasured.                                                                                                             | **High**     | The whole point of Theme 1 was the _measurement + learning loop_. Without an eval we can't tune threshold, justify the Tokenizer, or detect regressions. |
| **G2** | **Paragraph-only granularity.** Both ingestion and lookup use `deriveSegments` (splits on blank lines). A multi-sentence paragraph is one TM unit → near-zero fuzzy reuse for real prose.                                                                                         | **High**     | This is the quality ceiling. Confirms the **Tokenizer (Theme 10)** dependency: sentence-level segmentation is what makes fuzzy matching actually hit.    |
| **G3** | **Silent ingestion failure on misalignment.** `handleApproval` bails with only a `console.warn` when source/target paragraph counts differ (common after splitting/merging paragraphs).                                                                                           | **High**     | User approves a segment, expects it remembered, nothing happens, no UI feedback. Erodes trust in the feature invisibly.                                  |
| **G4** | **Index-positional LLM remap.** `translateWithTM` Phase 2 maps LLM output back to source paragraphs by array index, assuming the LLM returns exactly `unmatchedIndices.length` paragraphs in order. If the LLM merges/splits, the mapping silently corrupts (off-by-one cascade). | **Med–High** | A real correctness bug that produces scrambled translations with no error.                                                                               |
| **G5** | **`fuzzyThreshold` dead-ended.** `translateWithTM` accepts it; `EditorView`/`page.tsx` never pass a user value; no Settings slider. Hardcoded 0.75.                                                                                                                               | **Med**      | Users can't trade recall vs precision; can't recover from a bad default.                                                                                 |
| **G6** | **`papia.tm.json` FS portability not consumed.** Schema exists in `text-core/src/config/papia-tm-schema.ts`; no loader/merger in skrebe-web.                                                                                                                                      | **Med**      | FS-mode (folder) projects can't persist/share TM portably — breaks the curator hand-off story for the local-first path.                                  |
| **G7** | **Undiscoverable UX.** TM only surfaces as gutter dots after an AI Draft. No TM panel, no entry count, no browse/manage surface, no per-paragraph "insert from memory."                                                                                                           | **Med**      | A learning loop nobody can see doesn't feel like a feature.                                                                                              |
| **G8** | `getAll()` loads the entire table into memory for fuzzy search.                                                                                                                                                                                                                   | **Low**      | Perf concern only at large corpora; fine for now.                                                                                                        |
| **G9** | No `(sourceLanguage, targetLanguage)` index.                                                                                                                                                                                                                                      | **Low**      | Only en→kea exists today. Defer until a 2nd pair appears.                                                                                                |

---

## Verdict

**Do not "build TM." Measure it, harden the silent-failure paths, then decide on the Tokenizer.** The biggest risk is not missing functionality — it's that a shipped feature is quietly untrustworthy and unmeasured.

The single highest-leverage next move is **G1 (the eval corpus)**, because it is the prerequisite that lets every other decision (threshold, Tokenizer ROI, regression safety) be made on evidence instead of intuition — and it mirrors the proven `eval:proofread` harness pattern already in the repo.

---

## Phased plan

### Phase 0 — Measure (unblocks everything) ✅ DONE 2026-06-11

- Built the harness at `packages/skrebe-web/src/eval/tm/` (`cases.json`, `score-tm.ts`, `runner-tm.ts`, `score-tm.test.ts`) + `pnpm -C packages/skrebe-web eval:tm`. **Pure & offline** — `tmLookup` matches the _English source_ (`sourceNormalized`), so the corpus is English source + controlled perturbations (typo / reorder / synonym / inflection / padding / distractor); no LLM, no Kriolu authoring. The deterministic scorer test runs in `test:web` as a continuous regression guard.

**Measured results** (12 entries · 14 queries · 4 segmentation cases):

| Threshold | Recall   | Precision | Note                                               |
| --------- | -------- | --------- | -------------------------------------------------- |
| 0.70      | 100%     | 100%      |                                                    |
| **0.75**  | **100%** | **100%**  | the hardcoded default — empirically the sweet spot |
| 0.85      | 90%      | 100%      | reorder case (score 0.80) drops out                |
| 0.95      | 20%      | 100%      | only exact matches survive                         |

- **Threshold 0.75 is empirically validated** as the right default — perfect recall+precision; recall degrades above it. A future user threshold slider (G5) should operate roughly in [0.70, 0.85].
- **Tokenizer ROI is concrete: sentence-level segmentation doubles reuse, 25% → 50% (+25pp)** of reusable content on multi-sentence paragraphs. This is the evidence that **G2 / Theme 10 is worth doing** — paragraph-only matching throws away half the reusable content the moment a paragraph has more than one sentence.
- Band distribution of correct matches: 2× 100%, 7× 85-94%, 1× 75-84% (most near-matches are high-confidence).

**Verdict carried forward:** segmentation (G2) has the largest measured payoff; the silent-failure fixes (G3/G4) are correctness, not measurement, and should land before any reuse-rate is trusted in the wild.

### Phase 1 — Harden silent failures (correctness) ✅ DONE 2026-06-11

- **G3 fixed**: `useTMIngestion` reports a typed skip (`not-aligned` / `segment-not-found` / `paragraph-missing`) via an `onSkip` callback, threaded through `useSkrebeController` as `onTMIngestionSkipped`; the editor host toasts at the moment of approval (complements the passive "TM paused" chip). Hook test added (4 cases).
- **G4 fixed**: `translateWithTM` keeps the batched fast path only when the LLM's returned paragraph count matches; on drift it recovers by translating each unmatched paragraph individually (unambiguous mapping) instead of the silent index-positional remap. Fallback + fast-path tests added.
- Commit `d4e4657`. Full suites green (skrebe-editor 70, skrebe-web 1517).

### Phase 2 — Surface + control (UX) `~1–2 sessions`

- G7: TM panel (count, browse, manage, delete) + per-paragraph "insert from memory."
- G5: wire `fuzzyThreshold` to a Settings slider.

### Phase 3 — Segmentation upgrade (the quality ceiling) `gated by Phase 0`

- If Phase 0 shows a large reuse delta: build the **Kriolu Tokenizer (Theme 10)** sentence segmenter and switch ingestion + lookup to sentence-level units. This is the real unlock for fuzzy reuse and also benefits linting + the knowledge graph.

### Phase 4 — Portability `opportunistic`

- G6: consume/emit `papia.tm.json` in the FS adapter so folder projects round-trip TM.

---

## Key files

- `packages/text-core/src/tm/{types,lookup,fuzzy,index}.ts` — matching layer
- `packages/text-core/src/bundle/segments.ts` — `deriveSegments` / `reconcileSegments` (paragraph-level)
- `packages/text-core/src/config/papia-tm-schema.ts` — `papia.tm.json` (unconsumed)
- `packages/skrebe-web/src/services/translateWithTM.ts` — pre-translate orchestrator (G4 here)
- `packages/skrebe-web/src/lib/storage/translation-memory.ts` — Dexie service
- `packages/skrebe-web/src/lib/editor/tm-gutter.ts` — gutter suggestion surface
- `packages/skrebe-editor/src/hooks/useTMIngestion.ts` — approval→write (G3 here)
- `packages/skrebe-web/src/components/EditorView.tsx` — AI Draft entry point
- Provenance: PR #35 (`81213e8`), PR #41 (`95d9d13`)
