# Settings Page Implementation Plan

**Spec:** 08-settings-page
**Created:** 2026-02-03
**Architecture:** Settings Context Provider (Option B)

---

## Overview

Implement a global SettingsContext that manages all user preferences with full reactivity across the application. This approach mirrors the existing ThemeContext pattern and enables real-time updates when settings change, particularly important for quality check toggles in the editor.

---

## Technical Architecture

### Component Structure

```
src/
├── context/
│   └── SettingsContext.tsx     # NEW: Global settings state + localStorage sync
├── lib/
│   └── settings/
│       ├── types.ts            # NEW: TypeScript interfaces
│       └── defaults.ts         # NEW: Default values and storage keys
├── app/
│   ├── layout.tsx              # MODIFY: Add SettingsProvider to tree
│   └── settings/
│       └── page.tsx            # NEW: Settings page component
├── components/
│   ├── Sidebar.tsx             # MODIFY: Add settings gear icon
│   ├── Settings/
│   │   ├── SettingsPage.tsx    # NEW: Main settings layout
│   │   ├── AppearanceSection.tsx  # NEW: Theme controls
│   │   ├── EditorSection.tsx   # NEW: Dialect, autosave
│   │   └── QualitySection.tsx  # NEW: ALUPEC, glossary toggles
│   └── ui/
│       └── Switch.tsx          # NEW: Toggle switch component
└── hooks/
    ├── useAnnotations.ts       # MODIFY: Accept settings from context
    └── useAutosave.ts          # MODIFY: Read interval from context
```

### Data Flow

```
┌─────────────────────────────────────────────────────────────┐
│                      SettingsProvider                        │
│  ┌─────────────┐    ┌─────────────┐    ┌─────────────────┐ │
│  │ localStorage│◄───│ Settings    │───►│ React Context   │ │
│  │ (persist)   │    │ State       │    │ (distribute)    │ │
│  └─────────────┘    └─────────────┘    └─────────────────┘ │
└─────────────────────────────────────────────────────────────┘
                              │
          ┌───────────────────┼───────────────────┐
          ▼                   ▼                   ▼
    ┌──────────┐       ┌──────────┐        ┌──────────┐
    │ Settings │       │ Editor   │        │ useAnno- │
    │ Page     │       │ Page     │        │ tations  │
    └──────────┘       └──────────┘        └──────────┘
```

1. **SettingsProvider** wraps the app at root layout level
2. **useSettings()** hook exposes state and setters to any component
3. **localStorage** syncs on every state change (debounced)
4. **useAnnotations** reads `alupecEnabled` and `glossaryEnabled` from context
5. **useAutosave** reads `autosaveInterval` from context
6. **Settings page** uses `useSettings()` to display/update values

### Key Files

| File                                       | Purpose                                                    |
| ------------------------------------------ | ---------------------------------------------------------- |
| `src/context/SettingsContext.tsx`          | Global settings state, localStorage sync, useSettings hook |
| `src/lib/settings/types.ts`                | AppSettings interface, storage keys enum                   |
| `src/lib/settings/defaults.ts`             | Default values for each setting                            |
| `src/app/settings/page.tsx`                | Next.js route for settings                                 |
| `src/components/Settings/SettingsPage.tsx` | Settings UI layout with sections                           |
| `src/components/ui/Switch.tsx`             | Reusable toggle switch component                           |
| `src/components/Sidebar.tsx`               | Add settings navigation link                               |
| `src/hooks/useAnnotations.ts`              | Consume settings for quality checks                        |

---

## Implementation Phases

### Phase 1: Foundation (~2 tasks)

- Create settings types and defaults module
- Create SettingsContext with localStorage persistence
- Add SettingsProvider to app layout

### Phase 2: UI Components (~3 tasks)

- Create Switch (toggle) component
- Create Settings page route
- Create SettingsPage component with sections (Appearance, Editor, Quality)

### Phase 3: Integration (~3 tasks)

- Add settings gear icon to Sidebar
- Update useAnnotations to use settings context
- Update useAutosave to use settings context

### Phase 4: Polish (~2 tasks)

- Add "Saved" indicator feedback
- Test all settings persist and apply correctly

---

## Dependencies & Risks

### Dependencies

- Existing ThemeContext pattern (reference implementation)
- Existing UI components (Button, Card)
- lucide-react for Settings icon

### Risks

| Risk                                  | Mitigation                                               |
| ------------------------------------- | -------------------------------------------------------- |
| SSR hydration mismatch                | Use `useLayoutEffect` and SSR checks like ThemeContext   |
| Settings not persisting               | Follow exact localStorage pattern from sidebar-config.ts |
| Editor not updating on setting change | Context re-render propagates to useAnnotations           |
| Breaking existing theme toggle        | Settings uses theme from context, ThemeToggle unchanged  |

---

## Decision Rationale

**Selected Approach:** Settings Context Provider (Option B)

**Alternatives Considered:**

1. **Minimal Settings Module** - Simple localStorage getters/setters without Context. Not chosen because quality check toggles need real-time reactivity to update editor annotations.
2. **Hybrid Approach** - Context for some settings, localStorage for others. Not chosen to maintain consistency and avoid mixed patterns.

**Key Factors:**

- User selected Option B for full reactivity
- Quality check toggles (ALUPEC, glossary) benefit from immediate updates
- Matches existing ThemeContext pattern exactly
- Future-proof for additional reactive settings
