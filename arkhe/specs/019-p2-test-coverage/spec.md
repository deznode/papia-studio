# P2 Test Coverage Specification

**Spec ID:** 019-p2-test-coverage
**Status:** Complete
**Created:** 2026-03-03

---

## Summary

Implement the remaining P2 test coverage stories: lint decoration assertions (P2-002), review log verification (P2-003), dismiss flow (P2-004), and LLM regression golden pairs (P2-005). P2-002/003/004 extend the existing `enhanced-prompts.spec.ts`. P2-005 is a new standalone Playwright spec.

## Requirements

### P2-002: ALUPEC Lint Decoration Assertion

- Assert `cm-lint-warning` or `cm-lint-error` CSS classes appear in target editor DOM after checks run
- Extend Step 5 of `enhanced-prompts.spec.ts`

### P2-003: Review Log Accepted Event

- After applying a fix (Step 7), verify the Review Log panel shows an "Accepted" event
- Add new Step 8 to `enhanced-prompts.spec.ts`

### P2-004: Dismiss Flow + Rejected Event

- Hover issue row to reveal dismiss button, click it, verify text unchanged, verify "Rejected" in Review Log
- Add new Step 9 to `enhanced-prompts.spec.ts`

### P2-005: LLM Regression Golden Pairs

- 5 starter golden pairs in JSON format
- Playwright spec using `request.post('/api/translate')` with keyword assertions
- Tagged `@llm-regression` for exclusion from standard CI
- Separate `pnpm test:llm-regression` script

### Infrastructure

- Add `test:e2e` script to `packages/skrebe-web/package.json`

## Source Stories

- `arkhe/roadmap/requirements/skrebe-test-coverage-stories.md` (refreshed 2026-03-03, commit `6fe7781`)
