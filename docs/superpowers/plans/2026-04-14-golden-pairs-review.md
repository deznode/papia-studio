# Golden Pairs Review Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Fix 2 incorrect keywords in golden pairs, add `acceptableKeywords` schema support, and add 4 new golden pairs for grammar coverage gaps.

**Architecture:** Two-file change. `golden-pairs.json` is the data file consumed by `llm-regression.spec.ts` (Playwright E2E). The spec iterates over all pairs and validates translations against the live `/api/translate` endpoint. Adding `acceptableKeywords` requires a small addition to the test loop.

**Tech Stack:** Playwright, TypeScript, JSON

---

### Task 1: Fix incorrect keywords in golden-pairs.json

**Files:**
- Modify: `packages/skrebe-web/e2e/llm-regression/golden-pairs.json:23-29` (gp-004)
- Modify: `packages/skrebe-web/e2e/llm-regression/golden-pairs.json:79-85` (gp-012)

- [ ] **Step 1: Fix gp-004 keyword**

In `packages/skrebe-web/e2e/llm-regression/golden-pairs.json`, change gp-004 (lines 23-29):

```json
  {
    "id": "gp-004",
    "description": "ALUPEC word for small (pikenu not txu)",
    "sourceText": "The dog is small.",
    "expectedKeywords": ["pikenu"],
    "forbiddenPatterns": ["tchu", "pequeno"]
  },
```

Changes from original:
- `description`: `"ALUPEC-sensitive word (txu not tchu)"` → `"ALUPEC word for small (pikenu not txu)"`
- `expectedKeywords`: `["txu"]` → `["pikenu"]`

- [ ] **Step 2: Fix gp-012 keyword**

In the same file, change gp-012 (lines 79-85):

```json
  {
    "id": "gp-012",
    "description": "Past tense (completive aspect)",
    "sourceText": "Yesterday I went to the beach.",
    "expectedKeywords": ["onti"],
    "forbiddenPatterns": ["ontem", "fui"]
  },
```

Changes from original:
- `expectedKeywords`: `["onfo"]` → `["onti"]`

- [ ] **Step 3: Verify JSON is valid**

Run:
```bash
cd /Users/jcosta/Projects/papia-studio && node -e "JSON.parse(require('fs').readFileSync('packages/skrebe-web/e2e/llm-regression/golden-pairs.json', 'utf8')); console.log('Valid JSON')"
```

Expected: `Valid JSON`

- [ ] **Step 4: Commit**

```bash
git add packages/skrebe-web/e2e/llm-regression/golden-pairs.json
git commit -m "fix: correct golden pair keywords — pikenu (gp-004), onti (gp-012)"
```

---

### Task 2: Add acceptableKeywords support to test spec

**Files:**
- Modify: `packages/skrebe-web/e2e/llm-regression.spec.ts:45-46`

- [ ] **Step 1: Add acceptableKeywords validation logic**

In `packages/skrebe-web/e2e/llm-regression.spec.ts`, add the following block after the `expectedKeywords` loop (after line 45, before the forbidden patterns loop):

```typescript
      // Assert at least one acceptable keyword present (if specified)
      if (pair.acceptableKeywords?.length) {
        const hasMatch = pair.acceptableKeywords.some(
          (kw: string) => translation.toLowerCase().includes(kw.toLowerCase())
        );
        expect(
          hasMatch,
          `Expected at least one of [${pair.acceptableKeywords.join(", ")}] in translation: "${translation}"`
        ).toBe(true);
      }
```

The full validation section (lines 39-60) should now read:

```typescript
      // Assert expected keywords present
      for (const keyword of pair.expectedKeywords) {
        expect(
          translation.toLowerCase(),
          `Expected "${keyword}" in translation: "${translation}"`
        ).toContain(keyword.toLowerCase());
      }

      // Assert at least one acceptable keyword present (if specified)
      if (pair.acceptableKeywords?.length) {
        const hasMatch = pair.acceptableKeywords.some(
          (kw: string) => translation.toLowerCase().includes(kw.toLowerCase())
        );
        expect(
          hasMatch,
          `Expected at least one of [${pair.acceptableKeywords.join(", ")}] in translation: "${translation}"`
        ).toBe(true);
      }

      // Assert forbidden patterns absent
      for (const forbidden of pair.forbiddenPatterns ?? []) {
```

- [ ] **Step 2: Update the file header comment**

In the same file, update the doc comment (line 17) to mention the new field. Change:

```typescript
 * Each pair needs: id, description, sourceText, expectedKeywords, forbiddenPatterns.
 * Use expectedKeywords for Kriolu words that MUST appear in the translation.
```

To:

```typescript
 * Each pair needs: id, description, sourceText, expectedKeywords, forbiddenPatterns.
 * Optional: acceptableKeywords — at least ONE must appear (for dialect variation).
 * Use expectedKeywords for Kriolu words that MUST appear in the translation.
```

- [ ] **Step 3: Verify TypeScript compiles**

Run:
```bash
cd /Users/jcosta/Projects/papia-studio && npx tsc --noEmit --project packages/skrebe-web/tsconfig.json 2>&1 | head -20
```

Expected: No errors (or only pre-existing errors unrelated to this change).

Note: If TypeScript complains about `acceptableKeywords` not existing on the inferred JSON type, the fix is to cast the import. Since no pairs use the field yet, the `?.length` guard handles this safely at runtime. If the compiler rejects it, add a type assertion at the import:

```typescript
import goldenPairsRaw from "./llm-regression/golden-pairs.json";

interface GoldenPair {
  id: string;
  description: string;
  sourceText: string;
  expectedKeywords: string[];
  acceptableKeywords?: string[];
  forbiddenPatterns?: string[];
}

const goldenPairs = goldenPairsRaw as GoldenPair[];
```

- [ ] **Step 4: Commit**

```bash
git add packages/skrebe-web/e2e/llm-regression.spec.ts
git commit -m "feat: add acceptableKeywords support to LLM regression tests"
```

---

### Task 3: Add 4 new golden pairs

**Files:**
- Modify: `packages/skrebe-web/e2e/llm-regression/golden-pairs.json:93-100`

- [ ] **Step 1: Add new pairs to golden-pairs.json**

In `packages/skrebe-web/e2e/llm-regression/golden-pairs.json`, after the gp-014 entry (after line 99's `}`), add the following 4 pairs before the closing `]`:

```json
  {
    "id": "gp-015",
    "description": "Conditional sentence with si",
    "sourceText": "If it rains, I will stay home.",
    "expectedKeywords": ["si", "txobe", "kasa"],
    "forbiddenPatterns": ["se", "chuva", "casa"]
  },
  {
    "id": "gp-016",
    "description": "Comparative with mas...ki",
    "sourceText": "This house is bigger than that one.",
    "expectedKeywords": ["mas", "grandi"],
    "forbiddenPatterns": ["mais", "grande"]
  },
  {
    "id": "gp-017",
    "description": "Subordinate clause with ki",
    "sourceText": "The woman who lives here is my mother.",
    "expectedKeywords": ["mudjer", "mora"],
    "forbiddenPatterns": ["mulher", "morar"]
  },
  {
    "id": "gp-018",
    "description": "Reported speech with fram",
    "sourceText": "He told me that he is leaving tomorrow.",
    "expectedKeywords": ["fram", "bai", "manha"],
    "forbiddenPatterns": ["disse", "falou", "amanhã"]
  }
```

Make sure gp-014's closing `}` has a trailing comma added before gp-015.

- [ ] **Step 2: Verify JSON is valid and pair count is correct**

Run:
```bash
cd /Users/jcosta/Projects/papia-studio && node -e "const pairs = JSON.parse(require('fs').readFileSync('packages/skrebe-web/e2e/llm-regression/golden-pairs.json', 'utf8')); console.log('Valid JSON,', pairs.length, 'pairs'); console.log('IDs:', pairs.map(p => p.id).join(', '))"
```

Expected:
```
Valid JSON, 18 pairs
IDs: gp-001, gp-002, gp-003, gp-004, gp-005, gp-006, gp-007, gp-008, gp-009, gp-010, gp-011, gp-012, gp-013, gp-014, gp-015, gp-016, gp-017, gp-018
```

- [ ] **Step 3: Commit**

```bash
git add packages/skrebe-web/e2e/llm-regression/golden-pairs.json
git commit -m "feat: add 4 golden pairs — conditional, comparative, subordinate, reported speech"
```

---

### Task 4: Update quality sprint plan

**Files:**
- Modify: `docs/skrebe/quality-sprint-plan.md:29-52`

- [ ] **Step 1: Mark Phase 2 as done**

In `docs/skrebe/quality-sprint-plan.md`, update the Phase 2 section header (line 29) from:

```markdown
### Phase 2: Golden Pairs Review
```

To:

```markdown
### Phase 2: Golden Pairs Review — DONE
```

- [ ] **Step 2: Add summary of what was done**

After the updated header, add a summary block (similar to Phase 1's format):

```markdown
**What was done:**
- Fixed gp-004 keyword: `txu` → `pikenu` (correct ALUPEC for "small")
- Fixed gp-012 keyword: `onfo` → `onti` (correct ALUPEC for "yesterday")
- Confirmed gp-014 `trabadja` is correct — no change
- Added `acceptableKeywords` optional schema field (at least one must match)
- Added 4 new golden pairs: conditional (gp-015), comparative (gp-016), subordinate clause (gp-017), reported speech (gp-018)
- Total golden pairs: 18 (was 14)

**Files modified:**
- `packages/skrebe-web/e2e/llm-regression/golden-pairs.json`
- `packages/skrebe-web/e2e/llm-regression.spec.ts`
```

- [ ] **Step 3: Update status line**

At the top of the file (line 2), change:

```markdown
**Status:** Phase 1 complete, Phases 2-4 pending
```

To:

```markdown
**Status:** Phases 1-2 complete, Phases 3-4 pending
```

- [ ] **Step 4: Update execution order diagram**

Change the diagram (lines 87-91) from:

```
Phase 1 (wordlist cleanup) ✅ ──→ Phase 2 (golden pairs)
                               ──→ Phase 3 (dialect consistency)
                               ──→ Phase 4 (pipeline hardening)
```

To:

```
Phase 1 (wordlist cleanup) ✅ ──→ Phase 2 (golden pairs) ✅
                               ──→ Phase 3 (dialect consistency)
                               ──→ Phase 4 (pipeline hardening)
```

- [ ] **Step 5: Commit**

```bash
git add docs/skrebe/quality-sprint-plan.md
git commit -m "docs: mark Phase 2 (golden pairs review) as complete"
```
