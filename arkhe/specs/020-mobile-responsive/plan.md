# Mobile Responsive Implementation Plan

**Spec:** 020-mobile-responsive
**Created:** 2026-03-04
**Architecture:** Pragmatic Hybrid (CSS-first + useIsMobile hook + 2 new primitives)

---

## Overview

Enhance the existing Skrebe web app for mobile (375px+) using a pragmatic hybrid approach: CSS-first for simple layout changes (Home page, padding, grid), a `useIsMobile()` hook for structural DOM changes, and two new UI primitives (`Drawer`, `BottomSheet`) for overlay patterns. Existing components are enhanced with conditional rendering blocks — no separate mobile variants.

This approach was selected because the editor page already uses a flat, props-driven architecture where all state is owned by the page and distributed to children. Mobile support changes _how_ children render, not _what_ they render, so the existing prop contracts remain unchanged.

---

## Design Assets

**Source:** Stitch generated
**Prompts:** `design-intent/google-stitch/skrebe-mobile/prompt-v1.md`
**Exports:** Stitch project `16544072035727279000` (7 screens)
**Status:** Ready

---

## Technical Architecture

### Component Structure

```
Editor Page (state owner — unchanged)
│
├── [mobile] Drawer ← NEW primitive
│   └── Sidebar (existing, rendered inside Drawer on mobile)
│
├── Header (enhanced with mobile layout)
│   ├── [mobile] Hamburger button → triggers Drawer
│   ├── [mobile] Truncated title
│   └── [mobile] Overflow menu (kebab) → Check, Glossary, History, Export, Dialect
│
├── SplitView (enhanced with tab mode)
│   ├── [mobile] Tab bar ("Source" | "Kriolu")
│   ├── [mobile] Single pane at 100% width (both mounted, one hidden)
│   └── [desktop] Side-by-side with drag divider (unchanged)
│
├── Panels (enhanced with overlay rendering)
│   ├── [mobile] BottomSheet ← NEW primitive (Glossary, WordList)
│   ├── [mobile] Full-screen overlay (Issues, History, ReviewLog)
│   └── [desktop] Inline w-80 slide-in (unchanged)
│
└── PanelIconStrip
    ├── [mobile] Hidden (panel access via Header overflow menu)
    └── [desktop] Right-edge vertical rail (unchanged)
```

### New Primitives

**`useIsMobile(breakpoint = 768)`**

- Wraps `window.matchMedia(`(max-width: ${breakpoint - 1}px)`)
- Returns `boolean` (SSR-safe, defaults to `false`)
- Uses `change` event listener for live updates
- Location: `hooks/useIsMobile.ts`

**`Drawer`**

- Fixed overlay, slides from left (`translate-x`)
- Props: `open`, `onClose`, `children`, `width?` (default 280px)
- Built from existing overlay pattern (backdrop + z-50)
- Animation: CSS `transition-transform duration-200`
- Location: `components/ui/Drawer.tsx`

**`BottomSheet`**

- Fixed overlay, slides from bottom (`translate-y`)
- Props: `open`, `onClose`, `children`, `title?`
- Snap positions: peek (25%), half (50%), full (90%)
- Drag handle at top
- Location: `components/ui/BottomSheet.tsx`

### Data Flow

No changes to data flow. The editor page still owns all state (sidebar collapse, active panel, document, annotations) and passes it via props. Mobile only changes the rendering of these components:

```
Page state (unchanged) → Props → Component renders differently based on useIsMobile()
```

Key insight: `isCollapsed` (sidebar) maps to `!drawerOpen` on mobile. `isExpanded` (panels) maps to sheet/overlay visibility on mobile. The same boolean state drives different visual representations.

### Key Files

| File                                 | Change Type | Purpose                                                     |
| ------------------------------------ | ----------- | ----------------------------------------------------------- |
| `hooks/useIsMobile.ts`               | CREATE      | Breakpoint detection hook                                   |
| `components/ui/Drawer.tsx`           | CREATE      | Slide-over drawer primitive                                 |
| `components/ui/BottomSheet.tsx`      | CREATE      | Bottom sheet primitive                                      |
| `app/layout.tsx`                     | ENHANCE     | Add viewport meta with `interactive-widget=resizes-content` |
| `app/globals.css`                    | ENHANCE     | Add `dvh`, touch utilities, `overscroll-behavior`           |
| `components/Home.tsx`                | ENHANCE     | Responsive action buttons, padding                          |
| `components/Sidebar.tsx`             | ENHANCE     | Render inside Drawer on mobile                              |
| `components/Header.tsx`              | ENHANCE     | Mobile compact layout + overflow menu                       |
| `components/SplitView.tsx`           | ENHANCE     | Tab mode on mobile                                          |
| `components/EditorView.tsx`          | ENHANCE     | AI Translate button placement                               |
| `components/IssuesPanel.tsx`         | ENHANCE     | Full-screen overlay on mobile                               |
| `components/GlossaryPanel.tsx`       | ENHANCE     | BottomSheet on mobile                                       |
| `components/WordListPanel.tsx`       | ENHANCE     | BottomSheet on mobile                                       |
| `components/VersionHistoryPanel.tsx` | ENHANCE     | Full-screen overlay on mobile                               |
| `components/ReviewLogPanel.tsx`      | ENHANCE     | Full-screen overlay on mobile                               |
| `components/PanelIconStrip.tsx`      | ENHANCE     | Hidden on mobile                                            |
| `app/editor/[id]/page.tsx`           | ENHANCE     | Thread isMobile, wire drawer/overlay state                  |
| `lib/editor/extensions.ts`           | ENHANCE     | Mobile CodeMirror attributes                                |
| `components/ui/MobileNotice.tsx`     | DELETE      | Remove after responsive work                                |

---

## Implementation Phases

### Wave 1: Foundation (FR-001)

- Create `useIsMobile()` hook
- Add viewport meta to `app/layout.tsx`
- Add `dvh`, touch utilities, `overscroll-behavior: contain` to `globals.css`
- Add mobile CodeMirror attributes (`spellcheck`, font-size guard)

### Wave 2: Home Page (FR-002)

- Responsive action button row (wrap or collapse below 640px)
- Reduced padding on mobile
- Ensure 44px touch targets

### Wave 3: Editor Chrome (FR-003, FR-004)

- Build `Drawer` primitive
- Enhance Sidebar to render inside Drawer on mobile
- Enhance Header with mobile compact layout + overflow menu (kebab)
- Wire hamburger button → drawer open/close
- Thread `isMobile` through editor page

### Wave 4: Tabbed Editor (FR-005)

- Enhance SplitView with tab mode on mobile
- Tab bar ("Source" / "Kriolu") below header
- Both CodeMirror instances stay mounted (hidden via CSS)
- Preserve scroll/cursor position per tab
- Hide drag divider on mobile

### Wave 5: Panel Overlays (FR-006)

- Build `BottomSheet` primitive
- Enhance GlossaryPanel and WordListPanel to use BottomSheet on mobile
- Enhance IssuesPanel, VersionHistoryPanel, ReviewLogPanel to use full-screen overlay on mobile
- Hide PanelIconStrip on mobile (access via Header overflow menu)

### Wave 6: Polish (FR-007, FR-008, FR-009)

- Add touch events to SplitView divider (tablets)
- Audit all interactive elements for 44px touch targets
- Papia ASR mobile polish (dvh, font-size, touch targets)
- Remove MobileNotice component and imports

---

## Dependencies & Risks

### Dependencies

- No external library additions needed
- CodeMirror 6 has built-in mobile support (just needs configuration)
- All existing prop contracts remain unchanged

### Risks

| Risk                                       | Mitigation                                                                               |
| ------------------------------------------ | ---------------------------------------------------------------------------------------- |
| CodeMirror virtual keyboard issues on iOS  | Use `interactive-widget=resizes-content` viewport meta + `dvh` units + 16px min font     |
| Tab switching re-renders CodeMirror        | Keep both instances mounted, toggle visibility via CSS (`hidden` class)                  |
| Bottom sheet gesture conflicts with scroll | Use `touch-action: none` on drag handle, `overscroll-behavior: contain` on sheet content |
| Desktop regression                         | All mobile changes gated behind `isMobile` — desktop paths unchanged                     |

---

## Decision Rationale

**Selected Approach:** Pragmatic Hybrid

**Alternatives Considered:**

1. CSS-First — CSS alone cannot handle tabs-vs-split, drawer overlays, or bottom sheets. Too limited for structural DOM changes.
2. Separate Mobile Components — Clean separation but doubles code and maintenance. The existing flat architecture makes conditional rendering straightforward.

**Key Factors:**

- Editor page's flat props-driven architecture means mobile just changes rendering, not data flow
- Existing overlay pattern (ConfirmDialog) provides a solid foundation for Drawer/BottomSheet
- No new dependencies needed — everything built from existing patterns
- `useIsMobile()` is a single, simple hook that gates all structural changes
