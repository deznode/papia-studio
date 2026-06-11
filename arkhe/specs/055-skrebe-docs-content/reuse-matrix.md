# Reuse Matrix — Spec 055 (Skrebe P0 Docs Content)

**Generated:** 2026-06-04
**Phase:** 0 (Discovery)

---

## Existing Artifacts

| Artifact                                                        | Type             | Classification | Notes                                                                                                                                    |
| --------------------------------------------------------------- | ---------------- | -------------- | ---------------------------------------------------------------------------------------------------------------------------------------- |
| `docs/skrebe/10-product/docs-audit.md`                          | Spec input       | **REUSE**      | Punch list (P0 section, lines 475–500) IS the canonical scope input. Frozen — no row additions during writing.                           |
| `arkhe/specs/054-skrebe-docs-audit/{spec,plan,reuse-matrix}.md` | Predecessor spec | **REUSE**      | Tone/style invariants ("user-tone", Diátaxis cell rules) inherited.                                                                      |
| `docs/adr/0028-mdx-pipeline-for-skrebe-user-docs.md`            | ADR (Proposed)   | **ENHANCE**    | Promote to Accepted in Phase 0 of 052. Locks frontmatter schema + content path `packages/skrebe-web/content/docs/{quadrant}/{slug}.mdx`. |
| `docs/adr/0029-in-app-help-drawer-and-changelog-feed.md`        | ADR (Proposed)   | **ENHANCE**    | Promote to Accepted in Phase 0 of 052. Locks `frontmatter.route` semantics for drawer context-resolution.                                |
| `CHANGELOG.md` (root)                                           | Source-of-truth  | **REUSE**      | Build-time parse per ADR-0029. No format changes in this spec.                                                                           |

## Feature Surfaces Referenced by P0 Articles

| Surface                          | Files                                                                                                     | Used by P0 articles                                                           |
| -------------------------------- | --------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------- |
| Marketing landing + ToolGrid     | `packages/skrebe-web/src/components/marketing/{Hero,ToolGrid,tools.ts}.tsx`                               | T-Home ("Try Skrebe in 60s")                                                  |
| Editor (bilingual + monolingual) | `packages/skrebe-web/src/app/(app)/editor/[id]/page.tsx`, `src/components/{Editor,SplitView,proofread/}*` | T-Bilingual, T-MonoProofread, H-MonoProofread, H-ProofQueue, E-MonoFirstClass |
| Settings → AIProvider            | `packages/skrebe-web/src/components/Settings/AIProviderSection.tsx`                                       | T-BYOK, H-BYOK, R-BYOK                                                        |
| BYOK + rate limits               | `packages/skrebe-web/src/app/api/{translate,proofread}/route.ts` (rate-limit headers)                     | R-BYOKRateLimits                                                              |

All surfaces **EXIST as-is** — no code changes required to write the docs. The articles describe what users see, not what we still need to build.

## Items to CREATE

| Item                                               | Purpose                                                                                                                          |
| -------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------- |
| `packages/skrebe-web/content/docs/`                | New content corpus (4 quadrant subdirs)                                                                                          |
| 10 × `.mdx` files                                  | P0 articles: 4 tutorials + 3 how-tos + 2 references + 1 explanation                                                              |
| `scripts/lint-doc-frontmatter.mjs` (or equivalent) | CI guard for `frontmatter.route` against the live Next.js route table — prevents drawer context-resolution from silently rotting |
| Audit cell flips                                   | `docs-audit.md` rows for delivered articles: 🔴 → ✅ (post-render)                                                               |

## Items EXPLICITLY out of scope (deferred to follow-up specs)

| Deferral                                                                         | Why                                                                                                                                                |
| -------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------- |
| `next-mdx-remote` renderer wiring + `(marketing)/docs/{quadrant}/{slug}` route   | ADR-0028 implementation. P0 content writing only locks the frontmatter contract. Renderer is a separate, larger build that should be its own spec. |
| In-app help drawer component (header `?`, Cmd+K palette, route-aware resolution) | ADR-0029 implementation. Same reasoning.                                                                                                           |
| `/changelog` route + drawer "What's new" pill                                    | ADR-0029 implementation.                                                                                                                           |
| P1 and P2 articles (15+ items)                                                   | Spec 056+ once P0 + renderer ship.                                                                                                                 |
| `/papia` ASR, `@papia/text-cli`, `@papia/vscode-papia` docs                      | Out of Skrebe surface scope per spec 054.                                                                                                          |

## Open Question (raised in context, surfaces in Phase 1)

**Scope width.** Three viable framings for this spec:

- **A) Content-only:** 10 MDX files + lint script. Articles exist on disk; cannot yet be viewed by users. Cheapest, but ships dead bytes until renderer lands.
- **B) Content + minimal public renderer:** Ship `next-mdx-remote` pipeline + `(marketing)/docs/{quadrant}/{slug}` route alongside the articles. P0 reachable on public site at end of spec. Drawer deferred.
- **C) Content + full ADR-0028 + ADR-0029 implementation:** Articles + public renderer + drawer + `/changelog`. Largest; ships everything but takes multiple weeks.

**Recommend B.** A wastes the audit's "user-tone AND reachable" invariant (cells can't flip to ✅ without a route). C delays content landing behind drawer build. B lets P0 cells legitimately flip + the public mirror serves SEO + drawer becomes its own focused follow-up.

Phase 1 will lock this decision.

---

_See `spec.md` for requirements, `plan.md` for architecture._
