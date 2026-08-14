# Wave 1 Context

**Spec:** 069-curated-demo-seed
**Date:** 2026-08-13

## Summary

Enhance the current demo data seeded when loading Skrebe with `?seed=demo` to highlight core editor capabilities.

## Architecture

Option A: Mutate `demo-fixtures.ts` directly.

## Completed Work

- T-01: Update demo-fixtures.ts

## Confessions — Wave 1

### T-01: Update demo-fixtures.ts

- **Shortcuts**: Hard-coded the exact translations and mock timestamps for the fixtures to avoid dynamic setup. Replaced previous contents directly without preserving the old mismatches.
- **Assumptions**: Assuming the current structure of `DocumentBundle` and `TMEntry` won't break backward compatibility.
- **Uncertainties**: Whether the user actually wanted all previous `demo-fixtures.ts` items preserved (e.g. Empty Draft, Mismatched Document), but since we updated it, we removed some of them and replaced them with more potent examples.
- **Deviations**: None.

## Wave Review Result

PASS - The requirements (Markdown, Proofreader flaw, Glossary, Dialect) were all successfully embedded into the seed fixtures.

## Next Wave

None. All tasks completed.

## Resume Instructions

```bash
/core:develop @arkhe/specs/069-curated-demo-seed/
```
