# Settings Page Specification

**ID:** 08-settings-page
**Created:** 2026-02-03
**Status:** Complete

---

## Overview

Implement a dedicated `/settings` page for Skrebe that allows users to configure theme preference, default dialect, autosave interval, and quality check toggles (ALUPEC linting, glossary enforcement).

---

## Requirements

### FR-001: Settings Page Route

**Description:** Create a dedicated `/settings` page accessible from the sidebar footer
**Acceptance Criteria:**

- [x] New route at `/settings` renders settings page component
- [x] Gear icon button added to sidebar footer (next to theme toggle)
- [x] Clicking gear icon navigates to `/settings`
- [x] Back navigation returns to previous page
- [x] Page title shows "Settings" in browser tab

### FR-002: Theme Preference Control

**Description:** Allow users to toggle between light and dark mode from settings page
**Acceptance Criteria:**

- [x] Theme toggle displayed in "Appearance" section
- [x] Uses existing `useTheme()` hook integration
- [x] Changes apply immediately (no save button needed)
- [x] Persists to localStorage (`skrebe-theme`)

### FR-003: Default Dialect Preference

**Description:** Allow users to set a global default dialect for new documents
**Acceptance Criteria:**

- [x] Segmented control with Sotavento/Barlavento options
- [x] Selected value persists to localStorage (`skrebe-default-dialect`)
- [x] New documents created use this default
- [x] Per-document override in editor remains functional
- [x] Default: Sotavento (matches current behavior)

### FR-004: Autosave Interval Configuration

**Description:** Allow users to configure autosave timing
**Acceptance Criteria:**

- [x] Dropdown/select with options: 500ms, 1s, 2s, 5s, Disabled
- [x] Value persists to localStorage (`skrebe-autosave-interval`)
- [x] Editor's `useAutosave` hook reads this value
- [x] Changes apply to next editor session (or refresh)
- [x] Default: 500ms (matches current behavior)

### FR-005: ALUPEC Linting Toggle

**Description:** Allow users to enable/disable ALUPEC orthography checking
**Acceptance Criteria:**

- [x] Toggle switch in "Quality Checks" section
- [x] Value persists to localStorage (`skrebe-alupec-enabled`)
- [x] When disabled, `useAnnotations` skips ALUPEC rule registration
- [x] Issues panel hides ALUPEC-related issues when disabled
- [x] Default: Enabled (matches current behavior)

### FR-006: Glossary Enforcement Toggle

**Description:** Allow users to enable/disable glossary term enforcement
**Acceptance Criteria:**

- [x] Toggle switch in "Quality Checks" section
- [x] Value persists to localStorage (`skrebe-glossary-enabled`)
- [x] When disabled, `useAnnotations` skips glossary check registration
- [x] Issues panel hides glossary-related issues when disabled
- [x] Default: Enabled (matches current behavior)

### FR-007: Auto-Save Behavior

**Description:** Settings changes save automatically without explicit save button
**Acceptance Criteria:**

- [x] All settings persist immediately on change
- [x] Subtle "Saved" indicator appears briefly after changes
- [x] No explicit "Save" button required
- [x] Settings load correctly on page refresh

---

## Constraints

### Performance

- Settings must load within 50ms (localStorage is synchronous)
- No perceptible delay when toggling settings

### Security

- No sensitive data in settings (all preferences only)
- localStorage accessible to same origin only

### Compatibility

- Existing documents retain per-document dialect override
- Default autosave behavior (500ms) preserved for existing users

### Dependencies

- No external dependencies
- Uses existing design system tokens
- Builds on existing ThemeContext pattern
