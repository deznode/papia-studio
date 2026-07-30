# Phase 3A-3D: TM Lookup + Pre-Translate Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** When the user clicks "Translate", check TM for exact matches per source paragraph. Matched paragraphs use the stored translation (free, instant). Only unmatched paragraphs go to the LLM. Show a toast summarizing what came from TM vs AI.

**Architecture:** Pure `tmLookupExact()` function in text-core (no Dexie). `translateWithTM()` service in skrebe-web orchestrates paragraph-level decomposition: TM lookup per paragraph, batch remaining to LLM, stitch results. `EditorView` calls `translateWithTM` instead of `translateToKriolu` when TM entries exist. Also extend `SuggestionSource` type with `'tm'` for future use.

**Tech Stack:** TypeScript, Vitest, `@papia/text-core` (`deriveSegments`, `normalizeText`, `TMEntry`), `TranslationMemoryService` (Dexie).

**Spec:** `arkhe/roadmap/theme1-tm-eval-harness.md` Phase 3A-3D

---

## File Structure

| File                                                       | Action | Responsibility                                          |
| ---------------------------------------------------------- | ------ | ------------------------------------------------------- |
| `packages/text-core/src/tm/lookup.ts`                      | Create | `tmLookupExact()` pure function + `TMLookupResult` type |
| `packages/text-core/src/tm/lookup.test.ts`                 | Create | Tests for exact lookup + sorting                        |
| `packages/text-core/src/tm/index.ts`                       | Modify | Export lookup function and types                        |
| `packages/text-core/src/index.ts`                          | Modify | Re-export lookup                                        |
| `packages/text-core/src/annotations.ts`                    | Modify | Add `'tm'` to SuggestionSource                          |
| `packages/skrebe-web/src/hooks/useSuggestions.ts`          | Modify | Add `tm: 4` to SOURCE_PRIORITY                          |
| `packages/skrebe-web/src/services/translateWithTM.ts`      | Create | TM-aware translation orchestrator                       |
| `packages/skrebe-web/src/services/translateWithTM.test.ts` | Create | Tests for paragraph decomposition logic                 |
| `packages/skrebe-web/src/components/EditorView.tsx`        | Modify | Call translateWithTM + toast                            |

---

### Task 1: Create tmLookupExact with tests (TDD)

**Files:**

- Create: `packages/text-core/src/tm/lookup.test.ts`
- Create: `packages/text-core/src/tm/lookup.ts`
- Modify: `packages/text-core/src/tm/index.ts`
- Modify: `packages/text-core/src/index.ts`

- [ ] **Step 1: Write the test file**

Create `packages/text-core/src/tm/lookup.test.ts`:

```typescript
import { describe, it, expect } from "vitest";
import { tmLookupExact, type TMLookupResult } from "./lookup";
import type { TMEntry } from "./types";

function makeTMEntry(overrides: Partial<TMEntry> = {}): TMEntry {
  return {
    id: "tm-1",
    sourceText: "Hello world",
    targetText: "Ola mundu",
    sourceNormalized: "hello world",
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

describe("tmLookupExact", () => {
  it("returns exact match with score 1.0 and band 100%", () => {
    const entries = [makeTMEntry()];
    const results = tmLookupExact("hello world", entries);

    expect(results).toHaveLength(1);
    expect(results[0].entry.targetText).toBe("Ola mundu");
    expect(results[0].matchType).toBe("exact");
    expect(results[0].score).toBe(1.0);
    expect(results[0].band).toBe("100%");
  });

  it("returns empty array for no match", () => {
    const entries = [makeTMEntry()];
    const results = tmLookupExact("goodbye", entries);

    expect(results).toEqual([]);
  });

  it("returns multiple matches sorted by updatedAt descending", () => {
    const entries = [
      makeTMEntry({
        id: "old",
        bundleId: "b-old",
        updatedAt: "2026-01-01T00:00:00Z",
      }),
      makeTMEntry({
        id: "new",
        bundleId: "b-new",
        updatedAt: "2026-03-01T00:00:00Z",
      }),
    ];
    const results = tmLookupExact("hello world", entries);

    expect(results).toHaveLength(2);
    expect(results[0].entry.id).toBe("new");
    expect(results[1].entry.id).toBe("old");
  });

  it("returns empty array for empty entries", () => {
    expect(tmLookupExact("hello", [])).toEqual([]);
  });

  it("matches are case-sensitive on sourceNormalized (caller normalizes)", () => {
    const entries = [makeTMEntry({ sourceNormalized: "hello world" })];
    // Exact match requires exact string
    expect(tmLookupExact("Hello World", entries)).toEqual([]);
    expect(tmLookupExact("hello world", entries)).toHaveLength(1);
  });
});
```

- [ ] **Step 2: Run tests to verify they fail**

Run: `cd packages/text-core && npx vitest run src/tm/lookup.test.ts`
Expected: FAIL — `Cannot find module './lookup'`

- [ ] **Step 3: Write the implementation**

Create `packages/text-core/src/tm/lookup.ts`:

```typescript
import type { TMEntry } from "./types";

/**
 * Result of a TM lookup query.
 */
export interface TMLookupResult {
  entry: TMEntry;
  matchType: "exact" | "fuzzy";
  score: number;
  band: "100%" | "95-99%" | "85-94%" | "75-84%";
}

/**
 * Find exact matches for a normalized query string in TM entries.
 *
 * Returns results sorted by updatedAt descending (most recent first).
 * First result is the "best" match for pre-translate.
 *
 * Pure function — no Dexie dependency. Caller provides entries array.
 */
export function tmLookupExact(
  query: string,
  entries: TMEntry[]
): TMLookupResult[] {
  return entries
    .filter((e) => e.sourceNormalized === query)
    .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt))
    .map((entry) => ({
      entry,
      matchType: "exact" as const,
      score: 1.0,
      band: "100%" as const,
    }));
}
```

- [ ] **Step 4: Run tests to verify they pass**

Run: `cd packages/text-core && npx vitest run src/tm/lookup.test.ts`
Expected: All tests PASS

- [ ] **Step 5: Update TM barrel and package exports**

Modify `packages/text-core/src/tm/index.ts` — replace contents with:

```typescript
/**
 * Translation Memory Module
 *
 * Types and utilities for translation memory storage and lookup.
 */

export type { TMEntry } from "./types";
export type { TMLookupResult } from "./lookup";
export { tmLookupExact } from "./lookup";
```

Modify `packages/text-core/src/index.ts` — replace the TM section at the end:

```typescript
// Translation Memory types and lookup
export type { TMEntry, TMLookupResult } from "./tm";
export { tmLookupExact } from "./tm";
```

- [ ] **Step 6: Verify build + all tests**

Run: `cd packages/text-core && npx tsc --noEmit && npx vitest run`
Expected: No errors, all tests pass

- [ ] **Step 7: Commit**

```bash
git add packages/text-core/src/tm/lookup.ts packages/text-core/src/tm/lookup.test.ts packages/text-core/src/tm/index.ts packages/text-core/src/index.ts
git commit -m "$(cat <<'EOF'
feat(text-core): add tmLookupExact for TM pre-translate matching

Pure function: filters entries by exact sourceNormalized match,
returns sorted by updatedAt desc. Phase 3A of Theme 1.

Co-Authored-By: Claude Opus 4.6 (1M context) <noreply@anthropic.com>
EOF
)"
```

---

### Task 2: Extend SuggestionSource with 'tm'

**Files:**

- Modify: `packages/text-core/src/annotations.ts`
- Modify: `packages/skrebe-web/src/hooks/useSuggestions.ts`

- [ ] **Step 1: Add 'tm' to SuggestionSource**

In `packages/text-core/src/annotations.ts`, change line 100:

From:

```typescript
export type SuggestionSource = "alupec" | "glossary" | "ai";
```

To:

```typescript
export type SuggestionSource = "alupec" | "glossary" | "ai" | "tm";
```

- [ ] **Step 2: Add tm to SOURCE_PRIORITY**

In `packages/skrebe-web/src/hooks/useSuggestions.ts`, change the SOURCE_PRIORITY object:

From:

```typescript
const SOURCE_PRIORITY: Record<SuggestionSource, number> = {
  alupec: 3,
  glossary: 2,
  ai: 1,
};
```

To:

```typescript
const SOURCE_PRIORITY: Record<SuggestionSource, number> = {
  tm: 4,
  alupec: 3,
  glossary: 2,
  ai: 1,
};
```

- [ ] **Step 3: Rebuild text-core and verify**

Run: `pnpm build:core && pnpm --filter skrebe-web exec tsc --noEmit 2>&1 | grep -v "e2e/" | head -10`
Expected: No new errors

- [ ] **Step 4: Verify all tests pass**

Run: `pnpm test:core && pnpm --filter skrebe-web test`
Expected: All tests pass

- [ ] **Step 5: Commit**

```bash
git add packages/text-core/src/annotations.ts packages/skrebe-web/src/hooks/useSuggestions.ts
git commit -m "$(cat <<'EOF'
feat: add 'tm' to SuggestionSource with highest priority

Prepares type system for future per-segment TM indicator.
tm: 4 (highest) > alupec: 3 > glossary: 2 > ai: 1.
Phase 3B of Theme 1.

Co-Authored-By: Claude Opus 4.6 (1M context) <noreply@anthropic.com>
EOF
)"
```

---

### Task 3: Create translateWithTM service with tests (TDD)

**Files:**

- Create: `packages/skrebe-web/src/services/translateWithTM.test.ts`
- Create: `packages/skrebe-web/src/services/translateWithTM.ts`

- [ ] **Step 1: Write the test file**

Create `packages/skrebe-web/src/services/translateWithTM.test.ts`:

```typescript
import { describe, it, expect, vi, beforeEach } from "vitest";
import type { TMEntry } from "@papia/text-core";

// Mock translateToKriolu to avoid actual API calls
vi.mock("./translationService", () => ({
  translateToKriolu: vi.fn(),
}));

import { translateWithTM } from "./translateWithTM";
import { translateToKriolu } from "./translationService";

const mockTranslate = vi.mocked(translateToKriolu);

function makeTMEntry(
  source: string,
  target: string,
  sourceNormalized?: string
): TMEntry {
  return {
    id: `tm-${source}`,
    sourceText: source,
    targetText: target,
    sourceNormalized: sourceNormalized ?? source.toLowerCase().trim(),
    confidence: 1.0,
    approved: true,
    bundleId: "bundle-1",
    createdAt: "2026-01-01T00:00:00Z",
    updatedAt: "2026-01-01T00:00:00Z",
    sourceLanguage: "en",
    targetLanguage: "kea",
  };
}

beforeEach(() => {
  vi.clearAllMocks();
});

describe("translateWithTM", () => {
  it("uses TM for all paragraphs when all match (skips LLM)", async () => {
    const tmEntries = [
      makeTMEntry("Hello", "Ola", "hello"),
      makeTMEntry("Goodbye", "Adeus", "goodbye"),
    ];

    const result = await translateWithTM(
      "Hello\n\nGoodbye",
      "Sotavento",
      tmEntries
    );

    expect(result.translation).toBe("Ola\n\nAdeus");
    expect(result.tmHits).toBe(2);
    expect(result.llmHits).toBe(0);
    expect(result.totalParagraphs).toBe(2);
    expect(result.provider).toBe("tm");
    expect(mockTranslate).not.toHaveBeenCalled();
  });

  it("sends only unmatched paragraphs to LLM", async () => {
    const tmEntries = [makeTMEntry("Hello", "Ola", "hello")];

    mockTranslate.mockResolvedValue({
      translation: "Adeus",
      provider: "google",
      model: "gemini-2.0-flash",
    });

    const result = await translateWithTM(
      "Hello\n\nGoodbye",
      "Sotavento",
      tmEntries
    );

    expect(result.translation).toBe("Ola\n\nAdeus");
    expect(result.tmHits).toBe(1);
    expect(result.llmHits).toBe(1);
    expect(result.provider).toBe("hybrid");
    // LLM only received "Goodbye", not "Hello"
    expect(mockTranslate).toHaveBeenCalledWith(
      "Goodbye",
      "Sotavento",
      undefined
    );
  });

  it("falls through to LLM when TM has no matches", async () => {
    mockTranslate.mockResolvedValue({
      translation: "Ola\n\nAdeus",
      provider: "google",
    });

    const result = await translateWithTM(
      "Hello\n\nGoodbye",
      "Sotavento",
      [] // empty TM
    );

    expect(result.tmHits).toBe(0);
    expect(result.llmHits).toBe(2);
    expect(mockTranslate).toHaveBeenCalledWith(
      "Hello\n\nGoodbye",
      "Sotavento",
      undefined
    );
  });

  it("handles single paragraph with TM match", async () => {
    const tmEntries = [makeTMEntry("Hello world", "Ola mundu", "hello world")];

    const result = await translateWithTM("Hello world", "Sotavento", tmEntries);

    expect(result.translation).toBe("Ola mundu");
    expect(result.tmHits).toBe(1);
    expect(result.llmHits).toBe(0);
    expect(mockTranslate).not.toHaveBeenCalled();
  });

  it("handles LLM returning fewer paragraphs than sent (defensive padding)", async () => {
    // Send 2 unmatched paragraphs but LLM returns only 1
    mockTranslate.mockResolvedValue({
      translation: "Ola",
      provider: "google",
    });

    const result = await translateWithTM(
      "Hello\n\nGoodbye",
      "Sotavento",
      [] // no TM matches
    );

    // Second paragraph should be padded with empty string
    expect(result.translation).toBe("Ola\n\n");
  });
});
```

- [ ] **Step 2: Run tests to verify they fail**

Run: `cd packages/skrebe-web && npx vitest run src/services/translateWithTM.test.ts`
Expected: FAIL — `Cannot find module './translateWithTM'`

- [ ] **Step 3: Write the implementation**

Create `packages/skrebe-web/src/services/translateWithTM.ts`:

```typescript
import { deriveSegments, normalizeText, tmLookupExact } from "@papia/text-core";
import type { TMEntry } from "@papia/text-core";
import {
  translateToKriolu,
  type TranslateOptions,
  type TranslationResult,
} from "./translationService";
import type { Variant } from "@/types";

export interface TMTranslationResult extends TranslationResult {
  /** Paragraphs resolved from Translation Memory */
  tmHits: number;
  /** Paragraphs sent to LLM */
  llmHits: number;
  /** Total source paragraphs */
  totalParagraphs: number;
}

/**
 * Translate source text with TM pre-translate.
 *
 * For each source paragraph:
 * - If TM has an exact match → use stored translation (free, instant)
 * - If no match → batch with other unmatched paragraphs and send to LLM
 *
 * Stitches results back together in original paragraph order.
 */
export async function translateWithTM(
  sourceText: string,
  variant: Variant,
  tmEntries: TMEntry[],
  options?: TranslateOptions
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

  // Phase 1: Check TM for each source paragraph
  const results: (string | null)[] = new Array(totalParagraphs).fill(null);
  const unmatchedIndices: number[] = [];
  let tmHits = 0;

  for (let i = 0; i < totalParagraphs; i++) {
    const normalized = normalizeText(sourceParagraphs[i].text);
    const matches = tmLookupExact(normalized, tmEntries);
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

- [ ] **Step 4: Run tests to verify they pass**

Run: `cd packages/skrebe-web && npx vitest run src/services/translateWithTM.test.ts`
Expected: All tests PASS

- [ ] **Step 5: Commit**

```bash
git add packages/skrebe-web/src/services/translateWithTM.ts packages/skrebe-web/src/services/translateWithTM.test.ts
git commit -m "$(cat <<'EOF'
feat(skrebe-web): add translateWithTM for paragraph-level TM pre-translate

TM matches bypass LLM. Only unmatched paragraphs sent to API.
Results stitched in original order. Phase 3C of Theme 1.

Co-Authored-By: Claude Opus 4.6 (1M context) <noreply@anthropic.com>
EOF
)"
```

---

### Task 4: Wire translateWithTM into EditorView

**Files:**

- Modify: `packages/skrebe-web/src/components/EditorView.tsx`

- [ ] **Step 1: Read EditorView.tsx**

Read `packages/skrebe-web/src/components/EditorView.tsx` to see the current `handleAutoTranslate` function.

- [ ] **Step 2: Add imports**

Add these imports at the top of EditorView.tsx (after the existing `translateToKriolu` import line):

```typescript
import {
  translateWithTM,
  type TMTranslationResult,
} from "@/services/translateWithTM";
import { TranslationMemoryService } from "@/lib/storage/translation-memory";
```

- [ ] **Step 3: Replace handleAutoTranslate**

The current `handleAutoTranslate` function (starts with `async function handleAutoTranslate(): Promise<void> {`) looks like:

```typescript
async function handleAutoTranslate(): Promise<void> {
  if (!hasSourceText) return;
  setIsTranslating(true);
  try {
    const result = await translateToKriolu(
      bundle.source.text,
      variant,
      translateOptions
    );
    if (result.rateLimit) setQuota(result.rateLimit);
    onTargetChange(result.translation);
    onReviewEvent?.({
      type: "generated",
      data: {
        model: result.model ?? "unknown",
        variant,
        provider: result.provider,
      },
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Translation failed";
    toast.error(message);
  } finally {
    setIsTranslating(false);
  }
}
```

Replace with:

```typescript
async function handleAutoTranslate(): Promise<void> {
  if (!hasSourceText) return;
  setIsTranslating(true);
  try {
    // Load TM entries and use TM-aware translation if available
    const tmEntries = await TranslationMemoryService.getAll();
    let result;
    if (tmEntries.length > 0) {
      const tmResult = await translateWithTM(
        bundle.source.text,
        variant,
        tmEntries,
        translateOptions
      );
      result = tmResult;
      // Show toast with TM/AI breakdown
      if (tmResult.tmHits > 0 && tmResult.llmHits > 0) {
        toast.success(
          `Translated: ${tmResult.tmHits} from memory, ${tmResult.llmHits} from AI`
        );
      } else if (tmResult.tmHits > 0 && tmResult.llmHits === 0) {
        toast.success(`Translated: ${tmResult.tmHits} paragraphs from memory`);
      }
    } else {
      result = await translateToKriolu(
        bundle.source.text,
        variant,
        translateOptions
      );
    }
    if (result.rateLimit) setQuota(result.rateLimit);
    onTargetChange(result.translation);
    onReviewEvent?.({
      type: "generated",
      data: {
        model: result.model ?? "unknown",
        variant,
        provider: result.provider,
      },
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : "Translation failed";
    toast.error(message);
  } finally {
    setIsTranslating(false);
  }
}
```

- [ ] **Step 4: Verify build**

Run: `pnpm build:core && cd packages/skrebe-web && npx tsc --noEmit 2>&1 | grep -v "e2e/" | head -10`
Expected: No new errors

- [ ] **Step 5: Verify all tests pass**

Run: `pnpm test:core && pnpm --filter skrebe-web test`
Expected: All tests pass

- [ ] **Step 6: Commit**

```bash
git add packages/skrebe-web/src/components/EditorView.tsx
git commit -m "$(cat <<'EOF'
feat(skrebe-web): wire TM pre-translate into editor translate button

Translate button now checks TM first. Matched paragraphs bypass LLM.
Toast shows TM/AI breakdown. Falls back to pure LLM when TM is empty.
Phase 3D of Theme 1.

Co-Authored-By: Claude Opus 4.6 (1M context) <noreply@anthropic.com>
EOF
)"
```

---

## Verification

After all tasks are complete:

1. `pnpm test:core` — text-core tests pass (lookup tests + existing)
2. `pnpm --filter skrebe-web test` — skrebe-web tests pass (translateWithTM tests + existing)
3. `pnpm build:core` — TypeScript build succeeds
4. **Manual E2E test** (dev server running):
   - Open doc A, paste 3 paragraphs of English, translate (all go to LLM)
   - Approve 2 segments via Cmd+Shift+A → TM entries created in IndexedDB
   - Open doc B, paste the same 3 paragraphs, click Translate
   - Toast shows: "Translated: 2 from memory, 1 from AI"
   - The 2 TM-matched paragraphs appear instantly; only 1 goes to LLM
   - Quality checks (ALUPEC linter) still run on all output
