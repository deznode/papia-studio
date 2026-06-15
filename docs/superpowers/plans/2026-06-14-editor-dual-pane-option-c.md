# Editor Panel — Opt-in Dual-Pane (Option C) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Let a user open a _second_ reference panel beside the primary editor panel — a deliberate, opt-in dual-pane — gated to viewports ≥1440px, restricted to one Action panel + one Reference panel, toggled by a split button in the panel header.

**Architecture:** Add a `secondaryPanel` state alongside the existing `activeRightPanel` in the editor page. A new fixed-320px `SecondaryPanelDock` renders between the existing (resizable) `PanelDock` and the `PanelIconStrip`, hosting either the **"Open beside" chooser** or the single selected secondary panel. The allowed pairings and all transitions live in pure, unit-tested helper modules (`panel-companions.ts`, `dual-pane.ts`) mirroring the existing `panel-width.ts` pure-helper pattern. The split button is a `PanelDock`-owned absolutely-positioned control (like the resize handle already is), shown only when `canSplit`. A new `useViewportAtLeast(1440)` hook mirrors the shipped `useIsMobile` `matchMedia` pattern.

**Tech Stack:** Next.js 15 / React 19 (strict), TypeScript, Tailwind CSS 4 (oklch design tokens), Vitest + Testing Library, `lucide-react`.

**Scope:** Option C **only**. Features A (resizable panel) and B (fluid canvas) already shipped in PR #142 and are untouched. Mobile (`isMobile` / BottomSheet) paths are untouched — dual-pane is desktop ≥1440px only. Per the user decision (2026-06-14), there is **no separate build/settings feature-flag layer**: the capability is always available at ≥1440px and switched on purely by the split button (`canSplit = viewportWidth >= 1440`).

**Source of truth:** `.claude-design/design_handoff_panel_system/README.md` — "Feature C — Opt-in dual-pane", "The Activity Strip", "State Management", "Design Tokens". The `.dc.html` prototypes (`Option C — Panel Pairings.dc.html`, `SkrebeEditor.dc.html`) are design references — do **not** copy their `support.js` runtime.

---

## Key decisions (locked before writing)

1. **Codebase panel keys, not README keys.** The README writes `dictionary`; the code's panel key for the Dictionary panel is **`wordlist`**. The Review Log key is **`reviewlog`**. The companion map and all code use the codebase keys. `PanelKey = Exclude<RightPanel, "none">` = `issues | proofread | history | glossary | wordlist | reviewlog`.

2. **Action vs Reference classification (drives pairing):**
   - **Action** (primary-capable, you change the draft): `issues`, `proofread`, `reviewlog`.
   - **Reference** (secondary-capable, you consult): `glossary`, `wordlist`.
   - **`history` is solo** — never offered in any pairing.
   - A valid pair is exactly one Action + one Reference (in either primary/secondary role). Companion map:
     `issues → [wordlist, glossary]`, `proofread → [wordlist, glossary]`, `reviewlog → [wordlist, glossary]`, `glossary → [issues, proofread]`, `wordlist → [issues, proofread]`, `history → []`.

3. **Two sibling docks; secondary is conditionally rendered (not always-mounted).** The existing `PanelDock` (all six panels always mounted, shown by `isExpanded === activeRightPanel`, resizable — the shipped A behaviour) is **structurally unchanged**. A new `SecondaryPanelDock` (fixed 320px) renders to its right and conditionally renders **only** the currently-selected secondary panel (or the chooser). Consequence: the one panel that is the secondary is briefly mounted twice (hidden in `PanelDock`, visible in the secondary dock); the other four are not double-mounted. **Tradeoff:** promoting the secondary to primary (on primary close) re-mounts that panel, so its transient UI state (scroll, filter) resets. Acceptable for an opt-in power feature; noted as a known limitation.

4. **Split button is `PanelDock`-owned and absolutely positioned**, like the resize handle — not threaded into all six panel headers. It sits in the panel header band (top-right, just left of each panel's own close ✕, which is uniformly at `h-9` `px-4`). Shown only when `canSplit && companionsOf(activeRightPanel).length > 0` (i.e. ≥1440px and the primary is pairable — excludes `history` and `none`).

5. **`canSplit = useViewportAtLeast(1440)`.** No env var, no Dexie setting, no module constant. If the viewport drops below 1440 while a secondary is open, the secondary is force-closed via an effect.

6. **Secondary is session-only, never persisted.** The editor always opens single-pane (`secondaryPanel = null`). The README is explicit: dual-pane is deliberately opted into each time. (Contrast with `panelWidth`, which _is_ persisted — that is Feature A and unchanged.)

7. **Secondary pane is fixed 320px; primary stays resizable.** Per the handoff's "on very wide screens you may let the primary stay resizable (A) and keep the secondary fixed 320."

## File Structure

**Create:**

- `packages/skrebe-web/src/lib/editor/panel-companions.ts` — pure: `ACTION_PANELS`, `REFERENCE_PANELS`, `companionsOf`, `isValidPair`, `canBeSecondary`, plus display maps `PANEL_LABELS`, `COMPANION_REASONS`.
- `packages/skrebe-web/src/lib/editor/__tests__/panel-companions.test.ts`
- `packages/skrebe-web/src/lib/editor/dual-pane.ts` — pure transition helpers: `SecondaryState` type, `reconcileSecondary`, `promoteOnPrimaryClose`, `toggleSplit`.
- `packages/skrebe-web/src/lib/editor/__tests__/dual-pane.test.ts`
- `packages/skrebe-web/src/hooks/useViewportAtLeast.ts` — `matchMedia` min-width hook (mirror of `useIsMobile`).
- `packages/skrebe-web/src/hooks/__tests__/useViewportAtLeast.test.ts`
- `packages/skrebe-web/src/components/OpenBesideChooser.tsx` — the chooser UI rendered in the secondary slot.
- `packages/skrebe-web/src/components/__tests__/OpenBesideChooser.test.tsx`
- `packages/skrebe-web/src/components/SecondaryPanelDock.tsx` — fixed-320 wrapper for the secondary slot.
- `packages/skrebe-web/src/components/__tests__/SecondaryPanelDock.test.tsx`

**Modify:**

- `packages/skrebe-web/src/components/PanelDock.tsx` — add `canSplit`, `isSplitOpen`, `onToggleSplit` props + the split button.
- `packages/skrebe-web/src/components/__tests__/PanelDock.test.tsx` — split-button render/behaviour assertions.
- `packages/skrebe-web/src/components/PanelIconStrip.tsx` — add `secondaryPanel` prop; both primary and secondary show the active inset-bar treatment.
- `packages/skrebe-web/src/components/__tests__/PanelIconStrip.test.tsx` — dual-active assertions.
- `packages/skrebe-web/src/app/(app)/editor/[id]/page.tsx` — `secondaryPanel` state, `canSplit`, render `SecondaryPanelDock`, wire split/chooser/promote/close/reconcile handlers, pass `secondaryPanel` to the strip.
- `CLAUDE.md` — one line under the `/editor/[id]` route description noting Option C dual-pane.

---

## Task 1: Companion map + classification (pure)

**Files:**

- Create: `packages/skrebe-web/src/lib/editor/panel-companions.ts`
- Test: `packages/skrebe-web/src/lib/editor/__tests__/panel-companions.test.ts`

- [ ] **Step 1: Write the failing test**

```ts
// packages/skrebe-web/src/lib/editor/__tests__/panel-companions.test.ts
import { describe, it, expect } from "vitest";
import {
  companionsOf,
  isValidPair,
  canBeSecondary,
  PANEL_LABELS,
  COMPANION_REASONS,
} from "@/lib/editor/panel-companions";

describe("panel-companions", () => {
  it("offers references for action panels", () => {
    expect(companionsOf("issues")).toEqual(["wordlist", "glossary"]);
    expect(companionsOf("proofread")).toEqual(["wordlist", "glossary"]);
    expect(companionsOf("reviewlog")).toEqual(["wordlist", "glossary"]);
  });

  it("offers actions for reference panels", () => {
    expect(companionsOf("glossary")).toEqual(["issues", "proofread"]);
    expect(companionsOf("wordlist")).toEqual(["issues", "proofread"]);
  });

  it("treats history as solo", () => {
    expect(companionsOf("history")).toEqual([]);
    expect(isValidPair("history", "glossary")).toBe(false);
    expect(isValidPair("glossary", "history")).toBe(false);
  });

  it("validates action+reference pairs in either role", () => {
    expect(isValidPair("issues", "glossary")).toBe(true);
    expect(isValidPair("glossary", "issues")).toBe(true);
    expect(isValidPair("issues", "proofread")).toBe(false); // action+action
    expect(isValidPair("glossary", "wordlist")).toBe(false); // reference+reference
    expect(isValidPair("issues", "issues")).toBe(false); // same panel
  });

  it("canBeSecondary returns the companions check against a primary", () => {
    expect(canBeSecondary("issues", "glossary")).toBe(true);
    expect(canBeSecondary("issues", "reviewlog")).toBe(false);
  });

  it("exposes labels and reasons used by the chooser", () => {
    expect(PANEL_LABELS.wordlist).toBe("Dictionary");
    expect(PANEL_LABELS.reviewlog).toBe("Review Log");
    expect(COMPANION_REASONS.wordlist).toBe("Look up the right word");
    expect(COMPANION_REASONS.glossary).toBe("Keep terms consistent");
    expect(COMPANION_REASONS.issues).toBe("See what to fix");
    expect(COMPANION_REASONS.proofread).toBe("Apply spelling fixes");
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `pnpm -C packages/skrebe-web test:web -- panel-companions`
Expected: FAIL — `Cannot find module '@/lib/editor/panel-companions'`.

- [ ] **Step 3: Write minimal implementation**

```ts
// packages/skrebe-web/src/lib/editor/panel-companions.ts
import type { RightPanel } from "@/types";

/** Every dockable panel (the strip icons), excluding the "none"/closed state. */
export type PanelKey = Exclude<RightPanel, "none">;

/**
 * Option C pairing rules (design handoff "Feature C"). A valid dual-pane is
 * exactly one Action panel (you change the draft) + one Reference panel (you
 * consult it), in either primary/secondary role. `history` is solo.
 */
export const ACTION_PANELS = ["issues", "proofread", "reviewlog"] as const;
export const REFERENCE_PANELS = ["glossary", "wordlist"] as const;

type ActionPanel = (typeof ACTION_PANELS)[number];
type ReferencePanel = (typeof REFERENCE_PANELS)[number];

const ACTION_SET = new Set<PanelKey>(ACTION_PANELS);
const REFERENCE_SET = new Set<PanelKey>(REFERENCE_PANELS);

function isAction(panel: PanelKey): panel is ActionPanel {
  return ACTION_SET.has(panel);
}
function isReference(panel: PanelKey): panel is ReferencePanel {
  return REFERENCE_SET.has(panel);
}

/** Panels that may sit beside `primary`. Empty for solo (`history`) panels. */
export function companionsOf(primary: PanelKey): PanelKey[] {
  if (isAction(primary)) return [...REFERENCE_PANELS];
  if (isReference(primary)) return [...ACTION_PANELS];
  return []; // history
}

/** True when {a, b} is a legal Action+Reference pair of two distinct panels. */
export function isValidPair(a: PanelKey, b: PanelKey): boolean {
  if (a === b) return false;
  return (isAction(a) && isReference(b)) || (isReference(a) && isAction(b));
}

/** Whether `candidate` may open as the secondary beside `primary`. */
export function canBeSecondary(
  primary: PanelKey,
  candidate: PanelKey
): boolean {
  return companionsOf(primary).includes(candidate);
}

/** Display names (the strip's Dictionary panel key is `wordlist`). */
export const PANEL_LABELS: Record<PanelKey, string> = {
  issues: "Issues",
  proofread: "Proofread",
  history: "History",
  glossary: "Glossary",
  wordlist: "Dictionary",
  reviewlog: "Review Log",
};

/** One-line "why pair this" reasons shown in the chooser (handoff step 3). */
export const COMPANION_REASONS: Record<PanelKey, string> = {
  wordlist: "Look up the right word",
  glossary: "Keep terms consistent",
  issues: "See what to fix",
  proofread: "Apply spelling fixes",
  reviewlog: "Track accepted changes",
  history: "",
};
```

- [ ] **Step 4: Run test to verify it passes**

Run: `pnpm -C packages/skrebe-web test:web -- panel-companions`
Expected: PASS (6 tests).

- [ ] **Step 5: Commit**

```bash
git add packages/skrebe-web/src/lib/editor/panel-companions.ts packages/skrebe-web/src/lib/editor/__tests__/panel-companions.test.ts
git commit -m "feat(editor): Option C companion map + Action/Reference classification"
```

---

## Task 2: Dual-pane transition helpers (pure)

**Files:**

- Create: `packages/skrebe-web/src/lib/editor/dual-pane.ts`
- Test: `packages/skrebe-web/src/lib/editor/__tests__/dual-pane.test.ts`

- [ ] **Step 1: Write the failing test**

```ts
// packages/skrebe-web/src/lib/editor/__tests__/dual-pane.test.ts
import { describe, it, expect } from "vitest";
import {
  reconcileSecondary,
  promoteOnPrimaryClose,
  toggleSplit,
} from "@/lib/editor/dual-pane";

describe("dual-pane transitions", () => {
  describe("toggleSplit", () => {
    it("opens the chooser when nothing is beside", () => {
      expect(toggleSplit(null)).toBe("__choose");
    });
    it("closes the secondary (panel or chooser) when one is open", () => {
      expect(toggleSplit("glossary")).toBe(null);
      expect(toggleSplit("__choose")).toBe(null);
    });
  });

  describe("reconcileSecondary (primary changed)", () => {
    it("keeps a still-compatible secondary", () => {
      expect(reconcileSecondary("proofread", "glossary")).toBe("glossary");
    });
    it("drops a now-incompatible secondary", () => {
      // new primary glossary is a reference; glossary secondary would be ref+ref
      expect(reconcileSecondary("glossary", "wordlist")).toBe(null);
    });
    it("drops the secondary when the new primary equals it", () => {
      expect(reconcileSecondary("glossary", "glossary")).toBe(null);
    });
    it("drops the chooser when the new primary cannot pair (history)", () => {
      expect(reconcileSecondary("history", "__choose")).toBe(null);
    });
    it("keeps the chooser when the new primary can still pair", () => {
      expect(reconcileSecondary("issues", "__choose")).toBe("__choose");
    });
    it("passes through null/none", () => {
      expect(reconcileSecondary("issues", null)).toBe(null);
      expect(reconcileSecondary("none", "glossary")).toBe(null);
    });
  });

  describe("promoteOnPrimaryClose", () => {
    it("promotes a real secondary panel to primary, clearing secondary", () => {
      expect(promoteOnPrimaryClose("glossary")).toEqual({
        primary: "glossary",
        secondary: null,
      });
    });
    it("closes everything when the secondary is the chooser or empty", () => {
      expect(promoteOnPrimaryClose("__choose")).toEqual({
        primary: "none",
        secondary: null,
      });
      expect(promoteOnPrimaryClose(null)).toEqual({
        primary: "none",
        secondary: null,
      });
    });
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `pnpm -C packages/skrebe-web test:web -- dual-pane`
Expected: FAIL — `Cannot find module '@/lib/editor/dual-pane'`.

- [ ] **Step 3: Write minimal implementation**

```ts
// packages/skrebe-web/src/lib/editor/dual-pane.ts
import type { RightPanel } from "@/types";
import { isValidPair, type PanelKey } from "@/lib/editor/panel-companions";

/** Secondary slot: a panel, the chooser placeholder, or nothing. */
export type SecondaryState = PanelKey | "__choose" | null;

function isPanelKey(value: SecondaryState): value is PanelKey {
  return value !== null && value !== "__choose";
}

/** Split button toggle: open the chooser, or close whatever is beside. */
export function toggleSplit(secondary: SecondaryState): SecondaryState {
  return secondary === null ? "__choose" : null;
}

/**
 * When the primary changes (strip click), keep the secondary only if it still
 * forms a valid pair with the new primary; otherwise drop it. The chooser
 * placeholder survives as long as the new primary can pair at all.
 */
export function reconcileSecondary(
  newPrimary: RightPanel,
  secondary: SecondaryState
): SecondaryState {
  if (secondary === null || newPrimary === "none") return null;
  if (secondary === "__choose") {
    // Keep the chooser only if the new primary still has companions.
    return isValidPair(newPrimary as PanelKey, firstAny(newPrimary))
      ? "__choose"
      : keepChooserIfPairable(newPrimary as PanelKey);
  }
  return isValidPair(newPrimary as PanelKey, secondary) ? secondary : null;
}

// Helpers kept tiny + explicit so the chooser-survival rule reads clearly.
function keepChooserIfPairable(primary: PanelKey): SecondaryState {
  // history → no companions → chooser cannot stand.
  return primary === "history" ? null : "__choose";
}
function firstAny(_p: RightPanel): PanelKey {
  // Unused sentinel for the readability of reconcileSecondary's chooser branch;
  // chooser survival is decided by keepChooserIfPairable, below.
  return "glossary";
}

/**
 * Closing the primary promotes a real secondary panel into the primary slot
 * (handoff step 6). A chooser/empty secondary just closes the whole region.
 */
export function promoteOnPrimaryClose(secondary: SecondaryState): {
  primary: RightPanel;
  secondary: null;
} {
  if (isPanelKey(secondary)) return { primary: secondary, secondary: null };
  return { primary: "none", secondary: null };
}
```

> **Implementer note:** the `firstAny`/`isValidPair` dance in the `"__choose"` branch above is awkward — simplify it. The intended rule is only: _the chooser survives iff the new primary is pairable_ (`companionsOf(newPrimary).length > 0`). Replace the whole `if (secondary === "__choose")` block with `return keepChooserIfPairable(newPrimary as PanelKey);` and delete `firstAny`. The test `"keeps the chooser when the new primary can still pair"` / `"drops the chooser when ... history"` pin this. Use `companionsOf(...).length > 0` from `panel-companions` rather than the hand-rolled `history` check if you prefer — both pass.

- [ ] **Step 4: Run test to verify it passes**

Run: `pnpm -C packages/skrebe-web test:web -- dual-pane`
Expected: PASS (all transitions). Apply the implementer note simplification before committing.

- [ ] **Step 5: Commit**

```bash
git add packages/skrebe-web/src/lib/editor/dual-pane.ts packages/skrebe-web/src/lib/editor/__tests__/dual-pane.test.ts
git commit -m "feat(editor): Option C dual-pane state transitions (reconcile/promote/toggle)"
```

---

## Task 3: `useViewportAtLeast` hook

**Files:**

- Create: `packages/skrebe-web/src/hooks/useViewportAtLeast.ts`
- Test: `packages/skrebe-web/src/hooks/__tests__/useViewportAtLeast.test.ts`

- [ ] **Step 1: Write the failing test**

```ts
// packages/skrebe-web/src/hooks/__tests__/useViewportAtLeast.test.ts
import { describe, it, expect, vi, beforeEach } from "vitest";
import { renderHook } from "@testing-library/react";
import { useViewportAtLeast } from "@/hooks/useViewportAtLeast";

function mockMatchMedia(matches: boolean) {
  vi.stubGlobal(
    "matchMedia",
    vi.fn().mockReturnValue({
      matches,
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
    })
  );
}

describe("useViewportAtLeast", () => {
  beforeEach(() => vi.unstubAllGlobals());

  it("queries a min-width media query for the given breakpoint", () => {
    const spy = vi.fn().mockReturnValue({
      matches: true,
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
    });
    vi.stubGlobal("matchMedia", spy);
    renderHook(() => useViewportAtLeast(1440));
    expect(spy).toHaveBeenCalledWith("(min-width: 1440px)");
  });

  it("returns true when the viewport meets the breakpoint", () => {
    mockMatchMedia(true);
    const { result } = renderHook(() => useViewportAtLeast(1440));
    expect(result.current).toBe(true);
  });

  it("returns false below the breakpoint", () => {
    mockMatchMedia(false);
    const { result } = renderHook(() => useViewportAtLeast(1440));
    expect(result.current).toBe(false);
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `pnpm -C packages/skrebe-web test:web -- useViewportAtLeast`
Expected: FAIL — `Cannot find module '@/hooks/useViewportAtLeast'`.

- [ ] **Step 3: Write minimal implementation**

```ts
// packages/skrebe-web/src/hooks/useViewportAtLeast.ts
import { useCallback, useSyncExternalStore } from "react";

/**
 * Reactive min-width breakpoint hook (mirror of useIsMobile). SSR-safe via
 * useSyncExternalStore — defaults to false on the server so the split
 * affordance never renders before hydration. Used to gate Option C dual-pane
 * to ≥1440px viewports.
 */
export function useViewportAtLeast(breakpoint: number): boolean {
  const query = `(min-width: ${breakpoint}px)`;

  const subscribe = useCallback(
    (callback: () => void) => {
      const mql = window.matchMedia(query);
      mql.addEventListener("change", callback);
      return () => mql.removeEventListener("change", callback);
    },
    [query]
  );

  const getSnapshot = useCallback(
    () => window.matchMedia(query).matches,
    [query]
  );

  return useSyncExternalStore(subscribe, getSnapshot, () => false);
}
```

- [ ] **Step 4: Run test to verify it passes**

Run: `pnpm -C packages/skrebe-web test:web -- useViewportAtLeast`
Expected: PASS (3 tests).

- [ ] **Step 5: Commit**

```bash
git add packages/skrebe-web/src/hooks/useViewportAtLeast.ts packages/skrebe-web/src/hooks/__tests__/useViewportAtLeast.test.ts
git commit -m "feat(editor): useViewportAtLeast(1440) gate hook for dual-pane"
```

---

## Task 4: Split button in `PanelDock`

**Files:**

- Modify: `packages/skrebe-web/src/components/PanelDock.tsx`
- Test: `packages/skrebe-web/src/components/__tests__/PanelDock.test.tsx`

The split button is a `PanelDock`-owned absolute control in the header band — like the resize handle. It is `Columns2` (`lucide-react`), 15px, sits at `right-9 top-0 h-9` (just left of every panel's own close ✕, which is at `px-4` right). Active (filled) when `isSplitOpen`.

- [ ] **Step 1: Write the failing test (append to existing suite)**

```tsx
// add to packages/skrebe-web/src/components/__tests__/PanelDock.test.tsx
import { describe, it, expect, vi } from "vitest";
import { render, screen, fireEvent } from "@testing-library/react";
import { PanelDock } from "@/components/PanelDock";

describe("PanelDock split button", () => {
  const base = { isOpen: true, width: 420, onWidthChange: vi.fn() };

  it("is hidden when canSplit is false", () => {
    render(
      <PanelDock
        {...base}
        canSplit={false}
        isSplitOpen={false}
        onToggleSplit={vi.fn()}
      >
        <div>panel</div>
      </PanelDock>
    );
    expect(
      screen.queryByRole("button", { name: /open a panel beside/i })
    ).toBeNull();
  });

  it("renders and fires onToggleSplit when canSplit is true", () => {
    const onToggleSplit = vi.fn();
    render(
      <PanelDock
        {...base}
        canSplit
        isSplitOpen={false}
        onToggleSplit={onToggleSplit}
      >
        <div>panel</div>
      </PanelDock>
    );
    const btn = screen.getByRole("button", { name: /open a panel beside/i });
    fireEvent.click(btn);
    expect(onToggleSplit).toHaveBeenCalledTimes(1);
  });

  it("marks the split button pressed when a secondary is open", () => {
    render(
      <PanelDock {...base} canSplit isSplitOpen onToggleSplit={vi.fn()}>
        <div>panel</div>
      </PanelDock>
    );
    expect(
      screen.getByRole("button", { name: /open a panel beside/i })
    ).toHaveAttribute("aria-pressed", "true");
  });

  it("never renders the split button when the dock is closed", () => {
    render(
      <PanelDock
        {...base}
        isOpen={false}
        canSplit
        isSplitOpen={false}
        onToggleSplit={vi.fn()}
      >
        <div>panel</div>
      </PanelDock>
    );
    expect(
      screen.queryByRole("button", { name: /open a panel beside/i })
    ).toBeNull();
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `pnpm -C packages/skrebe-web test:web -- PanelDock`
Expected: FAIL — `PanelDock` does not accept `canSplit` and renders no split button.

- [ ] **Step 3: Implement — extend PanelDock props + render the button**

In `packages/skrebe-web/src/components/PanelDock.tsx`, add the import and extend the interface + signature, then render the button inside the `{isOpen && ...}` region (alongside the resize handle). Full edited file:

```tsx
"use client";

import { useRef, useState, type ReactNode } from "react";
import { Columns2 } from "lucide-react";
import { nextWidthFromDrag } from "@/lib/editor/panel-width";

interface PanelDockProps {
  /** Whether a panel is currently docked (false → collapsed to 0 width). */
  isOpen: boolean;
  /** Persisted panel width in px (already clamped by the caller's hook). */
  width: number;
  /** Called once, on drag end, with the final (clamped) width to persist. */
  onWidthChange: (next: number) => void;
  /** Option C: show the split affordance (≥1440px and a pairable primary). */
  canSplit?: boolean;
  /** Option C: a secondary (panel or chooser) is currently open → active state. */
  isSplitOpen?: boolean;
  /** Option C: toggle the secondary slot (open chooser / close secondary). */
  onToggleSplit?: () => void;
  children: ReactNode;
}

/**
 * Right-edge resizable column that hosts the active editor panel (design
 * handoff Feature A). Owns the open/close width animation, the drag handle,
 * and — for Option C — the split button. The handle uses pointer capture, so
 * move/up events route back to it without any window-level listeners.
 */
export function PanelDock({
  isOpen,
  width,
  onWidthChange,
  canSplit = false,
  isSplitOpen = false,
  onToggleSplit,
  children,
}: PanelDockProps) {
  const dragRef = useRef<{ startX: number; startWidth: number } | null>(null);
  const [dragWidth, setDragWidth] = useState<number | null>(null);

  const [wasOpen, setWasOpen] = useState(isOpen);
  if (isOpen !== wasOpen) {
    setWasOpen(isOpen);
    if (!isOpen && dragWidth !== null) setDragWidth(null);
  }

  const onPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    e.preventDefault();
    dragRef.current = { startX: e.clientX, startWidth: width };
    setDragWidth(width);
    e.currentTarget.setPointerCapture?.(e.pointerId);
  };

  const onPointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    const drag = dragRef.current;
    if (!drag) return;
    setDragWidth(nextWidthFromDrag(drag.startWidth, drag.startX, e.clientX));
  };

  const endDrag = (e: React.PointerEvent<HTMLDivElement>) => {
    const drag = dragRef.current;
    if (!drag) return;
    dragRef.current = null;
    setDragWidth(null);
    onWidthChange(nextWidthFromDrag(drag.startWidth, drag.startX, e.clientX));
  };

  const cancelDrag = () => {
    const drag = dragRef.current;
    if (!drag) return;
    dragRef.current = null;
    setDragWidth(null);
    onWidthChange(drag.startWidth);
  };

  const isResizing = dragWidth !== null;
  const renderWidth = dragWidth ?? width;

  return (
    <div
      data-testid="panel-dock"
      className={`relative flex shrink-0 overflow-hidden ${
        isResizing ? "" : "transition-[width] duration-200 ease-out"
      }`}
      style={{ width: isOpen ? renderWidth : 0 }}
    >
      {isOpen && (
        <div
          role="separator"
          aria-orientation="vertical"
          aria-label="Resize panel"
          onPointerDown={onPointerDown}
          onPointerMove={onPointerMove}
          onPointerUp={endDrag}
          onPointerCancel={cancelDrag}
          className="group absolute top-0 bottom-0 left-[-4px] z-[6] flex w-[9px] cursor-col-resize justify-center hover:bg-[oklch(from_var(--primary)_l_c_h_/_0.06)]"
        >
          <span className="h-full w-[2px] bg-[oklch(from_var(--primary)_l_c_h_/_0.32)]" />
        </div>
      )}
      {isOpen && canSplit && onToggleSplit && (
        <button
          type="button"
          onClick={onToggleSplit}
          aria-pressed={isSplitOpen}
          aria-label="Open a panel beside this one"
          title="Open a panel beside this one"
          className={`absolute top-0 right-9 z-[7] my-1.5 flex h-6 w-6 items-center justify-center rounded-md transition-colors ${
            isSplitOpen
              ? "bg-[oklch(from_var(--primary)_l_c_h_/_0.1)] text-primary"
              : "text-foreground-muted hover:bg-background-secondary hover:text-foreground"
          }`}
        >
          <Columns2 className="h-[15px] w-[15px]" aria-hidden="true" />
        </button>
      )}
      {children}
    </div>
  );
}
```

- [ ] **Step 4: Run tests to verify they pass**

Run: `pnpm -C packages/skrebe-web test:web -- PanelDock`
Expected: PASS — existing resize tests still green, 4 new split-button tests green.

- [ ] **Step 5: Commit**

```bash
git add packages/skrebe-web/src/components/PanelDock.tsx packages/skrebe-web/src/components/__tests__/PanelDock.test.tsx
git commit -m "feat(editor): PanelDock split button (canSplit-gated, active when paired)"
```

---

## Task 5: `OpenBesideChooser` component

**Files:**

- Create: `packages/skrebe-web/src/components/OpenBesideChooser.tsx`
- Test: `packages/skrebe-web/src/components/__tests__/OpenBesideChooser.test.tsx`

Renders the chooser body (handoff step 3): `OPEN BESIDE` eyebrow, body copy "Pair **{Primary}** with a reference panel — only panels that work alongside it are offered.", then one option button per compatible companion (34×34 primary-muted icon tile + bold label + one-line reason).

- [ ] **Step 1: Write the failing test**

```tsx
// packages/skrebe-web/src/components/__tests__/OpenBesideChooser.test.tsx
import { describe, it, expect, vi } from "vitest";
import { render, screen, fireEvent } from "@testing-library/react";
import { OpenBesideChooser } from "@/components/OpenBesideChooser";

describe("OpenBesideChooser", () => {
  it("names the primary and offers only its companions", () => {
    render(
      <OpenBesideChooser primary="issues" onPick={vi.fn()} onClose={vi.fn()} />
    );
    expect(screen.getByText("OPEN BESIDE")).toBeInTheDocument();
    expect(screen.getByText(/Pair/)).toHaveTextContent("Issues");
    // issues → wordlist (Dictionary), glossary
    expect(
      screen.getByRole("button", { name: /Dictionary/ })
    ).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: /Glossary/ })
    ).toBeInTheDocument();
    // no action companion offered for an action primary
    expect(screen.queryByRole("button", { name: /Proofread/ })).toBeNull();
  });

  it("offers actions when a reference panel is primary", () => {
    render(
      <OpenBesideChooser
        primary="glossary"
        onPick={vi.fn()}
        onClose={vi.fn()}
      />
    );
    expect(screen.getByRole("button", { name: /Issues/ })).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: /Proofread/ })
    ).toBeInTheDocument();
  });

  it("fires onPick with the chosen companion key", () => {
    const onPick = vi.fn();
    render(
      <OpenBesideChooser primary="issues" onPick={onPick} onClose={vi.fn()} />
    );
    fireEvent.click(screen.getByRole("button", { name: /Dictionary/ }));
    expect(onPick).toHaveBeenCalledWith("wordlist");
  });

  it("fires onClose from the header close button", () => {
    const onClose = vi.fn();
    render(
      <OpenBesideChooser primary="issues" onPick={vi.fn()} onClose={onClose} />
    );
    fireEvent.click(screen.getByRole("button", { name: /close/i }));
    expect(onClose).toHaveBeenCalledTimes(1);
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `pnpm -C packages/skrebe-web test:web -- OpenBesideChooser`
Expected: FAIL — `Cannot find module '@/components/OpenBesideChooser'`.

- [ ] **Step 3: Write minimal implementation**

```tsx
// packages/skrebe-web/src/components/OpenBesideChooser.tsx
"use client";

import type { ReactNode } from "react";
import {
  X,
  TriangleAlert,
  Sparkles,
  ListChecks,
  Bookmark,
  BookOpen,
} from "lucide-react";
import {
  companionsOf,
  PANEL_LABELS,
  COMPANION_REASONS,
  type PanelKey,
} from "@/lib/editor/panel-companions";

const ICONS: Record<PanelKey, ReactNode> = {
  issues: <TriangleAlert className="h-[18px] w-[18px]" aria-hidden="true" />,
  proofread: <Sparkles className="h-[18px] w-[18px]" aria-hidden="true" />,
  reviewlog: <ListChecks className="h-[18px] w-[18px]" aria-hidden="true" />,
  glossary: <Bookmark className="h-[18px] w-[18px]" aria-hidden="true" />,
  wordlist: <BookOpen className="h-[18px] w-[18px]" aria-hidden="true" />,
  history: null,
};

interface OpenBesideChooserProps {
  primary: PanelKey;
  onPick: (companion: PanelKey) => void;
  onClose: () => void;
}

/**
 * Option C "Open beside" chooser (design handoff Feature C, step 3). Rendered
 * in the secondary slot when no companion is chosen yet. Offers only the
 * compatible companions of `primary` (one Action + one Reference rule).
 */
export function OpenBesideChooser({
  primary,
  onPick,
  onClose,
}: OpenBesideChooserProps) {
  const companions = companionsOf(primary);

  return (
    <div className="flex h-full w-full flex-col overflow-hidden bg-background">
      <div className="flex h-9 shrink-0 items-center justify-between border-b border-border px-4">
        <span className="text-[10px] font-bold tracking-[0.14em] text-foreground-faint uppercase">
          Open beside
        </span>
        <button
          type="button"
          onClick={onClose}
          aria-label="Close"
          title="Close"
          className="rounded p-1 text-foreground-muted transition-colors hover:bg-background-secondary hover:text-foreground"
        >
          <X className="h-4 w-4" aria-hidden="true" />
        </button>
      </div>

      <div className="flex-1 overflow-y-auto p-3">
        <p className="mb-3 px-1 text-[12.5px] leading-relaxed text-foreground-muted">
          Pair{" "}
          <span className="font-semibold text-foreground">
            {PANEL_LABELS[primary]}
          </span>{" "}
          with a reference panel — only panels that work alongside it are
          offered.
        </p>
        <div className="flex flex-col gap-2">
          {companions.map((key) => (
            <button
              key={key}
              type="button"
              onClick={() => onPick(key)}
              className="flex items-center gap-[11px] rounded-[10px] border border-border bg-card p-3 text-left transition-colors hover:border-[oklch(from_var(--primary)_l_c_h_/_0.4)] hover:bg-background-secondary"
            >
              <span className="flex h-[34px] w-[34px] shrink-0 items-center justify-center rounded-lg bg-[var(--primary-muted)] text-primary">
                {ICONS[key]}
              </span>
              <span className="flex min-w-0 flex-col">
                <span className="text-[14px] font-semibold text-foreground">
                  {PANEL_LABELS[key]}
                </span>
                <span className="text-[12.5px] text-foreground-muted">
                  {COMPANION_REASONS[key]}
                </span>
              </span>
            </button>
          ))}
        </div>
      </div>
    </div>
  );
}
```

- [ ] **Step 4: Run test to verify it passes**

Run: `pnpm -C packages/skrebe-web test:web -- OpenBesideChooser`
Expected: PASS (4 tests).

- [ ] **Step 5: Commit**

```bash
git add packages/skrebe-web/src/components/OpenBesideChooser.tsx packages/skrebe-web/src/components/__tests__/OpenBesideChooser.test.tsx
git commit -m "feat(editor): OpenBesideChooser companion picker for dual-pane"
```

---

## Task 6: `SecondaryPanelDock` wrapper

**Files:**

- Create: `packages/skrebe-web/src/components/SecondaryPanelDock.tsx`
- Test: `packages/skrebe-web/src/components/__tests__/SecondaryPanelDock.test.tsx`

A fixed-320px column (`border-left`) that renders its children (the chooser or the selected secondary panel). Kept deliberately thin — the page decides what to render inside; the dock only provides the sizing/border shell so the layout matches the handoff (`CANVAS | PRIMARY | SECONDARY | STRIP`).

- [ ] **Step 1: Write the failing test**

```tsx
// packages/skrebe-web/src/components/__tests__/SecondaryPanelDock.test.tsx
import { describe, it, expect } from "vitest";
import { render, screen } from "@testing-library/react";
import { SecondaryPanelDock } from "@/components/SecondaryPanelDock";

describe("SecondaryPanelDock", () => {
  it("renders its children inside a fixed-320 bordered column", () => {
    render(
      <SecondaryPanelDock>
        <div>secondary content</div>
      </SecondaryPanelDock>
    );
    const dock = screen.getByTestId("secondary-panel-dock");
    expect(dock).toHaveStyle({ width: "320px" });
    expect(dock.className).toContain("border-l");
    expect(screen.getByText("secondary content")).toBeInTheDocument();
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `pnpm -C packages/skrebe-web test:web -- SecondaryPanelDock`
Expected: FAIL — `Cannot find module '@/components/SecondaryPanelDock'`.

- [ ] **Step 3: Write minimal implementation**

```tsx
// packages/skrebe-web/src/components/SecondaryPanelDock.tsx
"use client";

import type { ReactNode } from "react";

/**
 * Fixed-320px secondary column for Option C dual-pane. Sits between the
 * resizable primary PanelDock and the activity strip. Thin by design — the
 * editor page chooses whether to render the chooser or the selected secondary
 * panel inside it.
 */
export function SecondaryPanelDock({ children }: { children: ReactNode }) {
  return (
    <div
      data-testid="secondary-panel-dock"
      className="flex shrink-0 flex-col overflow-hidden border-l border-border bg-background"
      style={{ width: 320 }}
    >
      {children}
    </div>
  );
}
```

- [ ] **Step 4: Run test to verify it passes**

Run: `pnpm -C packages/skrebe-web test:web -- SecondaryPanelDock`
Expected: PASS (1 test).

- [ ] **Step 5: Commit**

```bash
git add packages/skrebe-web/src/components/SecondaryPanelDock.tsx packages/skrebe-web/src/components/__tests__/SecondaryPanelDock.test.tsx
git commit -m "feat(editor): SecondaryPanelDock fixed-320 column for dual-pane"
```

---

## Task 7: `PanelIconStrip` dual active state

**Files:**

- Modify: `packages/skrebe-web/src/components/PanelIconStrip.tsx`
- Test: `packages/skrebe-web/src/components/__tests__/PanelIconStrip.test.tsx`

The strip must show the active inset-bar treatment for **both** the primary and the secondary (handoff step 8). Add an optional `secondaryPanel` prop; an icon is active when it equals either.

- [ ] **Step 1: Write the failing test (append to existing suite)**

```tsx
// add to packages/skrebe-web/src/components/__tests__/PanelIconStrip.test.tsx
import { describe, it, expect, vi } from "vitest";
import { render, screen } from "@testing-library/react";
import { PanelIconStrip } from "@/components/PanelIconStrip";

describe("PanelIconStrip dual active", () => {
  const base = {
    onTogglePanel: vi.fn(),
    issuesSummary: null,
    proofreadProposalCount: 0,
    versionCount: 0,
    reviewLogCount: 0,
    glossaryCount: 0,
    wordListCount: 0,
  };

  it("marks both primary and secondary icons pressed", () => {
    render(
      <PanelIconStrip
        {...base}
        activePanel="issues"
        secondaryPanel="glossary"
      />
    );
    expect(
      screen.getByRole("button", { name: /Toggle Issues/ })
    ).toHaveAttribute("aria-pressed", "true");
    expect(
      screen.getByRole("button", { name: /Toggle Glossary/ })
    ).toHaveAttribute("aria-pressed", "true");
    // an unrelated icon stays inactive
    expect(
      screen.getByRole("button", { name: /Toggle History/ })
    ).toHaveAttribute("aria-pressed", "false");
  });

  it("defaults to single-active when no secondary is passed", () => {
    render(<PanelIconStrip {...base} activePanel="issues" />);
    expect(
      screen.getByRole("button", { name: /Toggle Glossary/ })
    ).toHaveAttribute("aria-pressed", "false");
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `pnpm -C packages/skrebe-web test:web -- PanelIconStrip`
Expected: FAIL — `PanelIconStrip` does not accept `secondaryPanel`; only `activePanel` drives active state.

- [ ] **Step 3: Implement — add the prop + widen the active predicate**

In `packages/skrebe-web/src/components/PanelIconStrip.tsx`:

a) Extend the props interface (after `activePanel`):

```tsx
interface PanelIconStripProps {
  activePanel: RightPanel;
  /** Option C: the secondary pane's panel (also shown active). */
  secondaryPanel?: Exclude<RightPanel, "none"> | null;
  onTogglePanel: (panel: Exclude<RightPanel, "none">) => void;
  issuesSummary: CheckSummary | null;
  proofreadProposalCount: number;
  versionCount: number;
  reviewLogCount: number;
  glossaryCount: number;
  wordListCount: number;
}
```

b) Destructure `secondaryPanel = null` in the function signature alongside `activePanel`.

c) In `renderItem`, change the active check from:

```tsx
const isActive = activePanel === item.id;
```

to:

```tsx
const isActive = activePanel === item.id || secondaryPanel === item.id;
```

- [ ] **Step 4: Run tests to verify they pass**

Run: `pnpm -C packages/skrebe-web test:web -- PanelIconStrip`
Expected: PASS — existing single-active tests still green; 2 new dual-active tests green.

- [ ] **Step 5: Commit**

```bash
git add packages/skrebe-web/src/components/PanelIconStrip.tsx packages/skrebe-web/src/components/__tests__/PanelIconStrip.test.tsx
git commit -m "feat(editor): strip reflects both primary + secondary active panels"
```

---

## Task 8: Wire dual-pane into the editor page

**Files:**

- Modify: `packages/skrebe-web/src/app/(app)/editor/[id]/page.tsx`

This is the integration task. No new logic — it composes Tasks 1–7. Work in small edits and typecheck between them.

- [ ] **Step 1: Add imports + state + derived gating**

Near the other editor imports, add:

```tsx
import { SecondaryPanelDock } from "@/components/SecondaryPanelDock";
import { OpenBesideChooser } from "@/components/OpenBesideChooser";
import { useViewportAtLeast } from "@/hooks/useViewportAtLeast";
import { companionsOf, type PanelKey } from "@/lib/editor/panel-companions";
import {
  reconcileSecondary,
  promoteOnPrimaryClose,
  toggleSplit,
  type SecondaryState,
} from "@/lib/editor/dual-pane";
```

After the existing `const [activeRightPanel, setActiveRightPanel] = useState<RightPanel>("none");` line (page.tsx:188), add:

```tsx
const [secondaryPanel, setSecondaryPanel] = useState<SecondaryState>(null);
const isWide = useViewportAtLeast(1440);
// Split affordance shows only on wide viewports with a pairable primary.
const canSplit =
  isWide &&
  activeRightPanel !== "none" &&
  companionsOf(activeRightPanel as PanelKey).length > 0;
```

- [ ] **Step 2: Force-close the secondary when the viewport shrinks below 1440**

Add an effect near the other editor effects:

```tsx
// Dual-pane is ≥1440px only — drop the secondary if the window narrows.
useEffect(() => {
  if (!isWide && secondaryPanel !== null) setSecondaryPanel(null);
}, [isWide, secondaryPanel]);
```

- [ ] **Step 3: Replace the `togglePanel` handler to reconcile the secondary**

The current handler (page.tsx:1558) is:

```tsx
    (panel: Exclude<RightPanel, "none">) =>
      setActiveRightPanel((prev) => (prev === panel ? "none" : panel)),
```

Replace its body so closing the primary promotes the secondary, and switching the primary reconciles the secondary:

```tsx
    (panel: Exclude<RightPanel, "none">) =>
      setActiveRightPanel((prev) => {
        if (prev === panel) {
          // Closing the active primary → promote a real secondary, else close.
          const promoted = promoteOnPrimaryClose(secondaryPanel);
          setSecondaryPanel(promoted.secondary);
          return promoted.primary;
        }
        // Switching primary → keep the secondary only if still a valid pair.
        setSecondaryPanel((sec) => reconcileSecondary(panel, sec));
        return panel;
      }),
```

> Add `secondaryPanel` to this `useCallback`'s dependency array. (The `setSecondaryPanel` updater form reads the latest secondary, but `promoteOnPrimaryClose(secondaryPanel)` closes over it, so the dep is required.)

- [ ] **Step 4: Add split + chooser + secondary-close handlers**

Near the other panel handlers, add:

```tsx
const handleToggleSplit = useCallback(() => {
  setSecondaryPanel((sec) => toggleSplit(sec));
}, []);

const handlePickCompanion = useCallback((companion: PanelKey) => {
  setSecondaryPanel(companion);
}, []);

const handleCloseSecondary = useCallback(() => {
  setSecondaryPanel(null);
}, []);
```

- [ ] **Step 5: Render a secondary-panel switch helper**

Above the `return (`, add a helper that maps a `PanelKey` to its panel component for the secondary slot (full props, `isExpanded` forced true, close → `handleCloseSecondary`). Only the panels that can be secondary need cases (`glossary`, `wordlist`, `issues`, `proofread`, `reviewlog`); `history`/`none` never reach here:

```tsx
function renderSecondaryPanel(key: PanelKey) {
  switch (key) {
    case "glossary":
      return (
        <GlossaryPanel
          glossary={effectiveGlossary}
          isExpanded
          onToggleExpanded={handleCloseSecondary}
          onAdd={() => handleGlossaryAdd()}
          onEdit={handleGlossaryEdit}
          onDelete={handleGlossaryDelete}
          onImport={handleGlossaryImport}
          onExport={handleGlossaryExport}
          isImporting={isImportingGlossary}
        />
      );
    case "wordlist":
      return (
        <WordListPanel
          words={userWords}
          corrections={wordCorrections}
          isExpanded
          onToggleExpanded={handleCloseSecondary}
          onAdd={() => handleUserWordAdd()}
          onEdit={handleUserWordEdit}
          onDelete={handleUserWordDelete}
          onImport={handleUserWordImport}
          onExport={handleUserWordExport}
          isImporting={isImportingWordList}
        />
      );
    case "issues":
      return (
        <IssuesPanel
          annotations={annotations}
          summary={checkSummary}
          isExpanded
          onToggleExpanded={handleCloseSecondary}
          onNavigateToIssue={handleNavigateToIssue}
          activeAnnotationId={activeAnnotationId}
          targetText={bundle.target?.text ?? ""}
          getCandidates={getCandidates}
          isLoadingAI={isSuggestionLoading}
          hasFetchedAI={hasFetchedAI}
          onRequestAISuggestions={requestAISuggestions}
          onApplyCandidate={handleApplyCandidate}
          onDismissAnnotation={handleDismissAnnotation}
          onAddToWordList={handleAddToWordList}
          onProofreadParagraph={handleProofreadByAnnotation}
        />
      );
    case "reviewlog":
      return (
        <ReviewLogPanel
          events={reviewLogEvents}
          filter={reviewLogFilter}
          onFilterChange={setReviewLogFilter}
          stats={reviewLogStats}
          isExpanded
          onToggleExpanded={handleCloseSecondary}
        />
      );
    case "proofread":
      return (
        <ProposalRail
          docked
          isExpanded
          proposals={orderedProposals}
          anchors={proofreadAnchors}
          getStatus={proofread.getStatus}
          focusedId={proofread.state.activeId}
          selectedId={proofread.state.activeId}
          onClose={handleCloseSecondary}
          onAcceptAll={handleProofreadAcceptAll}
          onRejectAll={() => {
            proofread.rejectAll();
            handleCloseSecondary();
          }}
          onAccept={handleProofreadAccept}
          onIgnore={proofread.ignoreCard}
          onEditAndAccept={handleProofreadEditAndAccept}
          onRerun={handleProofreadRerun}
          onSelect={proofread.focus}
          hasRun={proofreadHasRun}
          isBusy={proofreadIsBusy}
          onRunWholeDocument={handleProofreadWholeDoc}
        />
      );
    default:
      return null;
  }
}
```

> **Verify ProposalRail double-mount safety** when running the smoke pass (Task 9): the primary `PanelDock` instance of `ProposalRail` stays mounted-but-hidden while a second instance renders here as the secondary. If the secondary instance misbehaves (duplicate anchors / CM6 contention), drop `proofread` from the reference-primary companions for v1 by returning `[...REFERENCE_PANELS].filter(...)` — but only if a real defect appears; the default keeps the README's full map.

- [ ] **Step 6: Pass split props to PanelDock + render SecondaryPanelDock**

In the desktop branch (page.tsx ~2640), add the three split props to the existing `<PanelDock>`:

```tsx
                <PanelDock
                  isOpen={activeRightPanel !== "none"}
                  width={panelWidth}
                  onWidthChange={setPanelWidth}
                  canSplit={canSplit}
                  isSplitOpen={secondaryPanel !== null}
                  onToggleSplit={handleToggleSplit}
                >
```

Immediately **after** the closing `</PanelDock>` and **before** `<PanelIconStrip ...>`, insert the secondary column:

```tsx
{
  secondaryPanel !== null && (
    <SecondaryPanelDock>
      {secondaryPanel === "__choose" ? (
        <OpenBesideChooser
          primary={activeRightPanel as PanelKey}
          onPick={handlePickCompanion}
          onClose={handleCloseSecondary}
        />
      ) : (
        renderSecondaryPanel(secondaryPanel)
      )}
    </SecondaryPanelDock>
  );
}
```

- [ ] **Step 7: Pass `secondaryPanel` to the strip**

On the existing `<PanelIconStrip ...>` (page.tsx ~2735), add:

```tsx
                  secondaryPanel={
                    secondaryPanel === "__choose" || secondaryPanel === null
                      ? null
                      : secondaryPanel
                  }
```

- [ ] **Step 8: Typecheck + run the editor page's existing tests**

Run: `pnpm -C packages/skrebe-web typecheck && pnpm -C packages/skrebe-web test:web -- editor`
Expected: typecheck clean; existing editor tests still pass (no behavioural regression to single-pane).

- [ ] **Step 9: Commit**

```bash
git add "packages/skrebe-web/src/app/(app)/editor/[id]/page.tsx"
git commit -m "feat(editor): wire Option C dual-pane (secondary state, chooser, promote/close/reconcile)"
```

---

## Task 9: Quality gates, smoke verification, docs

**Files:**

- Modify: `CLAUDE.md`

- [ ] **Step 1: Full quality gates**

Run: `pnpm -C packages/skrebe-web lint && pnpm -C packages/skrebe-web typecheck && pnpm -C packages/skrebe-web test:web`
Expected: all green. Fix any fallout before continuing.

- [ ] **Step 2: Playwright smoke at ≥1440px (use the `playwright:playwright-cli` skill)**

Start the dev server (`pnpm dev:web`, port 3001), open a draft in `/editor/[id]`, set viewport to **1680×1000**, open a panel (e.g. Issues), then walk the handoff interaction and screenshot each step:

1. Single-pane Issues open → the split (`Columns2`) button is visible in the panel header.
2. Click split → `OpenBesideChooser` appears in a 320px column; offers **Dictionary** + **Glossary** only (no action companions).
3. Pick **Glossary** → true dual-pane (Issues primary resizable, Glossary secondary 320); split button renders active; **both** Issues and Glossary icons show the inset active bar in the strip.
4. Close the **secondary** (its ✕) → back to single-pane Issues.
5. Re-open dual-pane, then close the **primary** (Issues ✕ / strip toggle) → Glossary is **promoted** to primary, secondary clears.
6. Switch primary to **History** while a secondary is open → secondary drops (history is solo); split button disappears.
7. Resize the browser to **1280px** → split button is gone and any open secondary closes.

Confirm ProposalRail-as-secondary works (set primary=Glossary, pick Proofread) — watch for the double-mount caveat from Task 8 Step 5.

- [ ] **Step 3: Update CLAUDE.md**

In the `/editor/[id]` route description, append one sentence:

```
On viewports ≥1440px the docked panel header shows a split (`Columns2`) button that opens an "Open beside" chooser, letting the user pin one Action panel (Issues/Proofread/Review Log) beside one Reference panel (Glossary/Dictionary) — opt-in dual-pane per the panel-system design handoff Feature C. Always opens single-pane; the choice is session-only.
```

- [ ] **Step 4: Commit + finish the branch**

```bash
git add CLAUDE.md
git commit -m "docs: note Option C dual-pane in editor route description"
```

Then use **superpowers:finishing-a-development-branch** to decide merge/PR.

---

## Self-Review

**Spec coverage (README "Feature C"):**

- Pairing rule (Action+Reference, history solo) → Task 1 (`panel-companions`). ✓
- Companion map exact entries → Task 1 tests. ✓
- Step 1 opens single-pane → Decision 6 + Task 8 (`secondaryPanel` defaults null). ✓
- Step 2 split button in header, left of close → Task 4 (`right-9`, `Columns2` 15px). ✓
- Step 3 chooser (OPEN BESIDE eyebrow, body copy, option cards w/ icon tile + reason) → Task 5. ✓
- Step 4 pick → dual-pane, split active → Task 5 `onPick` + Task 4 active state + Task 8 wiring. ✓
- Step 5 split-again closes secondary → Task 2 `toggleSplit` + Task 8 handler. ✓
- Step 6 close secondary → single; close primary → promote → Task 2 `promoteOnPrimaryClose` + Task 8 `togglePanel`. ✓
- Step 7 switch primary reconciles secondary → Task 2 `reconcileSecondary` + Task 8. ✓
- Step 8 strip reflects both → Task 7. ✓
- Gating ≥1440px (no flag, per user) → Task 3 + Task 8 `canSplit` + shrink effect. ✓
- Primary resizable + secondary fixed 320 → Decision 7, Task 6. ✓

**Placeholder scan:** No TODO/TBD; every code step has full code. The one soft spot — the awkward `firstAny`/chooser branch in `dual-pane.ts` Task 2 Step 3 — is called out with an explicit "Implementer note" giving the exact simplification, and the tests pin the behaviour either way.

**Type consistency:** `PanelKey = Exclude<RightPanel,"none">` used uniformly; `SecondaryState = PanelKey | "__choose" | null` defined in Task 2 and imported in Task 8; handler names (`handleToggleSplit`, `handlePickCompanion`, `handleCloseSecondary`, `renderSecondaryPanel`) consistent between Task 8 steps; companion keys are codebase keys (`wordlist`, `reviewlog`) throughout, not the README's `dictionary`.

**Known limitation (documented, not a gap):** promoting the secondary remounts that panel (Decision 3) → transient scroll/filter state resets. Acceptable for v1; revisit with a single-mount CSS-order layout if it becomes a complaint.
