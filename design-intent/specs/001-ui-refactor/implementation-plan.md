# Implementation Plan: UI Refactoring

**Spec Reference:** [feature-spec.md](./feature-spec.md)
**Author:** Claude (AI Assistant)
**Date:** 2026-01-09
**Estimated Effort:** Medium

---

## Overview

Apply the Skrebe design system to all Phase 0 components. Work bottom-up from atomic components (buttons) to composite components (cards) to full screens (home, editor).

---

## File Changes

### Modified Files

| File Path | Changes |
|-----------|---------|
| `packages/skrebe-web/src/components/NewBundleButton.tsx` | Apply primary button pattern |
| `packages/skrebe-web/src/components/ExportButton.tsx` | Apply secondary button pattern |
| `packages/skrebe-web/src/components/ImportButton.tsx` | Apply secondary button pattern |
| `packages/skrebe-web/src/components/SaveIndicator.tsx` | Add icons, polish states |
| `packages/skrebe-web/src/components/BundleList.tsx` | Rich cards + empty state |
| `packages/skrebe-web/src/components/SplitView.tsx` | Small caps labels + empty state |
| `packages/skrebe-web/src/app/page.tsx` | Home page layout with branding |
| `packages/skrebe-web/src/app/editor/[id]/page.tsx` | Editor header toolbar |

### No New Files

All changes are refactoring existing components.

---

## Implementation Steps

### Phase 1: Atomic Components (Buttons)

**Goal:** Establish consistent button patterns using design system tokens.

1. [ ] **Step 1.1** - Refactor NewBundleButton to primary pattern
   - File: `packages/skrebe-web/src/components/NewBundleButton.tsx`
   - Details: Replace `bg-blue-600` with `bg-primary text-primary-foreground hover:bg-primary-hover`

2. [ ] **Step 1.2** - Refactor ExportButton to secondary pattern
   - File: `packages/skrebe-web/src/components/ExportButton.tsx`
   - Details: Replace `bg-green-600` with `bg-secondary text-secondary-foreground border border-border`

3. [ ] **Step 1.3** - Refactor ImportButton to secondary pattern
   - File: `packages/skrebe-web/src/components/ImportButton.tsx`
   - Details: Match ExportButton styling

4. [ ] **Step 1.4** - Polish SaveIndicator states
   - File: `packages/skrebe-web/src/components/SaveIndicator.tsx`
   - Details: Add checkmark/spinner icons, use semantic colors (success, muted, destructive)

**Checkpoint:** All buttons visually match wireframes `07-component-button-primary` and `08-component-button-secondary`

### Phase 2: Composite Components (Cards, Split View)

**Goal:** Apply design system to compound components.

1. [ ] **Step 2.1** - Refactor BundleList cards
   - File: `packages/skrebe-web/src/components/BundleList.tsx`
   - Details:
     - Card: `bg-card border border-border rounded-lg shadow-sm hover:bg-background-secondary`
     - Title: `text-foreground font-semibold`
     - Timestamp: `text-foreground-muted text-sm`
     - Add preview text (first line of target)

2. [ ] **Step 2.2** - Add empty state to BundleList
   - File: `packages/skrebe-web/src/components/BundleList.tsx`
   - Details: Match wireframe `10-component-empty-no-docs` with heading, subtext, CTA button

3. [ ] **Step 2.3** - Refactor SplitView labels
   - File: `packages/skrebe-web/src/components/SplitView.tsx`
   - Details:
     - Labels: `text-xs uppercase tracking-wider text-foreground-muted`
     - Language badge: `text-foreground-faint`
     - Source pane: `bg-background-secondary`
     - Target pane: `bg-background`

4. [ ] **Step 2.4** - Add empty state to SplitView source pane
   - File: `packages/skrebe-web/src/components/SplitView.tsx`
   - Details: Match wireframe `11-component-empty-no-source` with placeholder text

**Checkpoint:** Cards and split view match wireframes `03-component-document-card` and `06-component-split-view`

### Phase 3: Full Screens (Home, Editor)

**Goal:** Compose screens using refactored components.

1. [ ] **Step 3.1** - Refactor Home page layout
   - File: `packages/skrebe-web/src/app/page.tsx`
   - Details:
     - Header: "Skrebe" with subtitle "Kriolu Translation Editor"
     - Use `bg-background` for main, proper spacing
     - Section heading for "Your Bundles"

2. [ ] **Step 3.2** - Refactor Editor header
   - File: `packages/skrebe-web/src/app/editor/[id]/page.tsx`
   - Details:
     - Header bar: `h-14 border-b border-border bg-background`
     - Back button: gray icon, hover state
     - Title: editable appearance
     - Right side: SaveIndicator + ExportButton

**Checkpoint:** Screens match wireframes `02-screen-home` and `04-screen-editor`

---

## Code Snippets

### Primary Button Pattern

```tsx
// packages/skrebe-web/src/components/NewBundleButton.tsx
<button
  onClick={handleClick}
  className="bg-primary text-primary-foreground hover:bg-primary-hover
             px-4 py-2 rounded-md font-medium transition-colors"
>
  New Bundle
</button>
```

### Secondary Button Pattern

```tsx
// packages/skrebe-web/src/components/ExportButton.tsx
<button
  onClick={handleExport}
  className="bg-secondary text-secondary-foreground border border-border
             hover:bg-background-tertiary px-4 py-2 rounded-md font-medium transition-colors"
>
  Export
</button>
```

### Document Card Pattern

```tsx
// packages/skrebe-web/src/components/BundleList.tsx
<div
  onClick={() => router.push(`/editor/${bundle.id}`)}
  className="bg-card border border-border rounded-lg p-4 cursor-pointer
             hover:bg-background-secondary hover:shadow-sm transition-all"
>
  <h3 className="font-semibold text-foreground">{bundle.title}</h3>
  <p className="text-sm text-foreground-muted mt-1">
    {new Date(bundle.updatedAt).toLocaleDateString()}
  </p>
  {bundle.preview && (
    <p className="text-sm text-foreground-faint mt-2 truncate">
      {bundle.preview}
    </p>
  )}
</div>
```

### Empty State Pattern

```tsx
// Empty state for no documents
<div className="flex flex-col items-center justify-center py-16 text-center">
  <div className="text-foreground-faint mb-4">
    {/* Document icon placeholder */}
    <svg className="w-12 h-12" fill="none" stroke="currentColor" viewBox="0 0 24 24">
      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5}
            d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
    </svg>
  </div>
  <h3 className="text-lg font-medium text-foreground-muted">No documents yet</h3>
  <p className="text-sm text-foreground-faint mt-1">
    Create your first Kriolu translation
  </p>
  <button className="mt-4 bg-primary text-primary-foreground px-4 py-2 rounded-md font-medium">
    New Document
  </button>
</div>
```

### Split View Labels Pattern

```tsx
// packages/skrebe-web/src/components/SplitView.tsx
<div className="px-4 py-2 border-b border-border bg-background-secondary">
  <span className="text-xs uppercase tracking-wider text-foreground-muted">
    Source
  </span>
  <span className="text-xs uppercase tracking-wider text-foreground-faint ml-2">
    {bundle.meta.sourceLanguage || 'EN'}
  </span>
</div>
```

---

## Testing Plan

### Manual Verification

1. [ ] Start dev server: `pnpm dev:web`
2. [ ] Open http://localhost:3001
3. [ ] **Home page:**
   - [ ] Header shows "Skrebe" branding
   - [ ] New Bundle button is blue (primary)
   - [ ] Import button is outlined (secondary)
   - [ ] Cards show title, date, hover effect
   - [ ] Empty state shows when no bundles
4. [ ] **Editor page:**
   - [ ] Header has back arrow, title, save indicator, export
   - [ ] Split view has uppercase labels
   - [ ] Source pane has secondary background
   - [ ] Target pane has primary background
   - [ ] Empty source shows placeholder
5. [ ] **Interactions:**
   - [ ] Button hover states work
   - [ ] Focus rings visible on Tab navigation
   - [ ] Cards clickable, navigate to editor

### Visual Comparison (Playwright)

```bash
# Capture screenshots of refactored UI
pnpm dev:web &
npx playwright screenshot http://localhost:3001 home-after.png
npx playwright screenshot http://localhost:3001/editor/[id] editor-after.png
```

Compare against wireframes in `design-intent/google-stitch/skrebe/wireframes/`.

---

## Constitution Compliance

- [x] **Article I (Simplicity):** No unnecessary complexity; refactoring existing code
- [x] **Article II (Framework):** Follows React 19/TypeScript/Next.js 15 patterns
- [x] **Article III (Design System):** Uses OKLCH tokens, Tailwind v4 theme
- [ ] **Article IV (Code Quality):** TypeScript strict, linting passes
- [x] **Article V (Monorepo):** No build order changes needed
- [x] **Article VIII (Skrebe Priorities):** Follows priority framework

---

## Post-Implementation

### Documentation Updates

- [ ] Update ui-context-prime.md with "refactored" screenshots
- [ ] Add session diary entry documenting refactoring decisions

### Design Intent Patterns

- [ ] Consider saving button patterns to `design-intent/patterns/`
- [ ] Consider saving card patterns to `design-intent/patterns/`
