# Skrebe P0 User-Facing Docs Content — Tasks

**Spec:** 052-skrebe-docs-content
**Total Tasks:** 24
**Estimated Effort:** ~38–52 hours (~5–7 working days)

---

## Wave 0 — ADR Promotion + Branch

### T-01: Promote ADR-0024 + ADR-0025 to Accepted; cut spec branch

**Type**: task
**Priority**: P0
**Effort**: S
**Status**: COMPLETED
**Dependencies**: none
**Wave**: 0
**Files**: `docs/adr/0024-mdx-pipeline-for-skrebe-user-docs.md`, `docs/adr/0025-in-app-help-drawer-and-changelog-feed.md`, `docs/adr/README.md`

#### Description

Promote both companion ADRs from Proposed → Accepted (per FR-008). ADR-0025 acceptance is for the architecture only — implementation deferred to spec 053. Cut `feat/052-skrebe-docs-content` off the current `feat/051-skrebe-docs-audit` branch.

#### Acceptance Criteria

- [ ] `docs/adr/0024-*.md` header: `Status: Accepted (2026-06-04)`.
- [ ] `docs/adr/0025-*.md` header: `Status: Accepted (2026-06-04)` + inline note "implementation deferred to spec 053".
- [ ] `docs/adr/README.md` index reflects both new statuses.
- [ ] Branch `feat/052-skrebe-docs-content` exists, checked out, pushed.

#### Technical Notes

ADR header pattern: see ADR-0022 / ADR-0023 for "Status: Accepted (YYYY-MM-DD)" shape. Index in `README.md` is a table — edit row entries in place.

#### Verification

```bash
grep -E "^Status: Accepted" docs/adr/0024-mdx-pipeline-for-skrebe-user-docs.md docs/adr/0025-in-app-help-drawer-and-changelog-feed.md && git branch --show-current
```

**Expected:** Both ADRs print `Status: Accepted (2026-06-04)`; current branch is `feat/052-skrebe-docs-content`.

---

## Wave 1 — Renderer + Lint + Fixture Article (parallel after T-01)

### T-02: Add MDX pipeline deps

**Type**: task
**Priority**: P0
**Effort**: S
**Status**: COMPLETED
**Dependencies**: [T-01]
**Wave**: 1
**Files**: `packages/skrebe-web/package.json`

#### Description

Add `next-mdx-remote`, `gray-matter`, `shiki` as production deps in `@papia/skrebe-web`. Verify Next.js 16 compatibility per ADR-0024 §Consequences.

#### Acceptance Criteria

- [ ] `packages/skrebe-web/package.json` lists `next-mdx-remote`, `gray-matter`, `shiki` under `dependencies`.
- [ ] `pnpm install` clean; lockfile updated.
- [ ] No peer-dep warnings related to React 19 / Next 16.

#### Technical Notes

Use `pnpm -F @papia/skrebe-web add <pkg>` so it lands in the right workspace package. If `next-mdx-remote` flags a Next 16 mismatch, halt and escalate per ADR-0024 risk note (do not silently switch to `@next/mdx`).

#### Verification

```bash
pnpm -F @papia/skrebe-web list next-mdx-remote gray-matter shiki
```

**Expected:** All three resolve to concrete versions; no errors.

---

### T-03: `lib/docs/index.ts` — `getDocBySlug` + `listDocs` helpers

**Type**: feature
**Priority**: P0
**Effort**: M
**Status**: COMPLETED
**Dependencies**: [T-02]
**Wave**: 1
**Files**: `packages/skrebe-web/src/lib/docs/index.ts`, `packages/skrebe-web/src/lib/docs/types.ts`

#### Description

Implement the corpus access layer per plan.md §Components. `getDocBySlug(quadrant, slug)` returns `{ frontmatter, mdxSource }`; `listDocs()` walks `content/docs/**/*.mdx` and returns `{ quadrant, slug, frontmatter }[]` sorted by `frontmatter.order`. Use `gray-matter` for frontmatter parsing and `next-mdx-remote/serialize` for MDX serialization.

#### Acceptance Criteria

- [ ] `getDocBySlug` resolves an MDX file by `(quadrant, slug)` and returns serialized MDX + parsed frontmatter.
- [ ] `listDocs` returns all corpus entries, sorted by `(quadrant, order)`.
- [ ] Both helpers are server-only (no client-side filesystem access).
- [ ] Frontmatter TypeScript type matches the schema locked in plan.md §"Frontmatter contract".
- [ ] Throws a clear error if a file is missing or frontmatter is malformed.

#### Technical Notes

The content root is `packages/skrebe-web/content/docs/` — outside `src/`, so import via `path.resolve(process.cwd(), 'content/docs')`. Next.js needs the content directory tracked; verify `next.config.ts` doesn't have `outputFileTracingExcludes` that drops it.

#### Verification

```bash
pnpm -F @papia/skrebe-web tsc --noEmit
```

**Expected:** Typecheck clean. Manual smoke after T-10 lands a real article.

---

### T-04: `lib/docs/mdx-components.tsx` — Callout, Kbd, Steps + shiki

**Type**: feature
**Priority**: P0
**Effort**: M
**Status**: COMPLETED
**Dependencies**: [T-02]
**Wave**: 1
**Files**: `packages/skrebe-web/src/lib/docs/mdx-components.tsx`, `packages/skrebe-web/src/components/marketing/docs/{Callout,Kbd,Steps}.tsx`

#### Description

Implement the locked MDX component allowlist (plan.md §"MDX component allowlist"): `<Callout type="tip|warning|note|constraint">`, `<Kbd>`, `<Steps>`. Wire `shiki` for fenced code-block highlighting. Style with Skrebe palette tokens (no raw colors).

#### Acceptance Criteria

- [ ] `mdx-components.tsx` exports a `components` map consumed by `<MDXRemote components={...} />`.
- [ ] `<Callout>` supports all four `type` variants; visual differentiation via semantic tokens (`--primary`, `--warning`, `--destructive`, `--foreground-muted`).
- [ ] `<Kbd>` renders an inline `<kbd>` with monospace + border + subtle shadow.
- [ ] `<Steps>` numbers its children (1, 2, 3 …).
- [ ] Code blocks render with `shiki` syntax highlighting, both light + dark mode.
- [ ] Heading components (`h1`-`h4`) get stable slug anchors.

#### Technical Notes

For shiki + Next 16 RSC, use `shiki/bundle/web` and a server-side highlighter instance memoized at module scope. For heading anchors, a small `slugify` + `<a href="#slug">` decorator on `h2`/`h3` is enough — no `rehype-slug` needed.

#### Verification

```bash
pnpm -F @papia/skrebe-web tsc --noEmit
```

**Expected:** Typecheck clean. Full visual check after T-10 fixture article + W1 build.

---

### T-05: `(marketing)/docs/page.tsx` — landing page

**Type**: feature
**Priority**: P0
**Effort**: S
**Status**: COMPLETED
**Dependencies**: [T-03, T-04]
**Wave**: 1
**Files**: `packages/skrebe-web/src/app/(marketing)/docs/page.tsx`

#### Description

Docs landing: lists all 4 quadrants with their articles (sorted by `frontmatter.order`). Uses Skrebe marketing chrome (re-uses `MarketingHeader` + `Footer` via the `(marketing)/layout.tsx`).

#### Acceptance Criteria

- [ ] Renders 4 quadrant sections (Tutorial / How-to / Reference / Explanation).
- [ ] Each section shows article cards with `title` + `description`.
- [ ] Cards link to `/docs/{quadrant}/{slug}`.
- [ ] Empty quadrants render a "Coming soon" placeholder.
- [ ] `<title>` + `<meta name="description">` set via `generateMetadata`.

#### Verification

```bash
curl -sf http://localhost:3001/docs | grep -E "Tutorial|How-to|Reference|Explanation"
```

**Expected:** All 4 quadrant labels appear in the rendered HTML.

---

### T-06: `(marketing)/docs/[quadrant]/page.tsx` — quadrant index

**Type**: feature
**Priority**: P0
**Effort**: S
**Status**: COMPLETED
**Dependencies**: [T-03, T-04]
**Wave**: 1
**Files**: `packages/skrebe-web/src/app/(marketing)/docs/[quadrant]/page.tsx`

#### Description

Quadrant-scoped index: lists articles in a single quadrant, sorted by `frontmatter.order`. `generateStaticParams` enumerates the 4 quadrant literals.

#### Acceptance Criteria

- [ ] Renders a list of articles for the requested quadrant.
- [ ] Returns 404 (`notFound()`) for unknown quadrant literals.
- [ ] `generateStaticParams` returns `[{ quadrant: 'tutorial' }, { quadrant: 'how-to' }, …]`.
- [ ] `generateMetadata` sets a quadrant-scoped `<title>`.

#### Verification

```bash
curl -sf -o /dev/null -w "%{http_code}" http://localhost:3001/docs/tutorial
```

**Expected:** `200`.

---

### T-07: `(marketing)/docs/[quadrant]/[slug]/page.tsx` — article page

**Type**: feature
**Priority**: P0
**Effort**: M
**Status**: COMPLETED
**Dependencies**: [T-03, T-04, T-08]
**Wave**: 1
**Files**: `packages/skrebe-web/src/app/(marketing)/docs/[quadrant]/[slug]/page.tsx`

#### Description

Article page: server component, `getDocBySlug` → `<MDXRemote source={mdxSource} components={...} />` inside the `<DocsReader>` chrome. Defines `generateMetadata` (title + description from frontmatter) and `generateStaticParams` (enumerates `(quadrant, slug)` from `listDocs`).

#### Acceptance Criteria

- [ ] Renders MDX article body via `<MDXRemote />`.
- [ ] Page is statically generated at build time for all corpus entries.
- [ ] `<title>` = `frontmatter.title`; `<meta name="description">` = `frontmatter.description`.
- [ ] Returns 404 (`notFound()`) for unknown `(quadrant, slug)` combos.
- [ ] Renders light + dark mode correctly (Skrebe palette tokens).

#### Verification

```bash
curl -sf http://localhost:3001/docs/reference/byok-providers-and-models | grep -i "byok"
```

**Expected:** Article body present in HTML.

---

### T-08: `DocsReader` chrome — breadcrumb + body + prev/next nav

**Type**: feature
**Priority**: P0
**Effort**: M
**Status**: COMPLETED
**Dependencies**: [T-03]
**Wave**: 1
**Files**: `packages/skrebe-web/src/components/marketing/docs/{DocsReader,QuadrantNav,UpdatedStamp}.tsx`

#### Description

Minimal reader chrome per plan.md §Components. Breadcrumb (`Docs › {Quadrant} › {Title}`), quadrant chip, `Updated YYYY-MM-DD` stamp, article body slot, prev/next within quadrant footer. No client-side TOC or search.

#### Acceptance Criteria

- [ ] `<DocsReader>` is a server component that accepts `{ quadrant, slug, frontmatter, children }`.
- [ ] Breadcrumb links back to `/docs` and `/docs/{quadrant}`.
- [ ] Quadrant chip uses Skrebe semantic token coloring.
- [ ] `UpdatedStamp` formats the ISO date with `Intl.DateTimeFormat`.
- [ ] Prev/next footer derives neighbors from `listDocs` sorted by `(quadrant, order)`; hides when at edges.
- [ ] No client-side JS imported (or only what `next-mdx-remote` itself ships).

#### Verification

```bash
pnpm -F @papia/skrebe-web tsc --noEmit
```

**Expected:** Typecheck clean. Visual smoke after T-10 fixture.

---

### T-09: `scripts/lint-doc-frontmatter.mjs` + wire `pnpm lint:docs`

**Type**: feature
**Priority**: P0
**Effort**: M
**Status**: COMPLETED
**Dependencies**: [T-02]
**Wave**: 1
**Files**: `scripts/lint-doc-frontmatter.mjs`, `package.json` (root), `packages/skrebe-web/package.json`

#### Description

Implement the FR-006 lint script per plan.md §"Lint script". Glob `packages/skrebe-web/content/docs/**/*.mdx`, parse frontmatter via `gray-matter`, validate the locked schema, and verify any non-null `frontmatter.route` resolves against the live Next.js route table (`packages/skrebe-web/src/app/**/page.tsx`). Bracket segments (`[id]`) match as wildcards.

#### Acceptance Criteria

- [ ] Script runs as `pnpm lint:docs` from repo root (and from `packages/skrebe-web`).
- [ ] Wired into root `pnpm lint` aggregator so PRs fail before merge.
- [ ] Required keys + types validated: `quadrant`, `title`, `description` (≤160 chars), `order` (int), `updated` (ISO date).
- [ ] Optional `route` resolves against the live route table.
- [ ] Exits non-zero with `path:line: message` on first violation.
- [ ] Uses Node ESM + `gray-matter` + Node's `fs.glob` (or a small `globSync`). No `unified` plugins.
- [ ] Self-test: a deliberately malformed fixture (`__lint-fixture-bad.mdx` checked in under `scripts/__fixtures__/`) triggers each error branch.

#### Technical Notes

Route resolution: walk `src/app/**/page.tsx`, transform path segments → route segments (strip `(group)`, treat `[param]` as `*`). Compare against `frontmatter.route` after the same normalization.

#### Verification

```bash
pnpm lint:docs
```

**Expected:** Exit 0 once the fixture article (T-10) lands. Exit non-zero with descriptive errors against the bad fixture (gated via test mode flag or separate `lint:docs:test` script).

---

### T-10: Fixture article — `byok-providers-and-models.mdx`

**Type**: feature
**Priority**: P0
**Effort**: M
**Status**: COMPLETED
**Dependencies**: [T-03, T-04, T-05, T-06, T-07, T-08, T-09]
**Wave**: 1
**Files**: `packages/skrebe-web/content/docs/reference/byok-providers-and-models.mdx`

#### Description

Author the first reference article as the fixture that proves the renderer + lint. Per audit row "R-BYOK" — "Supported providers + models; how keys are stored". Reference shape: 100–400 words of prose + tables. Inherits FR-003 user-tone invariants. `frontmatter.route` = `/settings`.

#### Acceptance Criteria

- [ ] File exists at `packages/skrebe-web/content/docs/reference/byok-providers-and-models.mdx`.
- [ ] Frontmatter conforms to the locked schema; `route: /settings`.
- [ ] Renders at `/docs/reference/byok-providers-and-models` with code blocks (if any) syntax-highlighted.
- [ ] Uses `<Callout>` + `<Kbd>` at least once each to exercise the allowlist.
- [ ] `pnpm lint:docs` exits 0.
- [ ] User tone — no ADR/spec voice (FR-003).

#### Verification

```bash
pnpm lint:docs && curl -sf http://localhost:3001/docs/reference/byok-providers-and-models | grep -iE "openai|google|anthropic"
```

**Expected:** Lint clean; HTML body mentions at least one supported provider.

---

### T-11: W1 gate — build + Playwright smoke + wave-1-context.md

**Type**: task
**Priority**: P0
**Effort**: S
**Status**: COMPLETED
**Dependencies**: [T-05, T-06, T-07, T-08, T-09, T-10]
**Wave**: 1
**Files**: `arkhe/specs/052-skrebe-docs-content/wave-1-context.md`

#### Description

Run full quality gates to certify the renderer foundation before content authoring opens up. Lint (incl. `lint:docs`), typecheck, web build, Playwright smoke on `/docs`, `/docs/reference`, `/docs/reference/byok-providers-and-models`. Write `wave-1-context.md` (handoff per [wave-context.md.template](../../../arkhe-claude-plugins/plugins/core/skills/sdlc-develop/templates/wave-context.md.template)).

#### Acceptance Criteria

- [ ] `pnpm lint` clean (includes `lint:docs`).
- [ ] `pnpm -F @papia/skrebe-web tsc --noEmit` clean.
- [ ] `pnpm build:web` succeeds; the 3 docs URLs appear in the static-output manifest.
- [ ] Playwright smoke: `/docs`, `/docs/reference`, `/docs/reference/byok-providers-and-models` all 200 + render title.
- [ ] `wave-1-context.md` captures: what shipped, file inventory, confessions/risks, decisions to carry into W2.

#### Verification

```bash
pnpm lint && pnpm -F @papia/skrebe-web tsc --noEmit && pnpm build:web
```

**Expected:** All three commands exit 0.

---

## Wave 2 — 4 Tutorial Articles (parallel after W1 gate)

### T-12: Tutorial — `translate-your-first-document.mdx`

**Type**: feature
**Priority**: P0
**Effort**: M
**Status**: COMPLETED
**Dependencies**: [T-11]
**Wave**: 2
**Files**: `packages/skrebe-web/content/docs/tutorial/translate-your-first-document.mdx`, `packages/skrebe-web/content/docs/_assets/translate-your-first-document/*`

#### Description

Tutorial: "Translate your first document end-to-end" (audit row → `/editor/[id]` bilingual mode). Diátaxis tutorial shape: numbered steps, predictable success. 800–1500 words; ≥1 screenshot; ends with a success check. `frontmatter.route: /editor/[id]`.

#### Acceptance Criteria

- [ ] FR-003 user-tone invariants honored.
- [ ] FR-004 length + shape: 800–1500 words, ≥1 screenshot, success-check section.
- [ ] All inter-article links use `/docs/{quadrant}/{slug}` shape (no file paths).
- [ ] Screenshots under `content/docs/_assets/translate-your-first-document/` with explicit `width`/`height`.
- [ ] `pnpm lint:docs` exit 0.
- [ ] Reachable at `/docs/tutorial/translate-your-first-document`.

#### Verification

```bash
pnpm lint:docs && curl -sf http://localhost:3001/docs/tutorial/translate-your-first-document > /dev/null
```

**Expected:** Both commands exit 0.

---

### T-13: Tutorial — `polish-a-draft-in-5-minutes.mdx`

**Type**: feature
**Priority**: P0
**Effort**: M
**Status**: COMPLETED
**Dependencies**: [T-11]
**Wave**: 2
**Files**: `packages/skrebe-web/content/docs/tutorial/polish-a-draft-in-5-minutes.mdx`, `packages/skrebe-web/content/docs/_assets/polish-a-draft-in-5-minutes/*`

#### Description

Tutorial: "Polish a Kriolu draft in 5 minutes" (monolingual proofread mode, ADR-0022 surface). 800–1500 words; ≥1 screenshot; success check at the end. `frontmatter.route: /editor/[id]`.

#### Acceptance Criteria

- [ ] Same FR-003/FR-004 invariants as T-12.
- [ ] Covers: opening monolingual editor, ✦ Quick Polish on a paragraph, accept/dismiss flow, success check (clean draft).
- [ ] Reachable at `/docs/tutorial/polish-a-draft-in-5-minutes`.

#### Verification

```bash
pnpm lint:docs && curl -sf http://localhost:3001/docs/tutorial/polish-a-draft-in-5-minutes > /dev/null
```

**Expected:** Both commands exit 0.

---

### T-14: Tutorial — `setup-byok.mdx`

**Type**: feature
**Priority**: P0
**Effort**: M
**Status**: COMPLETED
**Dependencies**: [T-11]
**Wave**: 2
**Files**: `packages/skrebe-web/content/docs/tutorial/setup-byok.mdx`, `packages/skrebe-web/content/docs/_assets/setup-byok/*`

#### Description

Tutorial: "Set up your own API key (BYOK)" (audit row → `/settings` AIProvider). 800–1500 words; ≥1 screenshot. `frontmatter.route: /settings`.

#### Acceptance Criteria

- [ ] Same FR-003/FR-004 invariants.
- [ ] Covers: choosing a provider, obtaining a key, pasting + validating, switching the model, where the key lives (local-only).
- [ ] Reachable at `/docs/tutorial/setup-byok`.

#### Verification

```bash
pnpm lint:docs && curl -sf http://localhost:3001/docs/tutorial/setup-byok > /dev/null
```

**Expected:** Both commands exit 0.

---

### T-15: Tutorial — `try-skrebe-in-60-seconds.mdx`

**Type**: feature
**Priority**: P0
**Effort**: M
**Status**: COMPLETED
**Dependencies**: [T-11]
**Wave**: 2
**Files**: `packages/skrebe-web/content/docs/tutorial/try-skrebe-in-60-seconds.mdx`, `packages/skrebe-web/content/docs/_assets/try-skrebe-in-60-seconds/*`

#### Description

Tutorial: "Try Skrebe in 60 seconds" (audit row → Home, anon, no setup). 800–1500 words (shorter end of the budget given the 60s framing); ≥1 screenshot. `frontmatter.route: /`.

#### Acceptance Criteria

- [ ] Same FR-003/FR-004 invariants.
- [ ] Tutorial is anon-friendly (no BYOK setup assumed); ends with a success check (translated demo paragraph).
- [ ] Reachable at `/docs/tutorial/try-skrebe-in-60-seconds`.

#### Verification

```bash
pnpm lint:docs && curl -sf http://localhost:3001/docs/tutorial/try-skrebe-in-60-seconds > /dev/null
```

**Expected:** Both commands exit 0.

---

### T-16: W2 gate — quality gates + wave-2-context.md

**Type**: task
**Priority**: P0
**Effort**: S
**Status**: COMPLETED
**Dependencies**: [T-12, T-13, T-14, T-15]
**Wave**: 2
**Files**: `arkhe/specs/052-skrebe-docs-content/wave-2-context.md`

#### Description

Tutorial wave gate: lint + typecheck + build + Playwright smoke on the 4 new tutorial URLs. Spec-compliance review applies FR-003 + FR-004 checklist per article. Write `wave-2-context.md`.

#### Acceptance Criteria

- [ ] `pnpm lint && pnpm -F @papia/skrebe-web tsc --noEmit && pnpm build:web` clean.
- [ ] Playwright smoke: all 4 tutorial URLs render.
- [ ] Per-article spec review (FR-003 user-tone + FR-004 length/shape) signed off.
- [ ] `wave-2-context.md` written.

#### Verification

```bash
pnpm lint && pnpm -F @papia/skrebe-web tsc --noEmit && pnpm build:web
```

**Expected:** All exit 0.

---

## Wave 3 — 3 How-to Articles (parallel after W2 gate)

### T-17: How-to — `run-quick-polish.mdx`

**Type**: feature
**Priority**: P0
**Effort**: S
**Status**: COMPLETED
**Dependencies**: [T-16]
**Wave**: 3
**Files**: `packages/skrebe-web/content/docs/how-to/run-quick-polish.mdx`

#### Description

How-to: "Run Quick Polish vs whole-document proofread" (monolingual proofread mode). Diátaxis how-to shape: goal-oriented, no extraneous theory. 200–600 words; bulleted/numbered steps; minimal preamble. `frontmatter.route: /editor/[id]`.

#### Acceptance Criteria

- [ ] FR-003 + FR-004 honored.
- [ ] Reachable at `/docs/how-to/run-quick-polish`.

#### Verification

```bash
pnpm lint:docs && curl -sf http://localhost:3001/docs/how-to/run-quick-polish > /dev/null
```

**Expected:** Both exit 0.

---

### T-18: How-to — `navigate-the-proofread-queue.mdx`

**Type**: feature
**Priority**: P0
**Effort**: S
**Status**: COMPLETED
**Dependencies**: [T-16]
**Wave**: 3
**Files**: `packages/skrebe-web/content/docs/how-to/navigate-the-proofread-queue.mdx`

#### Description

How-to: "Navigate the proofread queue (j/k, accept-all, dismiss)" (proofread queue rail + popovers). 200–600 words; explicit `<Kbd>` usage for shortcuts.

#### Acceptance Criteria

- [ ] FR-003 + FR-004 honored.
- [ ] Covers j/k navigation, single-accept (y), single-dismiss (n), accept-all.
- [ ] Reachable at `/docs/how-to/navigate-the-proofread-queue`.

#### Verification

```bash
pnpm lint:docs && curl -sf http://localhost:3001/docs/how-to/navigate-the-proofread-queue > /dev/null
```

**Expected:** Both exit 0.

---

### T-19: How-to — `manage-your-api-key.mdx`

**Type**: feature
**Priority**: P0
**Effort**: S
**Status**: COMPLETED
**Dependencies**: [T-16]
**Wave**: 3
**Files**: `packages/skrebe-web/content/docs/how-to/manage-your-api-key.mdx`

#### Description

How-to: "Switch model, rotate, delete your API key" (`/settings` AIProvider). 200–600 words. `frontmatter.route: /settings`.

#### Acceptance Criteria

- [ ] FR-003 + FR-004 honored.
- [ ] Covers: switching model, rotating key, deleting key, confirms local-only storage.
- [ ] Reachable at `/docs/how-to/manage-your-api-key`.

#### Verification

```bash
pnpm lint:docs && curl -sf http://localhost:3001/docs/how-to/manage-your-api-key > /dev/null
```

**Expected:** Both exit 0.

---

### T-20: W3 gate — quality gates + wave-3-context.md

**Type**: task
**Priority**: P0
**Effort**: S
**Status**: COMPLETED
**Dependencies**: [T-17, T-18, T-19]
**Wave**: 3
**Files**: `arkhe/specs/052-skrebe-docs-content/wave-3-context.md`

#### Description

How-to wave gate: lint + typecheck + build + Playwright smoke on the 3 new how-to URLs. Per-article FR-003 + FR-004 review. Write `wave-3-context.md`.

#### Verification

```bash
pnpm lint && pnpm build:web
```

**Expected:** Both exit 0.

---

## Wave 4 — Remaining Reference + Explanation (parallel after W3 gate)

### T-21: Reference — `rate-limits-and-quotas.mdx`

**Type**: feature
**Priority**: P0
**Effort**: S
**Status**: COMPLETED
**Dependencies**: [T-20]
**Wave**: 4
**Files**: `packages/skrebe-web/content/docs/reference/rate-limits-and-quotas.mdx`

#### Description

Reference: "Free-tier rate limits + BYOK quotas". 100–400 words of prose + tables/definition lists. Cross-cutting BYOK + rate-limit surface. No `frontmatter.route` (it's not page-specific).

#### Acceptance Criteria

- [ ] FR-003 + FR-004 honored.
- [ ] Tables cover free-tier limits + BYOK posture per provider.
- [ ] Reachable at `/docs/reference/rate-limits-and-quotas`.

#### Verification

```bash
pnpm lint:docs && curl -sf http://localhost:3001/docs/reference/rate-limits-and-quotas > /dev/null
```

**Expected:** Both exit 0.

---

### T-22: Explanation — `why-monolingual-is-first-class.mdx`

**Type**: feature
**Priority**: P0
**Effort**: M
**Status**: COMPLETED
**Dependencies**: [T-20]
**Wave**: 4
**Files**: `packages/skrebe-web/content/docs/explanation/why-monolingual-is-first-class.mdx`

#### Description

Explanation: "Why monolingual is first-class (user tone of ADR-0022)". 600–1200 words; reasoned narrative; OK to cite ADR-0022 in user tone but explain it — don't quote ADR voice. No `frontmatter.route`.

#### Acceptance Criteria

- [ ] FR-003 + FR-004 honored.
- [ ] Narrative reasoning, not steps.
- [ ] References ADR-0022 only by user-facing translation of its rationale.
- [ ] Reachable at `/docs/explanation/why-monolingual-is-first-class`.

#### Verification

```bash
pnpm lint:docs && curl -sf http://localhost:3001/docs/explanation/why-monolingual-is-first-class > /dev/null
```

**Expected:** Both exit 0.

---

## Wave 5 — Audit Flips + Spec Closeout

### T-23: Audit cell flips in `docs-audit.md`

**Type**: task
**Priority**: P0
**Effort**: M
**Status**: COMPLETED
**Dependencies**: [T-11, T-16, T-20, T-21, T-22]
**Wave**: 5
**Files**: `docs/skrebe/10-product/docs-audit.md`

#### Description

For each of the 10 P0 cells covered by this spec, replace 🔴 with ✅ in the matrix and link to the rendered URL. Strike/check the matching P0 punch-list item. Keep the audit row list frozen (no row additions).

#### Acceptance Criteria

- [ ] 10 matrix cells flipped 🔴 → ✅ with parenthetical links to `/docs/{quadrant}/{slug}`.
- [ ] P0 punch list shows all 10 items struck or checked.
- [ ] No new rows added (frozen-list invariant).
- [ ] FR-007 satisfied.

#### Verification

```bash
grep -c "🔴" docs/skrebe/10-product/docs-audit.md
```

**Expected:** Reduced by 10 vs the pre-W5 baseline (record baseline at start of T-23).

---

### T-24: Final quality gates + spec.md → Complete + wave-5-context.md

**Type**: task
**Priority**: P0
**Effort**: M
**Status**: COMPLETED
**Dependencies**: [T-23]
**Wave**: 5
**Files**: `arkhe/specs/052-skrebe-docs-content/{spec.md,wave-5-context.md}`, `CHANGELOG.md` (root, Unreleased)

#### Description

Final gates: `pnpm lint && pnpm test && pnpm build:web` clean. Playwright smoke walks all 10 article URLs. Flip `spec.md` status → Complete. Add a one-line CHANGELOG `Unreleased` entry (umbrella release shape per release-umbrella skill — not its own tag). Write `wave-5-context.md`.

#### Acceptance Criteria

- [ ] Full quality gates pass.
- [ ] Playwright smoke covers all 10 articles + landing + 4 quadrant indexes.
- [ ] `spec.md` header `Status: Complete (2026-06-XX)`.
- [ ] CHANGELOG `Unreleased` includes a docs entry pointing to `/docs`.
- [ ] `wave-5-context.md` summarizes deltas vs plan, follow-ups for spec 053.

#### Verification

```bash
pnpm lint && pnpm test && pnpm build:web
```

**Expected:** All exit 0.

---

## Dependency Diagram

```mermaid
graph LR
    subgraph W0[Wave 0 - ADR + branch]
        T01[T-01: ADR promote + branch]
    end

    subgraph W1[Wave 1 - Renderer + lint + fixture]
        T02[T-02: deps]
        T03[T-03: lib/docs helpers]
        T04[T-04: mdx-components]
        T05[T-05: docs landing]
        T06[T-06: quadrant index]
        T07[T-07: article page]
        T08[T-08: DocsReader chrome]
        T09[T-09: lint script]
        T10[T-10: fixture article]
        T11[T-11: W1 gate]
    end

    subgraph W2[Wave 2 - 4 tutorials]
        T12[T-12: translate-first-doc]
        T13[T-13: polish-5min]
        T14[T-14: setup-byok]
        T15[T-15: try-60s]
        T16[T-16: W2 gate]
    end

    subgraph W3[Wave 3 - 3 how-tos]
        T17[T-17: quick-polish]
        T18[T-18: proofread-queue]
        T19[T-19: manage-key]
        T20[T-20: W3 gate]
    end

    subgraph W4[Wave 4 - ref + explanation]
        T21[T-21: rate-limits]
        T22[T-22: why-mono]
    end

    subgraph W5[Wave 5 - audit + close]
        T23[T-23: audit flips]
        T24[T-24: spec Complete]
    end

    T01 --> T02
    T02 --> T03
    T02 --> T04
    T02 --> T09
    T03 --> T05
    T03 --> T06
    T03 --> T07
    T03 --> T08
    T04 --> T05
    T04 --> T06
    T04 --> T07
    T05 --> T10
    T06 --> T10
    T07 --> T10
    T08 --> T07
    T09 --> T10
    T10 --> T11
    T11 --> T12
    T11 --> T13
    T11 --> T14
    T11 --> T15
    T12 --> T16
    T13 --> T16
    T14 --> T16
    T15 --> T16
    T16 --> T17
    T16 --> T18
    T16 --> T19
    T17 --> T20
    T18 --> T20
    T19 --> T20
    T20 --> T21
    T20 --> T22
    T11 --> T23
    T16 --> T23
    T20 --> T23
    T21 --> T23
    T22 --> T23
    T23 --> T24
```

**Legend:**

- Tasks in same wave can run in parallel (modulo intra-wave fan-in for T-07 / T-10 / gates).
- Critical path: T-01 → T-02 → T-03 → T-07 → T-10 → T-11 → T-12..T-15 → T-16 → T-17..T-19 → T-20 → T-21/T-22 → T-23 → T-24.

---

## Summary

| Wave      | Tasks      | Effort       | Dependencies             |
| --------- | ---------- | ------------ | ------------------------ |
| 0         | T-01       | S            | none                     |
| 1         | T-02..T-11 | S/M ×10      | T-01                     |
| 2         | T-12..T-16 | M ×4, S      | T-11                     |
| 3         | T-17..T-20 | S ×3, S      | T-16                     |
| 4         | T-21, T-22 | S, M         | T-20                     |
| 5         | T-23, T-24 | M ×2         | T-11/T-16/T-20/T-21/T-22 |
| **Total** | **24**     | **~38–52 h** |                          |

**Wave model:** 5 sequential waves with per-wave parallel internal tasks. W0 is a quick prep step. W1 is the load-bearing foundation — any frontmatter / component / lint bug is caught here on article #1 before the content waves open up. W2–W4 are pure authoring + reachability checks. W5 closes the audit and flips the spec.

---

_Implementation in [PHASE-4-IMPLEMENTATION.md](../../../arkhe-claude-plugins/plugins/core/skills/sdlc-develop/phases/PHASE-4-IMPLEMENTATION.md). Closeout in [PHASE-5-SUMMARY.md](../../../arkhe-claude-plugins/plugins/core/skills/sdlc-develop/phases/PHASE-5-SUMMARY.md)._
