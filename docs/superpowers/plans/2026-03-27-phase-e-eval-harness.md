# Phase E: Eval Harness — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Add ALUPEC compliance scoring and expand golden pairs to 12-15, enabling CI-runnable quality regression detection for Kriolu translations.

**Architecture:** Pure `scoreALUPECCompliance()` function in `text-core/src/eval/` wraps the existing `ALUPECLinter.lint()` to produce a 0-1 compliance score. Golden pairs expanded with coverage for plurals, TMA markers, negation, possessives, questions, past tense, multi-sentence, and idioms. E2E spec gets an ALUPEC compliance assertion per pair.

**Tech Stack:** TypeScript, Vitest, Playwright, `@papia/text-core` ALUPECLinter

---

## File Structure

### New Files (3)

| File                                               | Responsibility                                                             |
| -------------------------------------------------- | -------------------------------------------------------------------------- |
| `packages/text-core/src/eval/alupec-score.ts`      | `scoreALUPECCompliance()` — wraps ALUPECLinter to produce compliance score |
| `packages/text-core/src/eval/alupec-score.test.ts` | Tests for scoring: clean text, violations, edge cases                      |
| `packages/text-core/src/eval/index.ts`             | Barrel export for eval module                                              |

### Modified Files (3)

| File                                                       | Change                                                      |
| ---------------------------------------------------------- | ----------------------------------------------------------- |
| `packages/text-core/src/index.ts`                          | Export eval module types and functions                      |
| `packages/skrebe-web/e2e/llm-regression/golden-pairs.json` | Expand from 5 to 14 pairs                                   |
| `packages/skrebe-web/e2e/llm-regression.spec.ts`           | Add ALUPEC compliance assertion per pair (threshold >= 0.7) |

---

## Task 1: ALUPEC Compliance Score (E2)

**Files:**

- Create: `packages/text-core/src/eval/alupec-score.ts`
- Create: `packages/text-core/src/eval/alupec-score.test.ts`
- Create: `packages/text-core/src/eval/index.ts`
- Modify: `packages/text-core/src/index.ts`

### Step 1: Write failing tests

- [ ] **Step 1a: Create test file**

```typescript
// packages/text-core/src/eval/alupec-score.test.ts
import { describe, it, expect } from "vitest";
import { scoreALUPECCompliance } from "./alupec-score";

describe("scoreALUPECCompliance", () => {
  it("returns 1.0 for clean Kriolu text with no violations", () => {
    const result = scoreALUPECCompliance("Bon dia, kumu bu sta?");
    expect(result.score).toBe(1.0);
    expect(result.violationCount).toBe(0);
    expect(result.wordCount).toBeGreaterThan(0);
  });

  it("returns score < 1.0 for text with ALUPEC violations", () => {
    // "ção" contains forbidden cedilla (ç) — triggers FORBIDDEN_CHAR rule
    const result = scoreALUPECCompliance("E un situação difisil.");
    expect(result.score).toBeLessThan(1.0);
    expect(result.violationCount).toBeGreaterThan(0);
  });

  it("returns ruleBreakdown with violation counts per rule", () => {
    // "ção" → forbidden-char-cedilla, "não" → calque-nao
    const result = scoreALUPECCompliance("Não e un situação.");
    expect(result.violationCount).toBeGreaterThan(0);
    expect(Object.keys(result.ruleBreakdown).length).toBeGreaterThan(0);
  });

  it("returns score 1.0 for empty string", () => {
    const result = scoreALUPECCompliance("");
    expect(result.score).toBe(1.0);
    expect(result.violationCount).toBe(0);
    expect(result.wordCount).toBe(0);
  });

  it("returns score 1.0 for whitespace-only string", () => {
    const result = scoreALUPECCompliance("   \n  ");
    expect(result.score).toBe(1.0);
    expect(result.wordCount).toBe(0);
  });

  it("clamps score to 0.0 minimum", () => {
    // Many violations in a short text — score formula could go negative
    // "ção não ação" = 3 words, multiple violations
    const result = scoreALUPECCompliance("ção não ação");
    expect(result.score).toBeGreaterThanOrEqual(0.0);
    expect(result.score).toBeLessThanOrEqual(1.0);
  });

  it("accepts optional dialect parameter", () => {
    const result = scoreALUPECCompliance("Bon dia", { dialect: "sotavento" });
    expect(result.score).toBe(1.0);
  });
});
```

- [ ] **Step 1b: Run tests to verify they fail**

Run: `cd packages/text-core && npx vitest run src/eval/alupec-score.test.ts`
Expected: FAIL — module not found

### Step 2: Implement `scoreALUPECCompliance`

- [ ] **Step 2a: Create the scoring function**

```typescript
// packages/text-core/src/eval/alupec-score.ts
import { createLinter, ALL_ALUPEC_RULES } from "../alupec";
import type { DialectPreference } from "../alupec";

export interface ALUPECComplianceResult {
  /** Compliance score from 0.0 (all violations) to 1.0 (no violations) */
  score: number;
  /** Total number of ALUPEC violations found */
  violationCount: number;
  /** Total number of words in the text */
  wordCount: number;
  /** Violation count per rule ID */
  ruleBreakdown: Record<string, number>;
}

/**
 * Score a text for ALUPEC orthography compliance.
 *
 * Uses the full ALUPEC linter internally. Score formula:
 * `1 - (violations / words)`, clamped to [0, 1].
 *
 * Returns 1.0 for empty/whitespace-only text (no words = no violations possible).
 */
export function scoreALUPECCompliance(
  text: string,
  options?: { dialect?: DialectPreference }
): ALUPECComplianceResult {
  const words = text.split(/\s+/).filter((w) => w.length > 0);
  const wordCount = words.length;

  if (wordCount === 0) {
    return { score: 1.0, violationCount: 0, wordCount: 0, ruleBreakdown: {} };
  }

  const linter = createLinter();
  linter.registerAll(ALL_ALUPEC_RULES);
  const annotations = linter.lint(text, { dialect: options?.dialect });

  const violationCount = annotations.length;

  const ruleBreakdown: Record<string, number> = {};
  for (const a of annotations) {
    ruleBreakdown[a.rule_id] = (ruleBreakdown[a.rule_id] ?? 0) + 1;
  }

  const score = Math.max(0, Math.min(1, 1 - violationCount / wordCount));

  return { score, violationCount, wordCount, ruleBreakdown };
}
```

- [ ] **Step 2b: Create barrel export**

```typescript
// packages/text-core/src/eval/index.ts
export type { ALUPECComplianceResult } from "./alupec-score";
export { scoreALUPECCompliance } from "./alupec-score";
```

- [ ] **Step 2c: Run tests to verify they pass**

Run: `cd packages/text-core && npx vitest run src/eval/alupec-score.test.ts`
Expected: All 7 tests PASS

- [ ] **Step 2d: Add eval exports to main barrel**

In `packages/text-core/src/index.ts`, add after the TM exports:

```typescript
// Eval module
export type { ALUPECComplianceResult } from "./eval";
export { scoreALUPECCompliance } from "./eval";
```

- [ ] **Step 2e: Build text-core to verify exports**

Run: `pnpm build:core`
Expected: Build succeeds

- [ ] **Step 2f: Run full text-core suite**

Run: `pnpm test:core`
Expected: All tests pass (353 existing + 7 new = 360)

- [ ] **Step 2g: Commit**

```bash
git add packages/text-core/src/eval/ packages/text-core/src/index.ts
git commit -m "feat(text-core): add scoreALUPECCompliance for eval harness

Pure function wrapping ALUPECLinter.lint() to produce a 0-1 compliance
score. Score = 1 - (violations / words), clamped [0,1].
Includes ruleBreakdown for per-rule violation counts."
```

---

## Task 2: Expand Golden Pairs (E1)

**Files:**

- Modify: `packages/skrebe-web/e2e/llm-regression/golden-pairs.json`

### Step 1: Add 9 new golden pairs

- [ ] **Step 1a: Replace golden-pairs.json with expanded set**

The file currently has 5 pairs (gp-001 through gp-005). Add 9 new pairs covering the spec requirements: plurals, TMA markers, negation, multi-sentence, possessives, questions, past tense, glossary enforcement, idioms.

```json
[
  {
    "id": "gp-001",
    "description": "Simple greeting",
    "sourceText": "Good morning, how are you?",
    "expectedKeywords": ["bon", "dia"],
    "forbiddenPatterns": ["I cannot translate", "As an AI"]
  },
  {
    "id": "gp-002",
    "description": "Sentence with number preservation",
    "sourceText": "There are 25 students in the class.",
    "expectedKeywords": ["25"],
    "forbiddenPatterns": ["twenty-five", "vinte e cinco"]
  },
  {
    "id": "gp-003",
    "description": "Sentence with glossary term (thank you)",
    "sourceText": "Thank you for helping me today.",
    "expectedKeywords": ["obrigadu"],
    "forbiddenPatterns": ["obrigado"]
  },
  {
    "id": "gp-004",
    "description": "ALUPEC-sensitive word (txu not tchu)",
    "sourceText": "The dog is small.",
    "expectedKeywords": ["txu"],
    "forbiddenPatterns": ["tchu", "pequeno"]
  },
  {
    "id": "gp-005",
    "description": "Markdown heading preserved",
    "sourceText": "## Introduction\n\nThis is the first chapter.",
    "expectedKeywords": ["##"],
    "forbiddenPatterns": ["## Introdução", "## Introdusan"]
  },
  {
    "id": "gp-006",
    "description": "Plural nouns",
    "sourceText": "The children are playing in the streets.",
    "expectedKeywords": ["mininu"],
    "forbiddenPatterns": ["crianças", "meninos"]
  },
  {
    "id": "gp-007",
    "description": "TMA progressive marker (ta)",
    "sourceText": "She is eating rice right now.",
    "expectedKeywords": ["ta"],
    "forbiddenPatterns": ["está", "esta a"]
  },
  {
    "id": "gp-008",
    "description": "Negation with ka",
    "sourceText": "I do not want to go to the market.",
    "expectedKeywords": ["ka"],
    "forbiddenPatterns": ["não", "nao"]
  },
  {
    "id": "gp-009",
    "description": "Multi-sentence paragraph",
    "sourceText": "The sun is shining. The birds are singing. It is a beautiful day.",
    "expectedKeywords": ["sol", "dia"],
    "forbiddenPatterns": ["I cannot translate"]
  },
  {
    "id": "gp-010",
    "description": "Possessive construction",
    "sourceText": "My mother's house is near the sea.",
    "expectedKeywords": ["kasa", "mar"],
    "forbiddenPatterns": ["casa", "minha"]
  },
  {
    "id": "gp-011",
    "description": "Question formation",
    "sourceText": "Where is the school?",
    "expectedKeywords": ["skola"],
    "forbiddenPatterns": ["escola", "onde"]
  },
  {
    "id": "gp-012",
    "description": "Past tense (completive aspect)",
    "sourceText": "Yesterday I went to the beach.",
    "expectedKeywords": ["onfo"],
    "forbiddenPatterns": ["ontem", "fui"]
  },
  {
    "id": "gp-013",
    "description": "Glossary enforcement (water = agu)",
    "sourceText": "Please bring me a glass of water.",
    "expectedKeywords": ["agu"],
    "forbiddenPatterns": ["agua", "água"]
  },
  {
    "id": "gp-014",
    "description": "Idiomatic expression",
    "sourceText": "He works very hard every day.",
    "expectedKeywords": ["trabadja"],
    "forbiddenPatterns": ["trabalha", "trabalhar"]
  }
]
```

- [ ] **Step 1b: Commit**

```bash
git add packages/skrebe-web/e2e/llm-regression/golden-pairs.json
git commit -m "test(skrebe-web): expand golden pairs from 5 to 14

New pairs cover: plurals, TMA markers, negation, multi-sentence,
possessives, questions, past tense, glossary enforcement, idioms."
```

---

## Task 3: CI Integration — ALUPEC Compliance Assertion (E3)

**Files:**

- Modify: `packages/skrebe-web/e2e/llm-regression.spec.ts`

### Step 1: Read current spec to understand structure

- [ ] **Step 1a: Read the current E2E spec**

Read: `packages/skrebe-web/e2e/llm-regression.spec.ts`

### Step 2: Add ALUPEC compliance assertion

- [ ] **Step 2a: Import scoreALUPECCompliance and add assertion**

At the top of the spec file, add the import:

```typescript
import { scoreALUPECCompliance } from "@papia/text-core";
```

Inside the test loop, after the existing keyword/forbidden assertions, add:

```typescript
// ALUPEC compliance check — translation should score >= 0.7
const compliance = scoreALUPECCompliance(translation);
expect(
  compliance.score,
  `ALUPEC compliance ${(compliance.score * 100).toFixed(0)}% (${compliance.violationCount} violations in ${compliance.wordCount} words) for "${pair.id}"`
).toBeGreaterThanOrEqual(0.7);
```

- [ ] **Step 2b: Commit**

```bash
git add packages/skrebe-web/e2e/llm-regression.spec.ts
git commit -m "test(skrebe-web): add ALUPEC compliance assertion to golden pairs

Each translated golden pair must score >= 0.7 ALUPEC compliance.
Uses scoreALUPECCompliance from text-core eval module."
```

---

## Task 4: Final Verification

- [ ] **Step 1: Run full text-core suite**

Run: `pnpm test:core`
Expected: All tests pass (360 tests)

- [ ] **Step 2: Build all packages**

Run: `pnpm build:core`
Expected: Build succeeds

- [ ] **Step 3: Lint check**

Run: `pnpm lint`
Expected: No new lint errors in changed files
