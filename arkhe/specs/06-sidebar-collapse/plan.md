# Sidebar Collapse Implementation Plan

**Spec:** 06-sidebar-collapse
**Created:** 2026-02-03
**Architecture:** Utility Module (Option B)

---

## Overview

Implement collapsible sidebar using a utility module pattern that mirrors the existing `lib/asr/config.ts` approach. This provides clean separation of concerns while maintaining consistency with established codebase patterns.

---

## Technical Architecture

### Component Structure

```
┌─────────────────────────────────────────────────────────────────┐
│  page.tsx (state owner)                                         │
│  - sidebarCollapsed state (useState)                            │
│  - toggleSidebar callback                                       │
│  - keyboard shortcut handler (Cmd+\)                            │
├─────────────────────────────────────────────────────────────────┤
│                           │                                     │
│  ┌────────────────────┐   │   ┌─────────────────────────────┐  │
│  │ Sidebar.tsx        │   │   │ Header.tsx                  │  │
│  │ - isCollapsed prop │   │   │ - onBack prop REMOVED       │  │
│  │ - onToggle prop    │   │   │ - back button REMOVED       │  │
│  │ - conditional UI   │   │   └─────────────────────────────┘  │
│  └────────────────────┘   │                                     │
│                           │                                     │
├───────────────────────────┴─────────────────────────────────────┤
│  lib/sidebar-config.ts (utility module)                         │
│  - getSidebarCollapsed(): boolean                               │
│  - setSidebarCollapsed(collapsed: boolean): void                │
│  - STORAGE_KEY = 'skrebe-sidebar-collapsed'                     │
└─────────────────────────────────────────────────────────────────┘
```

### Data Flow

1. **Initialization**: `page.tsx` calls `getSidebarCollapsed()` from utility module
2. **User Action**: Click toggle button or press `Cmd+\`
3. **State Update**: `page.tsx` updates `sidebarCollapsed` state
4. **Persistence**: Callback also calls `setSidebarCollapsed()` to persist
5. **Re-render**: Sidebar receives new `isCollapsed` prop, renders appropriate UI

### Key Files

| File                                               | Purpose                                              |
| -------------------------------------------------- | ---------------------------------------------------- |
| `packages/skrebe-web/src/lib/sidebar-config.ts`    | NEW: localStorage utility functions                  |
| `packages/skrebe-web/src/components/Sidebar.tsx`   | MODIFY: Add collapse props and conditional rendering |
| `packages/skrebe-web/src/components/Header.tsx`    | MODIFY: Remove back button and onBack prop           |
| `packages/skrebe-web/src/app/editor/[id]/page.tsx` | MODIFY: Add state, keyboard shortcut, pass props     |

---

## Implementation Phases

### Phase 1: Foundation (FR-001, FR-004)

- Remove back button from Header.tsx
- Create lib/sidebar-config.ts utility module
- Add sidebarCollapsed state to page.tsx with localStorage initialization

### Phase 2: Core Functionality (FR-002, FR-003)

- Add isCollapsed and onToggleCollapse props to Sidebar
- Implement conditional width (w-64 vs w-12)
- Implement collapsed state UI (icon strip)
- Add toggle button at bottom of sidebar
- Add 200ms transition animation

### Phase 3: Polish (FR-005)

- Add Cmd+\ keyboard shortcut to page.tsx
- Add tooltips to all collapsed icons
- Verify visual testing with Playwright MCP

---

## Dependencies & Risks

### Dependencies

- None (pure frontend change)

### Risks

| Risk                        | Mitigation                                                    |
| --------------------------- | ------------------------------------------------------------- |
| SSR hydration mismatch      | Use useEffect for localStorage init, return default on server |
| Icon-only UI may be unclear | Add tooltips to all icons with keyboard hints                 |

---

## Decision Rationale

**Selected Approach:** Utility Module (Option B)

**Alternatives Considered:**

1. Inline State (Option A) - All logic in page.tsx - Not chosen because page.tsx is already large (~700 lines) and this adds unnecessary complexity to a single file.

**Key Factors:**

- Follows established pattern from lib/asr/config.ts
- Clean separation of concerns (persistence logic isolated)
- Easier to test and maintain
- Minimal additional complexity (only ~20 lines of utility code)
