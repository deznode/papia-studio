# Sidebar Collapse & Navigation Cleanup Specification

**ID:** 06-sidebar-collapse
**Created:** 2026-02-03
**Status:** Complete

---

## Overview

Add collapsible sidebar functionality to the Skrebe editor and remove the redundant back button from the header.

---

## Requirements

### FR-001: Remove Back Button from Header

**Description:** Remove the redundant back button from the editor header since users can navigate to dashboard via logo click or Dashboard link in sidebar.
**Acceptance Criteria:**

- [ ] Back button (arrow icon) is removed from Header component
- [ ] Vertical divider after back button is removed
- [ ] `onBack` prop is removed from HeaderProps interface
- [ ] Editor page no longer passes `onBack` prop to Header
- [ ] No console errors or TypeScript errors after removal

### FR-002: Collapsible Sidebar - Toggle Mechanism

**Description:** Add ability to collapse/expand the sidebar between full width (256px) and icon strip (48px).
**Acceptance Criteria:**

- [ ] Sidebar collapses to 48px width when collapsed
- [ ] Sidebar expands to 256px width when expanded
- [ ] Toggle button is positioned at bottom of sidebar (near theme toggle)
- [ ] Toggle button uses panel/chevron icon style
- [ ] Smooth 200ms transition animation when collapsing/expanding

### FR-003: Collapsible Sidebar - Collapsed State UI

**Description:** When collapsed, sidebar shows icon-only navigation.
**Acceptance Criteria:**

- [ ] Logo badge ("SK") visible - clickable, navigates to dashboard
- [ ] New document (+) icon visible and functional
- [ ] Dashboard icon visible and functional
- [ ] Active document indicator (dot) visible
- [ ] User avatar visible
- [ ] Theme toggle visible and functional
- [ ] Expand toggle button visible
- [ ] Search bar hidden when collapsed
- [ ] Drafts list hidden when collapsed
- [ ] All icons have tooltips on hover

### FR-004: Collapsible Sidebar - State Persistence

**Description:** Sidebar collapsed state persists across page reloads.
**Acceptance Criteria:**

- [ ] Collapsed state is stored in localStorage with key `skrebe-sidebar-collapsed`
- [ ] On page load, sidebar state is restored from localStorage
- [ ] Default state is expanded (false) when no localStorage value exists
- [ ] SSR-safe (handles server-side rendering without errors)

### FR-005: Collapsible Sidebar - Keyboard Shortcut

**Description:** Users can toggle sidebar with keyboard shortcut.
**Acceptance Criteria:**

- [ ] `Cmd+\` (Mac) or `Ctrl+\` (Windows/Linux) toggles sidebar
- [ ] Shortcut works when focus is anywhere in the editor
- [ ] Toggle button tooltip shows keyboard shortcut hint

---

## Constraints

### Performance

- Transition animation must be smooth (200ms, matching existing right panels)

### Security

- No sensitive data stored in localStorage (only boolean state)

### Compatibility

- No breaking changes to existing functionality
- SSR-safe localStorage access (wrapped in client-side checks)

### Dependencies

- None (pure frontend change)
