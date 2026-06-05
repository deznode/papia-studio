# Skrebe P0 User-Facing Docs Content Plan

**Spec:** 052-skrebe-docs-content
**Status:** In Progress
**Created:** 2026-06-04

---

## Architecture

The renderer architecture is **pre-decided by [ADR-0024](../../../docs/adr/0024-mdx-pipeline-for-skrebe-user-docs.md)** — `next-mdx-remote`, content under `packages/skrebe-web/content/docs/{quadrant}/{slug}.mdx`, public route at `(marketing)/docs/[quadrant]/[slug]/page.tsx`, build-time static generation via `generateStaticParams`. This plan **restates** the architecture for traceability and **adds** the authoring + audit-flip workflow that ADR-0024 doesn't cover.

### Components

| Component             | Path                                                                                                | Responsibility                                                                                                                                 |
| --------------------- | --------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------- |
| Content corpus        | `packages/skrebe-web/content/docs/{quadrant}/{slug}.mdx` (×10)                                      | The articles themselves. Source of truth.                                                                                                      |
| Asset directory       | `packages/skrebe-web/content/docs/_assets/{slug}/`                                                  | Per-article screenshots / images.                                                                                                              |
| `getDocBySlug` helper | `packages/skrebe-web/src/lib/docs/index.ts` (new)                                                   | `(quadrant, slug) → { frontmatter, mdxSource }`; calls `gray-matter` + `next-mdx-remote/serialize`.                                            |
| `listDocs` helper     | `packages/skrebe-web/src/lib/docs/index.ts` (new)                                                   | Walks corpus, returns `{ quadrant, slug, frontmatter }[]` sorted by `order`. Powers indexes + `generateStaticParams`.                          |
| Shared MDX components | `packages/skrebe-web/src/lib/docs/mdx-components.tsx` (new)                                         | Allowlisted components used inside MDX (final list in §"MDX Component Allowlist").                                                             |
| Docs landing page     | `packages/skrebe-web/src/app/(marketing)/docs/page.tsx` (new)                                       | Lists 4 quadrants + their articles.                                                                                                            |
| Quadrant index page   | `packages/skrebe-web/src/app/(marketing)/docs/[quadrant]/page.tsx` (new)                            | Lists articles in a single quadrant, sorted by `frontmatter.order`.                                                                            |
| Article page          | `packages/skrebe-web/src/app/(marketing)/docs/[quadrant]/[slug]/page.tsx` (new)                     | Server component: `getDocBySlug` → `<MDXRemote />` inside a docs reader chrome. Defines `generateMetadata` + `generateStaticParams`.           |
| Docs reader chrome    | `packages/skrebe-web/src/components/marketing/docs/{DocsReader,QuadrantNav,UpdatedStamp}.tsx` (new) | Minimal frame: breadcrumb + quadrant chip + `Updated` stamp + article body + "next/prev within quadrant" footer. No client-side TOC or search. |
| Frontmatter lint      | `scripts/lint-doc-frontmatter.mjs` (new)                                                            | Schema validation + `frontmatter.route` route-existence check. Wired into `pnpm lint`.                                                         |
| Audit matrix          | `docs/skrebe/10-product/docs-audit.md`                                                              | Cell-flip target (🔴 → ✅ as articles land).                                                                                                   |

### Data Flow

```
build time:
  packages/skrebe-web/content/docs/**/*.mdx
    ↓ generateStaticParams (listDocs)
    ↓ getDocBySlug → gray-matter + next-mdx-remote/serialize
    ↓ <MDXRemote source={mdxSource} components={...} /> in server component
    ↓ Next.js static HTML for /docs/{quadrant}/{slug}

request time (P0):
  GET /docs/{quadrant}/{slug} → static asset (no DB, no API)
```

### Frontmatter contract (locked here, referenced by lint)

```yaml
---
quadrant: tutorial # "tutorial" | "how-to" | "reference" | "explanation"
title: "..." # ≤ 80 chars
description: "..." # ≤ 160 chars (drives <meta>)
order: 10 # integer; sort key within quadrant
updated: 2026-06-04 # ISO date
route: /editor/[id] # optional; in-app route the article describes; lint verifies it resolves
---
```

### MDX component allowlist (locked in this spec)

| Component                                         | Purpose                                                    | Notes                                           |
| ------------------------------------------------- | ---------------------------------------------------------- | ----------------------------------------------- |
| `<Callout type="tip\|warning\|note\|constraint">` | Inline admonitions                                         | Single component, type-switched                 |
| `<Kbd>`                                           | Keyboard shortcuts (e.g., `<Kbd>Cmd</Kbd> + <Kbd>K</Kbd>`) | Renders `<kbd>` with Skrebe token styling       |
| `<Steps>` + numbered children                     | Tutorial step lists                                        | Optional sugar; numbered `<ol>` also acceptable |
| Code blocks (built-in)                            | `shiki` for syntax highlighting                            | Configured at the `mdx-components.tsx` level    |

**Out-of-allowlist components are an error.** Lint blocks merges that import unknown components into MDX (deferred to spec 053 link-checker pass if not free at the MDX-serialize layer).

### Asset handling

- Screenshots: `packages/skrebe-web/content/docs/_assets/{slug}/screenshot-name.png` (or `.webp`).
- Reference in MDX with relative paths or via a small `<Screenshot src="..." alt="..." width={...} height={...}>` component if the renderer needs explicit dimensioning.
- No Next.js `<Image>` magic in P0 — plain `<img>` with `width`/`height` attributes is fine. Optimization is a spec-053 concern.

### Lint script (`scripts/lint-doc-frontmatter.mjs`)

1. Glob `packages/skrebe-web/content/docs/**/*.mdx`.
2. For each file, parse frontmatter via `gray-matter`.
3. Validate required keys + types per the frontmatter contract above.
4. If `frontmatter.route` present: glob `packages/skrebe-web/src/app/**/page.tsx` and verify the route value resolves to a real page. Bracket-segments (`[id]`) are matched as wildcards.
5. Exit non-zero on first violation with `file.mdx:line: <message>`.
6. Wire as `pnpm lint:docs` script + add to root `pnpm lint` aggregator.

### Audit cell-flip workflow

For each delivered article:

1. Locate the row in `docs/skrebe/10-product/docs-audit.md` (matrix section).
2. Replace the target cell's 🔴 with ✅ and add a parenthetical link to the rendered URL (e.g., `✅ ([Setup BYOK](/docs/tutorial/setup-byok))`).
3. Strike or check the corresponding punch-list item (P0 section).
4. Spec 052 is not Complete until all 10 P0 cells are ✅.

### Spec 053 boundary (so we know what NOT to touch)

Anything below stays out of this spec; future spec 053 (drawer + changelog) consumes them:

- `frontmatter.route` is **captured + linted** here but **unused at runtime**. The drawer that consumes it ships in 053.
- `(marketing)/docs/*` is the only public docs surface. No `/changelog` route in 052.
- No CHANGELOG parser, no drawer trigger UI, no Cmd+K palette integration, no "What's new" pill.
- No P1/P2 articles.

---

## Implementation Phases (Option A — locked)

**Decision:** Renderer-first, then content. Locked at the Phase 2c gate on 2026-06-04.

| Wave | Goal                                                                                                           | Notable artifacts                                                                                                                    |
| ---- | -------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------ |
| W0   | Promote ADR-0024 + ADR-0025 to Accepted; spec branch off `feat/051-skrebe-docs-audit`.                         | ADR header bumps, `docs/adr/README.md` index update.                                                                                 |
| W1   | Build the renderer + lint script + 1 reference article as fixture.                                             | `lib/docs/`, `(marketing)/docs/*` routes, `mdx-components.tsx`, `scripts/lint-doc-frontmatter.mjs`, `byok-providers-and-models.mdx`. |
| W2   | 4 tutorial articles (T-Bilingual, T-Mono, T-BYOK, T-Home).                                                     | 4 MDX files + screenshots.                                                                                                           |
| W3   | 3 how-to articles.                                                                                             | 3 MDX files.                                                                                                                         |
| W4   | 1 remaining reference (`rate-limits-and-quotas`) + 1 explanation.                                              | 2 MDX files.                                                                                                                         |
| W5   | Audit cell flips + quality gates (lint, typecheck, build, Playwright smoke of `/docs/*`) + spec.md → Complete. | Audit edits, status flip.                                                                                                            |

**Rationale:** the renderer + lint catch frontmatter / component-allowlist bugs on article #1, not article #10. Every subsequent article is reviewed at its real URL — which is exactly what the spec-051 audit demands ("user-tone AND reachable"). Cheapest mistake-cost.

### Alternatives considered (rejected)

- **Option B (Content-first, renderer at W4).** Lets authors batch writing in one head-space, but every frontmatter issue surfaces at W4 instead of W1. Larger rework risk.
- **Option C (Per-quadrant interleaved).** Clean quadrant grouping, but quadrants ≠ user value priority. The audit's P0 punch list is already prioritized by user value (tutorials before refs), not by quadrant. Reasonable fallback but reorders the audit's signal.

---

## Dependencies & Risks

**External deps to add:**

- `next-mdx-remote` (production)
- `gray-matter` (production; also used by lint)
- `shiki` (production; syntax highlighting in MDX components)
- `glob` or use Node's built-in `fs.glob` (lint script; dev only)

**Risks:**

- **Frontmatter drift across 10 files.** Mitigation: W1 fixture + lint _before_ W2 lands. Option A handles this; Option B does not.
- **Screenshot churn.** UI changes after capture invalidate screenshots. Mitigation: lock screenshots to v0.13.0 baseline; bake re-shoot work into spec 053 (drawer spec) or a dedicated freshness pass.
- **Frontmatter `route` schema drift between ADR-0024 and lint implementation.** Mitigation: lint script tested against fixture in W1.
- **`next-mdx-remote` and Next.js 16.** ADR-0024 says compatible; verify in W1 with one real article. If incompatible, decision rollback per ADR-0024 §Consequences (escalate; do not silently switch to `@next/mdx`).
- **Tone/voice drift across articles.** Mitigation: per-article review in W2/W3/W4 uses spec.md FR-003 as checklist; reviewer is the _spec compliance_ reviewer in the two-stage review pattern.

## Design Assets

**Source:** None (no new UI design — articles describe existing UI; renderer chrome is minimal and re-uses Skrebe tokens).
**Visual reference:** Existing Skrebe design system (`globals.css` tokens, `MarketingHeader`, `Footer`). Docs reader chrome stays minimal — breadcrumb + body + footer nav.
**Status:** Ready (no design generation needed).

## Open Questions for Phase 3

- Wave granularity: 5 waves (A above) vs. 4 if W1 collapses with W0. Phase 3 task breakdown will decide.
- Whether the audit cell-flip is its own wave (W5) or interleaved per-article. Recommend keeping W5 separate so the rollup is atomic at end-of-spec.

---

_Workstream breakdown in `tasks.md` (Phase 3, deferred — this is plan-only mode)._
