# TM sentence-level segmentation (G2)

**Status:** Draft — pending review
**Date:** 2026-07-08
**Branch:** `spec/tm-sentence-segmentation`
**Related:** TM feasibility spike ([`docs/skrebe/30-research/tm-feasibility-spike-2026-06-11.md`](../../skrebe/30-research/tm-feasibility-spike-2026-06-11.md), gap **G2**), PR #140 (`63e2070`, Phase 0/1), Theme 10 Tokenizer research ([`docs/skrebe/30-research/tokenizer-segmenter.md`](../../skrebe/30-research/tokenizer-segmenter.md))

## Problem

Translation Memory shipped, is live, and is **measured** — but at the wrong granularity. Both ingestion (`useTMIngestion`) and pre-translate lookup (`translateWithTM`) operate on **paragraph** units via `deriveSegments` (split on blank lines). A multi-sentence paragraph is one indivisible TM unit, so a single edited sentence inside an otherwise-identical paragraph yields **zero** fuzzy reuse for that whole paragraph.

The feasibility spike quantified the ceiling this imposes: on multi-sentence prose, **sentence-level segmentation roughly doubles reusable content, 25% → 50% (+25pp)**. The spike explicitly named G2 as the largest measured payoff and flagged the fix as "switch to the existing sentence segmenter" — which already exists and is exported.

### What already exists (do not rebuild)

- `segmentSentences(text): SentenceInfo[]` — `packages/text-core/src/tokenizer/segment-sentences.ts`, exported from the text-core barrel (`index.ts:226`), unit-tested. State-machine scan handling abbreviations, decimals, ellipsis, consecutive end-punctuation.
- The TM eval harness — `packages/skrebe-web/src/eval/tm/` (`cases.json`, `score-tm.ts`, `runner-tm.ts`, `score-tm.test.ts`) + `pnpm -C packages/skrebe-web eval:tm`. `score-tm.ts` **already models a sentence-level scoring mode** (`:175`) — it stands ready to measure this change. `score-tm.test.ts` is a plain `*.test.ts` (not `*.eval.test.ts`), so it runs in `test:web` as a standing regression guard.
- G3 (silent-ingestion-bail toast) and G4 (paragraph-count-drift → per-paragraph fallback) — both shipped in PR #140; **preserved and generalized** by this spec, not reopened.

### The one hard problem

The reuse gain requires sentence-level **entries in the store** (ingestion) _and_ sentence-level **querying** (lookup). Lookup is easy: it matches an English source sentence against the stored English `sourceNormalized`, so it needs no bilingual alignment. The difficulty is entirely on **ingestion**: to write an `(English sentence → Kriolu sentence)` pair we must pair each English sentence with its Kriolu translation, and a translator may **merge or split** sentences, so source/target sentence counts within an approved paragraph will not always match.

## Decisions

### D1: Ingestion — count-match, else paragraph fallback (no aligner)

On approval of a paragraph segment, segment the source paragraph and the target paragraph into sentences with `segmentSentences`:

- **Sentence counts equal** → write **N** positionally-paired sentence entries (`sentenceIndex 0..N-1`), each carrying the same paragraph `segmentId`.
- **Sentence counts differ** (merge/split) → fall back to today's behavior: **one** paragraph-level entry (`sentenceIndex` undefined).

No length-ratio aligner, no bilingual DP alignment — a mis-pairing would silently poison the TM, and the common case (sentences translate 1:1) is captured without one. The gain from the harder-to-align minority is left to a future spec if the eval shows it is worth it.

**The document-level `isAligned` paragraph-parity guard (`useTMIngestion.ts:129,149`) is unchanged.** It still gates whether approval writes anything at all and still fires the `not-aligned` skip toast (G3). The new sentence-count check is _intra-paragraph_, happens only after that guard passes, and **never blocks approval or toasts** — a per-paragraph count mismatch just means that one paragraph stores coarser (paragraph-level), which is strictly no worse than today.

### D2: Storage — additive `sentenceIndex`, content dedup unchanged, **no Dexie bump**

_(Corrected 2026-07-08 after reading `translation-memory.ts`: the live upsert dedup key is `sourceNormalized + bundleId`, not `[bundleId+segmentId]` as an earlier draft assumed. That changes this decision — it's simpler than first written and needs no schema migration.)_

- Add optional `sentenceIndex?: number` to `TMEntry` (`packages/text-core/src/tm/types.ts`), `UpsertTMInput` (`translation-memory.ts`), and `TMUpsertEntry` (`useTMIngestion.ts`). Stored as **provenance metadata only** (which sentence of the paragraph, `0..N-1`). Absent ⇒ paragraph-level entry (the legacy shape).
- **No Dexie schema/version change.** `sentenceIndex` is unindexed, and Dexie persists non-indexed object properties without a migration. The existing indexes (`sourceNormalized`, `[bundleId+segmentId]`, …) already cover every access path.
- **Upsert dedup is unchanged** — it keys on `sourceNormalized + bundleId` (`translation-memory.ts:34-38`), which is exactly right for sentence granularity: each sentence's normalized English source dedups within the bundle, and identical sentences collapse to one entry (correct for a TM, since `tmLookup` also keys on `sourceNormalized`).
- **`deleteBySegment(bundleId, segmentId)` must delete ALL matching entries** (today it deletes only `.first()` — `translation-memory.ts:107-115`). A paragraph now maps to **N** sentence entries sharing its `segmentId`; unapproval must clear all of them. **This is the one required storage-layer change.**
- **Lazy upgrade:** a legacy paragraph entry is not migrated; it keeps matching (coarser) and is superseded by sentence-level entries the next time its paragraph is re-approved. No destructive migration; old and new coexist indefinitely.

### D3: Lookup / pre-translate — splice (only unmatched sentences reach the LLM)

Rework `translateWithTM.ts` from paragraph-grained to sentence-grained:

1. Split each source paragraph into sentences (`segmentSentences`).
2. `tmLookup` per sentence (`tm/lookup.ts` unchanged — it's already pure over a query string).
3. Matched sentences are reused **verbatim**; only **unmatched** sentences are collected across the document and sent to the LLM.
4. Re-stitch: unmatched translations back into their sentence slots → sentences back into paragraphs → paragraphs back into the document.

This is what realizes the measured 25%→50% reuse. **Known, accepted risk:** sentence-boundary fluency of spliced output and loss of neighboring-sentence context for the LLM — a **noted follow-up**, out of scope here.

**G4 preserved at the finer grain:** if the LLM returns a different sentence count than was sent, fall back to translating each unmatched sentence individually (the existing anti-scramble recovery, now sentence-level rather than paragraph-level). The batched fast path is kept only when the returned count matches.

`tm/lookup.ts`, `tm/fuzzy.ts`, and the `/api/translate` route are unchanged. No prompt or XML-envelope change ⇒ prompt-cache invariance (ADR-0021) is intact.

### D4: Surface (gutter) — minimal, paragraph-line aggregate

The CM6 TM gutter (`lib/editor/tm-gutter.ts`) stays a **paragraph-line** gutter. Per paragraph it shows an **aggregate** coverage marker — the best band across the paragraph's matched sentences, visually distinguished as **partial** when at least one sentence is un-matched. Hover lists the per-sentence `source → target` matches.

**Deferred (out of scope):** per-sentence inline highlighting inside the target editor. This keeps the surface change small while the reuse engine goes sentence-level; it can be its own follow-up once the engine and eval land.

### D5: Eval gate — reuse-delta + no-regression + corpus expansion

Extend `packages/skrebe-web/src/eval/tm/cases.json` with **multi-sentence fixtures** that exercise the new paths:

- partial-coverage splice (some sentences hit, some miss);
- intra-paragraph count-match (source and target split evenly → N sentence entries);
- count-mismatch fallback (source/target sentence counts differ → paragraph entry).

Merge gate, asserted by `score-tm.test.ts` (which runs in `test:web`):

1. **Reuse improves:** sentence-level reuse **strictly beats** paragraph-level on the new multi-sentence cases (direction-checked; ~+25pp expected per the spike, not a hard pinned number).
2. **No regression:** existing single-sentence cases keep recall/precision **unchanged at threshold 0.75** (the spike's validated default).
3. Both assertions are standing guards, not one-off measurements.

## Architecture / units touched

| Package         | File                                                      | Change                                                                                                                                                             |
| --------------- | --------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `text-core`     | `tm/types.ts`                                             | add `sentenceIndex?: number` to `TMEntry`                                                                                                                          |
| `text-core`     | (new) `tm/align.ts` or inline in ingestion                | small `alignSentencePairs(src, tgt)` helper: equal counts → paired sentences; else → single paragraph pair. Pure, unit-tested.                                     |
| `skrebe-editor` | `hooks/useTMIngestion.ts` (+ test)                        | D1 — per-paragraph sentence split + count-match write; `TMUpsertEntry` gains `sentenceIndex`; intra-paragraph mismatch never toasts                                |
| `skrebe-web`    | `lib/storage/translation-memory.ts` (+ test)              | D2 — `UpsertTMInput` gains `sentenceIndex` (passed through); `deleteBySegment` deletes **all** `[bundleId+segmentId]` matches (was `.first()`). No `db.ts` change. |
| `skrebe-web`    | `services/translateWithTM.ts`                             | D3 — sentence-grained lookup + splice + sentence-level G4 fallback                                                                                                 |
| `skrebe-web`    | `lib/editor/tm-gutter.ts`                                 | D4 — paragraph aggregate band + partial state + per-sentence hover                                                                                                 |
| `skrebe-web`    | `src/eval/tm/{cases.json, score-tm.ts, score-tm.test.ts}` | D5 — multi-sentence fixtures + gate assertions                                                                                                                     |

**No API-route change, no prompt change, no bundle-schema change.** TMX export (`tmx-export.ts`) and the spec-057 TM panel consume entries generically, so sentence-level entries flow through them unchanged (finer-grained rows only).

## Non-goals (explicit)

- **Sentence-boundary fluency** of spliced output / neighbor-context prompting — noted follow-up (D3 risk).
- **Bilingual sentence aligners** (Gale-Church, length-ratio DP) — rejected in D1; a future spec only if eval justifies it.
- **The rest of the Kriolu Tokenizer (Theme 10)** — clitic/particle/MWE-aware _word_ tokenization. This spec consumes only `segmentSentences`.
- **Per-sentence inline target highlighting** — deferred in D4.
- **`papia.tm.json` FS portability (G6)** and the threshold slider (G5) — separate remaining TM items.
- **Destructive migration** of the existing TM corpus — rejected in D2 (lazy upgrade instead).

## Rollout / waves (indicative — finalized by writing-plans)

1. `text-core` — `sentenceIndex` on `TMEntry` + `alignSentencePairs` helper (+ tests).
2. `skrebe-web` storage — `sentenceIndex` passthrough + `deleteBySegment` deletes all matches (+ tests). No Dexie bump.
3. `skrebe-editor` — sentence-level ingestion with count-match fallback (+ hook test).
4. `skrebe-web` — sentence-grained `translateWithTM` splice + G4-at-sentence fallback (+ tests).
5. `skrebe-web` — gutter aggregate surface + eval corpus expansion + gate assertions.

**Effort:** ~M–L, single spec.

## Open questions

_None blocking._ Fluency of spliced output is a deliberate, acknowledged follow-up rather than an unknown.
