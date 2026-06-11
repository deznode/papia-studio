# ADR-0029: In-App Help Drawer + Changelog Feed Architecture

**Date:** 2026-06-04
**Status:** Accepted (2026-06-04) — architecture only; implementation deferred to spec 056
**Deciders:** Joaquim Costa
**Related spec:** [arkhe/specs/054-skrebe-docs-audit/spec.md](../../arkhe/specs/054-skrebe-docs-audit/spec.md); accepted at Phase 0 of [spec 055](../../arkhe/specs/055-skrebe-docs-content/spec.md); implementation tracked under spec 056
**Related ADRs:** ADR-0028 (MDX pipeline — companion)
**Audit:** [docs/skrebe/10-product/docs-audit.md](../skrebe/10-product/docs-audit.md)

## Context

Spec 054's audit covers two delivery surfaces for Skrebe user documentation: a public `(marketing)/docs/*` mirror and an in-app contextual help drawer inside `(app)/*`. ADR-0028 picks `next-mdx-remote` as the shared rendering pipeline. This ADR specifies:

1. How the in-app drawer is triggered, mounted, and routed.
2. How the drawer selects the article relevant to the user's current location.
3. How the drawer deep-links to the public docs mirror.
4. How the changelog feed (a separate UX surface that lives alongside the drawer) renders release notes.

The `/core:discuss` outputs that informed this ADR locked three constraints:

- **No global `?` hotkey.** Skrebe is a text editor — `?` is a literal character and the hotkey would either collide or require focus-mode-aware suppression that is fragile. Triggers must be unambiguous.
- **Trigger surface = header `?` icon + Cmd+K command palette entries.** Discoverable for newcomers (icon), efficient for power users (palette).
- **Changelog source = local `CHANGELOG.md`** (Keep a Changelog format already in the repo). This was a deliberate flip from the original "from GitHub" framing — the local source is simpler (no API or rate-limit handling), and the loss of GitHub Release prose/attachments is acceptable because all release content is already drafted into `CHANGELOG.md` before publish (see `release:release-umbrella` skill).

The drawer is route-aware: opening it inside `/editor/[id]` in monolingual mode should land on the "Polish a Kriolu draft" how-to by default, not the dictionary docs. Users must also be able to navigate the full catalog from inside the drawer.

## Decision

### 1. Trigger surface

Two entry points, no global hotkey:

- **Header `?` icon button.** Lives in the global app header (`AppHeader.tsx`), right of `UserMenu`. `aria-label="Help"`. Click opens the drawer scoped to the current route.
- **Cmd+K command palette.** The existing palette (if present; if not, ship it as part of this ADR's implementation) carries `Help: …` entries — one per article — plus `Help: changelog`. Selecting an entry opens the drawer on that article.

The trigger is the same component (`HelpButton`) in both surfaces; the palette wires through the same handler.

### 2. Drawer component + layout

- **Component:** `<HelpDrawer />`, a right-aligned sheet using the existing `BottomSheet` primitive on mobile and a desktop sheet (~480px wide) on `md+`. Same chrome conventions as the proofread ProposalSheet (50/90 snap on mobile).
- **Mount point:** Top-level inside `(app)/layout.tsx`. State is colocated in a small `HelpProvider` context so any descendant can call `openHelp({ slug?, route? })`.
- **Two views inside the drawer:**
  - **Article view** — rendered MDX via `<MDXRemote />` from the ADR-0028 pipeline.
  - **Index view** — a flat list grouped by Diátaxis quadrant, filtered by `frontmatter.route` matching the current route when in "context" mode; or unfiltered in "browse" mode. Toggle in the drawer header.
- **Header bar:** title, "Open in new tab →" link (deep-link to the public `(marketing)/docs/{quadrant}/{slug}` mirror), close button.
- **No client-side data fetching from the user's browser** — the drawer uses a server action to compile the requested MDX (per ADR-0028 §4 — public + drawer share `getDocBySlug`).

### 3. Article selection (route-aware)

Articles carry `frontmatter.route` (zero or more Next.js route patterns the article applies to, e.g. `/editor/[id]` or `/dictionary`). The drawer's "default article for current route" resolver:

1. Match the current `pathname` against every article's `frontmatter.route` list (longest-prefix match wins).
2. If multiple match at the same depth, prefer `quadrant: "how-to"` over `"tutorial"` over `"reference"` over `"explanation"` (in-context users usually want a recipe, not a tour).
3. If nothing matches, open on the index view filtered to "browse" mode with a banner: "No help authored for this screen yet — browse all articles."

The resolver is a pure function; tested.

### 4. Deep-link contract (drawer ↔ public mirror)

- **Drawer → public:** every drawer view exposes an `Open in new tab →` link to `/docs/{quadrant}/{slug}`. The public route reads `quadrant` and `slug` from URL segments; no query strings needed.
- **Public → drawer:** the public docs site does NOT need to deep-link into the drawer (the drawer only exists inside the app). The public site links to the app's marketing landing for sign-up flows.
- **URL state inside the app:** drawer open/close is local state, not URL-encoded. We deliberately keep the drawer out of the URL to avoid back-button surprises in the middle of editor work.

### 5. Changelog feed

- **Route:** `/changelog` under `(marketing)/` — public, SEO-indexed.
- **Source:** local `CHANGELOG.md` at repo root, parsed at build time. A small parser (`packages/skrebe-web/lib/changelog.ts`) splits the file by `## [X.Y.Z] - YYYY-MM-DD` headings and produces `{ version, date, body }[]`. The body remains MDX so we get the same component map (links, code blocks, ADR cross-links).
- **In-app surface:** the drawer's index view shows a "What's new" pill at the top. Clicking opens an article-style view of the most recent N (default 3) entries; "See all" links to `/changelog`. The Cmd+K palette also lists `Help: changelog`.
- **Versioning:** `/changelog` is the umbrella release feed. Per-package CHANGELOGs (`packages/{skrebe-web,text-cli,vscode-papia}/CHANGELOG.md`) are linked from the umbrella entries when they carry a `### @papia/<pkg>` section — already the convention used by the `release-umbrella` skill.
- **Cache invalidation:** because the source is committed code, `CHANGELOG.md` changes only land via deploy. No revalidation, no ISR. A deploy IS a new changelog version.

### 6. Lifecycle of an article

1. Author writes `packages/skrebe-web/content/docs/{quadrant}/{slug}.mdx` per ADR-0028.
2. CI lint asserts: title is non-empty; `quadrant` is one of four values; `route` (if present) parses as valid Next route segments; cross-links resolve to existing slugs.
3. Build statically generates `/docs/{quadrant}/{slug}` and embeds the article in the drawer index.
4. Article appears in both surfaces on next deploy.

## Consequences

**Positive:**

- One MDX corpus, two surfaces, one rendering path (ADR-0028). No drift.
- Route-aware help is a pure-function resolver — easy to test and reason about.
- No URL state for the drawer keeps the editor's back-button behavior predictable.
- Changelog is dead-simple: parse one file, no API, no rate limits, no GitHub auth.
- Cmd+K palette becomes the power-user search surface for free, without a search index.

**Negative:**

- The changelog loses GitHub Release-specific affordances (per-release prose extras typed in the GH UI, attached binaries). The release process must keep `CHANGELOG.md` as the source of truth — already the convention via the umbrella release skill, but a regression risk if a future maintainer ships a release without updating the file.
- A growing article catalog will eventually outgrow Cmd+K's brute-force list. The mitigation (build-time search index — `pagefind` or similar) is deferred per ADR-0028 §7.
- The route-aware resolver depends on authors maintaining `frontmatter.route` correctly. The lint script in §6 catches typos but not semantic misassignment ("this article is tagged `/dictionary` but is really about glossary policies"). Caught in review.
- Drawer adds ~1 server action call per open. Cold-path; negligible compared to the existing `/api/translate` and `/api/proofread` round-trips.

## Alternatives Considered

- **Global `?` hotkey.** Rejected in discuss: collides with editor typing in any non-CM6 input; suppressing it requires focus-aware code that is fragile. Two existing triggers (icon + palette) cover both newcomer and power-user paths.
- **Deep-link the drawer in the URL** (e.g. `?help=tutorial/first-translation`). Rejected: back-button traps users in modal-toggling history. The "Open in new tab →" link to the public mirror covers the share-this-article need.
- **GitHub Releases API for the changelog.** Rejected per discuss output. Local `CHANGELOG.md` is the source of truth; GitHub Releases body is generated FROM that file by the existing `release-umbrella` skill (the `extract-release-notes.sh` script). Reading the API would be reading our own writes through a slower, rate-limited path.
- **Hybrid changelog (local + GitHub overlay).** Rejected: the only argument for it is per-release prose extras typed in the GH UI, but the release flow forbids that — all release prose goes into `CHANGELOG.md` first.
- **Render the drawer as a dialog instead of a sheet.** Rejected: dialogs steal focus from the editor and feel modal in a context where the user is actively reading-and-doing. A sheet is non-modal-feeling even when it captures focus.
- **One docs route per Diátaxis quadrant (`/docs/tutorials`, `/docs/how-to`, …) instead of `/docs/{quadrant}/{slug}`.** Rejected: harder to share a deep-link to a specific article, and our IA does benefit from the article slug in the URL for SEO.

## References

- Audit: `docs/skrebe/10-product/docs-audit.md`
- Spec: `arkhe/specs/054-skrebe-docs-audit/`
- Companion: ADR-0028 (MDX pipeline)
- Trigger-surface decisions: spec-051 `/core:discuss` outputs (no global `?` hotkey)
- Changelog source-of-truth: spec-051 discuss + the `release-umbrella` skill (`extract-release-notes.sh`)
- Existing primitives: `BottomSheet` (proofread ProposalSheet pattern, spec 050)
