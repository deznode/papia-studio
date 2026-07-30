# Desktop Editor Header Redesign — Implementation Plan

**Spec:** 021-header-redesign
**Status:** In Progress
**Created:** 2026-03-05

---

## Approach

Minimal enhancement: refactor the desktop branch of Header.tsx in-place. No new files or components.

## Changes

### 1. Remove Glossary/History buttons from desktop header

- Delete the Glossary button JSX block (lines ~328-339)
- Delete the History button JSX block (lines ~341-352)
- Keep them in OverflowMenu for mobile

### 2. Enhance SaveIndicator with text

- Modify SaveIndicator to show: "Saved" / "Saving..." / "Error — Retry"
- "Error" state is clickable (calls onSave)
- Replace the inline save status section AND the "Save Changes" button with just SaveIndicator

### 3. Shorten button labels

- "Check my Kriolu" → "Check" (desktop header only)
- "Export Markdown" → "Export" (desktop header only)

### 4. Responsive variant switcher

- Use a CSS media query or `useIsMobile(1200)` for compact mode
- Wide: segmented control (current)
- Narrow (<1200px): abbreviated labels "Sota" / "Barla"

### 5. Ensure no clipping

- Test at 1440px, 1280px, 1024px, 768px

## Files Modified

- `packages/skrebe-web/src/components/Header.tsx` — Primary changes
