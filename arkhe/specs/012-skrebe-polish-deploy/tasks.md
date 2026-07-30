# Skrebe Polish + Deploy — Tasks

**Spec:** 012-skrebe-polish-deploy
**Total Tasks:** 11
**Estimated Effort:** ~14-20 hours

---

## Wave 1: Foundation (No Dependencies)

### T-01: Install sonner and mount Toaster

**Type**: task
**Priority**: P1
**Effort**: S (1-2h)
**Status**: COMPLETED
**Dependencies**: none
**Wave**: 1
**Files**: `package.json`, `src/app/layout.tsx`

#### Description

Install `sonner` as a dependency. Mount `<Toaster>` component in `layout.tsx` inside the provider tree. Configure toast styling to match Skrebe design system tokens (background, foreground, border colors via `toastOptions`).

#### Acceptance Criteria

- [x] `sonner` added to package.json dependencies
- [x] `<Toaster>` mounted in layout.tsx (after ThemeProvider for theme awareness)
- [x] Toast styling uses Skrebe design tokens (not sonner defaults)
- [x] Toasts render correctly in both light and dark mode

#### Technical Notes

- Mount inside `<ThemeProvider>` so it inherits `.dark` class
- Use `toastOptions` prop to override default sonner styles with CSS custom properties
- Position: `bottom-right` (standard, non-intrusive for editor)

---

### T-02: Create ConfirmDialog component

**Type**: feature
**Priority**: P1
**Effort**: S (1-2h)
**Status**: COMPLETED
**Dependencies**: none
**Wave**: 1
**Files**: `src/components/ui/ConfirmDialog.tsx`

#### Description

Create a generic confirmation dialog following the existing `RestoreDialog.tsx` pattern: fixed overlay with backdrop blur, centered card, cancel/confirm buttons. Accept `title`, `message`, `confirmLabel`, `onConfirm`, `onCancel` props.

#### Acceptance Criteria

- [x] Component follows RestoreDialog pattern (overlay + card)
- [x] Supports customizable title, message, and confirm button label
- [x] Escape key dismisses dialog
- [x] Backdrop click dismisses dialog
- [x] Uses design system tokens (no hardcoded colors)
- [x] Destructive variant (red confirm button) via `variant` prop

#### Technical Notes

- Pattern: `RestoreDialog.tsx` lines 17-77
- Props: `{ title: string; message: string; confirmLabel?: string; variant?: 'default' | 'destructive'; onConfirm: () => void; onCancel: () => void }`
- Use `--destructive` / `--destructive-foreground` tokens for destructive variant

---

### T-03: Create Skrebe favicon

**Type**: task
**Priority**: P2
**Effort**: S (1h)
**Status**: COMPLETED
**Dependencies**: none
**Wave**: 1
**Files**: `src/app/icon.svg`

#### Description

Create a simple SVG favicon for Skrebe. Use the primary blue color (`oklch(0.546 0.245 264)`) with a writing/pen motif or the letter "S". Place at `src/app/icon.svg` to use Next.js file-based favicon convention.

#### Acceptance Criteria

- [x] SVG icon at `src/app/icon.svg`
- [x] Renders clearly at 16x16, 32x32, and 192x192
- [x] Uses project primary color
- [x] Visible in browser tab

#### Technical Notes

- Next.js App Router auto-detects `icon.svg` in `app/` directory
- Keep SVG simple — geometric shapes, no fine details that break at small sizes

---

## Wave 2: UX Polish (Depends on Wave 1)

### T-04: Replace alert() calls with toast notifications

**Type**: refactor
**Priority**: P1
**Effort**: M (2-3h)
**Status**: COMPLETED
**Dependencies**: [T-01]
**Wave**: 2
**Files**: `src/app/page.tsx`, `src/app/editor/[id]/page.tsx`

#### Description

Replace all 4 `alert()` calls with appropriate sonner toast calls:

1. `page.tsx:56` — import failure → `toast.error()`
2. `editor/[id]/page.tsx:735` — glossary import failure → `toast.error()`
3. `editor/[id]/page.tsx:771` — word list import success → `toast.success()`
4. `editor/[id]/page.tsx:773` — word list import failure → `toast.error()`

#### Acceptance Criteria

- [x] All 4 `alert()` calls replaced with `toast.success()` or `toast.error()`
- [x] Zero `alert(` calls remain in skrebe-web codebase
- [x] Error toasts show meaningful messages
- [x] Success toast shows imported count

#### Technical Notes

- Import `toast` from `sonner` in each file
- Keep messages concise — toasts auto-dismiss after ~4s

---

### T-05: Replace confirm() with ConfirmDialog

**Type**: refactor
**Priority**: P1
**Effort**: S (1h)
**Status**: COMPLETED
**Dependencies**: [T-02]
**Wave**: 2
**Files**: `src/components/Home.tsx`

#### Description

Replace the `confirm()` call in `Home.tsx:40` (document delete) with the new `ConfirmDialog` component. Use destructive variant since this is a delete action.

#### Acceptance Criteria

- [x] `confirm()` call replaced with ConfirmDialog
- [x] Dialog shows destructive styling (red confirm button)
- [x] Delete only proceeds on explicit confirm
- [x] Dialog dismissable via Escape or backdrop click

#### Technical Notes

- Add `const [deleteTarget, setDeleteTarget] = useState<string | null>(null)` state
- Render `<ConfirmDialog>` when `deleteTarget` is set
- Title: "Delete document?", Message: "This action cannot be undone."

---

### T-06: Improve empty states

**Type**: feature
**Priority**: P2
**Effort**: M (2-3h)
**Status**: COMPLETED
**Dependencies**: none
**Wave**: 2
**Files**: `src/components/Home.tsx`, `src/components/SplitView.tsx`

#### Description

1. **Home.tsx**: Split the empty state into two variants:
   - Zero documents: show "No documents yet" with Create + Import CTAs
   - Search no results: show "No results for '{query}'" with clear search action
2. **SplitView.tsx**: Fix the source pane placeholder to always render when text is empty (fix conditional bug). Upgrade to match empty state pattern (icon + headline + body).

#### Acceptance Criteria

- [x] Home differentiates zero-docs from search-no-results
- [x] Zero-docs state has both Create and Import buttons
- [x] Search-no-results shows the query and a "Clear search" action
- [x] Source pane placeholder renders correctly when source text is empty
- [x] Source placeholder has icon + headline + body text

#### Technical Notes

- Home.tsx currently checks `filteredBundles.length === 0` for both cases
- Split: `bundles.length === 0` (zero-docs) vs `filteredBundles.length === 0 && searchQuery` (no results)
- SplitView placeholder has condition `!bundle.source.text && !onSourceChange` — remove the `!onSourceChange` part

---

### T-07: Add import loading states

**Type**: feature
**Priority**: P2
**Effort**: S (1-2h)
**Status**: COMPLETED
**Dependencies**: none
**Wave**: 2
**Files**: `src/app/page.tsx`, `src/app/editor/[id]/page.tsx`

#### Description

Add loading indicators during import operations:

1. Home page `.papia.json` import
2. Editor glossary import
3. Editor word list import

Use `isImporting` state to disable import buttons and show the existing `<Spinner>` component.

#### Acceptance Criteria

- [x] Import button shows spinner while importing
- [x] Import buttons disabled during import
- [x] Uses existing `<Spinner>` component (not inline SVG)

#### Technical Notes

- Wrap each import handler in `setIsImporting(true)` / `setIsImporting(false)`
- Also replace inline loading SVGs in page-level loading states with `<Spinner>` component

---

### T-08: Fix design token inconsistencies

**Type**: refactor
**Priority**: P2
**Effort**: M (2-3h)
**Status**: COMPLETED
**Dependencies**: none
**Wave**: 2
**Files**: `src/components/VersionRow.tsx`, `src/components/WordListPanel.tsx`, `src/components/ui/Switch.tsx`, `src/components/Header.tsx`, `src/app/page.tsx`, `src/app/editor/[id]/page.tsx`

#### Description

Fix all identified design token inconsistencies:

1. `VersionRow.tsx:108` — replace hardcoded `rgba(36,99,235,0.4)` with primary token
2. `WordListPanel.tsx:33-35` — replace `text-amber-600`, `text-blue-600` with semantic tokens
3. `Switch.tsx:36` — replace `bg-white` with `bg-primary-foreground` or appropriate token
4. `Header.tsx:175` — remove broken `animate-in fade-in zoom-in` classes
5. `shadow-lig-sm`/`shadow-lig-md` — replace with `shadow-sm`/`shadow-md`
6. Page loading spinners — replace inline SVGs with `<Spinner>` component

#### Acceptance Criteria

- [x] No hardcoded `rgba()` colors in component files
- [x] No raw Tailwind palette colors (amber-600, blue-600) in components
- [x] No `bg-white` in theme-aware components
- [x] No broken animation classes
- [x] All shadows use defined tokens
- [x] All loading spinners use `<Spinner>` component
- [x] Light and dark mode both render correctly

#### Technical Notes

- For WordListPanel dialect colors, define semantic CSS vars or use existing design tokens creatively (e.g., `--warning` for badiu, `--primary` for sanpajudu)
- Test dark mode after each change

---

## Wave 3: SEO + Mobile (Depends on Wave 1)

### T-09: Add meta tags and SEO

**Type**: feature
**Priority**: P2
**Effort**: S (1h)
**Status**: COMPLETED
**Dependencies**: [T-03]
**Wave**: 3
**Files**: `src/app/layout.tsx`

#### Description

Enhance the existing `Metadata` export with OpenGraph, Twitter card, and theme color:

- og:title, og:description, og:type ("website"), og:url
- Twitter card (summary)
- themeColor for mobile browser chrome

#### Acceptance Criteria

- [x] OpenGraph metadata renders in `<head>` tags
- [x] Twitter card metadata present
- [x] themeColor set
- [x] Link previews show title + description when shared

#### Technical Notes

- Use Next.js `Metadata` API — add `openGraph`, `twitter`, `other` fields
- og:url can be set once domain is known; use placeholder for now

---

### T-10: Add mobile notice for editor

**Type**: feature
**Priority**: P3
**Effort**: S (1h)
**Status**: COMPLETED
**Dependencies**: none
**Wave**: 3
**Files**: `src/components/ui/MobileNotice.tsx`, `src/app/editor/[id]/page.tsx`

#### Description

Create a `MobileNotice` component that shows a dismissible banner on viewports < 768px in the editor route. Message: "Skrebe's editor is optimized for desktop. For the best experience, use a wider screen."

#### Acceptance Criteria

- [x] Banner shows on viewports < 768px in editor route only
- [x] Banner is dismissible (persists dismissal in sessionStorage)
- [x] Does not show on Home or Settings pages
- [x] Uses design system tokens

#### Technical Notes

- Use CSS `@media (max-width: 767px)` or Tailwind `md:hidden`
- Render at top of editor layout, before the main content
- `sessionStorage.setItem('mobile-notice-dismissed', 'true')` on dismiss

---

## Wave 4: Deploy (Depends on All)

### T-11: Prepare and deploy to Vercel

**Type**: task
**Priority**: P1
**Effort**: M (2-4h)
**Status**: COMPLETED
**Dependencies**: [T-01, T-02, T-03, T-04, T-05, T-06, T-07, T-08, T-09, T-10]
**Wave**: 4
**Files**: `next.config.ts`

#### Description

1. Remove `images.unoptimized: true` from `next.config.ts`
2. Run `pnpm build:web` to verify production build succeeds
3. ~~Configure Vercel project~~ → Superseded by Fly.io deployment (spec 013)
4. Deploy and smoke test: create → translate → edit → export

#### Acceptance Criteria

- [x] `images.unoptimized` removed from next.config.ts
- [x] `pnpm build:web` passes locally
- [x] ~~Vercel project configured and deployed~~ → Fly.io deployment completed (spec 013)
- [x] ~~Smoke test passes on production URL~~ → Deployment verified in spec 013 verification report

#### Technical Notes

- ~~Vercel auto-detects pnpm from `pnpm-lock.yaml`~~ → Deployment moved to Fly.io with Docker (see spec 013)
- Production build uses standalone Next.js output with Dockerfile
- See `packages/skrebe-web/fly.toml` and `scripts/deploy-skrebe.sh`

---

## Dependency Diagram

```mermaid
graph LR
    subgraph Wave1[Wave 1 - Foundation]
        T-01[T-01: Install sonner]
        T-02[T-02: ConfirmDialog]
        T-03[T-03: Favicon]
    end

    subgraph Wave2[Wave 2 - UX Polish]
        T-04[T-04: Replace alerts]
        T-05[T-05: Replace confirm]
        T-06[T-06: Empty states]
        T-07[T-07: Import loading]
        T-08[T-08: Design tokens]
    end

    subgraph Wave3[Wave 3 - SEO + Mobile]
        T-09[T-09: Meta tags]
        T-10[T-10: Mobile notice]
    end

    subgraph Wave4[Wave 4 - Deploy]
        T-11[T-11: Vercel deploy]
    end

    T-01 --> T-04
    T-02 --> T-05
    T-03 --> T-09
    T-04 --> T-11
    T-05 --> T-11
    T-06 --> T-11
    T-07 --> T-11
    T-08 --> T-11
    T-09 --> T-11
    T-10 --> T-11
```

**Legend:**

- Tasks in same subgraph can run in parallel
- Arrows show blocking dependencies
- Critical path: T-01 → T-04 → T-11

---

## Summary

| Wave      | Tasks                        | Effort                 | Dependencies |
| --------- | ---------------------------- | ---------------------- | ------------ |
| 1         | T-01, T-02, T-03             | S, S, S (~3-5h)        | none         |
| 2         | T-04, T-05, T-06, T-07, T-08 | M, S, M, S, M (~8-12h) | T-01, T-02   |
| 3         | T-09, T-10                   | S, S (~2h)             | T-03         |
| 4         | T-11                         | M (~2-4h)              | all          |
| **Total** | **11**                       | **~14-20h**            |              |
