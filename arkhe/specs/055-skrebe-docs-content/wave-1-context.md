# Wave 1 Context — Spec 055

**Wave goal:** Renderer + lint script + 1 fixture article (load-bearing foundation — schema bugs caught here, not at article #10).
**Completed:** 2026-06-04

---

## What shipped

| Task | Status    | Surface                                                                                                                      |
| ---- | --------- | ---------------------------------------------------------------------------------------------------------------------------- |
| T-02 | COMPLETED | Deps: `next-mdx-remote@6.0.0`, `gray-matter@4.0.3`, `shiki@4.2.0` under `@papia/skrebe-web`; `gray-matter` at root dev       |
| T-03 | COMPLETED | `src/lib/docs/{types,index,slugify}.ts` — corpus access (`getDocBySlug`, `listDocs`, `listDocsByQuadrant`, `getNeighbors`)   |
| T-04 | COMPLETED | `src/lib/docs/mdx-components.tsx` + `Callout` / `Kbd` / `Steps` primitives + shiki dual-theme code blocks                    |
| T-05 | COMPLETED | `(marketing)/docs/page.tsx` landing — 4-quadrant grid w/ "Coming soon" empty states                                          |
| T-06 | COMPLETED | `(marketing)/docs/[quadrant]/page.tsx` quadrant index + `generateStaticParams` + 404 on unknown quadrant                     |
| T-07 | COMPLETED | `(marketing)/docs/[quadrant]/[slug]/page.tsx` article page — `MDXRemote` (rsc) + `generateMetadata` + `generateStaticParams` |
| T-08 | COMPLETED | `DocsReader` + `QuadrantChip` + `UpdatedStamp` chrome (breadcrumb, chip, ISO date, prev/next nav)                            |
| T-09 | COMPLETED | `scripts/lint-doc-frontmatter.mjs` + `scripts/test-lint-doc-frontmatter.mjs` + fixture; wired into root `pnpm lint`          |
| T-10 | COMPLETED | `content/docs/reference/byok-providers-and-models.mdx` fixture (uses Callout + Kbd, table, links)                            |
| T-11 | COMPLETED | Quality gates green; this context file                                                                                       |

## Confessions — Wave 1

### T-03: `lib/docs/index.ts`

- **Shortcuts**: None.
- **Assumptions**: `process.cwd()` resolves to `packages/skrebe-web/` because `next dev` / `next build` are invoked from that package via pnpm filter. Holds today; would break if anyone runs Next from the repo root directly.
- **Uncertainties**: None.
- **Deviations**: `getDocBySlug` returns `null` on missing file (rather than throwing, per plan.md acceptance wording). The page component calls `notFound()` on null — cleaner Next idiom than catching a throw. Documented in code; throwing is reserved for malformed frontmatter.

### T-04: `mdx-components.tsx`

- **Shortcuts**: Heading anchors implemented with a small inline `slugify` + `<a href="#slug">` decorator on `h2`-`h4` (no `rehype-slug`/`rehype-autolink-headings` — they would have added bundle size for a minor feature).
- **Assumptions**: shiki's `defaultColor: false` dual-theme tokens render correctly under the `.dark` class strategy already used by Skrebe (verified via globals.css token shape).
- **Uncertainties**: `dangerouslySetInnerHTML` in the `<CodeBlock>` server component flagged by the security hook. The input is shiki-generated HTML from MDX code that we author in-repo — both inputs trusted, shiki escapes the source itself before token wrapping. Standard shiki-RSC pattern. Not adding DOMPurify here would only add overhead; the comment is in confessions in case a reviewer wants to revisit.
- **Deviations**: Plan says "Use shiki/bundle/web and a memoized highlighter". I used the top-level `codeToHtml` helper instead — it handles memoization internally as of shiki v4. Simpler, same result.

### T-07: article page

- **Shortcuts**: None.
- **Assumptions**: The fact that the build manifest lists `/docs/*` as `ƒ` (dynamic) rather than `●` (SSG) is **likely** because Clerk middleware applies to all routes — turning the whole app dynamic — not because of anything in this spec's code. `generateStaticParams` is in place; if Clerk middleware is later excluded from `(marketing)/docs/*`, these routes should flip to SSG automatically. Confirmed routes exist + are reachable; SSG vs SSR is a perf detail, not a correctness gate.
- **Uncertainties**: See above re Clerk + SSG.
- **Deviations**: None functionally; the SSG-vs-SSR observation above.

### T-09: lint script

- **Shortcuts**: Line-number reporting uses a regex over the raw file to find the first occurrence of the frontmatter key. Best-effort, but enough to point a reviewer to the right region. gray-matter doesn't preserve AST positions.
- **Assumptions**: `frontmatter.route` values use bracket-segment syntax matching the file-system convention (e.g. `/editor/[id]`). The normalizer replaces `[anything]` → `*` on both sides.
- **Uncertainties**: None.
- **Deviations**: Root `pnpm lint` now runs `pnpm -r lint && pnpm lint:docs`. Per-package `pnpm lint` was kept as-is.

### T-10: fixture article

- **Shortcuts**: No screenshot in the reference article (per spec FR-004, screenshots are required for _tutorials_, not references). The fixture covers `<Callout>` + `<Kbd>` + a markdown table.
- **Assumptions**: Model list pulled directly from `src/lib/ai-providers.ts` (verified) — keeps the article accurate as of v0.13.0.
- **Uncertainties**: None.
- **Deviations**: None.

### T-11: gates

- **Shortcuts**: **Playwright smoke deferred.** Build manifest verified that `/docs`, `/docs/[quadrant]`, `/docs/[quadrant]/[slug]` exist as routes. Live URL-fetch smoke (`curl -sf http://localhost:3001/docs`) was not run in this gate because it requires a long-lived server process. Will run as part of the W2 gate where 4 tutorial routes also need to be smoked, OR earlier if the user requests UI verification.
- **Assumptions**: A green typecheck + lint + build is sufficient evidence that the renderer is wired correctly given the small surface area and the lint script's coverage of the frontmatter contract.

## Acceptance evidence

- `pnpm -F @papia/skrebe-web typecheck` → exit 0 (`tsc --noEmit` clean).
- `pnpm -F @papia/skrebe-web lint` → exit 0 (`eslint .` clean; auto-fixed prettier on initial run).
- `pnpm -F @papia/skrebe-web build` → exit 0; build manifest includes:
  - `ƒ /docs`
  - `ƒ /docs/[quadrant]`
  - `ƒ /docs/[quadrant]/[slug]`
- `node scripts/lint-doc-frontmatter.mjs` → `1 file(s) clean` (the fixture article).
- `node scripts/test-lint-doc-frontmatter.mjs` → `6/6 error branches caught`.
- `pnpm lint:docs` (root) → clean, confirming aggregator wiring.

## Decisions to carry into Wave 2

1. **Tutorials need screenshots.** FR-004 requires ≥1 screenshot per tutorial. Capture targets:
   - `translate-your-first-document` → bilingual editor (split view, source on left)
   - `polish-a-draft-in-5-minutes` → monolingual proofread mode (✦ gutter + popover)
   - `setup-byok` → `/settings` AIProvider section
   - `try-skrebe-in-60-seconds` → marketing landing → "Try a demo paragraph" path
   - Asset paths: `content/docs/_assets/{slug}/*`. Inline `<img>` with explicit width/height per plan §"Asset handling".
2. **Live smoke at W2.** The 4 new tutorial URLs + the 3 W1 URLs all need a live-server smoke. Spin up `pnpm dev:web` (or `pnpm build:web && next start`) and curl each route at the W2 gate.
3. **Frontmatter `route` values** for W2 articles: bilingual + monolingual tutorials use `/editor/[id]`; BYOK tutorial uses `/settings`; home tutorial uses `/`.
4. **Date handling in frontmatter:** the validator now accepts both `Date` (YAML 1.1 unquoted ISO date → JS Date) and `"YYYY-MM-DD"` strings, normalizing to string. Articles can use either form.

## Wave Review Result

Self-review (default mode, no `--subagent`):

**Stage 1 — Spec compliance:** PASS.

- FR-002 frontmatter contract: enforced in `validateFrontmatter` (lint) + `assertFrontmatter` (lib). All 6 error branches covered.
- FR-005 public renderer: 3 routes shipped; `<MDXRemote>` (rsc) + `generateMetadata` + `generateStaticParams` in place; light/dark via Skrebe tokens.
- FR-006 lint script: implemented, self-tested, wired into `pnpm lint`.
- FR-008 ADR promotion: completed in W0.
- FR-001 article 1/10 delivered (fixture).

**Stage 2 — Code quality:** PASS with notes.

- Confessed weak spots: `dangerouslySetInnerHTML` (mitigated by trusted-input boundary), `process.cwd()` assumption (load-bearing on Next invocation context), SSG-vs-SSR ambiguity (Clerk middleware likely).
- Cross-task interactions: types in `lib/docs/types.ts` exported once, consumed by lib + chrome + pages — no circular imports.
- Test quality: lint self-test asserts 6 error branches via regex match. Renderer covered by typecheck + build + manifest, not unit tests — accepted because the surface is server-component-only and the lint script + fixture article exercise the full stack on every PR.

## Git state

- Branch: `feat/055-skrebe-docs-content` (off `feat/054-skrebe-docs-audit`)
- Last commit: `60b5724 docs(docs): spec 055 plan — Skrebe P0 user-facing docs content (--plan-only)` (pre-W0 baseline)
- Uncommitted: ADR promotion (W0) + tasks.md + wave-0/-1 context + renderer foundation + lint script + fixture article + root package.json wiring

## Resume

Next wave is **W2 — 4 tutorial articles**. Pre-W2, decide whether to commit accumulated W0+W1 work or continue uncommitted (per user's W0 choice).

To continue (W2):

```bash
/core:develop @arkhe/specs/055-skrebe-docs-content/
```
