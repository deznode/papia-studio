# Phase 1A: normalizeText Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Create `normalizeText()` — a pure text normalization function in `@papia/text-core` that standardizes whitespace, quotes, line endings, and Unicode for consistent TM lookup.

**Architecture:** Single pure function in a new `tokenizer/` module within `packages/text-core`. No dependencies beyond Node built-ins. Idempotent: `normalizeText(normalizeText(x)) === normalizeText(x)`. Exported via barrel from `@papia/text-core`.

**Tech Stack:** TypeScript (strict mode, ES2022 target), Vitest for testing, tsc for build.

**Spec:** `arkhe/roadmap/theme1-tm-eval-harness.md` Phase 1A

---

## File Structure

| File                                                 | Action | Responsibility                                  |
| ---------------------------------------------------- | ------ | ----------------------------------------------- |
| `packages/text-core/src/tokenizer/normalize.ts`      | Create | `normalizeText()` pure function                 |
| `packages/text-core/src/tokenizer/normalize.test.ts` | Create | Tests for all normalization rules + idempotency |
| `packages/text-core/src/tokenizer/index.ts`          | Create | Barrel export for tokenizer module              |
| `packages/text-core/src/index.ts`                    | Modify | Add tokenizer re-exports                        |

---

### Task 1: Write failing tests for normalizeText

**Files:**

- Create: `packages/text-core/src/tokenizer/normalize.test.ts`

- [ ] **Step 1: Create the test file**

```typescript
import { describe, it, expect } from "vitest";
import { normalizeText } from "./normalize";

describe("normalizeText", () => {
  describe("smart quotes", () => {
    it("converts left/right double quotes to straight quotes", () => {
      expect(normalizeText("\u201CHello\u201D")).toBe('"Hello"');
    });

    it("converts left/right single quotes to straight quotes", () => {
      expect(normalizeText("\u2018world\u2019")).toBe("'world'");
    });
  });

  describe("whitespace normalization", () => {
    it("collapses multiple spaces to single space", () => {
      expect(normalizeText("hello   world")).toBe("hello world");
    });

    it("preserves single newlines", () => {
      expect(normalizeText("line one\nline two")).toBe("line one\nline two");
    });

    it("preserves double newlines (paragraph breaks)", () => {
      expect(normalizeText("para one\n\npara two")).toBe(
        "para one\n\npara two"
      );
    });

    it("does not collapse spaces across newlines", () => {
      expect(normalizeText("hello\n  world")).toBe("hello\nworld");
    });

    it("normalizes tab characters to spaces", () => {
      expect(normalizeText("hello\tworld")).toBe("hello world");
    });

    it("preserves triple+ newlines", () => {
      expect(normalizeText("a\n\n\nb")).toBe("a\n\n\nb");
    });
  });

  describe("line endings", () => {
    it("converts \\r\\n to \\n", () => {
      expect(normalizeText("hello\r\nworld")).toBe("hello\nworld");
    });

    it("converts standalone \\r to \\n", () => {
      expect(normalizeText("hello\rworld")).toBe("hello\nworld");
    });
  });

  describe("trailing whitespace", () => {
    it("trims trailing whitespace per line", () => {
      expect(normalizeText("hello   \nworld  ")).toBe("hello\nworld");
    });

    it("trims trailing whitespace before paragraph breaks", () => {
      expect(normalizeText("para one  \n\npara two  ")).toBe(
        "para one\n\npara two"
      );
    });
  });

  describe("Unicode NFC normalization", () => {
    it("normalizes decomposed diacritics to composed form", () => {
      // e + combining acute accent (NFD) → e with acute (NFC)
      const decomposed = "e\u0301";
      const composed = "\u00E9";
      expect(normalizeText(decomposed)).toBe(composed);
    });

    it("leaves already-composed characters unchanged", () => {
      expect(normalizeText("\u00E9")).toBe("\u00E9");
    });
  });

  describe("idempotency", () => {
    it("produces the same result when applied twice", () => {
      const inputs = [
        "\u201CHello\u201D  world\r\n  test  \n\nfoo  ",
        "e\u0301 simple text",
        "already clean text",
        "",
        "   ",
      ];
      for (const input of inputs) {
        const once = normalizeText(input);
        const twice = normalizeText(once);
        expect(twice).toBe(once);
      }
    });
  });

  describe("edge cases", () => {
    it("returns empty string for empty input", () => {
      expect(normalizeText("")).toBe("");
    });

    it("returns empty string for whitespace-only input", () => {
      expect(normalizeText("   ")).toBe("");
    });

    it("handles mixed smart quotes and whitespace", () => {
      expect(normalizeText("\u201CHello\u201D   \u2018world\u2019")).toBe(
        "\"Hello\" 'world'"
      );
    });
  });
});
```

- [ ] **Step 2: Run tests to verify they fail**

Run: `cd packages/text-core && npx vitest run src/tokenizer/normalize.test.ts`
Expected: FAIL — `Cannot find module './normalize'`

---

### Task 2: Implement normalizeText

**Files:**

- Create: `packages/text-core/src/tokenizer/normalize.ts`

- [ ] **Step 1: Write the implementation**

```typescript
/**
 * Normalize text for consistent TM lookup and comparison.
 *
 * - Smart quotes → straight quotes
 * - Multi-space → single space (preserves \n)
 * - \r\n and \r → \n
 * - Trim whitespace per line (leading + trailing)
 * - NFC Unicode normalization
 *
 * Idempotent: normalizeText(normalizeText(x)) === normalizeText(x)
 */
export function normalizeText(input: string): string {
  if (!input) return "";

  let text = input;

  // 1. Normalize line endings: \r\n → \n, standalone \r → \n
  text = text.replace(/\r\n/g, "\n").replace(/\r/g, "\n");

  // 2. Smart quotes → straight quotes
  text = text.replace(/[\u201C\u201D]/g, '"');
  text = text.replace(/[\u2018\u2019]/g, "'");

  // 3. Collapse horizontal whitespace + trim each line
  text = text
    .split("\n")
    .map((line) => line.replace(/[ \t]+/g, " ").trim())
    .join("\n");

  // 4. Trim leading/trailing whitespace from the whole string
  text = text.trim();

  // 5. NFC Unicode normalization (consistent diacritics)
  text = text.normalize("NFC");

  return text;
}
```

- [ ] **Step 2: Run tests to verify they pass**

Run: `cd packages/text-core && npx vitest run src/tokenizer/normalize.test.ts`
Expected: All tests PASS

- [ ] **Step 3: Commit**

```bash
git add packages/text-core/src/tokenizer/normalize.ts packages/text-core/src/tokenizer/normalize.test.ts
git commit -m "feat(text-core): add normalizeText for TM lookup normalization

Pure function: smart quotes, whitespace, line endings, NFC Unicode.
Idempotent. First step of Theme 1 tokenizer pipeline (Phase 1A)."
```

---

### Task 3: Create barrel export and wire into package

**Files:**

- Create: `packages/text-core/src/tokenizer/index.ts`
- Modify: `packages/text-core/src/index.ts`

- [ ] **Step 1: Create the tokenizer barrel export**

```typescript
/**
 * Tokenizer Module
 *
 * Text normalization and tokenization utilities.
 * Phase 1A: normalizeText only. Extended in Phase 5 with sentence/word/phrase tokenization.
 */

export { normalizeText } from "./normalize";
```

- [ ] **Step 2: Add tokenizer exports to the package barrel**

Add the following block to `packages/text-core/src/index.ts` after the dialect mapping section (end of file):

```typescript
// Tokenizer module
export { normalizeText } from "./tokenizer";
```

- [ ] **Step 3: Verify the build succeeds**

Run: `cd packages/text-core && npx tsc --noEmit`
Expected: No errors

- [ ] **Step 4: Verify all existing tests still pass**

Run: `cd packages/text-core && npx vitest run`
Expected: All tests PASS (existing + new normalize tests)

- [ ] **Step 5: Verify the full monorepo tests pass**

Run: `pnpm test:core`
Expected: All tests PASS

- [ ] **Step 6: Commit**

```bash
git add packages/text-core/src/tokenizer/index.ts packages/text-core/src/index.ts
git commit -m "feat(text-core): wire normalizeText into @papia/text-core exports

Barrel export via tokenizer/index.ts. Available as:
import { normalizeText } from '@papia/text-core'"
```

---

## Verification

After all tasks are complete:

1. `pnpm test:core` — all text-core tests pass (existing + normalize)
2. `pnpm build:core` — TypeScript build succeeds, `dist/tokenizer/` generated
3. Import check: `normalizeText` is importable from `@papia/text-core`
4. Idempotency: applying `normalizeText` twice produces the same result as once
