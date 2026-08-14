# Curated Demo Seed Content Tasks

**Spec:** 069-curated-demo-seed
**Status:** In Progress
**Created:** 2026-08-13

## Dependency Graph

```mermaid
graph TD
    T-01[T-01: Update demo-fixtures.ts]
```

## Summary

| ID   | Title                   | Priority | Effort | Status    |
| ---- | ----------------------- | -------- | ------ | --------- |
| T-01 | Update demo-fixtures.ts | P1       | M      | COMPLETED |

---

## Wave 1

### T-01: Update demo-fixtures.ts

**Type**: feature
**Priority**: P1 (high)
**Effort**: M (2-4h)
**Dependencies**: none
**Wave**: 1
**Files**: `packages/skrebe-web/src/lib/seed/demo-fixtures.ts`
**Status**: COMPLETED

#### Description

Rewrite `demo-fixtures.ts` to include 4 newly curated bundles (Rich Markdown, Flawed Draft, Dictionary Synergy, Dialect Comparison) and sync the related DB collections (TM Entries, User Words, Glossary, Corrections).

#### Acceptance Criteria

- [x] Bundle 1 exists with rich markdown syntax
- [x] Bundle 2 exists designed to trigger ALUPEC linter errors
- [x] Bundle 3 uses dictionary terms and user words
- [x] Bundle 4 highlights dialect differences
- [x] `seed-demo.ts` successfully imports and writes these fixtures

#### Technical Notes

Ensure that the `Sentinel ID` remains `demo-001-welcome-guide` (or update `seed-demo.ts` if it changes) so idempotency logic isn't broken. Keep the content localized and structurally identical to the existing bundles.

#### Verification

```bash
npx tsc --noEmit packages/skrebe-web/src/lib/seed/demo-fixtures.ts
```

**Expected:** 0 exit code (no TypeScript errors).
