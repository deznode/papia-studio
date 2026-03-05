# Desktop Editor Header Redesign

**Spec ID:** 021-header-redesign
**Status:** Complete
**Created:** 2026-03-05
**Source:** UX research audit (session 2026-03-05)

---

## Summary

Redesign the desktop editor header to follow UX best practices: eliminate redundant panel toggle buttons (already in PanelIconStrip), replace the Save button with auto-save status text, shorten button labels, and add responsive breakpoints so the header works cleanly from 768px to 1440px+.

---

## Requirements

### FR-001: Remove Redundant Panel Toggle Buttons

**Description:** Remove Glossary and History buttons from the desktop header. These panels are already accessible via the PanelIconStrip (right sidebar) with badges, tooltips, and keyboard shortcuts.
**Acceptance Criteria:**

- [x] Desktop header no longer renders Glossary button
- [x] Desktop header no longer renders History button
- [x] PanelIconStrip continues to work unchanged
- [x] Keyboard shortcuts (Cmd+Shift+G, Cmd+Shift+H) continue to work
- [x] Mobile overflow menu still contains Glossary and History options

### FR-002: Replace Save Button with Status Indicator

**Description:** Replace the "Save Changes" button with a persistent auto-save status text. The app auto-saves; a visible Save button creates false anxiety.
**Acceptance Criteria:**

- [x] Desktop header shows status text instead of Save button: "Saved" / "Saving..." / "Error — Retry"
- [x] "Saved" state shows with subtle styling (muted text, small dot)
- [x] "Saving..." state shows spinner
- [x] "Error" state is clickable and triggers a retry save
- [x] Cmd+S keyboard shortcut continues to work for manual save
- [x] Mobile overflow menu still contains Save Changes option

### FR-003: Shorten Check Button Label

**Description:** Shorten "Check my Kriolu" to "Check" to save horizontal space while keeping the icon and badge.
**Acceptance Criteria:**

- [x] Desktop header Check button shows "Check" label (not "Check my Kriolu")
- [x] Check icon and issue count badge still visible
- [x] Button still triggers the same `onRunChecks` callback
- [x] Mobile overflow menu still shows full "Check my Kriolu" label

### FR-004: Shorten Export Button Label

**Description:** Shorten "Export Markdown" to "Export" at narrower widths.
**Acceptance Criteria:**

- [x] Export button shows "Export" (shortened from "Export Markdown")
- [x] Button retains its primary (blue) styling as the main CTA
- [x] Export icon still visible

### FR-005: Variant Switcher (No Abbreviation)

**Description:** ~~Collapse the Sotavento/Barlavento segmented control to a more compact form at narrower desktop widths.~~ Decision: always show full "Sotavento"/"Barlavento" labels — abbreviated forms ("Sota"/"Barla") are meaningless to users.
**Acceptance Criteria:**

- [x] Variant switcher always renders full labels at all desktop widths
- [x] Variant selection functionality unchanged

### FR-006: No Header Clipping at 768px–1440px

**Description:** The header must not clip, overflow, or wrap buttons at any desktop width from 768px to 1440px+.
**Acceptance Criteria:**

- [x] At 1440px: all header items visible, well-spaced
- [x] At 1280px: all header items visible without wrapping
- [x] At 1024px: all header items visible without clipping
- [x] At 768px: header transitions cleanly (either desktop-compact or mobile layout)
- [x] No horizontal scrollbar on the header at any width

---

## Constraints

- **No new dependencies** — use existing Tailwind classes and CSS
- **Mobile layout unchanged** — OverflowMenu keeps Glossary/History/Save since PanelIconStrip is hidden on mobile
- **Keyboard shortcuts unchanged** — all existing shortcuts must continue to work
- **Desktop behavior at 768px boundary** — the `useIsMobile(768)` breakpoint determines mobile vs desktop; the desktop header must work at exactly 768px
