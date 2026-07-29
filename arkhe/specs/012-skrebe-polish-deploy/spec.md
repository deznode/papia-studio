# Skrebe Polish + Deploy — Specification

**ID:** 012-skrebe-polish-deploy
**Created:** 2026-02-21
**Status:** Complete

---

## Overview

Phase 3 of Skrebe MVP: harden UX with toasts, empty states, loading states, design consistency, SEO, and favicon; then deploy to Vercel.

---

## Requirements

### FR-001: Toast/Notification System

**Description:** Replace all `alert()` and `confirm()` calls with a proper toast notification UI.
**Acceptance Criteria:**

- [ ] `sonner` (or equivalent) installed and `<Toaster>` mounted in `layout.tsx`
- [ ] 4 `alert()` calls replaced with toast notifications (success/error variants)
- [ ] 1 `confirm()` call in `Home.tsx` replaced with a confirmation dialog
- [ ] Toast styling matches Skrebe design system tokens

### FR-002: Empty States

**Description:** Improve empty state UX for zero-document and no-source-text scenarios.
**Acceptance Criteria:**

- [ ] Home page differentiates "no documents yet" from "no search results"
- [ ] Zero-documents state shows both "Create" and "Import" CTAs
- [ ] Source pane placeholder renders correctly with instructional hierarchy (icon + headline + body)
- [ ] SplitView placeholder conditional rendering bug is fixed

### FR-003: Import Loading States

**Description:** Add loading indicators during import operations.
**Acceptance Criteria:**

- [ ] Home page import shows spinner/disabled state while processing
- [ ] Editor glossary import shows loading state
- [ ] Editor word list import shows loading state
- [ ] Import buttons are disabled during in-progress imports

### FR-004: Design Token Consistency

**Description:** Fix hardcoded colors and broken utility classes to use design system tokens.
**Acceptance Criteria:**

- [ ] `VersionRow.tsx` hardcoded `rgba()` replaced with token-based value
- [ ] `WordListPanel.tsx` raw Tailwind palette colors replaced with semantic tokens
- [ ] `Switch.tsx` `bg-white` replaced with theme-aware token
- [ ] Undefined `shadow-lig-*` classes either defined or replaced with `shadow-sm`/`shadow-md`
- [ ] Broken `animate-in` class in `Header.tsx` removed or replaced
- [ ] Page loading spinners use existing `<Spinner>` component

### FR-005: Meta Tags and SEO

**Description:** Add OpenGraph and Twitter card metadata for link previews.
**Acceptance Criteria:**

- [ ] `layout.tsx` metadata includes `openGraph` block (title, description, type, url)
- [ ] Twitter card metadata added
- [ ] `themeColor` set for mobile browsers

### FR-006: Favicon / App Icon

**Description:** Add a favicon and app icon for Skrebe.
**Acceptance Criteria:**

- [ ] SVG or PNG icon placed at `src/app/icon.svg` (Next.js file convention)
- [ ] Favicon renders correctly in browser tab
- [ ] Apple touch icon included

### FR-007: Mobile Responsiveness

**Description:** Ensure non-editor pages are mobile-clean; document editor as desktop-first.
**Acceptance Criteria:**

- [ ] Home page renders cleanly on 375px viewport
- [ ] Settings page renders cleanly on 375px viewport
- [ ] Editor route shows a desktop-recommended notice on small screens (< 768px)

### FR-008: Vercel Deployment

**Description:** Deploy Skrebe to Vercel with proper monorepo configuration.
**Acceptance Criteria:**

- [ ] Vercel project configured with root directory `packages/skrebe-web`
- [ ] `GOOGLE_GENERATIVE_AI_API_KEY` set in Vercel env vars
- [ ] `images.unoptimized` removed from next.config (use Vercel image optimization)
- [ ] `pnpm build:web` succeeds without errors
- [ ] Deployed app passes smoke test: create → translate → edit → export

---

## Constraints

### Performance

- Toast notifications should not block UI interactions
- Import loading states must not add perceptible latency

### Compatibility

- All changes must work in both light and dark mode
- No breaking changes to existing document bundles or IndexedDB schema

### Dependencies

- `sonner` npm package (toast library)
- Vercel account + project setup (manual)
- Favicon design asset (to be created)

### Scope Exclusions

- Editor layout mobile responsiveness (desktop-first, deferred)
- Per-route `generateMetadata` for editor (client component limitation)
- E2E test updates for production URL (post-deploy)
