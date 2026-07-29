# Tasks: Papia ASR Design Alignment

## Dependency Graph

```mermaid
graph TD
    subgraph Wave1[Wave 1 - Foundation]
        T-01[T-01: ThemeContext]
        T-02[T-02: ThemeToggle]
    end

    subgraph Wave2[Wave 2 - Integration]
        T-03[T-03: Layout Provider]
        T-04[T-04: Editor Migration]
    end

    subgraph Wave3[Wave 3 - UI Updates]
        T-05[T-05: Homepage Updates]
        T-06[T-06: Sidebar Navigation]
        T-07[T-07: Papia Header]
    end

    T-01 --> T-03
    T-02 --> T-03
    T-03 --> T-04
    T-03 --> T-05
    T-03 --> T-06
    T-03 --> T-07
    T-02 --> T-05
    T-02 --> T-06
    T-02 --> T-07
```

## Summary

| Wave      | Tasks            | Total Effort |
| --------- | ---------------- | ------------ |
| 1         | T-01, T-02       | ~3h          |
| 2         | T-03, T-04       | ~3h          |
| 3         | T-05, T-06, T-07 | ~4h          |
| **Total** | **7 tasks**      | **~10h**     |

---

## T-01: Create ThemeContext Provider

**Type**: feature
**Priority**: P1 (high)
**Effort**: M (2-4h)
**Dependencies**: none
**Wave**: 1
**Files**: `src/context/ThemeContext.tsx`

### Description

Create a React Context provider that manages theme state globally, persists to localStorage, and applies the `.dark` class to the document element.

### Acceptance Criteria

- [x] Creates `ThemeContext` with `createContext`
- [x] `ThemeProvider` component reads initial value from `localStorage('skrebe-theme')`
- [x] Falls back to `prefers-color-scheme` when no stored preference
- [x] Applies/removes `.dark` class on `document.documentElement`
- [x] Persists theme changes to localStorage
- [x] `useTheme()` hook exported with `{ theme, setTheme, toggleTheme }`
- [x] Handles SSR gracefully (checks `typeof window`)

### Technical Notes

```typescript
// Expected API
const { theme, setTheme, toggleTheme } = useTheme();
// theme: 'light' | 'dark'
```

Use `useLayoutEffect` for DOM class manipulation to avoid flash.

---

## T-02: Extract ThemeToggle Component

**Type**: refactor
**Priority**: P1 (high)
**Effort**: S (1-2h)
**Dependencies**: none
**Wave**: 1
**Files**: `src/components/ThemeToggle.tsx`

### Description

Create a reusable ThemeToggle component that can be placed in any header. Extract the existing toggle logic from Sidebar.tsx.

### Acceptance Criteria

- [x] Component renders Sun icon (light) or Moon icon (dark)
- [x] Clicking toggles theme via `useTheme()` hook
- [x] Has proper ARIA label: "Toggle theme"
- [x] Accepts optional `className` prop for styling flexibility
- [x] Matches existing button styling from Sidebar

### Technical Notes

Extract from `Sidebar.tsx:218-233`. Use Lucide `Sun` and `Moon` icons.

```tsx
// Usage
<ThemeToggle className="..." />
```

---

## T-03: Update Layout with ThemeProvider

**Type**: feature
**Priority**: P1 (high)
**Effort**: S (1-2h)
**Dependencies**: T-01, T-02
**Wave**: 2
**Files**: `src/app/layout.tsx`

### Description

Wrap the root layout with ThemeProvider to enable global theme management across all pages.

### Acceptance Criteria

- [x] Import and wrap children with `<ThemeProvider>`
- [x] Add `suppressHydrationWarning` to `<html>` tag
- [x] App still renders correctly on initial load
- [x] No hydration mismatch warnings in console

### Technical Notes

```tsx
<html lang="kea" suppressHydrationWarning>
  <body>
    <ThemeProvider>{children}</ThemeProvider>
  </body>
</html>
```

---

## T-04: Migrate Editor to Use ThemeContext

**Type**: refactor
**Priority**: P1 (high)
**Effort**: M (2-4h)
**Dependencies**: T-03
**Wave**: 2
**Files**: `src/app/editor/[id]/page.tsx`, `src/components/Sidebar.tsx`

### Description

Remove local `isDark` state from editor page and migrate Sidebar to use the global `useTheme()` hook.

### Acceptance Criteria

- [x] Remove `const [isDark, setIsDark] = useState(false)` from page.tsx
- [x] Remove `isDark` prop from Sidebar component interface
- [x] Sidebar uses `useTheme()` internally for theme toggle
- [x] Remove theme-related `useEffect` from page.tsx (lines 148-155)
- [x] Remove `handleToggleTheme` function from page.tsx
- [x] Editor dark mode continues to work correctly

### Technical Notes

1. In Sidebar.tsx: Remove `isDark` and `onToggleTheme` props
2. In Sidebar.tsx: Call `useTheme()` at top of component
3. In page.tsx: Remove all `isDark` related code
4. Test navigation between pages preserves theme

---

## T-05: Add Theme Toggle and Papia Button to Homepage

**Type**: feature
**Priority**: P2 (medium)
**Effort**: S (1-2h)
**Dependencies**: T-02, T-03
**Wave**: 3
**Files**: `src/components/Home.tsx`

### Description

Add a theme toggle button and "Papia ASR" navigation button to the homepage header.

### Acceptance Criteria

- [x] ThemeToggle button added to header (left of Import button)
- [x] "Papia ASR" button with Mic icon added (between ThemeToggle and Import)
- [x] Papia button uses secondary styling (matches Import button)
- [x] Clicking Papia button navigates to `/papia`
- [x] Homepage renders correctly in dark mode
- [x] All text uses design system tokens (no hardcoded colors)

### Technical Notes

```tsx
// Button order: ThemeToggle | Papia ASR | Import | New Document
import Link from "next/link";
import { Mic } from "lucide-react";

<Link href="/papia">
  <button className="...">
    <Mic className="w-4 h-4" />
    Papia ASR
  </button>
</Link>;
```

Fix hardcoded color at line 52: `#6b7280` → `text-foreground-muted`

---

## T-06: Add Papia ASR to Sidebar Navigation

**Type**: feature
**Priority**: P2 (medium)
**Effort**: M (2-4h)
**Dependencies**: T-02, T-03
**Wave**: 3
**Files**: `src/components/Sidebar.tsx`

### Description

Add Papia ASR navigation link to the Editor section of the sidebar, working in both expanded and collapsed states.

### Acceptance Criteria

- [x] "Papia ASR" link added below "Recent Tasks" in Editor section
- [x] Uses Mic icon matching other nav items
- [x] Clicking navigates to `/papia`
- [x] Active state when on `/papia` route (optional, if routing info available)
- [x] Collapsed state shows only icon with tooltip
- [x] Expanded state shows icon + "Papia ASR" label

### Technical Notes

Add after "Recent Tasks" button (around line 155). Follow existing pattern:

```tsx
<Link href="/papia" className="...">
  <Mic className="w-4 h-4 ..." />
  {!isCollapsed && "Papia ASR"}
</Link>
```

For collapsed state, add a separate button in the collapsed section (around line 95).

---

## T-07: Restyle Papia Header and Add Theme Toggle

**Type**: feature
**Priority**: P2 (medium)
**Effort**: S (1-2h)
**Dependencies**: T-02, T-03
**Wave**: 3
**Files**: `src/app/papia/page.tsx`

### Description

Restyle the Papia ASR page header to match the Skrebe editor header design and add a theme toggle button.

### Acceptance Criteria

- [x] Header height is `h-14` (matches editor)
- [x] Branding section: Papia icon + "Papia ASR" title
- [x] Back link uses consistent styling
- [x] ThemeToggle added to header (between branding and backend toggle)
- [x] Backend toggle remains on right side
- [x] Header structure matches editor pattern
- [x] Page renders correctly in dark mode

### Technical Notes

Current header structure is close but needs minor adjustments:

1. Add ThemeToggle component to header
2. Ensure consistent spacing with editor header
3. Test dark mode rendering for all Papia components (RecordButton, TranscriptPanel, etc.)
