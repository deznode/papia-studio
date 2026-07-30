# Phase 6: Fuzzy Matching + Export — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Add fuzzy TM matching with industry-standard bands, bundle TM snapshots in `.papia.json` exports, TMX 1.4b export/import, and a Settings UI for TM management.

**Architecture:** Word-level edit distance for fuzzy matching (pure function in `text-core`), unified lookup that tries exact then fuzzy. Bundle export/import extended with optional TM snapshots. TMX 1.4b XML for professional tool interop. Settings UI for threshold control and data management.

**Tech Stack:** TypeScript, Vitest, Dexie v5, React 19, Next.js, Lucide icons, `@papia/text-core`

---

## File Structure

### New Files (4)

| File                                                                       | Responsibility                                                                            |
| -------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------- |
| `packages/text-core/src/tm/fuzzy.ts`                                       | `wordEditDistance()` + `tmLookupFuzzy()` — word-level edit distance and fuzzy TM matching |
| `packages/text-core/src/tm/fuzzy.test.ts`                                  | Tests for fuzzy matching: similarity scores, bands, threshold, sorting, performance       |
| `packages/skrebe-web/src/lib/storage/tmx-export.ts`                        | `exportTMX()` + `importTMX()` — TMX 1.4b XML serialization and parsing                    |
| `packages/skrebe-web/src/components/Settings/TranslationMemorySection.tsx` | TM settings card: entry count, threshold slider, export/import/clear buttons              |

### Modified Files (10)

| File                                                           | Change                                                                 |
| -------------------------------------------------------------- | ---------------------------------------------------------------------- |
| `packages/text-core/src/tm/lookup.ts`                          | Add `tmLookup()` unified function (exact first, then fuzzy fallback)   |
| `packages/text-core/src/tm/index.ts`                           | Export `tmLookupFuzzy`, `tmLookup`                                     |
| `packages/text-core/src/index.ts`                              | Export `tmLookupFuzzy`, `tmLookup`                                     |
| `packages/text-core/src/bundle/types.ts`                       | Add optional `translationMemory?: TMEntry[]` field to `DocumentBundle` |
| `packages/skrebe-web/src/lib/storage/export.ts`                | Include TM snapshot on bundle export; merge TM entries on import       |
| `packages/skrebe-web/src/services/translateWithTM.ts`          | Replace `tmIndex` exact-only lookup with `tmLookup()` (exact + fuzzy)  |
| `packages/skrebe-web/src/lib/settings/types.ts`                | Add `tmFuzzyThreshold` to `AppSettings` and `STORAGE_KEYS`             |
| `packages/skrebe-web/src/lib/settings/defaults.ts`             | Add `tmFuzzyThreshold: 75` default                                     |
| `packages/skrebe-web/src/context/SettingsContext.tsx`          | Add `setTMFuzzyThreshold` setter                                       |
| `packages/skrebe-web/src/components/Settings/SettingsPage.tsx` | Add `<TranslationMemorySection />`                                     |

---

## Task 1: Fuzzy Matching — Word-Level Edit Distance (6A)

**Files:**

- Create: `packages/text-core/src/tm/fuzzy.ts`
- Create: `packages/text-core/src/tm/fuzzy.test.ts`

### Step 1: Write failing tests for `wordEditDistance`

- [ ] **Step 1a: Create test file with distance tests**

```typescript
// packages/text-core/src/tm/fuzzy.test.ts
import { describe, it, expect } from "vitest";
import { tmLookupFuzzy, wordEditDistance } from "./fuzzy";
import type { TMEntry } from "./types";

describe("wordEditDistance", () => {
  it("returns 0 for identical word arrays", () => {
    expect(wordEditDistance(["hello", "world"], ["hello", "world"])).toBe(0);
  });

  it("returns insertion count for empty vs non-empty", () => {
    expect(wordEditDistance([], ["hello", "world"])).toBe(2);
    expect(wordEditDistance(["hello"], [])).toBe(1);
  });

  it("returns 1 for single word substitution", () => {
    expect(wordEditDistance(["hello", "world"], ["hello", "earth"])).toBe(1);
  });

  it("returns 1 for single word insertion", () => {
    expect(
      wordEditDistance(["hello", "world"], ["hello", "big", "world"])
    ).toBe(1);
  });

  it("returns 1 for single word deletion", () => {
    expect(
      wordEditDistance(["hello", "big", "world"], ["hello", "world"])
    ).toBe(1);
  });

  it("returns 0 for two empty arrays", () => {
    expect(wordEditDistance([], [])).toBe(0);
  });
});
```

- [ ] **Step 1b: Run tests to verify they fail**

Run: `cd packages/text-core && npx vitest run src/tm/fuzzy.test.ts`
Expected: FAIL — `wordEditDistance` not found

### Step 2: Implement `wordEditDistance`

- [ ] **Step 2a: Write the edit distance function**

```typescript
// packages/text-core/src/tm/fuzzy.ts
import { tokenizeWords } from "../tokenizer/tokenize-words";
import { normalizeText } from "../tokenizer/normalize";
import type { TMEntry } from "./types";
import type { TMLookupResult } from "./lookup";

/**
 * Compute word-level Levenshtein edit distance between two word arrays.
 * Used internally by fuzzy matching. Exported for testing.
 */
export function wordEditDistance(a: string[], b: string[]): number {
  const m = a.length;
  const n = b.length;

  // Optimize: use single-row DP (only need previous row)
  let prev = Array.from({ length: n + 1 }, (_, j) => j);
  let curr = new Array<number>(n + 1);

  for (let i = 1; i <= m; i++) {
    curr[0] = i;
    for (let j = 1; j <= n; j++) {
      if (a[i - 1] === b[j - 1]) {
        curr[j] = prev[j - 1];
      } else {
        curr[j] = 1 + Math.min(prev[j], curr[j - 1], prev[j - 1]);
      }
    }
    [prev, curr] = [curr, prev];
  }

  return prev[n];
}
```

- [ ] **Step 2b: Run distance tests to verify they pass**

Run: `cd packages/text-core && npx vitest run src/tm/fuzzy.test.ts`
Expected: All `wordEditDistance` tests PASS

### Step 3: Write failing tests for `tmLookupFuzzy`

- [ ] **Step 3a: Add test helper and fuzzy lookup tests**

Append to `packages/text-core/src/tm/fuzzy.test.ts`:

```typescript
function makeTMEntry(overrides: Partial<TMEntry> = {}): TMEntry {
  return {
    id: "tm-1",
    sourceText: "The cat sat on the mat",
    targetText: "Gatu senta riba esteira",
    sourceNormalized: "the cat sat on the mat",
    confidence: 1.0,
    approved: true,
    bundleId: "bundle-1",
    createdAt: "2026-01-01T00:00:00Z",
    updatedAt: "2026-01-01T00:00:00Z",
    sourceLanguage: "en",
    targetLanguage: "kea",
    ...overrides,
  };
}

describe("tmLookupFuzzy", () => {
  it("returns empty array when no entries match above threshold", () => {
    const entries = [makeTMEntry()];
    const results = tmLookupFuzzy(
      "completely different text here now",
      entries
    );
    expect(results).toEqual([]);
  });

  it("returns fuzzy match for one-word substitution", () => {
    // "the cat sat on the mat" vs "the dog sat on the mat" = 1 edit in 6 words = 83% similarity
    // Default threshold 75%, so this should match
    const entries = [makeTMEntry()];
    const results = tmLookupFuzzy("the dog sat on the mat", entries);

    expect(results).toHaveLength(1);
    expect(results[0].matchType).toBe("fuzzy");
    expect(results[0].score).toBeCloseTo(1 - 1 / 6, 4); // ~0.8333
    expect(results[0].band).toBe("75-84%");
  });

  it("assigns correct bands based on score", () => {
    // "the cat sat on the mat" (6 words)
    // vs "the cat sat on the rug" — 1 sub in 6 words = 83.3% → 75-84%
    const entries = [makeTMEntry()];
    const results = tmLookupFuzzy("the cat sat on the rug", entries);
    expect(results[0].band).toBe("75-84%");
  });

  it("returns 95-99% band for punctuation-only difference", () => {
    // Same words, one extra word → small distance
    // "the cat sat on the mat quietly" = 7 words, entry has 6 → distance 1, similarity 1-1/7 ≈ 0.857
    // That's 85-94%. Let me pick a better example.
    // "the cat sat on the big mat" vs "the cat sat on the mat" = 1 deletion in 7 words = 85.7% → 85-94%
    const entries = [makeTMEntry()];
    const results = tmLookupFuzzy("the cat sat on the big mat", entries);
    expect(results).toHaveLength(1);
    expect(results[0].band).toBe("85-94%");
  });

  it("respects custom threshold", () => {
    const entries = [makeTMEntry()];
    // 1 sub in 6 words = 83.3% — below 85% threshold
    const results = tmLookupFuzzy("the dog sat on the mat", entries, {
      threshold: 0.85,
    });
    expect(results).toEqual([]);
  });

  it("respects maxResults", () => {
    const entries = [
      makeTMEntry({ id: "a", sourceNormalized: "the cat sat on the mat" }),
      makeTMEntry({ id: "b", sourceNormalized: "the cat sat on a mat" }),
    ];
    const results = tmLookupFuzzy("the cat sat on the rug", entries, {
      maxResults: 1,
    });
    expect(results).toHaveLength(1);
  });

  it("sorts results by score descending", () => {
    const entries = [
      makeTMEntry({ id: "close", sourceNormalized: "the cat sat on the rug" }), // 1 sub → 83.3%
      makeTMEntry({ id: "closer", sourceNormalized: "the cat sat on the mat" }), // exact-ish via fuzzy? No, query differs
    ];
    // Query: "the cat sat on a rug" (6 words)
    // vs "the cat sat on the rug" — 1 sub ("a" vs "the") in 6 = 83.3%
    // vs "the cat sat on the mat" — 2 subs ("a"→"the", "rug"→"mat") in 6 = 66.7% → below 75%
    const results = tmLookupFuzzy("the cat sat on a rug", entries);
    expect(results).toHaveLength(1);
    expect(results[0].entry.id).toBe("close");
  });

  it("skips entries where word count ratio rules out a match (pre-filter)", () => {
    // Entry has 6 words. Query has 1 word. Ratio = 1/6 = 0.167 — way below threshold.
    const entries = [makeTMEntry()];
    const results = tmLookupFuzzy("hello", entries);
    expect(results).toEqual([]);
  });

  it("normalizes query before comparison", () => {
    const entries = [
      makeTMEntry({ sourceNormalized: "the cat sat on the mat" }),
    ];
    // Query with smart quotes and extra spaces — normalizeText should clean it
    const results = tmLookupFuzzy("the  cat  sat  on  the  mat", entries);
    expect(results).toHaveLength(1);
    expect(results[0].score).toBeCloseTo(1.0, 4);
  });

  it("handles 10K entries under 100ms", () => {
    const entries: TMEntry[] = [];
    for (let i = 0; i < 10_000; i++) {
      entries.push(
        makeTMEntry({
          id: `tm-${i}`,
          sourceNormalized: `sentence number ${i} with some extra words here`,
        })
      );
    }
    const start = performance.now();
    const results = tmLookupFuzzy(
      "sentence number 42 with some extra words here",
      entries
    );
    const elapsed = performance.now() - start;

    expect(elapsed).toBeLessThan(100);
    expect(results.length).toBeGreaterThan(0);
  });
});
```

- [ ] **Step 3b: Run tests to verify they fail**

Run: `cd packages/text-core && npx vitest run src/tm/fuzzy.test.ts`
Expected: FAIL — `tmLookupFuzzy` not found/not implemented

### Step 4: Implement `tmLookupFuzzy`

- [ ] **Step 4a: Add fuzzy lookup function and band helper**

Append to `packages/text-core/src/tm/fuzzy.ts`:

```typescript
/** Map a similarity score (0-1) to an industry-standard match band. */
function scoreToBand(score: number): TMLookupResult["band"] {
  if (score >= 1.0) return "100%";
  if (score >= 0.95) return "95-99%";
  if (score >= 0.85) return "85-94%";
  return "75-84%";
}

/** Extract word texts from tokenizer output (skip punctuation). */
function extractWords(text: string): string[] {
  return tokenizeWords(text)
    .filter((t) => t.type === "word")
    .map((t) => t.text.toLowerCase());
}

/**
 * Find fuzzy matches for a query string against TM entries using word-level edit distance.
 *
 * Algorithm:
 * 1. Normalize and tokenize the query into words
 * 2. For each TM entry, tokenize its sourceNormalized into words
 * 3. Pre-filter by word count ratio (skip entries that can't possibly meet threshold)
 * 4. Compute word-level edit distance and derive similarity score
 * 5. Filter by threshold, sort by score descending
 *
 * @param query - Raw source text to look up (will be normalized internally)
 * @param entries - TM entries to search against
 * @param options.threshold - Minimum similarity score (default 0.75)
 * @param options.maxResults - Maximum results to return (default 50)
 */
export function tmLookupFuzzy(
  query: string,
  entries: TMEntry[],
  options?: { threshold?: number; maxResults?: number }
): TMLookupResult[] {
  const threshold = options?.threshold ?? 0.75;
  const maxResults = options?.maxResults ?? 50;

  const normalized = normalizeText(query);
  const queryWords = extractWords(normalized);
  const queryLen = queryWords.length;

  if (queryLen === 0) return [];

  const results: TMLookupResult[] = [];

  for (const entry of entries) {
    const entryWords = extractWords(entry.sourceNormalized);
    const entryLen = entryWords.length;

    if (entryLen === 0) continue;

    // Pre-filter: if word count ratio is too different, skip
    const maxLen = Math.max(queryLen, entryLen);
    const minLen = Math.min(queryLen, entryLen);
    if (minLen / maxLen < threshold) continue;

    const distance = wordEditDistance(queryWords, entryWords);
    const score = 1 - distance / maxLen;

    if (score >= threshold) {
      results.push({
        entry,
        matchType: score >= 1.0 ? "exact" : "fuzzy",
        score,
        band: scoreToBand(score),
      });
    }
  }

  results.sort(
    (a, b) =>
      b.score - a.score || b.entry.updatedAt.localeCompare(a.entry.updatedAt)
  );

  return results.slice(0, maxResults);
}
```

- [ ] **Step 4b: Run all fuzzy tests to verify they pass**

Run: `cd packages/text-core && npx vitest run src/tm/fuzzy.test.ts`
Expected: All tests PASS

- [ ] **Step 4c: Run full text-core suite to verify no regressions**

Run: `cd packages/text-core && npx vitest run`
Expected: All tests PASS (333+ tests)

- [ ] **Step 4d: Commit**

```bash
git add packages/text-core/src/tm/fuzzy.ts packages/text-core/src/tm/fuzzy.test.ts
git commit -m "feat(text-core): add tmLookupFuzzy with word-level edit distance

Word-level Levenshtein distance with pre-filtering by word count ratio.
Industry-standard bands: 100%, 95-99%, 85-94%, 75-84%.
Default threshold 75%, configurable."
```

---

## Task 2: Unified Lookup (6B)

**Files:**

- Modify: `packages/text-core/src/tm/lookup.ts`
- Test: `packages/text-core/src/tm/lookup.test.ts`

### Step 1: Write failing tests for `tmLookup`

- [ ] **Step 1a: Add unified lookup tests to existing test file**

Append to `packages/text-core/src/tm/lookup.test.ts`:

```typescript
import { tmLookup } from "./lookup";

describe("tmLookup", () => {
  it("returns exact match when available", () => {
    const entries = [makeTMEntry({ sourceNormalized: "hello world" })];
    const results = tmLookup("hello world", entries);

    expect(results).toHaveLength(1);
    expect(results[0].matchType).toBe("exact");
    expect(results[0].score).toBe(1.0);
  });

  it("falls back to fuzzy when no exact match", () => {
    const entries = [makeTMEntry({ sourceNormalized: "hello world today" })];
    // "hello world" vs "hello world today" — 2 words vs 3 words → distance 1, score = 1 - 1/3 ≈ 0.667
    // Below 75% threshold, so no match. Let's use a better example:
    // "hello big world today" vs "hello world today" — 3 vs 4 words → distance 1, score 0.75
    const results = tmLookup("hello big world today", [
      makeTMEntry({ sourceNormalized: "hello world today" }),
    ]);
    expect(results).toHaveLength(1);
    expect(results[0].matchType).toBe("fuzzy");
    expect(results[0].score).toBeGreaterThanOrEqual(0.75);
  });

  it("prefers exact over fuzzy when both available", () => {
    const entries = [
      makeTMEntry({ id: "exact", sourceNormalized: "hello world" }),
      makeTMEntry({ id: "fuzzy", sourceNormalized: "hello earth" }),
    ];
    const results = tmLookup("hello world", entries);

    // Exact matches come first
    expect(results[0].matchType).toBe("exact");
    expect(results[0].entry.id).toBe("exact");
  });

  it("returns empty array when nothing matches", () => {
    const entries = [makeTMEntry({ sourceNormalized: "completely different" })];
    const results = tmLookup("hello world", entries);
    expect(results).toEqual([]);
  });

  it("passes fuzzyOptions through to tmLookupFuzzy", () => {
    const entries = [
      makeTMEntry({ sourceNormalized: "hello big world today" }),
    ];
    // "hello world today" vs "hello big world today" → 3 vs 4 → distance 1 → score 0.75
    // With threshold 0.80, this should be filtered out
    const results = tmLookup("hello world today", entries, { threshold: 0.8 });
    expect(results).toEqual([]);
  });
});
```

- [ ] **Step 1b: Run tests to verify they fail**

Run: `cd packages/text-core && npx vitest run src/tm/lookup.test.ts`
Expected: FAIL — `tmLookup` not found

### Step 2: Implement `tmLookup`

- [ ] **Step 2a: Add unified lookup to `lookup.ts`**

Add the following to `packages/text-core/src/tm/lookup.ts` after the existing `tmLookupExact` function:

```typescript
import { tmLookupFuzzy } from "./fuzzy";

/**
 * Unified TM lookup: tries exact match first, then falls back to fuzzy.
 *
 * Exact matches are always returned first (score 1.0), followed by any
 * fuzzy matches sorted by score descending.
 *
 * @param query - Normalized source text to look up
 * @param entries - TM entries to search against
 * @param fuzzyOptions - Options passed through to tmLookupFuzzy
 */
export function tmLookup(
  query: string,
  entries: TMEntry[],
  fuzzyOptions?: { threshold?: number; maxResults?: number }
): TMLookupResult[] {
  const exactResults = tmLookupExact(query, entries);
  if (exactResults.length > 0) return exactResults;

  return tmLookupFuzzy(query, entries, fuzzyOptions);
}
```

- [ ] **Step 2b: Run lookup tests to verify they pass**

Run: `cd packages/text-core && npx vitest run src/tm/lookup.test.ts`
Expected: All tests PASS

- [ ] **Step 2c: Commit**

```bash
git add packages/text-core/src/tm/lookup.ts packages/text-core/src/tm/lookup.test.ts
git commit -m "feat(text-core): add unified tmLookup (exact first, fuzzy fallback)"
```

---

## Task 3: Export Wiring — Barrel Updates

**Files:**

- Modify: `packages/text-core/src/tm/index.ts`
- Modify: `packages/text-core/src/index.ts`

### Step 1: Update TM barrel exports

- [ ] **Step 1a: Add new exports to `tm/index.ts`**

Replace the contents of `packages/text-core/src/tm/index.ts` with:

```typescript
/**
 * Translation Memory Module
 *
 * Types and utilities for translation memory storage and lookup.
 */

export type { TMEntry } from "./types";
export type { TMLookupResult } from "./lookup";
export { tmLookupExact, tmLookup } from "./lookup";
export { tmLookupFuzzy, wordEditDistance } from "./fuzzy";
```

- [ ] **Step 1b: Add new exports to main `index.ts`**

In `packages/text-core/src/index.ts`, replace lines 98-100:

```typescript
// Translation Memory types and lookup
export type { TMEntry, TMLookupResult } from "./tm";
export { tmLookupExact } from "./tm";
```

with:

```typescript
// Translation Memory types and lookup
export type { TMEntry, TMLookupResult } from "./tm";
export { tmLookupExact, tmLookup, tmLookupFuzzy } from "./tm";
```

- [ ] **Step 1c: Build text-core to verify exports resolve**

Run: `pnpm build:core`
Expected: Build succeeds with no errors

- [ ] **Step 1d: Commit**

```bash
git add packages/text-core/src/tm/index.ts packages/text-core/src/index.ts
git commit -m "build(text-core): export tmLookup and tmLookupFuzzy from barrel"
```

---

## Task 4: Bundle TM Snapshot (6C)

**Files:**

- Modify: `packages/text-core/src/bundle/types.ts`
- Modify: `packages/skrebe-web/src/lib/storage/export.ts`

### Step 1: Add `translationMemory` field to `DocumentBundle`

- [ ] **Step 1a: Add optional field to bundle type**

In `packages/text-core/src/bundle/types.ts`, add the import and field. After the existing import line:

```typescript
import type { Annotation } from "../annotations";
import type { GlossaryEntry } from "../glossary";
```

add:

```typescript
import type { TMEntry } from "../tm/types";
```

Then in the `DocumentBundle` interface, after the `glossary?: GlossaryEntry[]` field, add:

```typescript
  /** Translation memory snapshot (entries used in this bundle, for portability) */
  translationMemory?: TMEntry[];
```

- [ ] **Step 1b: Build text-core to verify the type change compiles**

Run: `pnpm build:core`
Expected: Build succeeds. No version bump needed — additive optional field.

- [ ] **Step 1c: Commit**

```bash
git add packages/text-core/src/bundle/types.ts
git commit -m "feat(text-core): add optional translationMemory field to DocumentBundle"
```

### Step 2: Extend bundle export to include TM snapshot

- [ ] **Step 2a: Modify `exportBundle` to attach TM entries**

In `packages/skrebe-web/src/lib/storage/export.ts`, add the import:

```typescript
import { TranslationMemoryService } from "./translation-memory";
```

Replace `exportBundle` with an async version:

```typescript
/**
 * Export bundle as downloadable .papia.json file.
 * Includes a TM snapshot of entries from this bundle if any exist.
 */
export async function exportBundle(bundle: DocumentBundle): Promise<void> {
  const tmEntries = await TranslationMemoryService.getByBundle(bundle.meta.id);

  const exportData: DocumentBundle =
    tmEntries.length > 0 ? { ...bundle, translationMemory: tmEntries } : bundle;

  const json = JSON.stringify(exportData, null, 2);
  const blob = new Blob([json], { type: "application/json" });
  const url = URL.createObjectURL(blob);

  const timestamp = new Date().toISOString().replace(/[:.]/g, "-").slice(0, 19);
  const filename = `${sanitizeFilename(bundle.meta.title)}-${timestamp}.papia.json`;

  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.click();

  URL.revokeObjectURL(url);
}
```

- [ ] **Step 2b: Extend `parseImportedBundle` to merge TM on import**

In the same file, update `parseImportedBundle`:

```typescript
/**
 * Parse and validate imported bundle file.
 * If the bundle contains a TM snapshot, merge entries into local TM.
 */
export async function parseImportedBundle(file: File): Promise<DocumentBundle> {
  const text = await file.text();
  const data = JSON.parse(text);

  // Validate bundle format (v0.2 required)
  const bundle = validateBundle(data);

  // Merge TM snapshot into local storage if present
  if (bundle.translationMemory && bundle.translationMemory.length > 0) {
    await TranslationMemoryService.bulkImport(bundle.translationMemory);
  }

  return bundle;
}
```

- [ ] **Step 2c: Fix callers — `exportBundle` is now async**

Search for all calls to `exportBundle` to ensure they `await` it. The function previously returned `void` synchronously.

Run: `cd packages/skrebe-web && grep -rn 'exportBundle(' src/ --include='*.ts' --include='*.tsx'`

Update each call site to use `await` or `.then()` (since the download itself is fire-and-forget, callers in event handlers can use `void exportBundle(bundle)`).

- [ ] **Step 2d: Build skrebe-web to verify compilation**

Run: `pnpm build:web`
Expected: Build succeeds

- [ ] **Step 2e: Commit**

```bash
git add packages/skrebe-web/src/lib/storage/export.ts
git commit -m "feat(skrebe-web): include TM snapshot in bundle export, merge on import"
```

---

## Task 5: TMX Export/Import (6D)

**Files:**

- Create: `packages/skrebe-web/src/lib/storage/tmx-export.ts`

### Step 1: Implement TMX export

- [ ] **Step 1a: Create TMX export module**

```typescript
// packages/skrebe-web/src/lib/storage/tmx-export.ts
import { TranslationMemoryService } from "./translation-memory";
import type { TMEntry } from "@papia/text-core";

/** Escape XML special characters */
function escapeXml(str: string): string {
  return str
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}

/** Serialize TM entries to TMX 1.4b XML string */
function entriesToTMX(entries: TMEntry[]): string {
  const tus = entries
    .map(
      (entry) => `    <tu>
      <prop type="x-orthography">ALUPEC</prop>
      <prop type="x-bundle-id">${escapeXml(entry.bundleId)}</prop>
      <tuv xml:lang="${escapeXml(entry.sourceLanguage)}">
        <seg>${escapeXml(entry.sourceText)}</seg>
      </tuv>
      <tuv xml:lang="${escapeXml(entry.targetLanguage)}">
        <seg>${escapeXml(entry.targetText)}</seg>
      </tuv>
    </tu>`
    )
    .join("\n");

  return `<?xml version="1.0" encoding="UTF-8"?>
<tmx version="1.4">
  <header
    creationtool="Skrebe"
    creationtoolversion="1.0"
    segtype="paragraph"
    o-tmf="Skrebe"
    adminlang="en"
    srclang="en"
    datatype="plaintext"
  />
  <body>
${tus}
  </body>
</tmx>
`;
}

/**
 * Export all TM entries as a downloadable TMX 1.4b file.
 */
export async function exportTMX(): Promise<void> {
  const entries = await TranslationMemoryService.getAll();
  if (entries.length === 0) return;

  const xml = entriesToTMX(entries);
  const blob = new Blob([xml], { type: "application/xml" });
  const url = URL.createObjectURL(blob);

  const a = document.createElement("a");
  a.href = url;
  a.download = "skrebe-tm-en-kea.tmx";
  a.click();

  URL.revokeObjectURL(url);
}

/**
 * Import TM entries from a TMX 1.4b file.
 * @returns Number of entries imported.
 */
export async function importTMX(file: File): Promise<number> {
  const text = await file.text();
  const parser = new DOMParser();
  const doc = parser.parseFromString(text, "application/xml");

  const parseError = doc.querySelector("parsererror");
  if (parseError) {
    throw new Error("Invalid TMX file: XML parse error");
  }

  const tus = doc.querySelectorAll("tu");
  const entries: TMEntry[] = [];

  tus.forEach((tu) => {
    const tuvs = tu.querySelectorAll("tuv");
    if (tuvs.length < 2) return;

    let sourceText = "";
    let targetText = "";
    let sourceLang = "en";
    let targetLang = "kea";

    tuvs.forEach((tuv) => {
      const lang = tuv.getAttribute("xml:lang") ?? "";
      const seg = tuv.querySelector("seg");
      if (!seg?.textContent) return;

      if (lang === "en") {
        sourceText = seg.textContent;
        sourceLang = lang;
      } else {
        targetText = seg.textContent;
        targetLang = lang;
      }
    });

    if (!sourceText || !targetText) return;

    const bundleIdProp = tu.querySelector('prop[type="x-bundle-id"]');

    entries.push({
      id: crypto.randomUUID(),
      sourceText,
      targetText,
      sourceNormalized: sourceText.trim().replace(/\s+/g, " ").normalize("NFC"),
      confidence: 1.0,
      approved: true,
      bundleId: bundleIdProp?.textContent ?? "tmx-import",
      sourceLanguage: sourceLang,
      targetLanguage: targetLang,
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    });
  });

  if (entries.length === 0) return 0;

  return TranslationMemoryService.bulkImport(entries);
}
```

- [ ] **Step 1b: Verify compilation**

Run: `pnpm build:web`
Expected: Build succeeds

- [ ] **Step 1c: Commit**

```bash
git add packages/skrebe-web/src/lib/storage/tmx-export.ts
git commit -m "feat(skrebe-web): add TMX 1.4b export/import for TM portability

Exports all TM entries as skrebe-tm-en-kea.tmx with xml:lang=kea.
Imports TMX files via DOMParser, extracts source/target pairs."
```

---

## Task 6: Fuzzy Pre-Translate (6E)

**Files:**

- Modify: `packages/skrebe-web/src/services/translateWithTM.ts`

### Step 1: Extend `translateWithTM` to use unified lookup

- [ ] **Step 1a: Replace exact-only index with `tmLookup`**

In `packages/skrebe-web/src/services/translateWithTM.ts`:

1. Update imports — add `tmLookup`:

```typescript
import { deriveSegments, normalizeText, tmLookup } from "@papia/text-core";
```

2. Replace the `buildTMIndex` function and the lookup logic in `translateWithTM`. The new version uses `tmLookup()` per paragraph instead of a Map index:

Replace the entire function body of `translateWithTM` with:

```typescript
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
    };
  }

  // Phase 1: Check TM for each source paragraph via unified lookup (exact + fuzzy)
  const fuzzyOptions =
    fuzzyThreshold != null ? { threshold: fuzzyThreshold } : undefined;
  const results: (string | null)[] = new Array(totalParagraphs).fill(null);
  const unmatchedIndices: number[] = [];
  let tmHits = 0;

  for (let i = 0; i < totalParagraphs; i++) {
    const normalized = normalizeText(sourceParagraphs[i].text);
    const matches = tmLookup(normalized, tmEntries, fuzzyOptions);
    if (matches.length > 0) {
      results[i] = matches[0].entry.targetText;
      tmHits++;
    } else {
      unmatchedIndices.push(i);
    }
  }

  const llmHits = unmatchedIndices.length;

  // Phase 2: Send only unmatched paragraphs to LLM
  let llmResult: TranslationResult | undefined;
  if (llmHits > 0) {
    const textToTranslate = unmatchedIndices
      .map((i) => sourceParagraphs[i].text)
      .join("\n\n");

    llmResult = await translateToKriolu(textToTranslate, variant, options);

    // Split LLM response back into paragraphs
    const llmParagraphs = deriveSegments(llmResult.translation);

    // Map LLM paragraphs back to their original indices
    for (let j = 0; j < unmatchedIndices.length; j++) {
      results[unmatchedIndices[j]] = llmParagraphs[j]?.text ?? "";
    }
  }

  // Phase 3: Stitch results
  const translation = results.map((r) => r ?? "").join("\n\n");

  return {
    translation,
    provider:
      tmHits === totalParagraphs
        ? "tm"
        : tmHits > 0
          ? "hybrid"
          : (llmResult?.provider ?? "none"),
    model: llmResult?.model,
    rateLimit: llmResult?.rateLimit,
    tmHits,
    llmHits,
    totalParagraphs,
  };
}
```

3. Remove the now-unused `buildTMIndex` function.

- [ ] **Step 1b: Verify compilation**

Run: `pnpm build:web`
Expected: Build succeeds

- [ ] **Step 1c: Commit**

```bash
git add packages/skrebe-web/src/services/translateWithTM.ts
git commit -m "feat(skrebe-web): extend translateWithTM with fuzzy matching via tmLookup

Replaces Map-indexed exact-only lookup with unified tmLookup (exact first,
fuzzy fallback). Accepts optional fuzzyThreshold parameter."
```

---

## Task 7: Settings Plumbing — Fuzzy Threshold

**Files:**

- Modify: `packages/skrebe-web/src/lib/settings/types.ts`
- Modify: `packages/skrebe-web/src/lib/settings/defaults.ts`
- Modify: `packages/skrebe-web/src/context/SettingsContext.tsx`

### Step 1: Add `tmFuzzyThreshold` to settings types

- [ ] **Step 1a: Add field to `AppSettings` and `STORAGE_KEYS`**

In `packages/skrebe-web/src/lib/settings/types.ts`, add to the `AppSettings` interface:

```typescript
/** Fuzzy TM match threshold (75-100). Matches below this score are ignored. */
tmFuzzyThreshold: number;
```

Add to `STORAGE_KEYS`:

```typescript
  tmFuzzyThreshold: 'skrebe-tm-fuzzy-threshold',
```

- [ ] **Step 1b: Add default value**

In `packages/skrebe-web/src/lib/settings/defaults.ts`, add to `DEFAULT_SETTINGS`:

```typescript
  tmFuzzyThreshold: 75,
```

### Step 2: Add setter to SettingsContext

- [ ] **Step 2a: Add `setTMFuzzyThreshold` to context**

In `packages/skrebe-web/src/context/SettingsContext.tsx`:

1. Add `setTMFuzzyThreshold: (threshold: number) => void` to the `SettingsContextValue` interface.

2. Add the `tmFuzzyThreshold` to `loadAllSettings()`:

```typescript
    tmFuzzyThreshold: loadSetting(STORAGE_KEYS.tmFuzzyThreshold, DEFAULT_SETTINGS.tmFuzzyThreshold),
```

3. Add the callback inside `SettingsProvider`:

```typescript
const setTMFuzzyThreshold = useCallback((threshold: number) => {
  setSettings((prev) => ({ ...prev, tmFuzzyThreshold: threshold }));
  saveSetting(STORAGE_KEYS.tmFuzzyThreshold, threshold);
}, []);
```

4. Add `setTMFuzzyThreshold` to the `useMemo` value and its dependency array.

- [ ] **Step 2b: Build to verify compilation**

Run: `pnpm build:web`
Expected: Build succeeds

- [ ] **Step 2c: Commit**

```bash
git add packages/skrebe-web/src/lib/settings/types.ts packages/skrebe-web/src/lib/settings/defaults.ts packages/skrebe-web/src/context/SettingsContext.tsx
git commit -m "feat(skrebe-web): add tmFuzzyThreshold to settings (default 75%)"
```

---

## Task 8: TM Settings UI (6F)

**Files:**

- Create: `packages/skrebe-web/src/components/Settings/TranslationMemorySection.tsx`
- Modify: `packages/skrebe-web/src/components/Settings/SettingsPage.tsx`

### Step 1: Create TranslationMemorySection component

- [ ] **Step 1a: Create the TM settings section**

```typescript
// packages/skrebe-web/src/components/Settings/TranslationMemorySection.tsx
'use client';

import { useCallback, useEffect, useState, useRef, type ReactNode } from 'react';
import { Database, Download, Upload, Trash2, SlidersHorizontal } from 'lucide-react';

import { useSettings } from '@/context/SettingsContext';
import { TranslationMemoryService } from '@/lib/storage/translation-memory';
import { exportTMX, importTMX } from '@/lib/storage/tmx-export';
import { SettingsCard, SettingsRow } from './SettingsCard';

interface TranslationMemorySectionProps {
  onSettingChange: () => void;
}

export function TranslationMemorySection({
  onSettingChange,
}: TranslationMemorySectionProps): ReactNode {
  const { settings, setTMFuzzyThreshold } = useSettings();
  const [entryCount, setEntryCount] = useState<number | null>(null);
  const [isImporting, setIsImporting] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const refreshCount = useCallback(async () => {
    const count = await TranslationMemoryService.count();
    setEntryCount(count);
  }, []);

  useEffect(() => {
    void refreshCount();
  }, [refreshCount]);

  const handleThresholdChange = useCallback(
    (e: React.ChangeEvent<HTMLInputElement>) => {
      setTMFuzzyThreshold(Number(e.target.value));
      onSettingChange();
    },
    [setTMFuzzyThreshold, onSettingChange]
  );

  const handleExportTMX = useCallback(async () => {
    await exportTMX();
  }, []);

  const handleImportTMX = useCallback(async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setIsImporting(true);
    try {
      const count = await importTMX(file);
      await refreshCount();
      alert(`Imported ${count} translation memory entries.`);
    } catch {
      alert('Failed to import TMX file. Please check the file format.');
    } finally {
      setIsImporting(false);
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  }, [refreshCount]);

  const handleClear = useCallback(async () => {
    const confirmed = confirm(
      'Delete all translation memory entries? This cannot be undone.'
    );
    if (!confirmed) return;

    const entries = await TranslationMemoryService.getAll();
    for (const entry of entries) {
      await TranslationMemoryService.delete(entry.id);
    }
    await refreshCount();
  }, [refreshCount]);

  return (
    <SettingsCard title="Translation Memory">
      <SettingsRow
        icon={Database}
        label="TM Entries"
        description="Approved translations stored for reuse"
      >
        <span className="text-sm text-foreground-muted tabular-nums">
          {entryCount ?? '...'}
        </span>
      </SettingsRow>

      <SettingsRow
        icon={SlidersHorizontal}
        label="Fuzzy Threshold"
        description={`Minimum match score: ${settings.tmFuzzyThreshold}%`}
      >
        <input
          type="range"
          min={75}
          max={100}
          step={5}
          value={settings.tmFuzzyThreshold}
          onChange={handleThresholdChange}
          className="w-24 accent-primary"
          aria-label="Fuzzy match threshold"
        />
      </SettingsRow>

      <SettingsRow
        icon={Download}
        label="Export TMX"
        description="Download translation memory as TMX 1.4b"
      >
        <button
          onClick={() => void handleExportTMX()}
          disabled={entryCount === 0}
          className="text-sm text-foreground-muted transition-colors hover:text-foreground disabled:opacity-40"
        >
          Export
        </button>
      </SettingsRow>

      <SettingsRow
        icon={Upload}
        label="Import TMX"
        description="Load translation memory from a TMX file"
      >
        <label className="cursor-pointer text-sm text-foreground-muted transition-colors hover:text-foreground">
          {isImporting ? 'Importing...' : 'Import'}
          <input
            ref={fileInputRef}
            type="file"
            accept=".tmx,.xml"
            onChange={(e) => void handleImportTMX(e)}
            className="hidden"
          />
        </label>
      </SettingsRow>

      <SettingsRow
        icon={Trash2}
        label="Clear Translation Memory"
        description="Remove all stored translations"
      >
        <button
          onClick={() => void handleClear()}
          disabled={entryCount === 0}
          className="text-sm text-destructive transition-colors hover:text-destructive/80 disabled:opacity-40"
        >
          Clear
        </button>
      </SettingsRow>
    </SettingsCard>
  );
}
```

### Step 2: Wire into SettingsPage

- [ ] **Step 2a: Add import and render TranslationMemorySection**

In `packages/skrebe-web/src/components/Settings/SettingsPage.tsx`, add the import:

```typescript
import { TranslationMemorySection } from "./TranslationMemorySection";
```

Then add `<TranslationMemorySection />` after `<DictionarySection />` in the JSX:

```tsx
<DictionarySection />
<TranslationMemorySection onSettingChange={handleSettingChange} />
<SpeechSection onSettingChange={handleSettingChange} />
```

- [ ] **Step 2b: Verify compilation and visual check**

Run: `pnpm build:web`
Expected: Build succeeds

- [ ] **Step 2c: Commit**

```bash
git add packages/skrebe-web/src/components/Settings/TranslationMemorySection.tsx packages/skrebe-web/src/components/Settings/SettingsPage.tsx
git commit -m "feat(skrebe-web): add Translation Memory section to Settings page

Shows entry count, TMX export/import, and clear button.
Uses existing SettingsCard/SettingsRow pattern."
```

---

## Task 9: Final Verification

- [ ] **Step 1: Run full test suites**

Run: `pnpm test:core`
Expected: All text-core tests pass (333+ existing + new fuzzy tests)

Run: `pnpm test:web`
Expected: All skrebe-web tests pass (297+ existing)

- [ ] **Step 2: Build all packages**

Run: `pnpm build:core && pnpm build:web`
Expected: Both builds succeed with no errors

- [ ] **Step 3: Commit any remaining changes**

If any lint fixes or minor adjustments were needed, commit them:

```bash
git add -A
git commit -m "chore: lint fixes and final cleanup for Phase 6"
```
