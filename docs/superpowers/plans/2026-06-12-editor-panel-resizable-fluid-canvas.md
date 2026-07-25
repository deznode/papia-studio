# Editor Panel — Resizable Panel + Fluid Canvas (A+B) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Make the Skrebe editor's right-hand docked panel resizable (drag handle, 280–480px, persisted) over a fluid canvas, and bring the activity strip's active state to the design-handoff spec.

**Architecture:** Introduce a single shared `PanelDock` wrapper that owns the panel column width + drag handle, replacing the per-panel `w-80 ↔ w-0` width control. The six always-mounted panels become width-followers (`w-full` when active inside the dock, `hidden` when not — preserving their React state). Width is persisted in `localStorage` via a `usePanelWidth` hook (synchronous, no load flash — matches the handoff's stated `skrebe.panelWidth` fallback). The fluid canvas is mostly free (the canvas is already `flex-1`); the only canvas change is capping the monolingual manuscript card at the unified reading measure so prose doesn't sprawl when the canvas is wide.

**Tech Stack:** Next.js 15 / React 19 (strict), TypeScript, Tailwind CSS 4 (oklch design tokens), Vitest + Testing Library, `lucide-react`.

**Scope:** This plan is **A + B only** (the first release). **Option C (opt-in dual-pane behind a flag, ≥1440px) is explicitly out of scope** and will be a separate plan/branch. Mobile (BottomSheet / `isMobile`) paths are untouched.

**Source of truth:** `.claude-design/design_handoff_panel_system/README.md` (Features A, B, the Activity Strip section, Design Tokens). The `.dc.html` prototypes are design references — do not copy their runtime.

---

## Key decisions (locked before writing)

1. **PanelDock owns width; panels fill it.** Per-panel `w-80 ↔ w-0` is replaced by `w-full ↔ hidden`. Inactive panels use `hidden` (`display:none`) so they stay mounted and keep transient UI state (filters, scroll). The open/close width animation lives on the dock (`transition-[width] 200ms`), suppressed during active drag.
2. **Persistence = `localStorage` key `skrebe.panelWidth`.** Synchronous read avoids a width flash on load and matches the handoff's explicit fallback. (The app is local-first single-user; there is no server-side user-pref backend. `userPreferencesService` is Dexie-async and would lag the drag — not used here.)
3. **Clamp 280–480, default 420.** Drag math: panel is on the right, so width grows as the pointer moves left: `newWidth = clamp(280, startWidth + (startX − currentX), 480)`.
4. **Strip restyle to spec** (user decision): active state = `inset 2px 0 0 var(--primary)` bar + 10% primary wash + `text-primary`, buttons `38×38` radius `9px`; count badges = gold/accent pill (`oklch(from var(--accent) l c h / 0.9)` bg, `accent-foreground`, 9px/700, min 15px). **Tradeoff noted:** the gold count badge drops the current per-severity color encoding on the Issues badge; this is per the handoff and is isolated to one task/commit for easy revisit.
5. **Feature B = reading-measure cap only.** Monolingual rendered card: `max-w-[760px]` → `max-w-[clamp(46rem,70ch,52rem)]` (~736–832px, ~70ch). Source/code view stays edge-to-edge (it is "fully fluid", which the handoff explicitly permits — no conflict with the W7 §9 IDE decision). Bilingual split already fills width and gains the fluid benefit for free via the dock.

## File Structure

- **Create** `packages/skrebe-web/src/lib/editor/panel-width.ts` — pure helpers: `PANEL_WIDTH_MIN/MAX/DEFAULT`, `clampPanelWidth(n)`, `nextWidthFromDrag(startWidth, startX, currentX)`.
- **Create** `packages/skrebe-web/src/lib/editor/__tests__/panel-width.test.ts` — unit tests for the pure helpers.
- **Create** `packages/skrebe-web/src/hooks/usePanelWidth.ts` — React hook wrapping the helpers + `localStorage` persistence.
- **Create** `packages/skrebe-web/src/hooks/__tests__/usePanelWidth.test.ts` — hook tests.
- **Create** `packages/skrebe-web/src/components/PanelDock.tsx` — the resizable column wrapper + embedded `PanelResizeHandle`.
- **Create** `packages/skrebe-web/src/components/__tests__/PanelDock.test.tsx` — dock + handle render/behavior tests.
- **Modify** the six panel shells (swap width class): `IssuesPanel.tsx:133`, `GlossaryPanel.tsx:98`, `WordListPanel.tsx:95`, `ReviewLogPanel.tsx:61`, `VersionHistoryPanel.tsx:79`, `proofread/ProposalRail.tsx:169`.
- **Modify** `packages/skrebe-web/src/components/proofread/__tests__/ProposalRail.test.tsx:239-256` — update docked-collapse contract (`w-0` → `hidden`).
- **Modify** `packages/skrebe-web/src/app/(app)/editor/[id]/page.tsx:2634-2736` — wrap the six desktop panels in `<PanelDock>`; render the handle; thread width.
- **Modify** `packages/skrebe-web/src/components/PanelIconStrip.tsx` — active-state + badge restyle to spec.
- **Modify** `packages/skrebe-web/src/components/__tests__/PanelIconStrip.test.tsx:118-125` — update active-state assertions.
- **Modify** `packages/skrebe-web/src/components/SplitView.tsx:566` — reading-measure card cap (Feature B).

---

### Task 1: Pure panel-width helpers

**Files:**

- Create: `packages/skrebe-web/src/lib/editor/panel-width.ts`
- Test: `packages/skrebe-web/src/lib/editor/__tests__/panel-width.test.ts`

- [ ] **Step 1: Write the failing test**

```ts
// packages/skrebe-web/src/lib/editor/__tests__/panel-width.test.ts
import { describe, it, expect } from "vitest";
import {
  PANEL_WIDTH_MIN,
  PANEL_WIDTH_MAX,
  PANEL_WIDTH_DEFAULT,
  clampPanelWidth,
  nextWidthFromDrag,
} from "@/lib/editor/panel-width";

describe("panel-width helpers", () => {
  it("exposes the spec clamp bounds and default", () => {
    expect(PANEL_WIDTH_MIN).toBe(280);
    expect(PANEL_WIDTH_MAX).toBe(480);
    expect(PANEL_WIDTH_DEFAULT).toBe(420);
  });

  it("clamps below min, above max, and passes valid through", () => {
    expect(clampPanelWidth(100)).toBe(280);
    expect(clampPanelWidth(999)).toBe(480);
    expect(clampPanelWidth(350)).toBe(350);
  });

  it("clamps non-finite input to the default", () => {
    expect(clampPanelWidth(Number.NaN)).toBe(420);
    expect(clampPanelWidth(Number.POSITIVE_INFINITY)).toBe(480);
  });

  it("grows width as the pointer moves LEFT (panel is on the right)", () => {
    // start 420, pointer moved 50px left (startX 1000 -> currentX 950)
    expect(nextWidthFromDrag(420, 1000, 950)).toBe(470);
    // pointer moved right -> shrink
    expect(nextWidthFromDrag(420, 1000, 1040)).toBe(380);
  });

  it("clamps the drag result to bounds", () => {
    expect(nextWidthFromDrag(460, 1000, 900)).toBe(480); // would be 560
    expect(nextWidthFromDrag(300, 1000, 1100)).toBe(280); // would be 200
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `cd packages/skrebe-web && npx vitest run src/lib/editor/__tests__/panel-width.test.ts`
Expected: FAIL — `Cannot find module '@/lib/editor/panel-width'`.

- [ ] **Step 3: Write minimal implementation**

```ts
// packages/skrebe-web/src/lib/editor/panel-width.ts
/**
 * Pure geometry helpers for the resizable editor panel dock (design handoff
 * Feature A). The primary panel sits on the RIGHT edge, so its width grows as
 * the pointer moves left: newWidth = startWidth + (startX − currentX).
 */
export const PANEL_WIDTH_MIN = 280;
export const PANEL_WIDTH_MAX = 480;
export const PANEL_WIDTH_DEFAULT = 420;

/** Clamp to [MIN, MAX]; non-finite input falls back to the default. */
export function clampPanelWidth(width: number): number {
  if (!Number.isFinite(width)) return PANEL_WIDTH_DEFAULT;
  return Math.max(PANEL_WIDTH_MIN, Math.min(PANEL_WIDTH_MAX, width));
}

/** Width implied by a drag from `startX` (at `startWidth`) to `currentX`. */
export function nextWidthFromDrag(
  startWidth: number,
  startX: number,
  currentX: number
): number {
  return clampPanelWidth(startWidth + (startX - currentX));
}
```

- [ ] **Step 4: Run test to verify it passes**

Run: `cd packages/skrebe-web && npx vitest run src/lib/editor/__tests__/panel-width.test.ts`
Expected: PASS (5 tests).

- [ ] **Step 5: Commit**

```bash
git add packages/skrebe-web/src/lib/editor/panel-width.ts packages/skrebe-web/src/lib/editor/__tests__/panel-width.test.ts
git commit -m "feat(editor): pure panel-width clamp + drag-geometry helpers"
```

---

### Task 2: `usePanelWidth` persistence hook

**Files:**

- Create: `packages/skrebe-web/src/hooks/usePanelWidth.ts`
- Test: `packages/skrebe-web/src/hooks/__tests__/usePanelWidth.test.ts`

- [ ] **Step 1: Write the failing test**

```ts
// packages/skrebe-web/src/hooks/__tests__/usePanelWidth.test.ts
import { describe, it, expect, beforeEach } from "vitest";
import { act, renderHook } from "@testing-library/react";
import { usePanelWidth, PANEL_WIDTH_STORAGE_KEY } from "@/hooks/usePanelWidth";
import { PANEL_WIDTH_DEFAULT } from "@/lib/editor/panel-width";

describe("usePanelWidth", () => {
  beforeEach(() => localStorage.clear());

  it("starts at the default when storage is empty", () => {
    const { result } = renderHook(() => usePanelWidth());
    expect(result.current.width).toBe(PANEL_WIDTH_DEFAULT);
  });

  it("restores a previously persisted (clamped) width", () => {
    localStorage.setItem(PANEL_WIDTH_STORAGE_KEY, "350");
    const { result } = renderHook(() => usePanelWidth());
    expect(result.current.width).toBe(350);
  });

  it("ignores a corrupt stored value and uses the default", () => {
    localStorage.setItem(PANEL_WIDTH_STORAGE_KEY, "not-a-number");
    const { result } = renderHook(() => usePanelWidth());
    expect(result.current.width).toBe(PANEL_WIDTH_DEFAULT);
  });

  it("setWidth clamps and persists", () => {
    const { result } = renderHook(() => usePanelWidth());
    act(() => result.current.setWidth(999));
    expect(result.current.width).toBe(480);
    expect(localStorage.getItem(PANEL_WIDTH_STORAGE_KEY)).toBe("480");
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `cd packages/skrebe-web && npx vitest run src/hooks/__tests__/usePanelWidth.test.ts`
Expected: FAIL — `Cannot find module '@/hooks/usePanelWidth'`.

- [ ] **Step 3: Write minimal implementation**

```ts
// packages/skrebe-web/src/hooks/usePanelWidth.ts
"use client";

import { useCallback, useState } from "react";
import { clampPanelWidth, PANEL_WIDTH_DEFAULT } from "@/lib/editor/panel-width";

export const PANEL_WIDTH_STORAGE_KEY = "skrebe.panelWidth";

function readInitialWidth(): number {
  if (typeof window === "undefined") return PANEL_WIDTH_DEFAULT;
  const raw = window.localStorage.getItem(PANEL_WIDTH_STORAGE_KEY);
  if (raw === null) return PANEL_WIDTH_DEFAULT;
  return clampPanelWidth(Number.parseFloat(raw));
}

/**
 * Workspace preference (per-device, follows the person across drafts) for the
 * resizable editor panel width. Synchronous localStorage read avoids a
 * load-time width flash during drag (design handoff Feature A persistence).
 */
export function usePanelWidth() {
  // Lazy init: read storage exactly once on mount.
  const [width, setWidthState] = useState<number>(readInitialWidth);

  const setWidth = useCallback((next: number) => {
    const clamped = clampPanelWidth(next);
    setWidthState(clamped);
    if (typeof window !== "undefined") {
      window.localStorage.setItem(PANEL_WIDTH_STORAGE_KEY, String(clamped));
    }
  }, []);

  return { width, setWidth };
}
```

- [ ] **Step 4: Run test to verify it passes**

Run: `cd packages/skrebe-web && npx vitest run src/hooks/__tests__/usePanelWidth.test.ts`
Expected: PASS (4 tests).

- [ ] **Step 5: Commit**

```bash
git add packages/skrebe-web/src/hooks/usePanelWidth.ts packages/skrebe-web/src/hooks/__tests__/usePanelWidth.test.ts
git commit -m "feat(editor): usePanelWidth hook with localStorage persistence"
```

---

### Task 3: `PanelDock` + `PanelResizeHandle`

**Files:**

- Create: `packages/skrebe-web/src/components/PanelDock.tsx`
- Test: `packages/skrebe-web/src/components/__tests__/PanelDock.test.tsx`

**Design:** The dock is the right-edge column that holds whichever panel is active. It is `width: 0` when no panel is open and `width: <panelWidth>` otherwise, with a `transition-[width] 200ms ease-out` that is suppressed while dragging. The handle is a 9px hit area straddling the dock's left border (`absolute left-[-4px]`, `cursor-col-resize`, `z-[6]`), with a 2px primary indicator line at 32% opacity and a 6% primary hover wash. Pointer capture on `pointerdown`; `pointermove`/`pointerup` on `window`.

- [ ] **Step 1: Write the failing test**

```tsx
// packages/skrebe-web/src/components/__tests__/PanelDock.test.tsx
import { describe, it, expect, vi } from "vitest";
import { render, screen, fireEvent } from "@testing-library/react";
import { PanelDock } from "@/components/PanelDock";

describe("PanelDock", () => {
  it("collapses to width 0 with no handle when closed", () => {
    render(
      <PanelDock isOpen={false} width={420} onWidthChange={() => {}}>
        <div>panel body</div>
      </PanelDock>
    );
    const dock = screen.getByTestId("panel-dock");
    expect(dock.style.width).toBe("0px");
    expect(screen.queryByRole("separator")).toBeNull();
  });

  it("opens to the given width and shows the resize handle", () => {
    render(
      <PanelDock isOpen width={360} onWidthChange={() => {}}>
        <div>panel body</div>
      </PanelDock>
    );
    expect(screen.getByTestId("panel-dock").style.width).toBe("360px");
    expect(screen.getByRole("separator")).toBeInTheDocument();
  });

  it("emits a wider width when the handle is dragged left", () => {
    const onWidthChange = vi.fn();
    render(
      <PanelDock isOpen width={420} onWidthChange={onWidthChange}>
        <div>panel body</div>
      </PanelDock>
    );
    const handle = screen.getByRole("separator");
    handle.setPointerCapture = vi.fn();
    fireEvent.pointerDown(handle, { clientX: 1000, pointerId: 1 });
    fireEvent.pointerMove(window, { clientX: 940 }); // 60px left -> 480
    fireEvent.pointerUp(window, { clientX: 940 });
    expect(onWidthChange).toHaveBeenCalledWith(480);
  });

  it("exposes accessible orientation/label on the handle", () => {
    render(
      <PanelDock isOpen width={420} onWidthChange={() => {}}>
        <div>panel body</div>
      </PanelDock>
    );
    const handle = screen.getByRole("separator");
    expect(handle).toHaveAttribute("aria-orientation", "vertical");
    expect(handle).toHaveAttribute("aria-label", "Resize panel");
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `cd packages/skrebe-web && npx vitest run src/components/__tests__/PanelDock.test.tsx`
Expected: FAIL — `Cannot find module '@/components/PanelDock'`.

- [ ] **Step 3: Write minimal implementation**

```tsx
// packages/skrebe-web/src/components/PanelDock.tsx
"use client";

import { useCallback, useRef, useState, type ReactNode } from "react";
import { nextWidthFromDrag } from "@/lib/editor/panel-width";

interface PanelDockProps {
  /** Whether a panel is currently docked (false → collapsed to 0 width). */
  isOpen: boolean;
  /** Persisted panel width in px (already clamped by the caller's hook). */
  width: number;
  /** Called with the new (clamped) width as the handle is dragged. */
  onWidthChange: (next: number) => void;
  children: ReactNode;
}

/**
 * Right-edge resizable column that hosts the active editor panel (design
 * handoff Feature A). Owns the open/close width animation and the drag handle;
 * the panels it wraps render at `w-full` and no longer control their own width.
 */
export function PanelDock({
  isOpen,
  width,
  onWidthChange,
  children,
}: PanelDockProps) {
  const [isResizing, setIsResizing] = useState(false);
  const dragRef = useRef<{ startX: number; startWidth: number } | null>(null);

  const onPointerMove = useCallback(
    (e: PointerEvent) => {
      const drag = dragRef.current;
      if (!drag) return;
      onWidthChange(nextWidthFromDrag(drag.startWidth, drag.startX, e.clientX));
    },
    [onWidthChange]
  );

  const endDrag = useCallback(() => {
    dragRef.current = null;
    setIsResizing(false);
    window.removeEventListener("pointermove", onPointerMove);
    window.removeEventListener("pointerup", endDrag);
  }, [onPointerMove]);

  const onPointerDown = useCallback(
    (e: React.PointerEvent<HTMLDivElement>) => {
      e.preventDefault();
      dragRef.current = { startX: e.clientX, startWidth: width };
      setIsResizing(true);
      e.currentTarget.setPointerCapture?.(e.pointerId);
      window.addEventListener("pointermove", onPointerMove);
      window.addEventListener("pointerup", endDrag);
    },
    [width, onPointerMove, endDrag]
  );

  return (
    <div
      data-testid="panel-dock"
      className={`relative flex shrink-0 overflow-hidden ${
        isResizing ? "" : "transition-[width] duration-200 ease-out"
      }`}
      style={{ width: isOpen ? width : 0 }}
    >
      {isOpen && (
        <div
          role="separator"
          aria-orientation="vertical"
          aria-label="Resize panel"
          onPointerDown={onPointerDown}
          className="group absolute top-0 bottom-0 left-[-4px] z-[6] flex w-[9px] cursor-col-resize justify-center hover:bg-[oklch(from_var(--primary)_l_c_h_/_0.06)]"
        >
          <span className="h-full w-[2px] bg-[oklch(from_var(--primary)_l_c_h_/_0.32)]" />
        </div>
      )}
      {children}
    </div>
  );
}
```

- [ ] **Step 4: Run test to verify it passes**

Run: `cd packages/skrebe-web && npx vitest run src/components/__tests__/PanelDock.test.tsx`
Expected: PASS (4 tests).

- [ ] **Step 5: Commit**

```bash
git add packages/skrebe-web/src/components/PanelDock.tsx packages/skrebe-web/src/components/__tests__/PanelDock.test.tsx
git commit -m "feat(editor): PanelDock resizable column + drag handle"
```

---

### Task 4: Convert the six panel shells to dock-fill

**What:** Replace each panel's self-managed `w-80 ↔ w-0` width with `w-full ↔ hidden` so the `PanelDock` controls width. Inactive panels use `hidden` (`display:none`) — they stay mounted (transient state preserved) but take no space. Keep `border-l border-border` and background; drop `transition-all`/`w-0` width animation (the dock animates now).

**Files (exact current → new string per file):**

- `IssuesPanel.tsx:130-135` — current block:
  ```
  : `flex shrink-0 flex-col border-l border-border bg-background transition-all duration-200 ${
      isExpanded ? "w-80" : "w-0 border-l-0"
    } overflow-hidden`
  ```
  new:
  ```
  : `flex flex-col border-l border-border bg-background overflow-hidden ${
      isExpanded ? "w-full flex-1" : "hidden"
    }`
  ```
- `GlossaryPanel.tsx:98`, `WordListPanel.tsx:95`, `ReviewLogPanel.tsx:61`, `VersionHistoryPanel.tsx:79` — each has the identical `isExpanded ? "w-80" : "w-0 border-l-0"` inside a `transition-all` shell. Apply the same transform: shell loses `transition-all duration-200`, ternary becomes `isExpanded ? "w-full flex-1" : "hidden"`.
- `proofread/ProposalRail.tsx:169` — current `isExpanded ? "w-80 border-l border-border" : "w-0"` → `isExpanded ? "w-full flex-1 border-l border-border" : "hidden"`.

- [ ] **Step 1: Update the ProposalRail docked-collapse test to the new contract (test-first)**

In `packages/skrebe-web/src/components/proofread/__tests__/ProposalRail.test.tsx:239-256`, replace the `w-0`/`w-80` assertions:

```tsx
it("docked variant is hidden when isExpanded=false (matches sibling panels)", () => {
  const { container } = render(
    <ProposalRail {...dockedProps} isExpanded={false} />
  );
  const aside = container.querySelector("aside");
  expect(aside?.className ?? "").toMatch(/hidden/);
  expect(aside?.className ?? "").not.toMatch(/w-80\b/);
});
```

(Keep the surrounding `dockedProps` setup as-is; only the assertion body changes. If the expanded-state test nearby asserts `w-80`, update it to `w-full`.)

- [ ] **Step 2: Run the test to verify it fails**

Run: `cd packages/skrebe-web && npx vitest run src/components/proofread/__tests__/ProposalRail.test.tsx`
Expected: FAIL — the rail still renders `w-0`, not `hidden`.

- [ ] **Step 3: Apply the six shell edits**

Edit each of the six files per the "current → new string" table above.

- [ ] **Step 4: Run the panel test suites to verify they pass**

Run: `cd packages/skrebe-web && npx vitest run src/components/proofread/__tests__/ProposalRail.test.tsx src/components/__tests__/ src/components/Dictionary/__tests__/`
Expected: PASS. If any other panel test asserts `w-80`/`w-0`, update it to `w-full`/`hidden` and re-run.

- [ ] **Step 5: Commit**

```bash
git add packages/skrebe-web/src/components/IssuesPanel.tsx packages/skrebe-web/src/components/GlossaryPanel.tsx packages/skrebe-web/src/components/WordListPanel.tsx packages/skrebe-web/src/components/ReviewLogPanel.tsx packages/skrebe-web/src/components/VersionHistoryPanel.tsx packages/skrebe-web/src/components/proofread/ProposalRail.tsx packages/skrebe-web/src/components/proofread/__tests__/ProposalRail.test.tsx
git commit -m "refactor(editor): panels fill PanelDock (w-full/hidden) instead of self-sizing"
```

---

### Task 5: Wire `PanelDock` into the editor page

**Files:**

- Modify: `packages/skrebe-web/src/app/(app)/editor/[id]/page.tsx` (the `{!isMobile && (...)}` desktop block at ~2634-2736; add the hook near the other panel state at ~186).

**What:** Call `usePanelWidth()`, wrap the six desktop panels (NOT the strip) in `<PanelDock isOpen={activeRightPanel !== "none"} width={width} onWidthChange={setWidth}>`. The strip stays a sibling to the dock's right. The canvas (`EditorView`) is already `flex-1`, so closing a panel flows width into the document automatically.

- [ ] **Step 1: Add the hook call**

Near the panel state (around line 186, after `const [activeRightPanel, setActiveRightPanel] = useState<RightPanel>("none");`), add:

```tsx
const { width: panelWidth, setWidth: setPanelWidth } = usePanelWidth();
```

And add the import with the other component imports:

```tsx
import { usePanelWidth } from "@/hooks/usePanelWidth";
import { PanelDock } from "@/components/PanelDock";
```

- [ ] **Step 2: Wrap the six desktop panels in `PanelDock`**

In the `{!isMobile && (<> ... </>)}` block (lines ~2634-2736), wrap the six panel components (`IssuesPanel`, `ProposalRail`, `VersionHistoryPanel`, `ReviewLogPanel`, `GlossaryPanel`, `WordListPanel`) in a `PanelDock`, leaving `<PanelIconStrip … />` as a sibling AFTER the dock:

```tsx
{
  !isMobile && (
    <>
      <PanelDock
        isOpen={activeRightPanel !== "none"}
        width={panelWidth}
        onWidthChange={setPanelWidth}
      >
        <IssuesPanel /* …existing props unchanged… */ />
        <ProposalRail docked /* …existing props unchanged… */ />
        <VersionHistoryPanel /* …existing props unchanged… */ />
        <ReviewLogPanel /* …existing props unchanged… */ />
        <GlossaryPanel /* …existing props unchanged… */ />
        <WordListPanel /* …existing props unchanged… */ />
      </PanelDock>
      <PanelIconStrip /* …existing props unchanged… */ />
    </>
  );
}
```

(Keep every panel's existing prop list exactly as it is today — only the wrapping `<PanelDock>` and indentation change.)

- [ ] **Step 3: Typecheck**

Run: `cd packages/skrebe-web && npx tsc --noEmit`
Expected: PASS (no type errors).

- [ ] **Step 4: Manual/visual verification via dev server**

Run: `pnpm dev:web` (port 3001). Open a document editor. Verify:

1. Opening a panel shows it at ~420px with a drag handle on its left border.
2. Dragging the handle resizes 280–480px; the document canvas reflows.
3. Reloading the page restores the chosen width.
4. Closing the panel collapses the dock to 0 and the canvas fills the width.
5. Only one panel shows at a time; switching panels keeps the width.

- [ ] **Step 5: Commit**

```bash
git add "packages/skrebe-web/src/app/(app)/editor/[id]/page.tsx"
git commit -m "feat(editor): mount resizable PanelDock around docked panels"
```

---

### Task 6: Activity-strip restyle to spec

**Files:**

- Modify: `packages/skrebe-web/src/components/PanelIconStrip.tsx` (button active state ~130-147; badge ~138-146)
- Modify: `packages/skrebe-web/src/components/__tests__/PanelIconStrip.test.tsx:118-125`

**What (per handoff "The Activity Strip"):** Active button = 10% primary wash + `text-primary` + `shadow-[inset_2px_0_0_var(--primary)]`, radius `9px`, size `38×38`. Count badge = gold/accent pill: `bg-[oklch(from_var(--accent)_l_c_h_/_0.9)] text-accent-foreground`, `text-[9px] font-bold`, `min-w-[15px] h-[15px] rounded-full`. **Tradeoff:** this replaces the per-severity badge color with uniform gold, per the handoff.

- [ ] **Step 1: Update the strip active-state test (test-first)**

In `PanelIconStrip.test.tsx:118-125`, replace:

```tsx
it("highlights the active panel (inset bar + primary wash + text-primary)", () => {
  render(<PanelIconStrip {...defaultProps} activePanel="proofread" />);
  const btn = screen.getByLabelText("Toggle Proofread panel");
  expect(btn.getAttribute("aria-pressed")).toBe("true");
  expect(btn.className).toContain("text-primary");
  expect(btn.className).toContain("shadow-[inset_2px_0_0_var(--primary)]");
});
```

- [ ] **Step 2: Run the test to verify it fails**

Run: `cd packages/skrebe-web && npx vitest run src/components/__tests__/PanelIconStrip.test.tsx`
Expected: FAIL — button still uses `border-primary`, not the inset-shadow class.

- [ ] **Step 3: Update the button + badge classes**

Replace the `renderItem` button `className` active/inactive branch (currently `border-l-2` based) with:

```tsx
        className={`group/icon relative flex h-[38px] w-[38px] cursor-pointer items-center justify-center rounded-[9px] transition-colors ${
          isActive
            ? "bg-[oklch(from_var(--primary)_l_c_h_/_0.1)] text-primary shadow-[inset_2px_0_0_var(--primary)]"
            : "text-foreground-muted hover:bg-background-tertiary hover:text-foreground"
        }`}
```

Replace the badge `<span>` className with the gold pill (drop the `BADGE_SEVERITY_STYLES`/`BADGE_DEFAULT_STYLE` lookup and the unused imports):

```tsx
<span className="absolute -top-0.5 -right-0.5 inline-flex h-[15px] min-w-[15px] items-center justify-center rounded-full bg-[oklch(from_var(--accent)_l_c_h_/_0.9)] px-1 text-[9px] font-bold text-accent-foreground">
  {badge.count > 99 ? "99+" : badge.count}
</span>
```

(Simplify `BadgeInfo` to `{ count: number }` and drop `severity`/the `badge-styles` import if it becomes unused. The `getBadge` switch can return `{ count }` directly.)

- [ ] **Step 4: Run the strip tests to verify they pass**

Run: `cd packages/skrebe-web && npx vitest run src/components/__tests__/PanelIconStrip.test.tsx`
Expected: PASS (9 tests; the separator/badge-count tests are unaffected).

- [ ] **Step 5: Commit**

```bash
git add packages/skrebe-web/src/components/PanelIconStrip.tsx packages/skrebe-web/src/components/__tests__/PanelIconStrip.test.tsx
git commit -m "feat(editor): activity-strip active state + gold count badges to spec"
```

---

### Task 7: Feature B — unified reading measure on the manuscript card

**Files:**

- Modify: `packages/skrebe-web/src/components/SplitView.tsx:566`

**What:** Cap the monolingual rendered card at the unified reading measure so prose targets ~70ch instead of a fixed 760px, and so it grows toward ~832px as the canvas widens. Source view (edge-to-edge / fully fluid) and bilingual split (fills width) are unchanged and already satisfy Feature B via the dock.

- [ ] **Step 1: Apply the max-width change**

In `SplitView.tsx:566`, change:

```
<div className="mx-auto flex w-full max-w-[760px] flex-col overflow-hidden rounded-xl border border-border bg-card shadow-sm">
```

to:

```
<div className="mx-auto flex w-full max-w-[clamp(46rem,70ch,52rem)] flex-col overflow-hidden rounded-xl border border-border bg-card shadow-sm">
```

- [ ] **Step 2: Typecheck + targeted SplitView/editor tests**

Run: `cd packages/skrebe-web && npx tsc --noEmit && npx vitest run src/components/__tests__/`
Expected: PASS. (If a SplitView test pins `max-w-[760px]`, update it to the clamp string.)

- [ ] **Step 3: Visual verification**

On the dev server, open a monolingual document. Confirm: prose card reads at ~70ch; widening the window (panel closed) grows the card up to ~832px then holds; switching to source view (`</>`) is edge-to-edge.

- [ ] **Step 4: Commit**

```bash
git add packages/skrebe-web/src/components/SplitView.tsx
git commit -m "feat(editor): unify monolingual card to ~70ch reading measure (Feature B)"
```

---

### Task 8: Full quality gates + visual smoke

- [ ] **Step 1: Lint + typecheck + web tests**

Run: `cd packages/skrebe-web && pnpm lint && npx tsc --noEmit && pnpm test:web`
Expected: all PASS, zero lint errors. Fix any fallout before proceeding.

- [ ] **Step 2: Playwright visual smoke (use the `playwright:playwright-cli` skill)**

On `localhost:3001`, capture the editor at three widths (1280, 1440, 1680) with a panel open and closed. Verify: resizable handle, fluid canvas reclaim on close, restored width after reload, restyled active strip + gold badge.

- [ ] **Step 3: Commit any test/snapshot updates**

```bash
git add -A
git commit -m "test(editor): quality gates + visual smoke for resizable panel + fluid canvas"
```

---

## Self-Review

- **Spec coverage (Feature A):** clamp/default + drag math (Task 1), persistence (Task 2), handle + indicator + hover wash + pointer capture + dock animation (Task 3), wiring so the canvas reflows (Task 5), no-truncation follows from panels widening (Tasks 4–5; panel titles already `white-space: normal` in their bodies). ✓
- **Spec coverage (Feature B):** fluid canvas (free via `flex-1` + dock), unified reading measure on rendered card (Task 7); code view fully-fluid edge-to-edge (existing, documented as in-spec); bilingual fills width (existing). ✓
- **Spec coverage (Activity Strip):** active inset-bar + 10% wash + `text-primary`, 38×38/9px, gold count badge (Task 6). ✓
- **Out of scope (correctly excluded):** Option C dual-pane/chooser/pairing, Option D, F7 empty-state — none implemented. ✓
- **Type consistency:** `clampPanelWidth`/`nextWidthFromDrag`/`PANEL_WIDTH_DEFAULT` defined in Task 1 and consumed unchanged in Tasks 2–3; `usePanelWidth` returns `{ width, setWidth }` consumed in Task 5; `PanelDock` props `{ isOpen, width, onWidthChange, children }` consistent across Tasks 3 and 5. ✓
- **Placeholder scan:** none — all code blocks are concrete; panel-prop ellipses in Task 5 explicitly mean "unchanged existing props." ✓
- **Known follow-ups (not blockers):** (1) close-animation is dock-collapse with the panel hiding instantly — smoothing it (keep panel visible until `transitionend`) is polish; (2) gold count badge drops per-severity color — revisit if the team wants severity back; (3) `prefers-reduced-motion` should disable the dock width transition — add if not already covered by a global media rule.
