# TM sentence-level segmentation (G2) — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Switch Translation Memory ingestion and pre-translate lookup from paragraph units to the existing sentence segmenter, raising fuzzy reuse on multi-sentence prose (spike-measured 25% → 50%).

**Architecture:** A pure text-core helper (`alignSentencePairs`) pairs a source paragraph's sentences with its target's _only_ when their sentence counts match (else one whole-paragraph pair — no aligner). Ingestion writes N sentence-grained TM entries per approved paragraph; lookup splits each source paragraph into sentences, reuses TM-matched sentences verbatim, and sends only unmatched sentences to the LLM (splice), re-stitching sentence→paragraph→document. Storage is additive: a `sentenceIndex` provenance field, no Dexie version bump; `deleteBySegment` is widened to clear all sentence rows of a paragraph.

**Tech Stack:** TypeScript (strict), Vitest, Dexie (IndexedDB), CodeMirror 6, React 19. Monorepo packages: `@papia/text-core`, `packages/skrebe-editor`, `packages/skrebe-web`.

**Spec:** [`docs/superpowers/specs/2026-07-08-tm-sentence-level-segmentation-design.md`](../specs/2026-07-08-tm-sentence-level-segmentation-design.md) · **Branch:** `spec/tm-sentence-segmentation` · **PR:** #155

## Global Constraints

- **No Dexie schema/version bump.** `sentenceIndex` is an unindexed property; the DB stays at v11. (Spec D2)
- **No destructive migration.** Legacy paragraph-level entries are never rewritten; they coexist and are superseded lazily on re-approval. (Spec D2)
- **Count-match ingestion only — no bilingual aligner.** Sentence counts equal → paired sentence entries; unequal → one paragraph entry. (Spec D1)
- **Prompt-cache invariance (ADR-0021).** `/api/translate`, `tm/lookup.ts`, `tm/fuzzy.ts`, and all prompts/XML envelopes are unchanged. (Spec D3)
- **`build:core` before dependents.** `@papia/text-core` must be rebuilt (`pnpm build:core`) before `skrebe-editor`/`skrebe-web` see new exports.
- **Commits:** conventional, lowercase subject (commitlint rejects a leading all-caps token). Scopes: `text-core`, `skrebe-editor`, `skrebe-web` (the latter two warn as non-enum but pass). No Claude attribution in commit bodies is **not** required here — repo convention adds `Co-Authored-By: Claude Opus 4.8 (1M context) <noreply@anthropic.com>`.
- **Testing:** `pnpm -C packages/<pkg> test` (Vitest `run`). Eval: `pnpm -C packages/skrebe-web eval:tm`. No wall-clock budgets in unit tests (CLAUDE.md).

---

## File Structure

| File                                                                            | Responsibility                                                                              | Wave |
| ------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------- | ---- |
| `packages/text-core/src/tm/types.ts`                                            | `TMEntry` + `sentenceIndex?`                                                                | 1    |
| `packages/text-core/src/tm/align.ts` (new)                                      | `alignSentencePairs`, `SentencePair` — pure count-match pairing                             | 1    |
| `packages/text-core/src/tm/align.test.ts` (new)                                 | align unit tests                                                                            | 1    |
| `packages/text-core/src/tm/index.ts` + `src/index.ts`                           | barrel exports                                                                              | 1    |
| `packages/skrebe-web/src/lib/storage/translation-memory.ts`                     | `sentenceIndex` passthrough; `deleteBySegment` deletes all matches                          | 2    |
| `packages/skrebe-web/src/lib/storage/translation-memory.test.ts` (new/extend)   | storage unit tests                                                                          | 2    |
| `packages/skrebe-editor/src/hooks/useTMIngestion.ts`                            | sentence-grained ingestion (count-match)                                                    | 3    |
| `packages/skrebe-editor/src/hooks/useTMIngestion.test.ts` (extend)              | ingestion tests                                                                             | 3    |
| `packages/skrebe-web/src/services/translateWithTM.ts`                           | sentence-grained splice + sentence-level G4 fallback + per-paragraph aggregate band/partial | 4    |
| `packages/skrebe-web/src/services/translateWithTM.test.ts` (extend)             | lookup/splice tests                                                                         | 4    |
| `packages/skrebe-web/src/lib/editor/tm-gutter.ts` + `components/EditorView.tsx` | `partial` marker state + wiring                                                             | 5    |
| `packages/skrebe-web/src/eval/tm/{score-tm.ts, cases.json, score-tm.test.ts}`   | real segmenter + expanded corpus + gate                                                     | 5    |

---

## Wave 1 — text-core: `sentenceIndex` + `alignSentencePairs`

### Task 1.1: Add `sentenceIndex` to `TMEntry`

**Files:**

- Modify: `packages/text-core/src/tm/types.ts`

**Interfaces:**

- Produces: `TMEntry.sentenceIndex?: number` — consumed by Waves 2–4.

- [ ] **Step 1: Add the field**

In `packages/text-core/src/tm/types.ts`, inside `interface TMEntry`, after the `segmentId?: string` field, add:

```ts
  /**
   * 0-based index of this sentence within its source paragraph, when the entry
   * is sentence-grained (G2). Absent ⇒ a whole-paragraph entry (legacy shape).
   * Provenance/debug only — not an index or dedup key.
   */
  sentenceIndex?: number;
```

- [ ] **Step 2: Build to verify types**

Run: `pnpm build:core`
Expected: build succeeds (additive optional field, no consumer breaks).

- [ ] **Step 3: Commit**

```bash
git add packages/text-core/src/tm/types.ts
git commit -m "feat(text-core): add optional sentenceIndex to TMEntry (G2)"
```

### Task 1.2: `alignSentencePairs` helper

**Files:**

- Create: `packages/text-core/src/tm/align.ts`
- Create: `packages/text-core/src/tm/align.test.ts`
- Modify: `packages/text-core/src/tm/index.ts`, `packages/text-core/src/index.ts`

**Interfaces:**

- Consumes: `segmentSentences` from `../tokenizer/segment-sentences.js`.
- Produces:
  - `interface SentencePair { source: string; target: string; sentenceIndex?: number }`
  - `function alignSentencePairs(sourcePara: string, targetPara: string): SentencePair[]` — Wave 3 consumes this.

- [ ] **Step 1: Write the failing test**

Create `packages/text-core/src/tm/align.test.ts`:

```ts
import { describe, expect, it } from "vitest";
import { alignSentencePairs } from "./align.js";

describe("alignSentencePairs", () => {
  it("pairs sentences positionally when counts match (>= 2)", () => {
    const pairs = alignSentencePairs(
      "The clinic opens at eight. Payment is cash only.",
      "Klinika ta abri oitu ora. Pagamentu na dinheru sô."
    );
    expect(pairs).toEqual([
      {
        source: "The clinic opens at eight.",
        target: "Klinika ta abri oitu ora.",
        sentenceIndex: 0,
      },
      {
        source: "Payment is cash only.",
        target: "Pagamentu na dinheru sô.",
        sentenceIndex: 1,
      },
    ]);
  });

  it("falls back to one whole-paragraph pair when counts differ", () => {
    const pairs = alignSentencePairs(
      "It rained. We stayed home. The road flooded.",
      "Txobe txeu i nu fika na kasa." // 1 target sentence vs 3 source
    );
    expect(pairs).toEqual([
      {
        source: "It rained. We stayed home. The road flooded.",
        target: "Txobe txeu i nu fika na kasa.",
      },
    ]);
    expect(pairs[0]!.sentenceIndex).toBeUndefined();
  });

  it("returns a whole-paragraph pair for a single-sentence paragraph", () => {
    const pairs = alignSentencePairs(
      "The doctor will see you now.",
      "Duturu ta odjau gosi."
    );
    expect(pairs).toHaveLength(1);
    expect(pairs[0]!.sentenceIndex).toBeUndefined();
    expect(pairs[0]!.source).toBe("The doctor will see you now.");
  });
});
```

- [ ] **Step 2: Run to verify it fails**

Run: `pnpm -C packages/text-core test -- align`
Expected: FAIL — `Cannot find module './align.js'`.

- [ ] **Step 3: Implement `align.ts`**

Create `packages/text-core/src/tm/align.ts`:

```ts
import { segmentSentences } from "../tokenizer/segment-sentences.js";

/**
 * One aligned source↔target unit for TM ingestion.
 *
 * `sentenceIndex` is set (0-based) for sentence-grained pairs; undefined for a
 * whole-paragraph pair (the count-mismatch / single-sentence fallback).
 */
export interface SentencePair {
  source: string;
  target: string;
  sentenceIndex?: number;
}

/**
 * Pair a source paragraph's sentences with its target translation's, using the
 * count-match strategy (spec G2, D1) — deliberately NO bilingual aligner.
 *
 * - Both paragraphs segment into the SAME number of sentences (and there is
 *   more than one) → pair positionally, `sentenceIndex` 0..N-1.
 * - Otherwise (counts differ, or a single sentence) → ONE whole-paragraph pair
 *   with `sentenceIndex` undefined (identical to pre-G2 behavior).
 *
 * Pure; no I/O.
 */
export function alignSentencePairs(
  sourcePara: string,
  targetPara: string
): SentencePair[] {
  const src = segmentSentences(sourcePara);
  const tgt = segmentSentences(targetPara);
  if (src.length >= 2 && src.length === tgt.length) {
    return src.map((s, i) => ({
      source: s.text,
      target: tgt[i]!.text,
      sentenceIndex: i,
    }));
  }
  return [{ source: sourcePara, target: targetPara }];
}
```

- [ ] **Step 4: Export from barrels**

In `packages/text-core/src/tm/index.ts`, append:

```ts
export { alignSentencePairs } from "./align.js";
export type { SentencePair } from "./align.js";
```

In `packages/text-core/src/index.ts`, after the existing `export { tmLookupExact, tmLookup, tmLookupFuzzy } from "./tm/index.js";` line, add:

```ts
export { alignSentencePairs } from "./tm/index.js";
export type { SentencePair } from "./tm/index.js";
```

- [ ] **Step 5: Run tests + build**

Run: `pnpm -C packages/text-core test -- align && pnpm build:core`
Expected: PASS; build succeeds.

- [ ] **Step 6: Commit**

```bash
git add packages/text-core/src/tm/align.ts packages/text-core/src/tm/align.test.ts packages/text-core/src/tm/index.ts packages/text-core/src/index.ts
git commit -m "feat(text-core): alignSentencePairs count-match helper (G2)"
```

---

## Wave 2 — skrebe-web storage: `sentenceIndex` passthrough + full `deleteBySegment`

### Task 2.1: Pass `sentenceIndex` through upsert; delete all segment rows

**Files:**

- Modify: `packages/skrebe-web/src/lib/storage/translation-memory.ts`
- Create/extend: `packages/skrebe-web/src/lib/storage/translation-memory.test.ts`

**Interfaces:**

- Consumes: `TMEntry.sentenceIndex?` (Wave 1).
- Produces: `UpsertTMInput.sentenceIndex?: number`; `deleteBySegment` now removes every row matching `[bundleId+segmentId]`.

- [ ] **Step 1: Write the failing tests**

Create `packages/skrebe-web/src/lib/storage/translation-memory.test.ts` (uses `fake-indexeddb`, already a dev dep in this package — mirror any existing storage test's import; if none, add `import "fake-indexeddb/auto";` at the top):

```ts
import "fake-indexeddb/auto";
import { beforeEach, describe, expect, it } from "vitest";
import { db } from "./db";
import { TranslationMemoryService } from "./translation-memory";

const base = {
  confidence: 1,
  approved: true,
  bundleId: "b1",
  sourceLanguage: "en",
  targetLanguage: "kea",
};

beforeEach(async () => {
  await db.translationMemory.clear();
});

describe("TranslationMemoryService sentence-level", () => {
  it("persists sentenceIndex on upsert", async () => {
    const e = await TranslationMemoryService.upsert({
      ...base,
      sourceText: "One.",
      targetText: "Un.",
      sourceNormalized: "one.",
      segmentId: "s1",
      sentenceIndex: 0,
    });
    const stored = await db.translationMemory.get(e.id);
    expect(stored?.sentenceIndex).toBe(0);
  });

  it("deleteBySegment removes ALL sentence rows for a paragraph", async () => {
    for (const [i, src] of ["One.", "Two.", "Three."].entries()) {
      await TranslationMemoryService.upsert({
        ...base,
        sourceText: src,
        targetText: `t${i}`,
        sourceNormalized: src.toLowerCase(),
        segmentId: "seg-A",
        sentenceIndex: i,
      });
    }
    // A different paragraph's entry must survive.
    await TranslationMemoryService.upsert({
      ...base,
      sourceText: "Other.",
      targetText: "o",
      sourceNormalized: "other.",
      segmentId: "seg-B",
      sentenceIndex: 0,
    });

    const removed = await TranslationMemoryService.deleteBySegment(
      "b1",
      "seg-A"
    );
    expect(removed).toBe(true);
    expect(
      await db.translationMemory
        .where("[bundleId+segmentId]")
        .equals(["b1", "seg-A"])
        .count()
    ).toBe(0);
    expect(
      await db.translationMemory
        .where("[bundleId+segmentId]")
        .equals(["b1", "seg-B"])
        .count()
    ).toBe(1);
  });
});
```

- [ ] **Step 2: Run to verify it fails**

Run: `pnpm -C packages/skrebe-web test -- translation-memory`
Expected: FAIL — `sentenceIndex` not accepted by `UpsertTMInput` (type error) and/or `deleteBySegment` leaves 2 of 3 rows.

- [ ] **Step 3: Add `sentenceIndex` to `UpsertTMInput`**

In `translation-memory.ts`, add to `interface UpsertTMInput` after `segmentId?: string;`:

```ts
  /** 0-based sentence index within the source paragraph (G2); omit for paragraph-level. */
  sentenceIndex?: number;
```

The existing `upsert` spreads `...input` into the new entry and sets `updates` explicitly for the existing-entry branch. Add `sentenceIndex` to the update branch so a re-approval refreshes it — change the `updates` object to include:

```ts
const updates: Partial<TMEntry> = {
  targetText: input.targetText,
  confidence: input.confidence,
  approved: input.approved,
  segmentId: input.segmentId,
  sentenceIndex: input.sentenceIndex,
  updatedAt: now,
};
```

(The new-entry branch already carries it via `...input`.)

- [ ] **Step 4: Widen `deleteBySegment` to delete all matches**

Replace the `deleteBySegment` method body:

```ts
  /** Delete ALL TM rows for a paragraph (bundleId + segmentId) — used for unapproval.
   * A paragraph maps to N sentence entries sharing its segmentId (G2), so this
   * clears every one. Returns true if anything was deleted. */
  async deleteBySegment(bundleId: string, segmentId: string): Promise<boolean> {
    const deleted = await db.translationMemory
      .where("[bundleId+segmentId]")
      .equals([bundleId, segmentId])
      .delete();
    return deleted > 0;
  },
```

- [ ] **Step 5: Run tests**

Run: `pnpm -C packages/skrebe-web test -- translation-memory`
Expected: PASS.

- [ ] **Step 6: Commit**

```bash
git add packages/skrebe-web/src/lib/storage/translation-memory.ts packages/skrebe-web/src/lib/storage/translation-memory.test.ts
git commit -m "feat(skrebe-web): TM storage sentenceIndex passthrough + full deleteBySegment (G2)"
```

---

## Wave 3 — skrebe-editor: sentence-grained ingestion (count-match)

### Task 3.1: Write N sentence entries per approved paragraph

**Files:**

- Modify: `packages/skrebe-editor/src/hooks/useTMIngestion.ts`
- Modify: `packages/skrebe-editor/src/hooks/useTMIngestion.test.ts`

**Interfaces:**

- Consumes: `alignSentencePairs` (Wave 1), `TMServiceLike.upsert` with `sentenceIndex` (Wave 2).
- Produces: on approval, one `upsert` call per aligned `SentencePair`.

**Behavior contract (spec D1):**

- Document-level `isAligned` guard and the `not-aligned` skip toast are **unchanged**.
- After that guard passes, split the approved paragraph via `alignSentencePairs(sourcePara.text, targetPara.text)`; `upsert` once per pair, carrying `sentenceIndex`.
- An intra-paragraph count mismatch is invisible (one whole-paragraph pair, `sentenceIndex` undefined) — **no toast, never blocks approval.**

- [ ] **Step 1: Write the failing test**

Add to `packages/skrebe-editor/src/hooks/useTMIngestion.test.ts` (mirror the existing test's harness — a `renderHook` with a fake `TMServiceLike` capturing `upsert` calls, and a bundle whose `source`/`target` text and `target.segments` are set). Add:

```ts
it("writes one TM entry per sentence when source/target sentence counts match", () => {
  const upserts: any[] = [];
  const tmService = {
    upsert: (e: any) => {
      upserts.push(e);
      return Promise.resolve();
    },
    deleteBySegment: () => Promise.resolve(),
  };
  // Bundle: single paragraph, two sentences each side, one segment id "seg0".
  const bundle = makeBundle({
    source: "The clinic opens at eight. Payment is cash only.",
    target: "Klinika ta abri oitu ora. Pagamentu na dinheru sô.",
    segments: [{ id: "seg0", start: 0, end: 0 }],
  });
  const { result } = renderHook(() => useTMIngestion(bundle, tmService));
  act(() => result.current.handleApproval("seg0"));

  expect(upserts).toHaveLength(2);
  expect(upserts[0]).toMatchObject({
    sourceText: "The clinic opens at eight.",
    sentenceIndex: 0,
  });
  expect(upserts[1]).toMatchObject({
    sourceText: "Payment is cash only.",
    sentenceIndex: 1,
  });
});

it("writes one paragraph entry (no sentenceIndex) when sentence counts differ", () => {
  const upserts: any[] = [];
  const tmService = {
    upsert: (e: any) => {
      upserts.push(e);
      return Promise.resolve();
    },
    deleteBySegment: () => Promise.resolve(),
  };
  const bundle = makeBundle({
    source: "It rained. We stayed home.", // 2 sentences
    target: "Txobe txeu.", // 1 sentence
    segments: [{ id: "seg0", start: 0, end: 0 }],
  });
  const { result } = renderHook(() => useTMIngestion(bundle, tmService));
  act(() => result.current.handleApproval("seg0"));

  expect(upserts).toHaveLength(1);
  expect(upserts[0].sentenceIndex).toBeUndefined();
  expect(upserts[0].sourceText).toBe("It rained. We stayed home.");
});
```

> If the existing test file has no `makeBundle` helper, add a minimal one that returns a `DocumentBundle` with `meta.id`, `source.text`, `target.text`, and `target.segments` populated — copy the shape the file's existing approval tests already build.

- [ ] **Step 2: Run to verify it fails**

Run: `pnpm -C packages/skrebe-editor test -- useTMIngestion`
Expected: FAIL — only one `upsert` (paragraph-level) is recorded, no `sentenceIndex`.

- [ ] **Step 3: Implement sentence-grained write**

In `useTMIngestion.ts`:

1. Add `alignSentencePairs` to the text-core import:

```ts
import {
  deriveSegments,
  normalizeTMKey,
  alignSentencePairs,
  LANGUAGE,
} from "@papia/text-core";
```

2. Add `sentenceIndex?: number;` to `interface TMUpsertEntry` (after `segmentId: string;`).

3. Replace the single `tm.upsert({...})` call at the end of `handleApproval` (the block that currently builds one entry from `sourcePara`/`targetPara`) with a per-pair loop:

```ts
const pairs = alignSentencePairs(sourcePara.text, targetPara.text);
for (const pair of pairs) {
  tm.upsert({
    sourceText: pair.source,
    targetText: pair.target,
    sourceNormalized: normalizeTMKey(pair.source),
    confidence: 1.0,
    approved: true,
    bundleId: b.meta.id,
    segmentId,
    sentenceIndex: pair.sentenceIndex,
    sourceLanguage: LANGUAGE.ENGLISH,
    targetLanguage: LANGUAGE.KRIOLU,
  }).catch((err) => {
    console.error("[TM] Failed to store entry:", err);
  });
}
```

Leave the `isAligned` guard, `segment-not-found`, and `paragraph-missing` skip paths (lines 149–171) **exactly as they are** — they run before this block.

- [ ] **Step 4: Run tests**

Run: `pnpm -C packages/skrebe-editor test -- useTMIngestion`
Expected: PASS (both new tests + all pre-existing ingestion tests unchanged).

- [ ] **Step 5: Commit**

```bash
git add packages/skrebe-editor/src/hooks/useTMIngestion.ts packages/skrebe-editor/src/hooks/useTMIngestion.test.ts
git commit -m "feat(skrebe-editor): sentence-grained TM ingestion with count-match fallback (G2)"
```

---

## Wave 4 — skrebe-web lookup: sentence splice + aggregate band

### Task 4.1: Sentence-grained `translateWithTM` with splice and sentence-level G4 fallback

**Files:**

- Modify: `packages/skrebe-web/src/services/translateWithTM.ts`
- Modify: `packages/skrebe-web/src/services/translateWithTM.test.ts`

**Interfaces:**

- Consumes: `segmentSentences`, `deriveSegments`, `normalizeTMKey`, `tmLookup` (text-core); `translateToKriolu` (translationService).
- Produces: unchanged public signature `translateWithTM(sourceText, variant, tmEntries, options?, fuzzyThreshold?)`; `TMTranslationResult` gains `segmentPartial?: boolean[]` (parallel to `segmentBands`). `tmHits`/`llmHits` now count **sentences**, `totalParagraphs` stays paragraph count.

**Algorithm (spec D3):**

1. `deriveSegments(sourceText)` → paragraphs (preserve for output + gutter).
2. Per paragraph, `segmentSentences(para.text)`; if it returns `[]` (defensive — non-empty paragraph), treat the whole paragraph text as one sentence.
3. Per sentence, `tmLookup(normalizeTMKey(sentence), tmEntries, fuzzyOptions)`; record the top match or push to a flat `unmatched` list `{ pIdx, sIdx, text }`.
4. Batch unmatched sentence texts with `join("\n\n")` → `translateToKriolu`; `deriveSegments(result)` back. If count matches → positional fill; else **G4 fallback**: translate each unmatched sentence individually. (Same structure as today, sentence-grained.)
5. Stitch: each paragraph's sentence targets `join(" ")`; paragraphs `join("\n\n")`.
6. Per paragraph: `segmentBands[p]` = best band among its matched sentences (or `null`); `segmentPartial[p]` = `true` iff the paragraph has ≥1 matched **and** ≥1 unmatched sentence; `segmentMatches[p]` = the best-band matched sentence's `{source,target}` (or `null`).

- [ ] **Step 1: Write the failing tests**

Add to `packages/skrebe-web/src/services/translateWithTM.test.ts`. Mock `translateToKriolu` (mirror how the existing tests stub it — e.g. `vi.mock("./translationService", ...)`). Key cases:

```ts
it("reuses matched sentences verbatim and only sends unmatched to the LLM (splice)", async () => {
  // TM knows sentence 1 of a two-sentence paragraph.
  const entries = [
    makeEntry({
      source: "The clinic opens at eight.",
      target: "Klinika ta abri oitu ora.",
    }),
  ];
  const spy = mockTranslate((text) => `KR(${text})`); // returns one paragraph per input block
  const r = await translateWithTM(
    "The clinic opens at eight. Payment is cash only.",
    "santiago",
    entries
  );
  // Only the unmatched sentence hit the LLM:
  expect(spy).toHaveBeenCalledTimes(1);
  expect(spy.mock.calls[0]![0]).toBe("Payment is cash only.");
  // Stitched: reused target + LLM target joined by a space.
  expect(r.translation).toBe(
    "Klinika ta abri oitu ora. KR(Payment is cash only.)"
  );
  expect(r.tmHits).toBe(1);
  expect(r.llmHits).toBe(1);
  expect(r.segmentPartial?.[0]).toBe(true);
  expect(r.segmentBands?.[0]).toBe("100%");
});

it("falls back to per-sentence translation when the LLM returns a different sentence count (G4)", async () => {
  const entries: TMEntry[] = [];
  // First call (batched) returns ONE paragraph for TWO sentences → drift → per-sentence.
  const spy = mockTranslateSequence([
    "merged both sentences into one", // batched, wrong count
    "KR one",
    "KR two",
  ]);
  const r = await translateWithTM(
    "First sentence. Second sentence.",
    "santiago",
    entries
  );
  // 1 batched attempt + 2 per-sentence = 3 calls.
  expect(spy).toHaveBeenCalledTimes(3);
  expect(r.translation).toBe("KR one KR two");
});

it("marks a fully-matched paragraph non-partial", async () => {
  const entries = [
    makeEntry({ source: "One.", target: "Un." }),
    makeEntry({ source: "Two.", target: "Dos." }),
  ];
  const spy = mockTranslate(() => "unused");
  const r = await translateWithTM("One. Two.", "santiago", entries);
  expect(spy).not.toHaveBeenCalled();
  expect(r.translation).toBe("Un. Dos.");
  expect(r.segmentPartial?.[0]).toBe(false);
});
```

> Use the test file's existing mock helpers if present; the names above (`makeEntry`, `mockTranslate`, `mockTranslateSequence`) stand in for whatever the file already uses to stub `translateToKriolu` and build `TMEntry`s. Match the existing style rather than introducing new helpers.

- [ ] **Step 2: Run to verify it fails**

Run: `pnpm -C packages/skrebe-web test -- translateWithTM`
Expected: FAIL — current code is paragraph-grained (sends the whole paragraph, no `segmentPartial`).

- [ ] **Step 3: Implement the sentence-grained rewrite**

Replace the body of `translateWithTM.ts` from the `import` line through the function with:

```ts
import {
  deriveSegments,
  normalizeTMKey,
  tmLookup,
  segmentSentences,
} from "@papia/text-core";
import type { TMBand, TMEntry } from "@papia/text-core";
import {
  translateToKriolu,
  type TranslateOptions,
  type TranslationResult,
} from "./translationService";
import type { Variant } from "@/types";

/** Source/target snapshot of a TM match used to power the gutter tooltip. */
export interface TMSegmentMatch {
  source: string;
  target: string;
}

export interface TMTranslationResult extends TranslationResult {
  /** Sentences resolved from Translation Memory. */
  tmHits: number;
  /** Sentences sent to the LLM. */
  llmHits: number;
  /** Total source paragraphs (gutter is paragraph-grained). */
  totalParagraphs: number;
  /** Per-paragraph best TM band across its matched sentences; null if none matched. */
  segmentBands?: (TMBand | null)[];
  /** Per-paragraph best matched sentence (source+target) for the tooltip; null if none. */
  segmentMatches?: (TMSegmentMatch | null)[];
  /** Per-paragraph: true iff the paragraph has ≥1 matched AND ≥1 unmatched sentence. */
  segmentPartial?: boolean[];
}

/** Band ranking so the paragraph aggregate reports its strongest sentence match. */
const BAND_RANK: Record<TMBand, number> = {
  "100%": 3,
  "95-99%": 2,
  "85-94%": 1,
  "75-84%": 0,
};

/** Split a paragraph into sentence texts; a non-empty paragraph with no
 * detected boundary is its own single sentence. */
function paragraphSentences(text: string): string[] {
  const s = segmentSentences(text).map((x) => x.text);
  return s.length > 0 ? s : [text];
}

export async function translateWithTM(
  sourceText: string,
  variant: Variant,
  tmEntries: TMEntry[],
  options?: TranslateOptions,
  fuzzyThreshold?: number
): Promise<TMTranslationResult> {
  const sourceParagraphs = deriveSegments(sourceText);
  const totalParagraphs = sourceParagraphs.length;

  if (totalParagraphs === 0) {
    return {
      translation: "",
      provider: "none",
      tmHits: 0,
      llmHits: 0,
      totalParagraphs: 0,
      segmentBands: [],
      segmentMatches: [],
      segmentPartial: [],
    };
  }

  const fuzzyOptions =
    fuzzyThreshold != null ? { threshold: fuzzyThreshold } : undefined;

  // Per paragraph: the resolved target of each sentence (null until filled),
  // plus the best band/match seen and whether any sentence missed.
  type ParaState = {
    sentenceTargets: (string | null)[];
    bestBand: TMBand | null;
    bestMatch: TMSegmentMatch | null;
    matched: number;
    missed: number;
  };
  const paras: ParaState[] = [];
  const unmatched: { pIdx: number; sIdx: number; text: string }[] = [];
  let tmHits = 0;

  for (let p = 0; p < totalParagraphs; p++) {
    const sentences = paragraphSentences(sourceParagraphs[p]?.text ?? "");
    const state: ParaState = {
      sentenceTargets: new Array(sentences.length).fill(null),
      bestBand: null,
      bestMatch: null,
      matched: 0,
      missed: 0,
    };
    for (let s = 0; s < sentences.length; s++) {
      const sentence = sentences[s]!;
      const top = tmLookup(
        normalizeTMKey(sentence),
        tmEntries,
        fuzzyOptions
      )[0];
      if (top) {
        state.sentenceTargets[s] = top.entry.targetText;
        state.matched++;
        tmHits++;
        if (
          state.bestBand === null ||
          BAND_RANK[top.band] > BAND_RANK[state.bestBand]
        ) {
          state.bestBand = top.band;
          state.bestMatch = {
            source: top.entry.sourceText,
            target: top.entry.targetText,
          };
        }
      } else {
        state.missed++;
        unmatched.push({ pIdx: p, sIdx: s, text: sentence });
      }
    }
    paras.push(state);
  }

  const llmHits = unmatched.length;

  // Send only unmatched sentences to the LLM, one per paragraph-block so
  // deriveSegments can split the response back.
  let llmResult: TranslationResult | undefined;
  if (llmHits > 0) {
    const unmatchedTexts = unmatched.map((u) => u.text);
    llmResult = await translateToKriolu(
      unmatchedTexts.join("\n\n"),
      variant,
      options
    );
    const parts = deriveSegments(llmResult.translation);

    if (parts.length === unmatched.length) {
      unmatched.forEach((u, j) => {
        paras[u.pIdx]!.sentenceTargets[u.sIdx] = parts[j]?.text ?? "";
      });
    } else {
      // Sentence-level G4: count drift → translate each unmatched sentence
      // individually (unambiguous 1:1 mapping). Sequential to stay gentle on
      // the translate route's rate limit; rare path.
      console.warn(
        `[TM] LLM returned ${parts.length} blocks for ${unmatched.length} sent; falling back to per-sentence translation to preserve alignment.`
      );
      const perSentence: TranslationResult[] = [];
      for (const u of unmatched) {
        perSentence.push(await translateToKriolu(u.text, variant, options));
      }
      unmatched.forEach((u, j) => {
        paras[u.pIdx]!.sentenceTargets[u.sIdx] =
          perSentence[j]?.translation ?? "";
      });
      llmResult = perSentence[perSentence.length - 1] ?? llmResult;
    }
  }

  // Stitch + build per-paragraph gutter arrays.
  const segmentBands: (TMBand | null)[] = [];
  const segmentMatches: (TMSegmentMatch | null)[] = [];
  const segmentPartial: boolean[] = [];
  const paragraphTexts = paras.map((state) => {
    segmentBands.push(state.bestBand);
    segmentMatches.push(state.bestMatch);
    segmentPartial.push(state.matched > 0 && state.missed > 0);
    return state.sentenceTargets.map((t) => t ?? "").join(" ");
  });
  const translation = paragraphTexts.join("\n\n");

  return {
    translation,
    provider:
      llmHits === 0
        ? "tm"
        : tmHits > 0
          ? "hybrid"
          : (llmResult?.provider ?? "none"),
    model: llmResult?.model,
    rateLimit: llmResult?.rateLimit,
    tmHits,
    llmHits,
    totalParagraphs,
    segmentBands,
    segmentMatches,
    segmentPartial,
  };
}
```

- [ ] **Step 4: Run tests**

Run: `pnpm -C packages/skrebe-web test -- translateWithTM`
Expected: PASS. Then `pnpm build:web` to confirm `EditorView` still type-checks (it reads `segmentBands`/`segmentMatches`; the new optional `segmentPartial` doesn't break it — Wave 5 consumes it).

- [ ] **Step 5: Commit**

```bash
git add packages/skrebe-web/src/services/translateWithTM.ts packages/skrebe-web/src/services/translateWithTM.test.ts
git commit -m "feat(skrebe-web): sentence-grained TM splice with per-sentence G4 fallback (G2)"
```

---

## Wave 5 — gutter partial state + eval on the real segmenter

### Task 5.1: Gutter `partial` marker + EditorView wiring

**Files:**

- Modify: `packages/skrebe-web/src/lib/editor/tm-gutter.ts`
- Modify: `packages/skrebe-web/src/components/EditorView.tsx`

**Interfaces:**

- Consumes: `TMTranslationResult.segmentPartial` (Wave 4).
- Produces: `TMGutterDecoration.partial?: boolean`; a `cm-tm-partial` class on partial markers; `(partial)` appended to the tooltip.

- [ ] **Step 1: Write the failing test**

Add to the tm-gutter test file (create `packages/skrebe-web/src/lib/editor/tm-gutter.test.ts` if absent; the module is pure enough to test `buildTooltip`/marker class via a small exported seam — if `buildTooltip` is not exported, export it for the test):

```ts
import { describe, expect, it } from "vitest";
import { partialAwareTooltip } from "./tm-gutter";

describe("tm-gutter partial", () => {
  it("appends (partial) to the tooltip when partial", () => {
    const t = partialAwareTooltip({
      start: 0,
      end: 5,
      band: "100%",
      matchedSource: "One.",
      matchedTarget: "Un.",
      partial: true,
    });
    expect(t).toContain("(partial)");
  });
});
```

- [ ] **Step 2: Run to verify it fails**

Run: `pnpm -C packages/skrebe-web test -- tm-gutter`
Expected: FAIL — `partialAwareTooltip` / `partial` field don't exist.

- [ ] **Step 3: Implement**

In `tm-gutter.ts`:

1. Add `partial?: boolean;` to `interface TMGutterDecoration`.
2. Rename/extend the tooltip builder — replace `buildTooltip` with an exported `partialAwareTooltip` (keep the old signature/behavior, add the suffix):

```ts
export function partialAwareTooltip(d: TMGutterDecoration): string | undefined {
  if (!d.matchedSource && !d.matchedTarget)
    return d.partial ? "(partial)" : undefined;
  const src = truncate(d.matchedSource ?? "");
  const tgt = truncate(d.matchedTarget ?? "");
  const base = `[${d.band}] "${src}" → "${tgt}"`;
  return d.partial ? `${base} (partial)` : base;
}
```

Update `buildMarkers` to call `partialAwareTooltip(d)` and pass `d.partial` into the marker so its class can reflect partial. In `TMBandMarker`, add a `partial` constructor arg and, in `toDOM`, append the class:

```ts
el.className = bandToClass(this.band) + (this.partial ? " cm-tm-partial" : "");
```

(Thread `partial` through `new TMBandMarker(d.band, partialAwareTooltip(d), d.partial ?? false)` and into `eq`.)

3. Add the `cm-tm-partial` style token next to the existing `cm-tm-*` rules (in the editor theme CSS where `cm-tm-exact`/`cm-tm-high-fuzzy` live — grep `cm-tm-exact` to find it; give it a dashed/hollow variant of the band dot).

In `EditorView.tsx`: where `tmResult.segmentBands`/`segmentMatches` are turned into `TMGutterDecoration[]` (the `buildTMGutterData` helper around lines 44–60/300–307), pass `partial: tmResult.segmentPartial?.[i] ?? false` into each decoration.

- [ ] **Step 4: Run tests + build**

Run: `pnpm -C packages/skrebe-web test -- tm-gutter && pnpm build:web`
Expected: PASS; build clean.

- [ ] **Step 5: Commit**

```bash
git add packages/skrebe-web/src/lib/editor/tm-gutter.ts packages/skrebe-web/src/components/EditorView.tsx packages/skrebe-web/src/lib/editor/tm-gutter.test.ts
git commit -m "feat(skrebe-web): TM gutter partial-coverage marker (G2)"
```

### Task 5.2: Eval on the real segmenter + expanded corpus + gate

**Files:**

- Modify: `packages/skrebe-web/src/eval/tm/score-tm.ts`
- Modify: `packages/skrebe-web/src/eval/tm/cases.json`
- Modify: `packages/skrebe-web/src/eval/tm/score-tm.test.ts`

**Interfaces:**

- Consumes: `segmentSentences` (text-core).
- Produces: `splitSentences` now delegates to the real segmenter; the existing gate assertions cover an expanded `segmentation` corpus.

- [ ] **Step 1: Point `splitSentences` at the real segmenter (test drives it)**

The existing test `splitSentences("One thing. Two things! Three?")` → `["One thing.","Two things!","Three?"]` and `splitSentences("   ")` → `[]` already encode the contract `segmentSentences` satisfies. Change the implementation in `score-tm.ts`:

```ts
import { normalizeTMKey, tmLookup, segmentSentences } from "@papia/text-core";
```

```ts
/**
 * Split a paragraph into sentence texts using the real text-core segmenter
 * (`segmentSentences`) — the same splitter G2 ships in the product — so the
 * segmentation-ROI comparison measures the real thing, not a placeholder.
 */
export function splitSentences(text: string): string[] {
  return segmentSentences(text).map((s) => s.text);
}
```

- [ ] **Step 2: Run the existing splitSentences + segmentation tests**

Run: `pnpm -C packages/skrebe-web test -- score-tm`
Expected: PASS — `segmentSentences` honors the same boundaries; the `sentenceReuseRate > paragraphReuseRate` guard still holds on the current 4 segmentation cases.

- [ ] **Step 3: Expand the `segmentation` corpus**

In `cases.json`, add to the `segmentation` array three fixtures that exercise the new paths explicitly (partial coverage, clean count-match, count-mismatch). Append:

```json
    {
      "id": "seg5-partial",
      "entrySource": "The office is closed today. Come back tomorrow morning. Bring two photos.",
      "querySource": "The office is closed today. Please call ahead first. Bring two photos."
    },
    {
      "id": "seg6-countmatch",
      "entrySource": "Water the plants daily. Keep them in the shade.",
      "querySource": "Water the plants daily. Keep them out of the sun."
    },
    {
      "id": "seg7-mismatch",
      "entrySource": "Take the second left. You will see the school on your right after the bridge.",
      "querySource": "Take the second left, then you will see the school on your right, just after the bridge."
    }
```

- [ ] **Step 4: Strengthen the gate assertion**

In `score-tm.test.ts`, the `segmentation comparison` block already asserts `sentenceReuseRate > paragraphReuseRate`. Add an explicit magnitude direction-check (not a pinned number) so the corpus can't silently regress to a trivial delta:

```ts
it("sentence-level reuse beats paragraph-level by a meaningful margin", () => {
  const cmp = compareSegmentation(cases.segmentation, 0.75);
  expect(cmp.sentenceReuseRate - cmp.paragraphReuseRate).toBeGreaterThanOrEqual(
    0.15
  );
});
```

And confirm the regression guard block (`positives`/`negatives`/`recall`/`precision`) is untouched — the `queries` corpus is unchanged, so it must still be `recall === 1`, `precision === 1`.

- [ ] **Step 5: Run the full eval scoring suite + the offline runner**

Run: `pnpm -C packages/skrebe-web test -- score-tm && pnpm -C packages/skrebe-web eval:tm`
Expected: unit tests PASS; `eval:tm` prints a segmentation comparison where `sentenceReuseRate` exceeds `paragraphReuseRate` (≈ the spike's +25pp on multi-sentence prose).

- [ ] **Step 6: Commit**

```bash
git add packages/skrebe-web/src/eval/tm/score-tm.ts packages/skrebe-web/src/eval/tm/cases.json packages/skrebe-web/src/eval/tm/score-tm.test.ts
git commit -m "test(skrebe-web): TM eval on real segmenter + expanded gate corpus (G2)"
```

---

## Final verification

- [ ] **Full suites green**

```bash
pnpm build:core
pnpm -C packages/text-core test
pnpm -C packages/skrebe-editor test
pnpm -C packages/skrebe-web test
pnpm -C packages/skrebe-web eval:tm
pnpm build:web
```

Expected: all pass; `eval:tm` shows the sentence-level reuse lift.

- [ ] **Manual smoke (bilingual, needs a BYOK Gemini key)**

Run `pnpm dev:web`; open a bilingual doc; approve a two-sentence paragraph (writes 2 TM entries); edit one sentence; AI Draft → confirm the unchanged sentence is reused (gutter dot) while only the edited sentence re-translates, and the paragraph shows the **partial** marker.

- [ ] **Update the PR + spec status**

Mark the spec `Status: Accepted`, push the branch, and note in PR #155 that implementation landed.

---

## Self-Review notes

- **Spec coverage:** D1 → Wave 3; D2 → Waves 1–2 (corrected: no Dexie bump, full `deleteBySegment`); D3 → Wave 4; D4 → Wave 5.1; D5 → Wave 5.2. All five decisions have tasks.
- **Type consistency:** `alignSentencePairs`/`SentencePair` (W1) consumed verbatim in W3; `UpsertTMInput.sentenceIndex` (W2) matches `TMUpsertEntry.sentenceIndex` (W3); `TMTranslationResult.segmentPartial` (W4) consumed by gutter wiring (W5.1). `deleteBySegment` returns `boolean` throughout.
- **Non-goals honored:** no aligner (count-match only), no prompt/route change, no per-sentence inline highlighting (paragraph-aggregate gutter only), no FS/threshold-slider work.
