# Sidebar Collapse Tasks

**Spec:** 06-sidebar-collapse
**Total Tasks:** 5
**Estimated Effort:** ~4-6 hours

---

## Dependency Diagram

```mermaid
graph TD
    subgraph Wave1["Wave 1 - No Dependencies"]
        T-01["T-01: Remove back button"]
        T-02["T-02: Create sidebar-config.ts"]
    end

    subgraph Wave2["Wave 2 - Depends on Wave 1"]
        T-03["T-03: Sidebar collapse UI"]
    end

    subgraph Wave3["Wave 3 - Depends on Wave 2"]
        T-04["T-04: Wire up state in page.tsx"]
        T-05["T-05: Add keyboard shortcut"]
    end

    T-02 --> T-03
    T-03 --> T-04
    T-04 --> T-05
```

---

## Summary Table

| Task | Title                             | Type     | Priority | Effort | Wave | Dependencies |
| ---- | --------------------------------- | -------- | -------- | ------ | ---- | ------------ |
| T-01 | Remove back button from Header    | refactor | P2       | S      | 1    | none         |
| T-02 | Create sidebar-config.ts utility  | feature  | P1       | S      | 1    | none         |
| T-03 | Implement Sidebar collapse UI     | feature  | P1       | M      | 2    | T-02         |
| T-04 | Wire up sidebar state in page.tsx | feature  | P1       | M      | 3    | T-03         |
| T-05 | Add keyboard shortcut (Cmd+\)     | feature  | P2       | S      | 3    | T-04         |

---

## T-01: Remove back button from Header

**Type**: refactor
**Priority**: P2 (medium)
**Effort**: S (1-2h)
**Dependencies**: none
**Wave**: 1
**Files**: `packages/skrebe-web/src/components/Header.tsx`, `packages/skrebe-web/src/app/editor/[id]/page.tsx`

### Description

Remove the redundant back button from the Header component. Users can navigate to dashboard via logo click or Dashboard link in sidebar.

### Acceptance Criteria

- [x] Back button JSX removed from Header.tsx (lines 65-74)
- [x] Vertical divider after back button removed (line 75)
- [x] `onBack` prop removed from HeaderProps interface
- [x] `onBack` prop removed from Header call in page.tsx
- [x] No TypeScript errors

### Technical Notes

- Simple deletion task
- Verify no other components use the onBack prop
- Test navigation still works via logo and Dashboard link

---

## T-02: Create sidebar-config.ts utility

**Type**: feature
**Priority**: P1 (high)
**Effort**: S (1-2h)
**Dependencies**: none
**Wave**: 1
**Files**: `packages/skrebe-web/src/lib/sidebar-config.ts`

### Description

Create a utility module for sidebar state persistence following the pattern from `lib/asr/config.ts`.

### Acceptance Criteria

- [x] New file created at `lib/sidebar-config.ts`
- [x] `STORAGE_KEY` constant defined as `'skrebe-sidebar-collapsed'`
- [x] `getSidebarCollapsed()` function returns boolean
- [x] `setSidebarCollapsed(collapsed: boolean)` function persists state
- [x] SSR-safe (checks for `typeof window !== 'undefined'`)

### Technical Notes

Pattern to follow from `lib/asr/config.ts`:

```typescript
const STORAGE_KEY = "skrebe-sidebar-collapsed";

export function getSidebarCollapsed(): boolean {
  if (typeof window === "undefined") return false;
  return localStorage.getItem(STORAGE_KEY) === "true";
}

export function setSidebarCollapsed(collapsed: boolean): void {
  if (typeof window === "undefined") return;
  localStorage.setItem(STORAGE_KEY, String(collapsed));
}
```

---

## T-03: Implement Sidebar collapse UI

**Type**: feature
**Priority**: P1 (high)
**Effort**: M (2-4h)
**Dependencies**: T-02
**Wave**: 2
**Files**: `packages/skrebe-web/src/components/Sidebar.tsx`

### Description

Add collapsible functionality to the Sidebar component with an icon-strip collapsed state.

### Acceptance Criteria

- [x] `isCollapsed` and `onToggleCollapse` props added to SidebarProps
- [x] Conditional width: `w-12` (48px) when collapsed, `w-64` (256px) when expanded
- [x] `transition-all duration-200` for smooth animation
- [x] Toggle button at bottom of sidebar (near theme toggle)
- [x] Collapsed state shows: logo badge, new doc icon, dashboard icon, user avatar, theme toggle, expand button
- [x] Search bar hidden when collapsed
- [x] Drafts list hidden when collapsed
- [x] All collapsed icons have `title` tooltips

### Technical Notes

- Follow pattern from IssuesPanel.tsx (lines 83-86) for transition
- Toggle button icon: chevron pointing right when collapsed, left when expanded
- Active document indicator dot should still be visible in collapsed state
- Vertical layout for icons in collapsed state

---

## T-04: Wire up sidebar state in page.tsx

**Type**: feature
**Priority**: P1 (high)
**Effort**: M (2-4h)
**Dependencies**: T-03
**Wave**: 3
**Files**: `packages/skrebe-web/src/app/editor/[id]/page.tsx`

### Description

Add sidebar collapsed state management to the editor page and pass props to Sidebar component.

### Acceptance Criteria

- [x] Import `getSidebarCollapsed`, `setSidebarCollapsed` from sidebar-config
- [x] Add `sidebarCollapsed` state with `useState`
- [x] Initialize state from localStorage in `useEffect`
- [x] Create `toggleSidebar` callback that updates state and persists
- [x] Pass `isCollapsed` and `onToggleCollapse` props to Sidebar
- [x] No hydration mismatch errors

### Technical Notes

```typescript
const [sidebarCollapsed, setSidebarCollapsedState] = useState(false);

useEffect(() => {
  setSidebarCollapsedState(getSidebarCollapsed());
}, []);

const toggleSidebar = useCallback(() => {
  setSidebarCollapsedState((prev) => {
    const newValue = !prev;
    setSidebarCollapsed(newValue);
    return newValue;
  });
}, []);
```

---

## T-05: Add keyboard shortcut (Cmd+\)

**Type**: feature
**Priority**: P2 (medium)
**Effort**: S (1-2h)
**Dependencies**: T-04
**Wave**: 3
**Files**: `packages/skrebe-web/src/app/editor/[id]/page.tsx`

### Description

Add keyboard shortcut `Cmd+\` (Mac) / `Ctrl+\` (Windows/Linux) to toggle sidebar.

### Acceptance Criteria

- [x] Shortcut added to existing `handleKeyDown` function
- [x] Works with both Cmd (Mac) and Ctrl (Windows/Linux)
- [x] Shortcut uses backslash key (`\`)
- [x] Toggle button tooltip updated to show `(Cmd+\)`
- [x] Shortcut works when focus is anywhere in the editor

### Technical Notes

Add to existing keyboard handler around line 412-479:

```typescript
// Cmd/Ctrl+\ - Toggle sidebar
if ((e.metaKey || e.ctrlKey) && e.key === "\\") {
  e.preventDefault();
  toggleSidebar();
  return;
}
```
