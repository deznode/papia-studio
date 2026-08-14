# Curated Demo Seed Content Implementation Plan

**Spec:** 069-curated-demo-seed
**Status:** In Progress
**Created:** 2026-08-13

---

## Selected Architecture

**Option A: Mutate demo-fixtures.ts directly**

We will implement the new demo bundles by directly replacing the contents of `packages/skrebe-web/src/lib/seed/demo-fixtures.ts`. This approach ensures that `seed-demo.ts` requires no changes, minimizing blast radius and keeping all demo data centralized.

### Technical Architecture

- `DEMO_BUNDLE_1`: Rich Markdown Support
- `DEMO_BUNDLE_2`: Proofreader Experience (Highly flawed draft)
- `DEMO_BUNDLE_3`: Glossary & Dictionary Synergy
- `DEMO_BUNDLE_4`: Dialect Comparison (Barlavento vs Sotavento)

We will also update `DEMO_TM_ENTRIES`, `DEMO_USER_WORDS`, `DEMO_GLOBAL_GLOSSARY`, and `DEMO_WORD_CORRECTIONS` to ensure they sync up perfectly with the bundles and successfully showcase hover dictionary definitions.

### Implementation Phases

1. Wave 1: Rewrite `demo-fixtures.ts` to include the 4 requested demo bundles.

## Design Assets

**Source:** None
**Status:** Skipped (No UI changes)
