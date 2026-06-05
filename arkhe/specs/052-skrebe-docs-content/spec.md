# Skrebe P0 User-Facing Docs Content Specification

**Spec ID:** 052-skrebe-docs-content
**Status:** Complete (2026-06-05)
**Created:** 2026-06-04

---

## Summary

Write the **P0 user-facing documentation content** for Skrebe and ship a **minimal public docs renderer** so users can read it. Scope: 10 MDX articles (4 tutorials + 3 how-tos + 2 references + 1 explanation) per the frozen punch list in [`docs/skrebe/10-product/docs-audit.md`](../../../docs/skrebe/10-product/docs-audit.md) (spec 051), rendered at `/docs/{quadrant}/{slug}` via the pipeline locked in ADR-0024.

**Scope width:** B (content + public renderer). In-app drawer (ADR-0025 implementation) + `/changelog` route are deferred to spec 053.

**Companion ADRs (Proposed, promoted to Accepted in Phase 0 of this spec):**

- [ADR-0024](../../../docs/adr/0024-mdx-pipeline-for-skrebe-user-docs.md) — MDX rendering pipeline
- [ADR-0025](../../../docs/adr/0025-in-app-help-drawer-and-changelog-feed.md) — In-app help drawer + changelog feed _(architecture only; implementation deferred)_

---

## Functional Requirements

### FR-001: P0 article corpus

**Description:** Author the 10 P0 articles listed in the spec-051 punch list (§Punch List → P0 Tutorial/How-to/Reference/Explanation).

**Acceptance Criteria:**

- [ ] All 10 MDX files exist under `packages/skrebe-web/content/docs/{quadrant}/{slug}.mdx`.
- [ ] Each article carries the ADR-0024 frontmatter (`quadrant`, `route`, `order`, `title`, `description`, `updated`).
- [ ] Each article is **user-tone** — not ADR voice, not spec voice. Inherits the spec-051 invariant.
- [ ] Each article is reachable via the public renderer (see FR-005).
- [ ] On delivery, the corresponding 10 audit cells flip 🔴 → ✅ in `docs/skrebe/10-product/docs-audit.md`.

**The 10 articles:**

| Quadrant    | Slug                             | Title shape                                               | Audit row                                 |
| ----------- | -------------------------------- | --------------------------------------------------------- | ----------------------------------------- |
| tutorial    | `translate-your-first-document`  | "Translate your first document end-to-end"                | `/editor/[id]` bilingual mode             |
| tutorial    | `polish-a-draft-in-5-minutes`    | "Polish a Kriolu draft in 5 minutes"                      | `/editor/[id]` monolingual proofread mode |
| tutorial    | `setup-byok`                     | "Set up your own API key (BYOK)"                          | `/settings` AIProvider                    |
| tutorial    | `try-skrebe-in-60-seconds`       | "Try Skrebe in 60 seconds"                                | `/` (Home) — anon, no setup               |
| how-to      | `run-quick-polish`               | "Run Quick Polish vs whole-document proofread"            | Monolingual proofread mode                |
| how-to      | `navigate-the-proofread-queue`   | "Navigate the proofread queue (j/k, accept-all, dismiss)" | Proofread queue rail + popovers           |
| how-to      | `manage-your-api-key`            | "Switch model, rotate, delete your API key"               | `/settings` AIProvider                    |
| reference   | `byok-providers-and-models`      | "Supported providers + models; how keys are stored"       | `/settings` AIProvider                    |
| reference   | `rate-limits-and-quotas`         | "Free-tier rate limits + BYOK quotas"                     | BYOK + rate limits cross-cutting          |
| explanation | `why-monolingual-is-first-class` | "Why monolingual is first-class (user tone of ADR-0022)"  | Monolingual proofread mode                |

### FR-002: Frontmatter contract

**Description:** Every MDX file conforms to the schema defined in ADR-0024 §7.

**Acceptance Criteria:**

- [ ] Required keys present and typed correctly: `quadrant` (literal: `"tutorial" | "how-to" | "reference" | "explanation"`), `title` (string), `description` (string, ≤ 160 chars), `order` (integer, sort key within quadrant), `updated` (ISO date `YYYY-MM-DD`).
- [ ] Optional `route` key, when present, references a real Next.js route the article is _about_ (drives drawer context-resolution, even though the drawer ships later — FR-006 lint guards this).
- [ ] CI lint blocks merges if any required key is missing/wrong-typed or if `route` references a nonexistent path. (See FR-006.)

### FR-003: User-tone invariants (per spec-051)

**Description:** Articles obey the audit's user-tone rules. ADR/spec voice (e.g., "we decided", "constraint", "alternative considered") is forbidden in the content corpus.

**Acceptance Criteria:**

- [ ] Articles address the reader in second person ("you", "your") and use task-imperative for steps.
- [ ] No references to internal terms unless explained inline: ADR numbers, spec numbers, "FR-XXX", "Phase 0", `bundle.source`, internal Dexie store names, etc.
- [ ] Tutorials follow Diátaxis tutorial shape (numbered steps, predictable success outcome). How-tos follow Diátaxis how-to shape (goal-oriented, no extraneous theory). References are scannable (tables/lists). The explanation is prose with reasoning.
- [ ] Cape Verdean Kriolu mentions stay aligned with project glossary (`docs/glossary.md`) — no Portuguese-interfered orthography in code samples.

### FR-004: Article length and shape budgets

**Description:** Soft length budgets keep articles useful (not exhaustive). Treat as targets, not hard caps.

**Acceptance Criteria:**

- [ ] Tutorials: 800–1500 words; ≥ 1 screenshot or visual; ends with a clear success check.
- [ ] How-tos: 200–600 words; bulleted/numbered steps; minimal preamble.
- [ ] References: 100–400 words of prose + tables or definition lists; complete coverage of the surface.
- [ ] Explanation: 600–1200 words; reasoned narrative; OK to cite ADR-0022 in user tone.

### FR-005: Public docs renderer

**Description:** Ship the minimal renderer locked in ADR-0024 so P0 articles are reachable at public URLs. Drawer + `/changelog` deferred.

**Acceptance Criteria:**

- [ ] Route handler at `packages/skrebe-web/src/app/(marketing)/docs/[quadrant]/[slug]/page.tsx` (or equivalent App Router shape) renders MDX via `next-mdx-remote`.
- [ ] Quadrant index at `(marketing)/docs/[quadrant]/page.tsx` lists articles in that quadrant, ordered by `frontmatter.order`.
- [ ] Docs landing at `(marketing)/docs/page.tsx` lists all 4 quadrants with their articles.
- [ ] `frontmatter.title` and `frontmatter.description` drive `<title>` and `<meta name="description">` (SEO).
- [ ] MDX code blocks render with syntax highlighting; headings get stable slug anchors.
- [ ] Renders correctly in light AND dark mode (Skrebe palette tokens, not raw colors).
- [ ] No client-side JS beyond what `next-mdx-remote` requires for interactive components; pages are statically generated where possible.

### FR-006: `frontmatter.route` lint script

**Description:** CI guard that prevents drawer context-resolution from silently rotting when routes are renamed.

**Acceptance Criteria:**

- [ ] Script (e.g., `scripts/lint-doc-frontmatter.mjs`) walks `packages/skrebe-web/content/docs/**/*.mdx`, parses frontmatter, and verifies that every non-null `route` value resolves against the live Next.js route table (`packages/skrebe-web/src/app/**/page.tsx`).
- [ ] Exits non-zero with file:line on first violation.
- [ ] Also validates the required-key schema from FR-002.
- [ ] Wired into `pnpm lint` (or its own `pnpm lint:docs`) so PRs fail before merge.

### FR-007: Audit cell flips

**Description:** As each article lands, its audit row flips 🔴 → ✅ in `docs/skrebe/10-product/docs-audit.md`. The spec is not Complete until all 10 cells are ✅.

**Acceptance Criteria:**

- [ ] Audit matrix shows ✅ for each delivered cell with a link to the rendered docs URL.
- [ ] Audit punch list P0 section shows all 10 items struck-through or checked.
- [ ] Audit row list remains frozen (no row additions during writing — per spec-051 invariant).

### FR-008: ADR promotion

**Description:** Promote ADRs 0024 and 0025 from Proposed → Accepted in Phase 0 of implementation. ADR-0025 acceptance is for the _architecture_ (the contract spec 053 will implement), not for code shipping here.

**Acceptance Criteria:**

- [ ] `docs/adr/0024-mdx-pipeline-for-skrebe-user-docs.md` header: `Status: Accepted (YYYY-MM-DD)`.
- [ ] `docs/adr/0025-in-app-help-drawer-and-changelog-feed.md` header: `Status: Accepted (YYYY-MM-DD)` + note that implementation deferred to spec 053.
- [ ] `docs/adr/README.md` index reflects new statuses.

---

## Constraints

- **Frozen audit row list.** No discretionary additions of sub-features during writing. If a gap is discovered, it goes into a `spec 053 follow-up` note, not into a new article.
- **Local-first content.** No external CMS, no third-party doc host. Everything ships in-repo.
- **English only.** P0 corpus is English. Kriolu translations of user docs are out of scope (future work).
- **Asset path.** Images/screenshots live at `packages/skrebe-web/content/docs/_assets/{slug}/*.{png,webp}`. Optimize via Next.js `<Image>` where the renderer supports it; otherwise inline `<img>` with explicit `width`/`height`.
- **Inter-article links** use `/docs/{quadrant}/{slug}` (public-route shape), not file paths. The lint script does NOT verify these in P0 — added in spec 053 with the broader link-checker.
- **No analytics or interactive components in MDX.** Plain MDX + a tiny set of allowlisted components (e.g., `<Callout>`, `<Kbd>`) defined in the renderer. Component list locked in Phase 2.
- **Prompt-cache / runtime invariants** from prior specs are untouched — this spec ships docs + a static-leaning renderer, not API/prompt changes.
- **Renderer scope is minimal.** No client-side search, no per-article TOC sidebar (other than heading anchors), no diff/version history. All deferred.

---

## Assumptions (to confirm at Phase 2 or earlier)

1. **Public route group is `(marketing)`** — matches the existing `(marketing)/` group housing landing pages (`Hero`, `ToolGrid`). If the project prefers a separate route group for docs, swap at Phase 2.
2. **Single MDX pipeline** = `next-mdx-remote`, per ADR-0024. No fallback to `@next/mdx` or Contentlayer.
3. **No drawer code in this spec.** `frontmatter.route` is captured + linted but unused at runtime until spec 053 ships the drawer.
4. **`/changelog` route deferred.** ADR-0025's CHANGELOG-parse-at-build contract is locked but not implemented here.
5. **Screenshots authored in current state of the app.** We accept that v0.13.0 UI is the reference; future UI refactors will require article re-shoots (tracked in spec 053+).
6. **Lint script language** = Node ESM (`.mjs`), uses `gray-matter` + a small glob walk. No new heavy deps (no `unified` plugins beyond what the renderer brings).

---

## Out of Scope (deferred)

- In-app help drawer (header `?` + Cmd+K palette + route-aware resolution).
- `/changelog` route + drawer "What's new" pill.
- P1 and P2 articles (15+ items, see audit punch list).
- Kriolu translations of user docs.
- Public docs search.
- `/papia` ASR, `@papia/text-cli`, `@papia/vscode-papia` docs.
- ALUPEC end-user reference doc (called out by audit Downstream Dependencies, but its own deliverable).
- Inter-article link checker (added with link-graph work in spec 053).

---

_Architecture in `plan.md`. Reuse classifications in `reuse-matrix.md`._
