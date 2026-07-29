# Skrebe Polish + Deploy — Component Reuse Matrix

**Spec:** 012-skrebe-polish-deploy
**Analysis Date:** 2026-02-21

---

## Summary

| Decision | Count | Components                                                                                                    |
| -------- | ----- | ------------------------------------------------------------------------------------------------------------- |
| REUSE    | 3     | Translate loading, Save loading, Env vars documentation                                                       |
| ENHANCE  | 7     | Empty states, Page loading spinners, Design tokens, Meta tags, Mobile (home/settings), next.config, E2E tests |
| CREATE   | 4     | Toast system, Import loading, Favicon, Vercel config                                                          |

---

## REUSE — Use Existing As-Is

### Translate Loading State

**Location:** `src/components/EditorView.tsx:27-99`
**Current Purpose:** Inline spinner + "Translating..." text with disabled button
**Why Reuse:** Fully implemented, well-designed

### Save Loading State

**Location:** `src/components/Header.tsx:164-188`, `src/components/ui/SaveIndicator.tsx`
**Current Purpose:** Tri-state indicator (saving/saved/error) with spinner
**Why Reuse:** Complete implementation with reusable component

### Env Vars Documentation

**Location:** `packages/skrebe-web/.env.example`
**Current Purpose:** Documents `GOOGLE_GENERATIVE_AI_API_KEY`
**Why Reuse:** Ready to guide Vercel env setup

---

## ENHANCE — Extend Existing

### Empty State (No Documents)

**Location:** `src/components/Home.tsx:164-182`
**Enhancement Needed:** Split zero-docs vs search-no-results; add Import CTA
**Why Enhance:** Good structure, just needs condition split

### Empty State (No Source Text)

**Location:** `src/components/SplitView.tsx:103-107`
**Enhancement Needed:** Upgrade to match Home empty state pattern (icon + headline + body); fix conditional rendering bug
**Why Enhance:** Placeholder exists but is minimal and partially broken

### Page Loading Spinners

**Location:** `src/app/page.tsx:60-72`, `src/app/editor/[id]/page.tsx:608-621`
**Enhancement Needed:** Replace inline SVG with existing `<Spinner>` component
**Why Enhance:** `Spinner.tsx` component already exists but isn't used here

### Design Token Consistency

**Location:** `VersionRow.tsx:108`, `WordListPanel.tsx:33-35`, `Header.tsx:175`, `Switch.tsx:36`
**Enhancement Needed:** Replace raw colors with tokens; fix undefined `shadow-lig-*`; remove broken `animate-in`
**Why Enhance:** Token system is solid, just a few inconsistencies

### Meta Tags

**Location:** `src/app/layout.tsx:6-9`
**Enhancement Needed:** Add OpenGraph block, Twitter card, themeColor
**Why Enhance:** Metadata API already in use, just needs more fields

### Mobile Responsiveness

**Location:** `src/components/Home.tsx`, settings routes
**Enhancement Needed:** Verify home + settings are clean on mobile; document editor as desktop-first
**Why Enhance:** Homepage already has responsive breakpoints

### next.config.ts

**Location:** `packages/skrebe-web/next.config.ts:4`
**Enhancement Needed:** Remove `images.unoptimized: true` for Vercel deployment
**Why Enhance:** Config exists, just needs one flag removed

---

## CREATE — Build New

### Toast/Notification System

**Why New:** Zero toast infrastructure exists — no library, no components, no patterns
**Similar Components Considered:** None found
**Proposed Design:** Install `sonner`, mount `<Toaster>` in layout, replace 4 `alert()` + 1 `confirm()` calls

### Import Loading States

**Why New:** Import handlers have no loading indicators at all
**Similar Components Considered:** `SaveIndicator.tsx` — different pattern (inline vs button state)
**Proposed Design:** Add `isImporting` state to import handlers, disable button + show spinner during import

### Favicon / App Icon

**Why New:** `public/` directory is empty, no icon files exist anywhere
**Proposed Design:** Create SVG icon for Skrebe, place as `src/app/icon.svg` (Next.js file-based favicon)

### Vercel Configuration

**Why New:** No `vercel.json` exists
**Proposed Design:** Configure via Vercel dashboard (root directory = `packages/skrebe-web`) or create minimal `vercel.json`

---

## Integration Points

| Existing Component                 | Integration Type | Notes                                  |
| ---------------------------------- | ---------------- | -------------------------------------- |
| `src/app/layout.tsx`               | Extends          | Mount toast provider + meta tags       |
| `src/components/ui/Spinner.tsx`    | Called by        | Replace inline loading SVGs            |
| `src/app/globals.css`              | Extends          | Define missing shadow tokens if needed |
| `packages/skrebe-web/package.json` | Extends          | Add `sonner` dependency                |
