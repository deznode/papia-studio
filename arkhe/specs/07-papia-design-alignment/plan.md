# Architecture Plan: Papia ASR Design Alignment

## Selected Approach

**Option A: Minimal Context Provider**

Create a lightweight `ThemeProvider` that wraps the app at the layout level, following the simplest possible pattern while enabling cross-page theme persistence.

## Architecture Overview

```
layout.tsx
└── <ThemeProvider>          ← NEW: Wraps entire app
    └── <body>
        └── {children}

ThemeProvider:
├── Reads from localStorage('skrebe-theme')
├── Falls back to prefers-color-scheme
├── Applies .dark class to <html>
└── Provides useTheme() hook
```

## Component Design

### 1. ThemeContext (`src/context/ThemeContext.tsx`)

```typescript
interface ThemeContextValue {
  theme: "light" | "dark";
  setTheme: (theme: "light" | "dark") => void;
  toggleTheme: () => void;
}
```

**Implementation:**

- `useState` for theme value
- `useEffect` to sync with localStorage and apply `.dark` class
- `useMemo` to stabilize context value
- Handle SSR by checking `typeof window !== 'undefined'`

### 2. ThemeToggle (`src/components/ThemeToggle.tsx`)

Extract from existing Sidebar implementation:

- Sun/Moon icons from Lucide
- Uses `useTheme()` hook
- Accessible button with ARIA label
- Matches existing button styling

### 3. Layout Changes (`src/app/layout.tsx`)

```tsx
import { ThemeProvider } from "@/context/ThemeContext";

export default function RootLayout({ children }) {
  return (
    <html lang="kea" suppressHydrationWarning>
      <body>
        <ThemeProvider>{children}</ThemeProvider>
      </body>
    </html>
  );
}
```

**Note:** `suppressHydrationWarning` needed because theme class may differ between server and client.

## File Changes

### New Files (CREATE)

| File                             | Purpose                      |
| -------------------------------- | ---------------------------- |
| `src/context/ThemeContext.tsx`   | Theme provider and hook      |
| `src/components/ThemeToggle.tsx` | Reusable theme toggle button |

### Modified Files (ENHANCE)

| File                           | Changes                                                |
| ------------------------------ | ------------------------------------------------------ |
| `src/app/layout.tsx`           | Wrap with ThemeProvider, add suppressHydrationWarning  |
| `src/app/page.tsx`             | Use ThemeProvider (via context)                        |
| `src/app/papia/page.tsx`       | Add ThemeToggle, restyle header                        |
| `src/app/editor/[id]/page.tsx` | Remove local isDark state, use useTheme()              |
| `src/components/Home.tsx`      | Add ThemeToggle button, add Papia ASR button           |
| `src/components/Sidebar.tsx`   | Use useTheme() instead of prop, add Papia ASR nav link |

## Data Flow

```
ThemeProvider (layout.tsx)
├── Reads: localStorage.getItem('skrebe-theme')
├── Fallback: window.matchMedia('(prefers-color-scheme: dark)')
├── Applies: document.documentElement.classList.add/remove('dark')
└── Provides: { theme, setTheme, toggleTheme }

    ↓ (via Context)

Page Components
├── Home.tsx → <ThemeToggle />
├── Sidebar.tsx → <ThemeToggle />
├── papia/page.tsx → <ThemeToggle />
└── editor/[id]/page.tsx → uses theme for conditional logic if needed
```

## Implementation Phases

### Phase 1: Theme Infrastructure

1. Create `ThemeContext.tsx` with provider and hook
2. Create `ThemeToggle.tsx` component
3. Update `layout.tsx` to wrap with ThemeProvider

### Phase 2: Editor Migration

1. Remove `isDark` local state from `editor/[id]/page.tsx`
2. Update Sidebar to use `useTheme()` instead of prop
3. Verify editor dark mode still works

### Phase 3: Homepage Updates

1. Add ThemeToggle to Home.tsx header
2. Add "Papia ASR" button to Home.tsx
3. Verify dark mode renders correctly

### Phase 4: Papia Page Alignment

1. Restyle Papia header to match editor
2. Add ThemeToggle to Papia header
3. Add Papia ASR link to Sidebar navigation

## Testing Checklist

- [ ] Theme persists across page reload
- [ ] Theme persists across navigation (/, /editor/\*, /papia)
- [ ] No flash of wrong theme on initial load
- [ ] System preference used when no localStorage value
- [ ] Editor continues to function with dark mode
- [ ] All pages render correctly in both themes
- [ ] ARIA labels present on all toggle buttons

## Risks & Mitigations

| Risk                      | Mitigation                                          |
| ------------------------- | --------------------------------------------------- |
| Flash of unstyled content | Use `suppressHydrationWarning` on html tag          |
| SSR mismatch              | Check `typeof window` before accessing localStorage |
| Breaking existing editor  | Phase 2 includes thorough verification              |

## Dependencies

- No new npm packages required
- Existing Lucide icons (Sun, Moon, Mic)
- Existing design tokens in globals.css
