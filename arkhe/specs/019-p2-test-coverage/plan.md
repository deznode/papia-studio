# P2 Test Coverage Implementation Plan

**Spec:** 019-p2-test-coverage
**Status:** In Progress
**Created:** 2026-03-03

---

## Architecture

All E2E additions (P2-002/003/004) extend the existing `enhanced-prompts.spec.ts` rather than creating separate spec files. P2-005 is a separate spec with its own golden pairs data file.

## Files to Modify/Create

| File                                                       | Action                                                  | Story          |
| ---------------------------------------------------------- | ------------------------------------------------------- | -------------- |
| `packages/skrebe-web/package.json`                         | Edit — add `test:e2e` and `test:llm-regression` scripts | Infra          |
| `packages/skrebe-web/e2e/enhanced-prompts.spec.ts`         | Edit — lint assertion in Step 5, new Steps 8+9          | P2-002/003/004 |
| `packages/skrebe-web/e2e/llm-regression/golden-pairs.json` | Create — 5 starter golden pairs                         | P2-005         |
| `packages/skrebe-web/e2e/llm-regression.spec.ts`           | Create — Playwright spec                                | P2-005         |

## Key Selectors

- Lint decorations: `.cm-lint-warning`, `.cm-lint-error`, `.cm-lint-info`
- Review Log toggle: `aria-label="Toggle Review Log"`
- Accepted event: text "Accepted" + "Applied fix"
- Dismiss button: `aria-label="Dismiss issue"` (CSS `group-hover:flex`)
- Rejected event: text "Rejected" + `/^Dismissed:/`
- Translate API response: `{ translation, provider, model }`
