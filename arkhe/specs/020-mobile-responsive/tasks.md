# Mobile Responsive Tasks

**Spec:** 020-mobile-responsive
**Total Tasks:** 14
**Estimated Effort:** ~34-46 hours

---

## Wave 1 (Foundation — No Dependencies)

### T-01: Create useIsMobile Hook

**Type**: feature
**Priority**: P0 (critical)
**Effort**: S (1-2h)
**Status**: COMPLETED
**Dependencies**: none
**Wave**: 1
**Files**: `src/hooks/useIsMobile.ts`

#### Description

Create a `useIsMobile(breakpoint = 768)` hook that wraps `window.matchMedia` and returns a boolean. Must be SSR-safe (default `false` on server). Uses `change` event listener for live viewport updates.

#### Acceptance Criteria

- [x] `useIsMobile()` returns `true` below 768px, `false` at/above
- [x] Accepts custom breakpoint parameter
- [x] SSR-safe (no hydration mismatch — defaults to `false`)
- [x] Updates live on window resize / orientation change
- [x] Cleans up event listener on unmount

#### Technical Notes

Use `useSyncExternalStore` for SSR safety (React 18+ pattern). The `getSnapshot` reads `matchMedia.matches`, the `getServerSnapshot` returns `false`. This avoids hydration mismatches without `useEffect` flickering.

---

### T-02: Mobile Viewport and CSS Foundation

**Type**: feature
**Priority**: P0 (critical)
**Effort**: S (1-2h)
**Status**: COMPLETED
**Dependencies**: none
**Wave**: 1
**Files**: `src/app/layout.tsx`, `src/app/globals.css`, `src/lib/editor/extensions.ts`

#### Description

Configure proper mobile viewport settings and CSS utilities. Add viewport meta with `interactive-widget=resizes-content`. Add `dvh` units, touch utilities, and `overscroll-behavior: contain` for CodeMirror. Ensure CodeMirror font-size is at least 16px.

#### Acceptance Criteria

- [x] Viewport meta includes `interactive-widget=resizes-content` via Next.js `viewport` export
- [x] `globals.css` adds base touch utilities (`touch-action: manipulation` on buttons, `-webkit-tap-highlight-color: transparent`)
- [x] CodeMirror font-size is >= 16px (already 14px — bump to 16px)
- [x] `overscroll-behavior: contain` applied to CodeMirror containers
- [x] `dvh` utility class available for full-height layouts

#### Technical Notes

Next.js 15 uses a `viewport` named export from `layout.tsx`:

```typescript
export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  interactiveWidget: "resizes-content",
};
```

For CodeMirror, update `extensions.ts` theme to set `fontSize: '16px'` and add `EditorView.contentAttributes.of({ spellcheck: 'true', autocorrect: 'off', autocapitalize: 'off' })`.

---

## Wave 2 (Primitives + Home — Depends on Wave 1)

### T-03: Responsive Home Page

**Type**: feature
**Priority**: P1 (high)
**Effort**: S (1-2h)
**Status**: COMPLETED
**Dependencies**: [T-02]
**Wave**: 2
**Files**: `src/components/Home.tsx`

#### Description

Make the home/dashboard page responsive below 640px. The document grid already collapses to single column. Fix the action button row that overflows on narrow screens. Ensure 44px touch targets and full-width search.

#### Acceptance Criteria

- [x] Below 640px: action buttons wrap or collapse into a compact layout
- [x] Below 640px: reduced horizontal padding (px-4 instead of px-6)
- [x] All interactive elements have 44px minimum tap targets
- [x] Search bar is full-width on narrow viewports
- [x] No horizontal overflow at 375px

#### Technical Notes

The grid (`grid-cols-1 md:grid-cols-2 lg:grid-cols-3`) and header stack (`flex-col md:flex-row`) already work. Focus on the 6-item action button row (lines 167-215). Options: use `flex-wrap` with `gap-2`, or collapse less-used buttons (import, settings) into UserMenu on mobile.

---

### T-04: Build Drawer Primitive

**Type**: feature
**Priority**: P0 (critical)
**Effort**: M (2-4h)
**Status**: COMPLETED
**Dependencies**: [T-01]
**Wave**: 2
**Files**: `src/components/ui/Drawer.tsx`

#### Description

Create a slide-from-left `Drawer` component for mobile sidebar. Built from the existing overlay pattern (ConfirmDialog). Supports open/close with backdrop, slide animation, focus trap, and scroll lock.

#### Acceptance Criteria

- [x] Props: `open: boolean`, `onClose: () => void`, `children: ReactNode`, `side?: 'left' | 'right'` (default left), `width?: string` (default 280px)
- [x] Renders fixed overlay with semi-transparent backdrop (`bg-foreground/20 backdrop-blur-sm`)
- [x] Drawer slides in from left with `transition-transform duration-200`
- [x] Closes on backdrop click, Escape key
- [x] Background scroll locked when open (`overflow: hidden` on body)
- [x] Accessible: `role="dialog"`, `aria-modal="true"`, focus trapped inside
- [x] Does not render children when `open=false` (unmounts for performance)

#### Technical Notes

Follow the ConfirmDialog overlay pattern. Add `translate-x` animation:

- Closed: `translate-x-[-100%]`
- Open: `translate-x-0`
  Use `useEffect` to toggle `document.body.style.overflow = 'hidden'` when open. For focus trap, use the existing Escape key listener pattern from ConfirmDialog.

---

### T-05: Build BottomSheet Primitive

**Type**: feature
**Priority**: P1 (high)
**Effort**: M (2-4h)
**Status**: COMPLETED
**Dependencies**: [T-01]
**Wave**: 2
**Files**: `src/components/ui/BottomSheet.tsx`

#### Description

Create a slide-from-bottom `BottomSheet` component for mobile panels. Supports snap positions (half 50%, full 90%), drag handle, and close gesture.

#### Acceptance Criteria

- [x] Props: `open: boolean`, `onClose: () => void`, `children: ReactNode`, `title?: string`
- [x] Renders at 50% height by default with rounded top corners (12px)
- [x] Drag handle pill at top, draggable to expand (90%) or collapse (close)
- [x] Semi-transparent backdrop, closes on backdrop click
- [x] Scrollable content area
- [x] Smooth `transition-transform` animation
- [x] Accessible: `role="dialog"`, `aria-modal="true"`

#### Technical Notes

Use `translate-y` for positioning. Start at `translate-y-[50%]` (half), drag up to `translate-y-[10%]` (full), drag down past threshold to close. Use `touch-action: none` on drag handle, `touch-action: pan-y` on content area. Track drag with `onPointerDown/Move/Up` (unified mouse+touch).

---

## Wave 3 (Editor Chrome — Depends on Wave 2)

### T-06: Sidebar as Drawer on Mobile

**Type**: feature
**Priority**: P1 (high)
**Effort**: M (2-4h)
**Status**: COMPLETED
**Dependencies**: [T-01, T-04]
**Wave**: 3
**Files**: `src/components/Sidebar.tsx`, `src/app/editor/[id]/page.tsx`

#### Description

On mobile (< 768px), render the Sidebar inside the Drawer component instead of as an inline flex column. The page owns `isSidebarDrawerOpen` state. The hamburger button in Header triggers the drawer.

#### Acceptance Criteria

- [x] Below 768px: sidebar hidden by default (not rendered inline)
- [x] Below 768px: sidebar renders inside Drawer, opens via hamburger button
- [x] Drawer closes on backdrop tap, document selection, or close button
- [x] At/above 768px: sidebar behaves as today (inline `w-64` / `w-12`)
- [x] Sidebar collapse state in localStorage is not affected by mobile drawer state

#### Technical Notes

In the editor page, wrap Sidebar conditionally:

```tsx
{isMobile ? (
  <Drawer open={isSidebarDrawerOpen} onClose={() => setIsSidebarDrawerOpen(false)}>
    <Sidebar ... onSelectBundle={handleSelectAndCloseSidebar} />
  </Drawer>
) : (
  <Sidebar ... />
)}
```

Add `isSidebarDrawerOpen` state to the editor page. Pass `onOpenSidebar` callback to Header for the hamburger button.

---

### T-07: Mobile Header with Overflow Menu

**Type**: feature
**Priority**: P1 (high)
**Effort**: M (2-4h)
**Status**: COMPLETED
**Dependencies**: [T-01]
**Wave**: 3
**Files**: `src/components/Header.tsx`

#### Description

On mobile, show a compact header: hamburger icon (left), truncated document title (center), save indicator + kebab overflow menu (right). The kebab menu contains: Check my Kriolu, Glossary, History, Export Markdown, dialect toggle.

#### Acceptance Criteria

- [x] Below 768px: hamburger icon visible on left (triggers sidebar drawer)
- [x] Below 768px: document title truncated with `text-ellipsis overflow-hidden`
- [x] Below 768px: kebab menu icon on right, opens dropdown with all secondary actions
- [x] Below 768px: variant switcher, Check button, Glossary/History buttons hidden (in overflow)
- [x] At/above 768px: header renders as today (full toolbar)
- [x] All functionality accessible at every viewport (rearranged, never removed)

#### Technical Notes

Use `useIsMobile()` in Header. Desktop renders current layout. Mobile renders:

```tsx
<header className="h-14 flex items-center px-3 gap-2">
  <button onClick={onOpenSidebar}><Menu /></button>
  <span className="flex-1 truncate text-sm font-medium">{title}</span>
  <SaveIndicator status={saveStatus} />
  <OverflowMenu ... />
</header>
```

The `OverflowMenu` is a simple dropdown with a button list. Use `useState<boolean>` for open state + click-outside close.

---

## Wave 4 (Core Editor — Depends on Wave 3)

### T-08: Tabbed Editor Panes on Mobile

**Type**: feature
**Priority**: P1 (high)
**Effort**: L (4-8h)
**Status**: COMPLETED
**Dependencies**: [T-01, T-07]
**Wave**: 4
**Files**: `src/components/SplitView.tsx`, `src/components/EditorView.tsx`

#### Description

On mobile, replace the side-by-side split view with a tabbed layout. Tab bar shows "Source" and "Kriolu" below the header. Active tab's pane fills 100% width. Both CodeMirror instances stay mounted (hidden via CSS) to preserve scroll/cursor state.

#### Acceptance Criteria

- [x] Below 768px: tab bar appears with "Source" and "Kriolu" tabs
- [x] Below 768px: active tab's pane fills 100% width and height
- [x] Both CodeMirror instances remain mounted (hidden with CSS, not unmounted)
- [x] Scroll position and cursor position preserved when switching tabs
- [x] Drag-to-resize divider hidden in tab mode
- [x] At/above 768px: side-by-side split view works as today
- [x] AI Translate button visible in tab mode (FAB or in tab bar area)

#### Technical Notes

Add `useIsMobile()` inside SplitView. Add local state: `const [activeTab, setActiveTab] = useState<'source' | 'target'>('target')`.

Desktop renders current layout. Mobile renders:

```tsx
<div className="flex flex-col flex-1">
  <TabBar activeTab={activeTab} onTabChange={setActiveTab} />
  <div className="flex-1 relative">
    <div className={activeTab === "source" ? "block" : "hidden"}>
      {/* Source CodeMirror */}
    </div>
    <div className={activeTab === "target" ? "block" : "hidden"}>
      {/* Target CodeMirror */}
    </div>
  </div>
</div>
```

Using `hidden` CSS class (display: none) preserves CodeMirror state without unmounting. The divider is conditionally rendered: `{!isMobile && <Divider ... />}`.

---

## Wave 5 (Panel Overlays — Depends on Waves 3-4)

### T-09: Mobile-Friendly Panel Overlays

**Type**: feature
**Priority**: P1 (high)
**Effort**: L (4-8h)
**Status**: COMPLETED
**Dependencies**: [T-01, T-05, T-07]
**Wave**: 5
**Files**: `src/components/IssuesPanel.tsx`, `src/components/GlossaryPanel.tsx`, `src/components/WordListPanel.tsx`, `src/components/VersionHistoryPanel.tsx`, `src/components/ReviewLogPanel.tsx`, `src/components/PanelIconStrip.tsx`, `src/app/editor/[id]/page.tsx`

#### Description

On mobile, panels render as overlays instead of inline side panels. Glossary and WordList use BottomSheet. Issues, VersionHistory, and ReviewLog use full-screen modal overlay. PanelIconStrip is hidden on mobile (panel access via Header overflow menu).

#### Acceptance Criteria

- [x] Below 768px: GlossaryPanel renders inside BottomSheet
- [x] Below 768px: WordListPanel renders inside BottomSheet
- [x] Below 768px: IssuesPanel renders as full-screen overlay with close button
- [x] Below 768px: VersionHistoryPanel renders as full-screen overlay
- [x] Below 768px: ReviewLogPanel renders as full-screen overlay
- [x] Below 768px: PanelIconStrip is hidden (`md:flex hidden`)
- [x] At/above 768px: all panels and PanelIconStrip behave as today
- [x] Panel overlays close on backdrop tap or close button

#### Technical Notes

Each panel gets a wrapper that conditionally renders the overlay container:

```tsx
// In each panel component:
const isMobile = useIsMobile();
if (isMobile) {
  return (
    <BottomSheet open={isExpanded} onClose={onToggleExpanded} title="Glossary">
      {/* panel content */}
    </BottomSheet>
  );
}
// Desktop: existing <aside> layout
```

For full-screen panels, use the existing ConfirmDialog overlay pattern but with `inset-0` instead of centered card.

---

## Wave 6 (Polish — Depends on All Previous)

### T-10: Touch Interactions and ASR Polish

**Type**: task
**Priority**: P2 (medium)
**Effort**: S (1-2h)
**Status**: COMPLETED
**Dependencies**: [T-08]
**Wave**: 6
**Files**: `src/components/SplitView.tsx`, `src/components/ui/Button.tsx`, `src/app/papia/page.tsx`

#### Description

Add touch event support for SplitView divider on tablets. Audit all interactive elements for 44px minimum touch targets. Polish Papia ASR page for mobile (dvh, font-size, touch targets).

#### Acceptance Criteria

- [x] SplitView divider responds to touch events (`onPointerDown` — unified mouse+touch)
- [x] Button component: add `lg` size variant (`h-11 px-5`) for touch-friendly buttons
- [x] Papia ASR page uses `dvh` for viewport height
- [x] All interactive elements audited for 44px minimum touch targets

#### Technical Notes

Replace `onMouseDown/mousemove/mouseup` with `onPointerDown/pointermove/pointerup` in SplitView divider — this handles both mouse and touch with one API. Add `touch-action: none` to the divider to prevent browser scroll interference.

---

### T-11: Remove MobileNotice Banner

**Type**: task
**Priority**: P2 (medium)
**Effort**: S (0.5h)
**Status**: COMPLETED
**Dependencies**: [T-06, T-07, T-08, T-09]
**Wave**: 6
**Files**: `src/components/ui/MobileNotice.tsx`, `src/app/editor/[id]/page.tsx`

#### Description

Remove the "use a wider screen" MobileNotice component now that the editor is responsive. Delete the component file and remove its import and usage from the editor page.

#### Acceptance Criteria

- [x] `MobileNotice.tsx` file deleted
- [x] Import removed from `editor/[id]/page.tsx`
- [x] `<MobileNotice />` JSX removed from editor page
- [x] No references to MobileNotice remain in codebase

#### Technical Notes

Simple file deletion and import cleanup. Verify with grep that no other files reference MobileNotice.

---

## Wave 7 (Testing — Depends on Implementation)

### T-12: Test useIsMobile Hook

**Type**: test
**Priority**: P2 (medium)
**Effort**: S (1-2h)
**Status**: COMPLETED
**Dependencies**: [T-01]
**Wave**: 7
**Files**: `src/hooks/__tests__/useIsMobile.test.ts`

#### Description

Unit tests for the `useIsMobile` hook covering default behavior, custom breakpoints, SSR safety, and live viewport changes.

#### Acceptance Criteria

- [x] Tests cover default breakpoint (768px) returning true/false
- [x] Tests cover custom breakpoint parameter
- [x] Tests verify SSR-safe behavior (returns false on server)
- [x] Tests verify live update on matchMedia change event
- [x] Tests verify cleanup on unmount

#### Technical Notes

Use `@testing-library/react` `renderHook`. Mock `window.matchMedia` to control breakpoint behavior. Test the `useSyncExternalStore` pattern by simulating media query changes.

---

### T-13: Test Drawer Primitive

**Type**: test
**Priority**: P2 (medium)
**Effort**: S (1-2h)
**Status**: COMPLETED
**Dependencies**: [T-04]
**Wave**: 7
**Files**: `src/components/ui/__tests__/Drawer.test.tsx`

#### Description

Integration tests for the Drawer component covering open/close behavior, backdrop click, Escape key, scroll lock, and accessibility.

#### Acceptance Criteria

- [x] Tests verify drawer opens/closes with `open` prop
- [x] Tests verify backdrop click triggers `onClose`
- [x] Tests verify Escape key triggers `onClose`
- [x] Tests verify scroll lock on body when open
- [x] Tests verify `role="dialog"` and `aria-modal="true"` attributes

#### Technical Notes

Use `@testing-library/react` with `render` and `fireEvent`/`userEvent`. Assert on DOM visibility, ARIA attributes, and body overflow style.

---

### T-14: Test BottomSheet Primitive

**Type**: test
**Priority**: P2 (medium)
**Effort**: S (1-2h)
**Status**: COMPLETED
**Dependencies**: [T-05]
**Wave**: 7
**Files**: `src/components/ui/__tests__/BottomSheet.test.tsx`

#### Description

Integration tests for the BottomSheet component covering open/close, backdrop, drag behavior, and accessibility.

#### Acceptance Criteria

- [x] Tests verify sheet opens/closes with `open` prop
- [x] Tests verify backdrop click triggers `onClose`
- [x] Tests verify `role="dialog"` and `aria-modal="true"` attributes
- [x] Tests verify title renders in sheet header
- [x] Tests verify scrollable content area

#### Technical Notes

Use `@testing-library/react`. Drag gesture testing may require pointer event simulation — keep tests focused on open/close and accessibility rather than complex gesture simulation.

---

## Dependency Diagram

```mermaid
graph LR
    subgraph Wave1[Wave 1 - Foundation]
        T01[T-01: useIsMobile Hook]
        T02[T-02: Viewport + CSS]
    end

    subgraph Wave2[Wave 2 - Primitives + Home]
        T03[T-03: Responsive Home]
        T04[T-04: Drawer Primitive]
        T05[T-05: BottomSheet Primitive]
    end

    subgraph Wave3[Wave 3 - Editor Chrome]
        T06[T-06: Sidebar Drawer]
        T07[T-07: Mobile Header]
    end

    subgraph Wave4[Wave 4 - Core Editor]
        T08[T-08: Tabbed Editor]
    end

    subgraph Wave5[Wave 5 - Panel Overlays]
        T09[T-09: Panel Overlays]
    end

    subgraph Wave6[Wave 6 - Polish]
        T10[T-10: Touch + ASR]
        T11[T-11: Remove MobileNotice]
    end

    subgraph Wave7[Wave 7 - Testing]
        T12[T-12: Test useIsMobile]
        T13[T-13: Test Drawer]
        T14[T-14: Test BottomSheet]
    end

    T02 --> T03
    T01 --> T04
    T01 --> T05
    T01 --> T07
    T04 --> T06
    T01 --> T06
    T07 --> T08
    T01 --> T08
    T05 --> T09
    T07 --> T09
    T01 --> T09
    T08 --> T10
    T06 --> T11
    T07 --> T11
    T08 --> T11
    T09 --> T11
    T01 --> T12
    T04 --> T13
    T05 --> T14
```

**Critical Path:** T-01 → T-04 → T-06 → T-11 (or T-01 → T-07 → T-08 → T-10)

---

## Summary

| Wave      | Tasks            | Effort      | Dependencies     |
| --------- | ---------------- | ----------- | ---------------- |
| 1         | T-01, T-02       | S, S        | none             |
| 2         | T-03, T-04, T-05 | S, M, M     | T-01, T-02       |
| 3         | T-06, T-07       | M, M        | T-01, T-04       |
| 4         | T-08             | L           | T-01, T-07       |
| 5         | T-09             | L           | T-01, T-05, T-07 |
| 6         | T-10, T-11       | S, S        | T-06-T-09        |
| 7         | T-12, T-13, T-14 | S, S, S     | T-01, T-04, T-05 |
| **Total** | **14 tasks**     | **~34-46h** |                  |
