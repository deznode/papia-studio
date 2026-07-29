# Papia ASR Design Alignment

## Overview

Align Papia ASR page aesthetics with Skrebe app design system, implement global dark mode support, and add entry points for discoverability.

## Functional Requirements

### FR-001: Global Theme Context

**Description:** Create a centralized theme management system that persists user preference and applies consistently across all pages.

**Acceptance Criteria:**

- [ ] `ThemeProvider` component created in `src/context/ThemeContext.tsx`
- [ ] Initial theme reads from `localStorage` key `skrebe-theme`
- [ ] Falls back to `prefers-color-scheme` media query if no stored preference
- [ ] Applies `.dark` class to `document.documentElement` when dark mode active
- [ ] `useTheme()` hook returns `{ theme, setTheme, toggleTheme }`
- [ ] Theme persists across page navigation and browser refresh

### FR-002: Papia ASR Entry Point - Homepage

**Description:** Add a visible entry point to Papia ASR on the Skrebe homepage header.

**Acceptance Criteria:**

- [ ] "Papia ASR" button added to homepage header next to Import/New Document
- [ ] Button uses microphone icon (Lucide `Mic` icon)
- [ ] Clicking navigates to `/papia`
- [ ] Button styled consistently with existing Import button (secondary style)

### FR-003: Papia ASR Entry Point - Sidebar

**Description:** Add Papia ASR navigation entry in the editor sidebar.

**Acceptance Criteria:**

- [ ] "Papia ASR" link added to Editor section in Sidebar
- [ ] Positioned below "Dashboard" and "Recent Tasks"
- [ ] Uses microphone icon matching design system
- [ ] Navigates to `/papia` on click
- [ ] Works in both expanded and collapsed sidebar states

### FR-004: Papia Header Alignment

**Description:** Restyle Papia ASR page header to match Skrebe editor header design.

**Acceptance Criteria:**

- [ ] Header height matches editor (`h-14`)
- [ ] Branding follows editor pattern (icon + title)
- [ ] Backend toggle (Local/Cloud) positioned on right side
- [ ] Theme toggle button added to header
- [ ] Back link styled consistently with other navigation elements

### FR-005: Homepage Dark Mode Support

**Description:** Add theme toggle to homepage and ensure dark mode works.

**Acceptance Criteria:**

- [ ] Theme toggle button added to homepage header (near Import/New Document)
- [ ] All homepage elements use design system tokens correctly
- [ ] Dark mode renders correctly for all homepage components
- [ ] Theme preference persists when navigating to/from homepage

## Constraints

1. **Backward Compatibility:** Editor's existing theme toggle must continue to work
2. **No Flash:** Theme must be applied before hydration to prevent flash of wrong theme
3. **Design System:** All styling must use existing `globals.css` tokens
4. **Accessibility:** Theme toggle buttons must have proper ARIA labels

## Dependencies

- Existing design tokens in `globals.css`
- Lucide React icons
- Next.js App Router

## Out of Scope

- System preference auto-sync (only initial read)
- Per-page theme overrides
- Animation/transition effects for theme changes
