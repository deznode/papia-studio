# Mobile Responsive Component Reuse Matrix

**Spec:** 020-mobile-responsive
**Analysis Date:** 2026-03-04

---

## Summary

| Decision | Count | Components                                                                                                                          |
| -------- | ----- | ----------------------------------------------------------------------------------------------------------------------------------- |
| REUSE    | 3     | Home page grid, Home header stack, ConfirmDialog                                                                                    |
| ENHANCE  | 8     | globals.css, MobileNotice, Home action buttons, Header toolbar, EditorView, Right panels (5), PanelIconStrip, CodeMirror extensions |
| CREATE   | 4     | Viewport meta, Sidebar drawer, SplitView tabs, Drawer/Sheet primitive, useBreakpoint hook                                           |

---

## REUSE - Use Existing As-Is

### Home Page Grid

**Location:** `components/Home.tsx:54`
**Current Purpose:** Document card grid layout
**Why Reuse:** Already uses `grid-cols-1 md:grid-cols-2 lg:grid-cols-3` — collapses to single column on mobile

### Home Page Header Stack

**Location:** `components/Home.tsx:158`
**Current Purpose:** Title + action buttons vertical/horizontal layout
**Why Reuse:** Already uses `flex-col md:flex-row` — stacks on mobile

### ConfirmDialog

**Location:** `components/ui/ConfirmDialog.tsx:62`
**Current Purpose:** Confirmation modal overlay
**Why Reuse:** Already has `max-w-[90vw]` — won't overflow on mobile. Pattern is a good reference for new overlay components.

---

## ENHANCE - Extend Existing

### Global CSS

**Location:** `app/globals.css`
**Current Purpose:** Tailwind 4 setup, design tokens
**Enhancement Needed:** Add touch utilities (`touch-action: manipulation`, `-webkit-tap-highlight-color: transparent`), `overscroll-behavior: contain` for CodeMirror
**Why Enhance:** Existing CSS structure is sound; just needs mobile base styles

### MobileNotice

**Location:** `components/ui/MobileNotice.tsx`
**Current Purpose:** "Use desktop" warning banner
**Enhancement Needed:** Remove after responsive work ships (S9)
**Why Enhance:** Keep dismiss logic during incremental rollout

### Home Action Button Row

**Location:** `components/Home.tsx:167-215`
**Current Purpose:** 6+ action buttons in a horizontal row
**Enhancement Needed:** Wrap or collapse into overflow menu below 640px
**Why Enhance:** Row itself exists; just needs responsive wrapping

### Editor Header Toolbar

**Location:** `components/Header.tsx`
**Current Purpose:** Document title + dialect toggle + 6 action buttons in one row
**Enhancement Needed:** Mobile layout: hamburger (left), truncated title (center), save + overflow menu (right)
**Why Enhance:** Component structure is sound; needs conditional rendering per breakpoint

### Right Panels (IssuesPanel, GlossaryPanel, WordListPanel, VersionHistoryPanel, ReviewLogPanel)

**Location:** `*Panel.tsx` (all share `w-80 / w-0` pattern)
**Current Purpose:** Inline side panels that push editor content
**Enhancement Needed:** Render as full-screen overlay/bottom sheet on mobile instead of side-push
**Why Enhance:** Existing `isExpanded`/`onToggleExpanded` prop contract can be preserved; only rendering changes

### PanelIconStrip

**Location:** `components/PanelIconStrip.tsx:119`
**Current Purpose:** 48px vertical icon rail on right edge
**Enhancement Needed:** Hide on mobile; panel access moves to header overflow menu
**Why Enhance:** Icons and handlers are reusable; just layout changes

### CodeMirror Extensions

**Location:** `lib/editor/extensions.ts`
**Current Purpose:** CodeMirror 6 configuration
**Enhancement Needed:** Add `spellcheck`, `autocorrect`, `autocapitalize` content attributes; optionally gate `lineNumbers()` behind a mobile prop
**Why Enhance:** Extension array is well-structured; just needs additional entries

### EditorView

**Location:** `components/EditorView.tsx`
**Current Purpose:** Wrapper around SplitView with AI Translate button
**Enhancement Needed:** Adjust translate button placement for tab bar on mobile
**Why Enhance:** Thin wrapper; minimal changes once SplitView supports tabs

---

## CREATE - Build New

### Viewport Meta Tag

**Why New:** No viewport meta exists. Next.js 15 default is insufficient for mobile.
**Similar Components Considered:** None — this is a metadata export, not a component.
**Proposed Design:** Add `viewport` export in `app/layout.tsx` with `interactive-widget=resizes-content`

### Sidebar Drawer Mode

**Why New:** Current sidebar is inline (`w-64`/`w-12`). Cannot become a drawer overlay without new rendering logic.
**Similar Components Considered:** No drawer/sheet primitive exists (only `@radix-ui/react-slot` installed)
**Proposed Design:** On `<768px`, render sidebar as a fixed overlay with backdrop. Trigger via hamburger button in header.

### Tabbed Editor Panes

**Why New:** Side-by-side split is physically impossible at 375px. Need tabbed layout pattern.
**Similar Components Considered:** `SplitView.tsx` — will be enhanced to conditionally render tabs vs split based on breakpoint
**Proposed Design:** Tab bar ("Source" / "Kriolu") below header. Each pane fills 100% width. Scroll/cursor positions preserved per tab.

### Drawer/Sheet Primitive + useBreakpoint Hook

**Why New:** No drawer/sheet UI primitive exists. No breakpoint detection hook exists.
**Similar Components Considered:** `ConfirmDialog` overlay pattern — useful starting point but is centered modal, not edge-sliding.
**Proposed Design:** Lightweight `<Drawer>` component (slide from left/bottom with backdrop). `useBreakpoint(px)` hook using `matchMedia`.

---

## Integration Points

| Existing Component     | Integration Type | Notes                                                                                  |
| ---------------------- | ---------------- | -------------------------------------------------------------------------------------- |
| `editor/[id]/page.tsx` | Orchestrator     | Manages sidebar state, panel state, keyboard shortcuts — central to all mobile changes |
| `SplitView.tsx`        | Extends          | Must conditionally render tabs vs split based on breakpoint                            |
| `Sidebar.tsx`          | Extends          | Must conditionally render drawer vs inline based on breakpoint                         |
| `Header.tsx`           | Extends          | Must conditionally render compact vs full toolbar based on breakpoint                  |
| `PanelIconStrip.tsx`   | Extends          | Hidden on mobile; panel triggers move to Header overflow                               |
| `globals.css`          | Base             | Touch utilities affect all interactive elements                                        |
