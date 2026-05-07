# Papia Studio Landing Page — Implementation Plan

**Spec:** 037-papia-studio-landing
**Status:** In Progress
**Created:** 2026-05-06

---

## Decisions Locked

1. Replace `/` with marketing landing; move Skrebe app to `/skrebe`.
2. Signed-in users hitting `/` auto-redirect to `/skrebe` (server-component `auth()` check).
3. Route-group split: `(marketing)` vs `(app)`. Each gets its own layout.
4. Tool grid is an inline TS array (`tools.ts`) — not derived from package.jsons.
5. No new dependencies. Reuse existing UI primitives.

---

## Implementation Phases

### Phase 1: Route Restructure
- Move existing app routes into `(app)/` group
- Thin root `layout.tsx` (keep ClerkProvider, ThemeProvider; move chrome to `(app)/layout.tsx`)
- Create `(marketing)/layout.tsx` and `(marketing)/page.tsx`

### Phase 2: Marketing Components
- Create `src/components/marketing/` directory with Hero, ToolCard, ToolGrid, MarketingHeader, Footer
- Create `tools.ts` with 6 tool entries

### Phase 3: Internal Link Audit
- Update `nav-items.ts` (change `/` → `/skrebe`)
- Fix `NavLinks.tsx` active matcher
- Fix `editor/[id]/page.tsx` router.push
- Confirmation grep for stray links

### Phase 4: Per-Page Metadata
- Add metadata to `(app)` routes for correct titles via root template

### Phase 5: Kriolu Copy Review
- Draft 2–3 hero candidates
- User selects and ALUPEC-passes

---

_Full architecture details in /Users/jcosta/.claude/plans/now-that-we-have-immutable-locket.md_
