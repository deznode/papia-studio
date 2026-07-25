# ADR-0030: MDX Rendering Pipeline for Skrebe User Docs

**Date:** 2026-06-04
**Status:** Accepted (2026-06-04)
**Deciders:** Joaquim Costa
**Related spec:** [arkhe/specs/060-skrebe-docs-audit/spec.md](../../arkhe/specs/060-skrebe-docs-audit/spec.md); accepted at Phase 0 of [spec 061](../../arkhe/specs/061-skrebe-docs-content/spec.md)
**Related ADRs:** ADR-0031 (in-app help drawer architecture — companion)
**Audit:** [docs/skrebe/10-product/docs-audit.md](../skrebe/10-product/docs-audit.md)

## Context

Spec 054 confirmed Skrebe has zero user-facing documentation today. The chosen delivery model is two-surface:

1. A public mirror at `(marketing)/docs/*` (SEO-indexed, no auth, the canonical user-facing site).
2. An in-app contextual help drawer (covered by ADR-0031) that surfaces route-aware content inside `(app)/*`.

Both surfaces must render from a **single MDX source of truth** in the repo. Any drift between the public and in-app rendering of the same article would be a maintenance footgun.

The pipeline choice has three real candidates in the Next.js 16 / App Router ecosystem (Contentlayer is abandoned and excluded):

- `next-mdx-remote` — compile MDX at build- or request-time, render via a React component anywhere. No coupling between MDX file path and Next route path.
- `@next/mdx` — first-class MDX-as-Page integration. Each `.mdx` file under `app/` becomes a route. Cleanest for a documentation site that maps file paths 1:1 to URLs.
- `Fumadocs` — opinionated docs framework on top of Next.js with built-in search, navigation, layouts, and theming. Heavier and more prescriptive; designed primarily for the public-docs surface.

The audit's punch list (`docs/skrebe/10-product/docs-audit.md`) lists ~30 articles across four Diátaxis quadrants and a flat `/docs` URL space.

## Decision

Use **`next-mdx-remote`** as the sole MDX pipeline for both surfaces.

1. **MDX source layout.** Articles live at `packages/skrebe-web/content/docs/{quadrant}/{slug}.mdx` (quadrant = `tutorial` / `how-to` / `reference` / `explanation`). Frontmatter carries `title`, `description`, `quadrant`, `route` (the in-app route this article is contextually scoped to, optional), `order` (within-quadrant nav), and `updated`.
2. **Compile at build time.** A small `getDocBySlug(quadrant, slug)` helper reads + serializes MDX via `serialize()` from `next-mdx-remote/serialize`. Both surfaces call this helper.
3. **Render surface (public).** `(marketing)/docs/[quadrant]/[slug]/page.tsx` is a server component that calls `getDocBySlug`, passes the serialized output to `<MDXRemote />`, and wraps it in a docs layout (sidebar nav, breadcrumb, "Edit on GitHub" link, "Updated" stamp).
4. **Render surface (in-app drawer).** ADR-0031's drawer also calls `getDocBySlug` for the article matching the current route (or a user-selected article). Same compiled output, different shell.
5. **Shared MDX components.** A single `mdx-components.tsx` registers the component map (callouts, `<Kbd>`, code blocks with syntax highlighting via `shiki`, screenshots, "tip" / "warning" / "constraint" admonitions). Used by both surfaces — no surface-specific component overrides.
6. **No client-side fetching.** Public surface uses Next's full static generation (`generateStaticParams` over the MDX directory). Drawer surface compiles on demand inside a server action or route handler called by the drawer client component. No `fetch("/api/docs/…")` round-trip from the browser.
7. **Search (deferred).** Out of scope for this ADR. When search lands, add a build-time content index (e.g. via `pagefind` or a flat JSON) consumed by the existing Cmd+K palette (see ADR-0031). The MDX pipeline does not gate this choice.

## Consequences

**Positive:**

- One compile path, one component map, zero drift between the two surfaces.
- The MDX file path is decoupled from the public URL, which simplifies the drawer's "show me the article for this route" lookup (we read `frontmatter.route`, not the file path).
- `next-mdx-remote` has no runtime dependencies in the rendered HTML beyond React itself. Bundle cost is essentially the registered components.
- Compatible with Next.js 16 App Router and `serverComponents: true` out of the box.
- Easy to layer a static-search step later without revisiting the renderer.

**Negative:**

- No built-in docs-site features (search, theme switcher, version dropdown, "On this page" outline). We ship plain markdown rendering and grow features as needed. The in-app sidebar nav and the public docs sidebar have to be hand-built. For the audit's scope (~30 articles), that's acceptable; if the catalog grows past ~100 articles a Fumadocs reconsideration may be warranted.
- `next-mdx-remote` compiles MDX in a server context. If we ever want to ship MDX articles to a static export with no server runtime, we have to switch to `@next/mdx` or precompile. The deploy target (Fly.io) keeps a Node runtime, so this is not a near-term constraint.
- `frontmatter.route` becomes the load-bearing field for drawer-to-article mapping. A typo silently breaks contextual help. Mitigated by a lint script (Phase-2 work, not blocking) that asserts every value in `frontmatter.route` is a real Next.js route segment.

## Alternatives Considered

- **`@next/mdx`** — each `.mdx` is a Next page. Rejected because the drawer cannot cleanly render a page component (pages are wrapped in layouts/route segments that don't make sense inside a sheet). We would need a second rendering path for the drawer, defeating the single-source-of-truth requirement.
- **Fumadocs** — full docs framework. Rejected as primary because it is opinionated about layouts/navigation and is built for the standalone-docs-site use case. The drawer surface would still need a parallel renderer. A future migration is possible: a `next-mdx-remote` corpus is the lowest-common-denominator input that any framework can adopt.
- **Custom Markdown (no MDX)** — `react-markdown` + remark/rehype plugins. Rejected because embedded React components (admonitions, `<Kbd>`, screenshots with captions, ALUPEC inline examples) are first-class to user docs in this space and MDX is the path of least resistance.
- **Hybrid (build-time precompile + runtime render)** — precompile all MDX at build, ship the serialized JSON, render via `<MDXRemote />` from the precompiled bundle. Rejected: equivalent runtime cost to the chosen path with extra build wiring. Revisit if cold-start latency on the docs route ever becomes measurable.

## References

- Audit: `docs/skrebe/10-product/docs-audit.md`
- Spec: `arkhe/specs/060-skrebe-docs-audit/`
- Companion: ADR-0031 (in-app help drawer architecture)
- `next-mdx-remote` docs: https://github.com/hashicorp/next-mdx-remote
- Diátaxis: https://diataxis.fr/
