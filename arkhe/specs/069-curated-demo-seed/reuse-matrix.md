# Phase 0: Reuse Matrix & System Analysis

## Context

The user wants to improve the `?seed=demo` fixture data in the `skrebe-web` app to provide richer, curated content demonstrating editor features such as Markdown support, ALUPEC linting/proofreading, Dictionary/Glossary integration, and Dialect comparisons.

## Existing Implementations

| Component/Feature    | Path                                                    | Classification | Justification                                                                                                                          |
| -------------------- | ------------------------------------------------------- | -------------- | -------------------------------------------------------------------------------------------------------------------------------------- |
| Demo Seeder Module   | `packages/skrebe-web/src/lib/seed/seed-demo.ts`         | **REUSE**      | The infrastructure for populating `IndexedDB` with demo bundles, TM entries, and Glossary items works flawlessly.                      |
| Demo Seed URL Loader | `packages/skrebe-web/src/components/DemoSeedLoader.tsx` | **REUSE**      | Global component for catching `?seed=demo` param and executing seeding.                                                                |
| Demo Fixture Data    | `packages/skrebe-web/src/lib/seed/demo-fixtures.ts`     | **ENHANCE**    | We will inject the new rich Markdown content, flawed Kriolu content for proofreader, and dialect-specific bundles into these fixtures. |

## Integration Points

- **`demo-fixtures.ts`**: We will modify `DEMO_BUNDLE_1` through `4` (or add new bundles `DEMO_BUNDLE_5`, etc.) and ensure they are exported and consumed by `seed-demo.ts`.
- No new routing or state mechanisms are needed; we are purely mutating static data structures that align with the existing `DocumentBundle`, `GlossaryEntry`, and `TMEntry` types.

## Key Files

- `packages/skrebe-web/src/lib/seed/demo-fixtures.ts`
- `packages/skrebe-web/src/lib/seed/seed-demo.ts`
