# Settings Page Tasks

**Spec:** 08-settings-page
**Created:** 2026-02-03
**Total Tasks:** 10
**Estimated Effort:** ~12-18 hours

---

## Dependency Graph

```mermaid
graph LR
    subgraph Wave1[Wave 1 - Foundation]
        T01[T-01: Settings Types]
        T02[T-02: Switch Component]
    end

    subgraph Wave2[Wave 2 - Core]
        T03[T-03: Settings Context]
        T04[T-04: Settings Page Route]
    end

    subgraph Wave3[Wave 3 - UI Sections]
        T05[T-05: Appearance Section]
        T06[T-06: Editor Section]
        T07[T-07: Quality Section]
    end

    subgraph Wave4[Wave 4 - Integration]
        T08[T-08: Sidebar Link]
        T09[T-09: useAnnotations Integration]
        T10[T-10: useAutosave Integration]
    end

    T01 --> T03
    T02 --> T05
    T02 --> T07
    T03 --> T04
    T03 --> T05
    T03 --> T06
    T03 --> T07
    T04 --> T05
    T04 --> T06
    T04 --> T07
    T03 --> T09
    T03 --> T10
    T05 --> T08
    T06 --> T08
    T07 --> T08
```

---

## Summary

| ID   | Title                       | Type     | Priority | Effort | Wave | Dependencies     |
| ---- | --------------------------- | -------- | -------- | ------ | ---- | ---------------- |
| T-01 | Settings Types & Defaults   | task     | P1       | S      | 1    | none             |
| T-02 | Switch UI Component         | feature  | P1       | S      | 1    | none             |
| T-03 | Settings Context Provider   | feature  | P0       | M      | 2    | T-01             |
| T-04 | Settings Page Route         | feature  | P1       | S      | 2    | T-03             |
| T-05 | Appearance Settings Section | feature  | P1       | M      | 3    | T-02, T-03, T-04 |
| T-06 | Editor Settings Section     | feature  | P1       | M      | 3    | T-03, T-04       |
| T-07 | Quality Checks Section      | feature  | P1       | M      | 3    | T-02, T-03, T-04 |
| T-08 | Sidebar Settings Link       | feature  | P2       | S      | 4    | T-05, T-06, T-07 |
| T-09 | useAnnotations Integration  | refactor | P1       | M      | 4    | T-03             |
| T-10 | useAutosave Integration     | refactor | P1       | S      | 4    | T-03             |

---

## Wave 1: Foundation (No Dependencies)

### T-01: Settings Types & Defaults

**Type**: task
**Priority**: P1 (high)
**Effort**: S (1-2h)
**Dependencies**: none
**Wave**: 1
**Files**: `src/lib/settings/types.ts`, `src/lib/settings/defaults.ts`

#### Description

Create TypeScript interfaces and default values for all settings. Define localStorage key constants.

#### Acceptance Criteria

- [x] `AppSettings` interface with all 5 settings defined
- [x] `STORAGE_KEYS` enum/const with `skrebe-*` prefixed keys
- [x] `DEFAULT_SETTINGS` object with sensible defaults
- [x] Export utility type for individual setting values

#### Technical Notes

```typescript
interface AppSettings {
  theme: "light" | "dark";
  defaultDialect: "sotavento" | "barlavento";
  autosaveInterval: number; // 500, 1000, 2000, 5000, or 0 (disabled)
  alupecEnabled: boolean;
  glossaryEnabled: boolean;
}
```

Follow pattern from `@papia/text-core` types.

---

### T-02: Switch UI Component

**Type**: feature
**Priority**: P1 (high)
**Effort**: S (1-2h)
**Dependencies**: none
**Wave**: 1
**Files**: `src/components/ui/Switch.tsx`

#### Description

Create a reusable toggle switch component following the design system.

#### Acceptance Criteria

- [x] Accepts `checked`, `onChange`, `disabled` props
- [x] Accessible: proper `role="switch"`, `aria-checked`
- [x] Keyboard navigable (Space/Enter to toggle)
- [x] Styled with design system tokens (primary color when on)
- [x] Smooth transition animation (150ms)

#### Technical Notes

Reference `BackendToggle.tsx` for styling patterns. Use `oklch()` color tokens. Include focus ring for accessibility.

---

## Wave 2: Core Infrastructure

### T-03: Settings Context Provider

**Type**: feature
**Priority**: P0 (critical)
**Effort**: M (2-4h)
**Dependencies**: T-01
**Wave**: 2
**Files**: `src/context/SettingsContext.tsx`, `src/app/layout.tsx`

#### Description

Create SettingsContext following ThemeContext pattern. Provide reactive state and setters for all settings.

#### Acceptance Criteria

- [x] `SettingsProvider` component wraps children
- [x] `useSettings()` hook returns current settings + setters
- [x] Loads from localStorage on mount (SSR-safe)
- [x] Persists to localStorage on state change
- [x] Added to root layout.tsx (inside ThemeProvider)
- [x] No hydration mismatch errors

#### Technical Notes

```typescript
const SettingsContext = createContext<SettingsContextValue | undefined>(
  undefined
);

export function useSettings() {
  const context = useContext(SettingsContext);
  if (!context)
    throw new Error("useSettings must be used within SettingsProvider");
  return context;
}
```

Use `useLayoutEffect` for flicker-free initialization like ThemeContext.

---

### T-04: Settings Page Route

**Type**: feature
**Priority**: P1 (high)
**Effort**: S (1-2h)
**Dependencies**: T-03
**Wave**: 2
**Files**: `src/app/settings/page.tsx`, `src/components/Settings/SettingsPage.tsx`

#### Description

Create the `/settings` route and main SettingsPage component with section layout.

#### Acceptance Criteria

- [x] Route accessible at `/settings`
- [x] Page title "Settings" in browser tab
- [x] Back button to return to previous page
- [x] Card-based section layout (Appearance, Editor, Quality Checks)
- [x] "Saved" indicator in header (subtle, appears on change)
- [x] Matches design system (Obsidian Light aesthetic)

#### Technical Notes

Use layout similar to Home.tsx. Sections use Card component. Each section will be a separate component for maintainability.

---

## Wave 3: Settings UI Sections

### T-05: Appearance Settings Section

**Type**: feature
**Priority**: P1 (high)
**Effort**: M (2-4h)
**Dependencies**: T-02, T-03, T-04
**Wave**: 3
**Files**: `src/components/Settings/AppearanceSection.tsx`

#### Description

Create the Appearance settings section with theme toggle.

#### Acceptance Criteria

- [x] Section header "Appearance"
- [x] Theme setting with label "Color Theme"
- [x] Description text explaining the setting
- [x] Uses Switch component for light/dark toggle
- [x] Integrates with existing useTheme() hook
- [x] Preview updates immediately

#### Technical Notes

Can reuse some styling from existing ThemeToggle component. Section uses Card wrapper.

---

### T-06: Editor Settings Section

**Type**: feature
**Priority**: P1 (high)
**Effort**: M (2-4h)
**Dependencies**: T-03, T-04
**Wave**: 3
**Files**: `src/components/Settings/EditorSection.tsx`

#### Description

Create the Editor settings section with dialect preference and autosave interval.

#### Acceptance Criteria

- [x] Section header "Editor"
- [x] Default Dialect: segmented control (Sotavento/Barlavento)
- [x] Autosave Interval: select dropdown with options
- [x] Each setting has label and description
- [x] Changes reflect in useSettings() context
- [x] Visual feedback on change

#### Technical Notes

Dialect control can reuse pattern from Header.tsx. Autosave options: ["Fast (500ms)", "Normal (1s)", "Relaxed (2s)", "Slow (5s)", "Disabled"].

---

### T-07: Quality Checks Settings Section

**Type**: feature
**Priority**: P1 (high)
**Effort**: M (2-4h)
**Dependencies**: T-02, T-03, T-04
**Wave**: 3
**Files**: `src/components/Settings/QualitySection.tsx`

#### Description

Create the Quality Checks settings section with ALUPEC and glossary toggles.

#### Acceptance Criteria

- [x] Section header "Quality Checks"
- [x] ALUPEC Linting toggle with label and description
- [x] Glossary Enforcement toggle with label and description
- [x] Uses Switch component
- [x] Changes reflect in useSettings() context
- [x] Describes what each check does

#### Technical Notes

Descriptions should explain: "Highlights orthography violations in your Kriolu text" and "Enforces consistent terminology from your glossary".

---

## Wave 4: Integration & Polish

### T-08: Sidebar Settings Link

**Type**: feature
**Priority**: P2 (medium)
**Effort**: S (1-2h)
**Dependencies**: T-05, T-06, T-07
**Wave**: 4
**Files**: `src/components/Sidebar.tsx`

#### Description

Add settings gear icon to sidebar footer for navigation to settings page.

#### Acceptance Criteria

- [x] Gear icon (Settings from lucide-react) in sidebar footer
- [x] Positioned next to theme toggle
- [x] Navigates to `/settings` on click
- [x] Tooltip on hover showing "Settings"
- [x] Works in both expanded and collapsed sidebar states

#### Technical Notes

Add to the footer section near line 175 in Sidebar.tsx. Use same button styling as ThemeToggle.

---

### T-09: useAnnotations Integration

**Type**: refactor
**Priority**: P1 (high)
**Effort**: M (2-4h)
**Dependencies**: T-03
**Wave**: 4
**Files**: `src/hooks/useAnnotations.ts`, `src/app/editor/[id]/page.tsx`

#### Description

Update useAnnotations hook to respect ALUPEC and glossary settings from context.

#### Acceptance Criteria

- [x] Hook reads `alupecEnabled` from settings context
- [x] Hook reads `glossaryEnabled` from settings context
- [x] When ALUPEC disabled, skips linter registration (lines 83-84)
- [x] When glossary disabled, skips glossary check (lines 79-81)
- [x] Settings changes trigger re-evaluation of annotations
- [x] No breaking changes to existing API

#### Technical Notes

May need to add settings to dependency array. Consider whether to clear existing annotations when toggled off.

---

### T-10: useAutosave Integration

**Type**: refactor
**Priority**: P1 (high)
**Effort**: S (1-2h)
**Dependencies**: T-03
**Wave**: 4
**Files**: `src/hooks/useAutosave.ts`, `src/app/editor/[id]/page.tsx`

#### Description

Update useAutosave hook to use autosave interval from settings context.

#### Acceptance Criteria

- [x] Hook reads `autosaveInterval` from settings context
- [x] Interval of 0 disables autosave
- [x] Changing interval applies to next save cycle
- [x] No breaking changes to existing API
- [x] Default behavior (500ms) preserved when no setting

#### Technical Notes

The hook already accepts `delay` prop. Either read from context internally or have editor page pass it down. Latter is simpler.

---

## Effort Summary

| Wave      | Tasks            | Total Effort |
| --------- | ---------------- | ------------ |
| Wave 1    | T-01, T-02       | 2-4h         |
| Wave 2    | T-03, T-04       | 3-6h         |
| Wave 3    | T-05, T-06, T-07 | 6-12h        |
| Wave 4    | T-08, T-09, T-10 | 4-7h         |
| **Total** | **10 tasks**     | **~12-18h**  |
