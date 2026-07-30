# Header Redesign Tasks

**Spec:** 021-header-redesign
**Total Tasks:** 5

---

## Wave 1 (All changes — single file, no dependencies)

### T-01: Remove Glossary and History buttons from desktop header

**Type**: refactor
**Priority**: P1
**Effort**: S
**Status**: SELECTED
**Files**: `src/components/Header.tsx`

#### Description

Remove the Glossary and History button JSX blocks from the desktop header return. Keep them in OverflowMenu for mobile.

#### Acceptance Criteria

- [x] Desktop header no longer renders Glossary button
- [x] Desktop header no longer renders History button
- [x] Mobile OverflowMenu still has Glossary and History

---

### T-02: Replace Save button with enhanced SaveIndicator

**Type**: refactor
**Priority**: P1
**Effort**: S
**Status**: SELECTED
**Files**: `src/components/Header.tsx`

#### Description

Remove the "Save Changes" button and inline save status section. Replace with an enhanced SaveIndicator that shows text: "Saved" / "Saving..." / clickable "Error — Retry".

#### Acceptance Criteria

- [x] Desktop header shows SaveIndicator text instead of Save button
- [x] "Saved" shows green dot + "Saved" text
- [x] "Saving..." shows spinner + text
- [x] "Error" is styled as clickable, triggers onSave
- [x] Idle state shows nothing (clean)

---

### T-03: Shorten Check and Export button labels

**Type**: refactor
**Priority**: P1
**Effort**: S
**Status**: SELECTED
**Files**: `src/components/Header.tsx`

#### Description

Shorten "Check my Kriolu" to "Check" and "Export Markdown" to "Export" in the desktop header.

#### Acceptance Criteria

- [x] Desktop Check button shows "Check" label
- [x] Desktop Export button shows "Export" label
- [x] Mobile OverflowMenu still shows full labels

---

### T-04: Responsive variant switcher

**Type**: refactor
**Priority**: P2
**Effort**: S
**Status**: SELECTED
**Files**: `src/components/Header.tsx`

#### Description

~~Abbreviate variant switcher labels at narrower desktop widths.~~ Decided against abbreviation — "Sota"/"Barla" are meaningless. Variant labels always show full "Sotavento"/"Barlavento".

#### Acceptance Criteria

- [x] Variant labels always show full form (no abbreviation)
- [x] Functionality unchanged

---

### T-05: Visual verification at all breakpoints

**Type**: test
**Priority**: P1
**Effort**: S
**Status**: SELECTED
**Files**: N/A (Playwright verification)

#### Description

Take screenshots at 1440px, 1280px, 1024px, 768px, and 375px to verify no clipping or overflow.

#### Acceptance Criteria

- [x] No clipping at any tested width
- [x] Mobile layout unchanged
