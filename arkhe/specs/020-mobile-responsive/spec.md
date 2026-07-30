# Mobile Responsive Specification

**ID:** 020-mobile-responsive
**Created:** 2026-03-04
**Status:** Complete
**Source:** `arkhe/roadmap/requirements/mobile-responsive-stories.md`

---

## Overview

Make the Skrebe web app fully usable on mobile devices (375px+), enabling Cape Verdean community contributors to browse, create, and translate documents from their phones.

---

## Requirements

### FR-001: Mobile Viewport Foundation

**Description:** Configure proper mobile viewport settings and CSS units for correct layout behavior with virtual keyboards and dynamic browser chrome.
**Acceptance Criteria:**

- [x] Viewport meta includes `interactive-widget=resizes-content`
- [x] Full-height layouts use `dvh` instead of `vh`
- [x] CodeMirror font-size is at least 16px (prevents iOS Safari auto-zoom)
- [x] CodeMirror editors have `overscroll-behavior: contain` (prevents pull-to-refresh interference)

### FR-002: Responsive Home Page

**Description:** Home/dashboard page adapts to narrow viewports so users can browse, create, and open documents on mobile.
**Acceptance Criteria:**

- [x] Below 640px: header action buttons wrap or collapse gracefully — no clipping or horizontal overflow
- [x] Below 640px: document grid shows 1 column with reduced horizontal padding
- [x] All interactive elements have 44x44px minimum tap targets
- [x] Search bar is full-width on narrow viewports

### FR-003: Sidebar as Drawer on Mobile

**Description:** App sidebar becomes a slide-over drawer on narrow screens to avoid consuming editing space.
**Acceptance Criteria:**

- [x] Below 768px: sidebar is hidden by default
- [x] Below 768px: hamburger icon in header opens sidebar as overlay drawer with semi-transparent backdrop
- [x] Drawer closes on backdrop tap, document selection, or close button
- [x] At/above 768px: sidebar behaves as today (collapsible inline, `w-64` / `w-12`)

### FR-004: Responsive Editor Header/Toolbar

**Description:** Editor toolbar adapts to narrow screens with essential actions visible and secondary actions in an overflow menu.
**Acceptance Criteria:**

- [x] Below 768px: header shows hamburger (left), truncated title (center), save indicator + overflow menu (right)
- [x] Overflow menu (kebab icon) contains: Check my Kriolu, Glossary, History, Export Markdown, dialect toggle
- [x] All functionality remains accessible at every viewport (rearranged, never removed)

### FR-005: Tabbed Editor Panes on Mobile

**Description:** Source and target editor panes switch from side-by-side to tabbed layout on mobile, giving each pane full screen width.
**Acceptance Criteria:**

- [x] Below 768px: tab bar with "Source" and "Target (Kriolu)" replaces side-by-side split
- [x] Active tab pane fills 100% width and height
- [x] Scroll position and cursor position preserved when switching tabs
- [x] Drag-to-resize divider hidden in tab mode
- [x] At/above 768px: side-by-side split view with drag divider works as today
- [x] [NICE TO HAVE] Swipe left/right to switch tabs on touch devices

### FR-006: Mobile-Friendly Right Panels

**Description:** Issues, glossary, and other side panels display as overlays on narrow screens instead of inline push.
**Acceptance Criteria:**

- [x] Below 768px: Glossary/Word List panels render as bottom sheet (peek 25% → half 50% → full 90%) with drag handle
- [x] Below 768px: Issues, Version History, Review Log panels render as full-screen modal overlay with close button
- [x] Panel overlay closes on backdrop tap or close button
- [x] Below 768px: PanelIconStrip (right-edge icon rail) is hidden; panel access via header overflow menu
- [x] At/above 768px: panels behave as today (320px inline slide-in)

### FR-007: Touch-Friendly Interactions

**Description:** Interactive elements respond well to touch for tablet and mobile users.
**Acceptance Criteria:**

- [x] Touch events (touchstart/touchmove/touchend) work for SplitView divider on tablets (768px+)
- [x] All interactive targets meet 44x44px minimum size
- [x] Dialogs/modals are scrollable if content exceeds viewport height

### FR-008: Papia ASR Mobile Polish

**Description:** Papia ASR page feels native on mobile with proper viewport handling and touch targets.
**Acceptance Criteria:**

- [x] Recording interface uses `dvh` to fill viewport naturally
- [x] Transcription text is 16px minimum and action buttons are 44x44px
- [x] Back button area is at least 44x44px

### FR-009: Remove MobileNotice Banner

**Description:** Remove the "use a wider screen" warning after responsive layouts are implemented.
**Acceptance Criteria:**

- [x] `MobileNotice` component is not rendered on editor page
- [x] `MobileNotice.tsx` file and its imports are deleted

### FR-010: Swipe Gestures for Navigation (Could Have)

**Description:** Swipe gestures for opening/closing sidebar and panels on touch devices.
**Acceptance Criteria:**

- [ ] Swipe right from left edge (~20px) opens sidebar drawer
- [ ] Swipe left closes sidebar drawer
- [ ] Swipe down past peek threshold closes bottom sheet panels

---

## Constraints

### Performance

- No additional JS bundle for mobile — use CSS media queries and a single lightweight `useBreakpoint` hook
- Tab switching must feel instant (no re-mount of CodeMirror editors)

### Compatibility

- Breakpoints: `sm: 640px`, `md: 768px` (Tailwind defaults)
- Must work on iOS Safari 16+ and Chrome Android 110+
- Desktop behavior must remain unchanged at 768px+

### Dependencies

- No new external UI library required — build Drawer/Sheet from existing modal overlay pattern
- CodeMirror 6 has built-in mobile support; just needs configuration

---

## Priority

| Priority    | Requirements           | Effort  |
| ----------- | ---------------------- | ------- |
| Must Have   | FR-001 through FR-006  | XS to L |
| Should Have | FR-007, FR-008, FR-009 | S each  |
| Could Have  | FR-010                 | M       |
