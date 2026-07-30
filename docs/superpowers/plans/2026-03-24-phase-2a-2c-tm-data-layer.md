# Phase 2A-2C: TM Data Layer Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Create the Translation Memory data layer — types in `@papia/text-core`, a new Dexie table in IndexedDB, and a CRUD service following existing patterns.

**Architecture:** `TMEntry` type lives in `text-core` (shared). Dexie schema v5 adds a `translationMemory` table with compound index for segment lookup. `TranslationMemoryService` follows the `UserWordService` pattern: stateless CRUD wrapper over Dexie with normalization and dedup.

**Tech Stack:** TypeScript strict, Dexie (IndexedDB), Vitest + `fake-indexeddb/auto` for testing, nanoid for IDs.

**Spec:** `arkhe/roadmap/theme1-tm-eval-harness.md` Phase 2A-2C

---

## File Structure

| File                                                                       | Action | Responsibility                                 |
| -------------------------------------------------------------------------- | ------ | ---------------------------------------------- |
| `packages/text-core/src/tm/types.ts`                                       | Create | `TMEntry` interface                            |
| `packages/text-core/src/tm/index.ts`                                       | Create | Barrel export for TM module                    |
| `packages/text-core/src/index.ts`                                          | Modify | Add TM type re-exports                         |
| `packages/skrebe-web/src/lib/storage/db.ts`                                | Modify | Dexie v5 schema with `translationMemory` table |
| `packages/skrebe-web/src/lib/storage/translation-memory.ts`                | Create | `TranslationMemoryService` CRUD                |
| `packages/skrebe-web/src/lib/storage/__tests__/translation-memory.test.ts` | Create | Service tests with fake-indexeddb              |

---

### Task 1: Create TMEntry type and barrel export

**Files:**

- Create: `packages/text-core/src/tm/types.ts`
- Create: `packages/text-core/src/tm/index.ts`
- Modify: `packages/text-core/src/index.ts`

- [ ] **Step 1: Create the TMEntry type**

Create `packages/text-core/src/tm/types.ts`:

```typescript
/**
 * A translation memory entry — a source-target pair from an approved segment.
 */
export interface TMEntry {
  /** Unique identifier (nanoid) */
  id: string;
  /** Original source text (English) */
  sourceText: string;
  /** Original target text (Kriolu) */
  targetText: string;
  /** Normalized source for dedup and lookup */
  sourceNormalized: string;
  /** Confidence score 0.0-1.0 (1.0 = human-approved) */
  confidence: number;
  /** Whether this entry came from an approved segment */
  approved: boolean;
  /** Origin document ID */
  bundleId: string;
  /** Origin segment ID (for unapproval lookup) */
  segmentId?: string;
  /** ISO 8601 creation timestamp */
  createdAt: string;
  /** ISO 8601 last update timestamp */
  updatedAt: string;
  /** Source language code */
  sourceLanguage: string;
  /** Target language code */
  targetLanguage: string;
}
```

- [ ] **Step 2: Create the TM barrel export**

Create `packages/text-core/src/tm/index.ts`:

```typescript
/**
 * Translation Memory Module
 *
 * Types and utilities for translation memory storage and lookup.
 */

export type { TMEntry } from "./types";
```

- [ ] **Step 3: Add TM exports to the package barrel**

Add this block to `packages/text-core/src/index.ts` after the tokenizer section (end of file):

```typescript
// Translation Memory types
export type { TMEntry } from "./tm";
```

- [ ] **Step 4: Verify build**

Run: `cd packages/text-core && npx tsc --noEmit`
Expected: No errors

- [ ] **Step 5: Commit**

```bash
git add packages/text-core/src/tm/types.ts packages/text-core/src/tm/index.ts packages/text-core/src/index.ts
git commit -m "$(cat <<'EOF'
feat(text-core): add TMEntry type for translation memory

Shared type for TM entries: source-target pairs from approved segments.
Exported from @papia/text-core. Phase 2A of Theme 1.

Co-Authored-By: Claude Opus 4.6 (1M context) <noreply@anthropic.com>
EOF
)"
```

---

### Task 2: Add Dexie v5 schema with translationMemory table

**Files:**

- Modify: `packages/skrebe-web/src/lib/storage/db.ts`

- [ ] **Step 1: Read the current db.ts file**

Read `packages/skrebe-web/src/lib/storage/db.ts` to see the current schema (v4).

- [ ] **Step 2: Add TMEntry import and table declaration**

At the top of `db.ts`, add `TMEntry` to the import from `@papia/text-core`:

Change:

```typescript
import type {
  DocumentBundle,
  PartOfSpeech,
  Dialect,
  GlossaryEntry,
} from "@papia/text-core";
```

To:

```typescript
import type {
  DocumentBundle,
  PartOfSpeech,
  Dialect,
  GlossaryEntry,
  TMEntry,
} from "@papia/text-core";
```

Add a new table declaration to the `BundleDatabase` class, after the `wordCorrections` line:

```typescript
  translationMemory!: Table<TMEntry, string>;
```

- [ ] **Step 3: Add v5 schema**

Add the v5 schema block after the v4 block inside the constructor, before the closing `}`:

```typescript
// v5: Add translationMemory table for translation memory entries
// CRITICAL: re-declare ALL existing tables — omission would delete them
this.version(5).stores({
  bundles: "meta.id, meta.updatedAt",
  userWords: "id, word, pos, dialect, createdAt",
  globalGlossary: "id, source, policy",
  wordCorrections: "id, [sourceId+originalWord], sourceId, createdAt",
  translationMemory:
    "id, sourceNormalized, bundleId, [bundleId+segmentId], createdAt, updatedAt",
});
```

- [ ] **Step 4: Verify build**

Run: `cd packages/skrebe-web && npx tsc --noEmit`
Expected: No errors (may need `pnpm build:core` first if text-core dist is stale)

- [ ] **Step 5: Verify existing tests still pass**

Run: `pnpm test:web`
Expected: All existing tests PASS

- [ ] **Step 6: Commit**

```bash
git add packages/skrebe-web/src/lib/storage/db.ts
git commit -m "$(cat <<'EOF'
feat(skrebe-web): add Dexie v5 schema with translationMemory table

Indexed fields: id, sourceNormalized, bundleId, [bundleId+segmentId],
createdAt, updatedAt. Compound index enables segment-level lookup for
unapproval. Phase 2B of Theme 1.

Co-Authored-By: Claude Opus 4.6 (1M context) <noreply@anthropic.com>
EOF
)"
```

---

### Task 3: Write failing tests for TranslationMemoryService

**Files:**

- Create: `packages/skrebe-web/src/lib/storage/__tests__/translation-memory.test.ts`

- [ ] **Step 1: Create the test file**

This follows the exact pattern from `word-corrections.test.ts` — `fake-indexeddb/auto` import, `beforeEach` clearing the table.

```typescript
import "fake-indexeddb/auto";
import { describe, it, expect, beforeEach } from "vitest";
import { db } from "../db";
import { TranslationMemoryService } from "../translation-memory";

beforeEach(async () => {
  await db.translationMemory.clear();
});

describe("TranslationMemoryService", () => {
  const baseTMEntry = {
    sourceText: "Hello world",
    targetText: "Ola mundu",
    sourceNormalized: "hello world",
    confidence: 1.0,
    approved: true,
    bundleId: "bundle-1",
    segmentId: "seg-1",
    sourceLanguage: "en",
    targetLanguage: "kea",
  };

  describe("upsert()", () => {
    it("creates a new entry with generated id and timestamps", async () => {
      const result = await TranslationMemoryService.upsert(baseTMEntry);

      expect(result.id).toBeDefined();
      expect(result.sourceText).toBe("Hello world");
      expect(result.targetText).toBe("Ola mundu");
      expect(result.sourceNormalized).toBe("hello world");
      expect(result.createdAt).toBeDefined();
      expect(result.updatedAt).toBeDefined();
    });

    it("updates existing entry when sourceNormalized + bundleId match", async () => {
      const first = await TranslationMemoryService.upsert(baseTMEntry);
      const second = await TranslationMemoryService.upsert({
        ...baseTMEntry,
        targetText: "Ola mundu updated",
      });

      expect(second.id).toBe(first.id);
      expect(second.targetText).toBe("Ola mundu updated");

      const count = await TranslationMemoryService.count();
      expect(count).toBe(1);
    });

    it("creates separate entries for different bundles with same source", async () => {
      await TranslationMemoryService.upsert(baseTMEntry);
      await TranslationMemoryService.upsert({
        ...baseTMEntry,
        bundleId: "bundle-2",
        targetText: "Ola mundo",
      });

      const count = await TranslationMemoryService.count();
      expect(count).toBe(2);
    });
  });

  describe("findExact()", () => {
    it("returns entries matching sourceNormalized sorted by updatedAt desc", async () => {
      await TranslationMemoryService.upsert({
        ...baseTMEntry,
        bundleId: "bundle-old",
      });
      // Small delay to ensure different updatedAt
      await new Promise((r) => setTimeout(r, 10));
      await TranslationMemoryService.upsert({
        ...baseTMEntry,
        bundleId: "bundle-new",
        targetText: "Newer translation",
      });

      const results = await TranslationMemoryService.findExact("hello world");

      expect(results).toHaveLength(2);
      expect(results[0].bundleId).toBe("bundle-new");
      expect(results[1].bundleId).toBe("bundle-old");
    });

    it("returns empty array for no match", async () => {
      const results = await TranslationMemoryService.findExact("nonexistent");
      expect(results).toEqual([]);
    });
  });

  describe("findBySegment()", () => {
    it("finds entry by bundleId + segmentId compound key", async () => {
      await TranslationMemoryService.upsert(baseTMEntry);

      const result = await TranslationMemoryService.findBySegment(
        "bundle-1",
        "seg-1"
      );
      expect(result).toBeDefined();
      expect(result!.sourceText).toBe("Hello world");
    });

    it("returns undefined for non-existent segment", async () => {
      const result = await TranslationMemoryService.findBySegment(
        "bundle-1",
        "nonexistent"
      );
      expect(result).toBeUndefined();
    });
  });

  describe("getByBundle()", () => {
    it("returns all entries for a bundle", async () => {
      await TranslationMemoryService.upsert(baseTMEntry);
      await TranslationMemoryService.upsert({
        ...baseTMEntry,
        sourceText: "Goodbye",
        sourceNormalized: "goodbye",
        segmentId: "seg-2",
      });
      await TranslationMemoryService.upsert({
        ...baseTMEntry,
        bundleId: "bundle-other",
      });

      const results = await TranslationMemoryService.getByBundle("bundle-1");
      expect(results).toHaveLength(2);
    });
  });

  describe("getAll()", () => {
    it("returns all entries", async () => {
      await TranslationMemoryService.upsert(baseTMEntry);
      await TranslationMemoryService.upsert({
        ...baseTMEntry,
        bundleId: "bundle-2",
      });

      const all = await TranslationMemoryService.getAll();
      expect(all).toHaveLength(2);
    });
  });

  describe("deleteBySegment()", () => {
    it("deletes entry matching bundleId + segmentId", async () => {
      await TranslationMemoryService.upsert(baseTMEntry);
      const deleted = await TranslationMemoryService.deleteBySegment(
        "bundle-1",
        "seg-1"
      );

      expect(deleted).toBe(true);
      expect(await TranslationMemoryService.count()).toBe(0);
    });

    it("returns false for non-existent entry", async () => {
      const deleted = await TranslationMemoryService.deleteBySegment(
        "bundle-1",
        "nonexistent"
      );
      expect(deleted).toBe(false);
    });
  });

  describe("delete()", () => {
    it("deletes entry by id", async () => {
      const entry = await TranslationMemoryService.upsert(baseTMEntry);
      const deleted = await TranslationMemoryService.delete(entry.id);

      expect(deleted).toBe(true);
      expect(await TranslationMemoryService.count()).toBe(0);
    });
  });

  describe("bulkImport()", () => {
    it("imports multiple entries", async () => {
      const entries = [
        {
          ...baseTMEntry,
          id: "import-1",
          createdAt: new Date().toISOString(),
          updatedAt: new Date().toISOString(),
        },
        {
          ...baseTMEntry,
          id: "import-2",
          sourceNormalized: "goodbye",
          createdAt: new Date().toISOString(),
          updatedAt: new Date().toISOString(),
        },
      ];

      const count = await TranslationMemoryService.bulkImport(entries);
      expect(count).toBe(2);
      expect(await TranslationMemoryService.count()).toBe(2);
    });
  });

  describe("count()", () => {
    it("returns 0 for empty table", async () => {
      expect(await TranslationMemoryService.count()).toBe(0);
    });
  });
});
```

- [ ] **Step 2: Run tests to verify they fail**

Run: `cd packages/skrebe-web && npx vitest run src/lib/storage/__tests__/translation-memory.test.ts`
Expected: FAIL — `Cannot find module '../translation-memory'`

---

### Task 4: Implement TranslationMemoryService

**Files:**

- Create: `packages/skrebe-web/src/lib/storage/translation-memory.ts`

- [ ] **Step 1: Write the implementation**

```typescript
/**
 * TranslationMemoryService - CRUD operations for translation memory entries
 *
 * Stores source-target translation pairs from approved segments in IndexedDB.
 * Follows the UserWordService pattern: stateless CRUD wrapper over Dexie.
 */

import { nanoid } from "nanoid";
import { db } from "./db";
import type { TMEntry } from "@papia/text-core";

/** Input for creating/upserting a TM entry. ID and timestamps are generated. */
export interface UpsertTMInput {
  sourceText: string;
  targetText: string;
  sourceNormalized: string;
  confidence: number;
  approved: boolean;
  bundleId: string;
  segmentId?: string;
  sourceLanguage: string;
  targetLanguage: string;
}

export const TranslationMemoryService = {
  /**
   * Create or update a TM entry.
   * Dedup key: sourceNormalized + bundleId (same source in different bundles = separate entries).
   */
  async upsert(input: UpsertTMInput): Promise<TMEntry> {
    const now = new Date().toISOString();

    // Check for existing entry with same sourceNormalized + bundleId
    const existing = await db.translationMemory
      .where("sourceNormalized")
      .equals(input.sourceNormalized)
      .and((entry) => entry.bundleId === input.bundleId)
      .first();

    if (existing) {
      const updates: Partial<TMEntry> = {
        targetText: input.targetText,
        confidence: input.confidence,
        approved: input.approved,
        segmentId: input.segmentId,
        updatedAt: now,
      };
      await db.translationMemory.update(existing.id, updates);
      return { ...existing, ...updates };
    }

    const entry: TMEntry = {
      id: nanoid(),
      ...input,
      createdAt: now,
      updatedAt: now,
    };
    await db.translationMemory.add(entry);
    return entry;
  },

  /**
   * Find entries by exact sourceNormalized match.
   * Returns sorted by updatedAt descending (most recent first).
   */
  async findExact(sourceNormalized: string): Promise<TMEntry[]> {
    const entries = await db.translationMemory
      .where("sourceNormalized")
      .equals(sourceNormalized)
      .toArray();
    return entries.sort((a, b) => b.updatedAt.localeCompare(a.updatedAt));
  },

  /**
   * Find a single entry by bundleId + segmentId compound key.
   * Used for unapproval lookup.
   */
  async findBySegment(
    bundleId: string,
    segmentId: string
  ): Promise<TMEntry | undefined> {
    return db.translationMemory
      .where("[bundleId+segmentId]")
      .equals([bundleId, segmentId])
      .first();
  },

  /** Get all entries for a specific bundle (for export snapshot). */
  async getByBundle(bundleId: string): Promise<TMEntry[]> {
    return db.translationMemory.where("bundleId").equals(bundleId).toArray();
  },

  /** Get all TM entries (for fuzzy search — loads into memory). */
  async getAll(): Promise<TMEntry[]> {
    return db.translationMemory.toArray();
  },

  /** Delete a TM entry by ID. */
  async delete(id: string): Promise<boolean> {
    const existing = await db.translationMemory.get(id);
    if (!existing) return false;
    await db.translationMemory.delete(id);
    return true;
  },

  /** Delete TM entry by bundleId + segmentId (for unapproval). */
  async deleteBySegment(bundleId: string, segmentId: string): Promise<boolean> {
    const entry = await db.translationMemory
      .where("[bundleId+segmentId]")
      .equals([bundleId, segmentId])
      .first();
    if (!entry) return false;
    await db.translationMemory.delete(entry.id);
    return true;
  },

  /** Import TM entries in bulk (for bundle import merge). */
  async bulkImport(entries: TMEntry[]): Promise<number> {
    await db.translationMemory.bulkPut(entries);
    return entries.length;
  },

  /** Count total TM entries. */
  async count(): Promise<number> {
    return db.translationMemory.count();
  },
};
```

- [ ] **Step 2: Run TM tests to verify they pass**

Run: `cd packages/skrebe-web && npx vitest run src/lib/storage/__tests__/translation-memory.test.ts`
Expected: All tests PASS

- [ ] **Step 3: Run all skrebe-web tests to verify no regressions**

Run: `pnpm test:web`
Expected: All tests PASS

- [ ] **Step 4: Commit**

```bash
git add packages/skrebe-web/src/lib/storage/translation-memory.ts packages/skrebe-web/src/lib/storage/__tests__/translation-memory.test.ts
git commit -m "$(cat <<'EOF'
feat(skrebe-web): add TranslationMemoryService with full CRUD

Upsert with dedup (sourceNormalized + bundleId), findExact sorted by
updatedAt desc, compound key lookup for unapproval (deleteBySegment),
bulk import for bundle merge. Phase 2C of Theme 1.

Co-Authored-By: Claude Opus 4.6 (1M context) <noreply@anthropic.com>
EOF
)"
```

---

## Verification

After all tasks are complete:

1. `pnpm test:core` — text-core tests pass (TMEntry type compiles)
2. `pnpm build:core` — TypeScript build succeeds, `dist/tm/` generated
3. `pnpm test:web` — all skrebe-web tests pass (existing + TM service tests)
4. Import check: `TMEntry` is importable from `@papia/text-core`
5. Service methods: upsert dedup, findExact ranking, findBySegment, deleteBySegment, bulkImport all tested
