# P2 Test Coverage — Tasks

## Wave 1: Infrastructure + Enhanced Prompts Extensions

### T-01: Add test:e2e and test:llm-regression scripts

**Status:** COMPLETED
**File:** `packages/skrebe-web/package.json`
**Scope:** Add `"test:e2e": "playwright test"` and `"test:llm-regression": "playwright test --grep @llm-regression"` to scripts

### T-02: P2-002 — Add lint CSS class assertion to Step 5

**Status:** COMPLETED
**File:** `packages/skrebe-web/e2e/enhanced-prompts.spec.ts`
**Scope:** After Issues panel opens in Step 5, assert `.cm-lint-warning` or `.cm-lint-error` visible in target editor

### T-03: P2-003 — Add Step 8 review log accepted verification

**Status:** COMPLETED
**File:** `packages/skrebe-web/e2e/enhanced-prompts.spec.ts`
**Scope:** New Step 8 after Step 7 — open Review Log, assert "Accepted" + "Applied fix" visible

### T-04: P2-004 — Add Step 9 dismiss flow + rejected event

**Status:** COMPLETED
**File:** `packages/skrebe-web/e2e/enhanced-prompts.spec.ts`
**Scope:** New Step 9 — switch to Issues, hover issue row, click dismiss, verify text unchanged, verify "Rejected" in Review Log

## Wave 2: LLM Regression

### T-05: P2-005 — Create golden pairs JSON

**Status:** COMPLETED
**File:** `packages/skrebe-web/e2e/llm-regression/golden-pairs.json`
**Scope:** 5 starter pairs with expectedKeywords and forbiddenPatterns

### T-06: P2-005 — Create LLM regression Playwright spec

**Status:** COMPLETED
**File:** `packages/skrebe-web/e2e/llm-regression.spec.ts`
**Scope:** Playwright spec iterating over golden pairs, calling /api/translate, asserting keywords
