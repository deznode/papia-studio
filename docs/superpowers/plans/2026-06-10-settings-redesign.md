# Skrebe Settings Redesign — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Replace the flat 10-section `/settings` scroll with a two-pane category model on desktop and a drill-in pattern on mobile, applying the high-fidelity control/feedback system from `design_handoff_settings_redesign/README.md`.

**Architecture:** Reuse the existing per-setting section components (each maps to one _group_ in the new IA) and the existing `SettingsContext`/`ThemeContext`/services. Add three missing primitives (`Segmented`, `Slider`, `ResponsiveSelect`+sheet), restyle the shared `SettingsCard`/`SettingsRow` to the spec (including mobile row-stacking), build a desktop two-pane shell and a mobile drill-in shell driven by a single category registry, and route between them with `useIsMobile(960)`. Save feedback becomes a calm constant header status + a transient sonner toast on every mutation.

**Tech Stack:** Next.js (App Router) · React 19 + TypeScript strict · Tailwind v4 with `oklch()` token system in `globals.css` · lucide-react · sonner (toasts) · Vitest + @testing-library/react (jsdom).

**Working branch:** `docs/056-settings-ux-audit` (per user instruction — implementation lands here).

**Source of truth:** `.claude-design/design_handoff_settings_redesign/README.md` (the handoff). All token values, sizes, and copy come from there. Every color resolves to an existing `--token`; use tokens (inline `style` for low-alpha `oklch(from var(--token) l c h / a)` tints).

---

## Documented decisions (spec vs. existing behavior)

These are intentional deviations from a literal reading of the prototype, preserved so the implementer doesn't "fix" them:

1. **TM fuzzy slider range stays `75–100` (step 5).** The handoff says `50–100`, but `min=75` is the current functional behavior of the TM matcher. Visual rendering is identical; we keep `75` to avoid changing match semantics.
2. **Autosave options stay `AUTOSAVE_OPTIONS`** from `lib/settings/types.ts` (Fast 500ms / Normal 1s / Relaxed 2s / Slow 5s / Disabled). The prototype's labels were illustrative.
3. **Reuse `AppHeader`** rather than the prototype's bespoke 56px header — app-wide brand/nav/user consistency. The "✓ All changes saved" status renders in its `actions` slot.
4. **Color theme row** = the existing `brandTheme` select, relabeled "Color theme" (options already match: Classic / DezNode Professional / Kabuverdianu / Atlantic).
5. **Provider list** is whatever `PROVIDER_CONFIGS` yields (includes On-device) — not hardcoded.

---

## File Structure

**New files:**

- `src/components/ui/Segmented.tsx` — generic 2+ segment toggle (extracted from the inline `DialectToggle` pattern).
- `src/components/ui/Slider.tsx` — styled range input + numeric value.
- `src/components/ui/SettingsSelectSheet.tsx` — mobile bottom-sheet option picker.
- `src/components/ui/ResponsiveSelect.tsx` — native `<select>` on desktop, sheet-opening button on mobile.
- `src/components/Settings/settingsIa.tsx` — category registry (4 categories → groups → metadata + live-subtitle selectors).
- `src/components/Settings/AppearanceDisplaySection.tsx` — "Display" group (line-numbers row, relocated from Editor).
- `src/components/Settings/LintingSection.tsx` — Advanced "Linting" group (spec-strict row, relocated from Quality).
- `src/components/Settings/SettingsDesktop.tsx` — two-pane shell.
- `src/components/Settings/SettingsMobile.tsx` — drill-in shell (home + detail).
- Tests: `src/components/ui/__tests__/Segmented.test.tsx`, `Slider.test.tsx`, `SettingsSelectSheet.test.tsx`, `src/components/Settings/__tests__/settingsIa.test.tsx`, `SettingsDesktop.test.tsx`, `SettingsMobile.test.tsx`.

**Modified files:**

- `src/components/Settings/SettingsCard.tsx` — restyle to spec; add `control`/`extra`/`stackOnMobile` to `SettingsRow`.
- `src/components/Settings/EditorSection.tsx` — remove line-numbers row; adopt `Segmented`/`ResponsiveSelect`.
- `src/components/Settings/QualitySection.tsx` — remove spec-strict row.
- `src/components/Settings/AppearanceSection.tsx` — relabel "Brand Theme"→"Color theme"; adopt `ResponsiveSelect`.
- `src/components/Settings/TranslationMemorySection.tsx` — adopt `Slider`; replace `confirm()` with `ConfirmDialog`; make Export/Import/Clear buttons (audit C1).
- `src/components/Settings/AIProviderSection.tsx` — adopt `ResponsiveSelect` for Provider/Model.
- `src/components/Settings/SettingsPage.tsx` — replace flat scroll with responsive shell switch + toast feedback.
- `src/components/Settings/index.ts` — export new sections.

---

## Task 1: `Segmented` primitive

**Files:**

- Create: `src/components/ui/Segmented.tsx`
- Test: `src/components/ui/__tests__/Segmented.test.tsx`

- [ ] **Step 1: Write the failing test**

```tsx
// @vitest-environment jsdom
import { describe, expect, it, vi } from "vitest";
import { render, fireEvent } from "@testing-library/react";
import { Segmented } from "../Segmented";

const OPTIONS = [
  { value: "a", label: "Alpha" },
  { value: "b", label: "Beta" },
] as const;

describe("Segmented", () => {
  it("renders one button per option and marks the active one", () => {
    const { getByRole } = render(
      <Segmented
        options={OPTIONS}
        value="a"
        onChange={() => {}}
        ariaLabel="Test"
      />
    );
    const group = getByRole("radiogroup", { name: "Test" });
    const buttons = Array.from(group.querySelectorAll("button"));
    expect(buttons.map((b) => b.textContent?.trim())).toEqual([
      "Alpha",
      "Beta",
    ]);
    expect(buttons[0]?.getAttribute("aria-checked")).toBe("true");
    expect(buttons[1]?.getAttribute("aria-checked")).toBe("false");
  });

  it("fires onChange with the value when an inactive segment is clicked", () => {
    const onChange = vi.fn();
    const { getByRole } = render(
      <Segmented
        options={OPTIONS}
        value="a"
        onChange={onChange}
        ariaLabel="Test"
      />
    );
    fireEvent.click(getByRole("radio", { name: "Beta" }));
    expect(onChange).toHaveBeenCalledWith("b");
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `pnpm -C packages/skrebe-web vitest run src/components/ui/__tests__/Segmented.test.tsx`
Expected: FAIL — `Cannot find module '../Segmented'`.

- [ ] **Step 3: Write the implementation**

```tsx
"use client";

import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

export interface SegmentedOption<T extends string> {
  value: T;
  label: string;
}

interface SegmentedProps<T extends string> {
  options: readonly SegmentedOption<T>[];
  value: T;
  onChange: (value: T) => void;
  ariaLabel: string;
  /** Stretch each segment to equal width (mobile full-width usage). */
  fullWidth?: boolean;
  className?: string;
}

/**
 * Generic segmented control (handoff "Segmented" spec). Track is
 * `--background-tertiary`; the selected segment is a `--primary` pill with
 * `--primary-foreground` text and a soft shadow. Replaces the bespoke
 * `DialectToggle` previously inlined in EditorSection.
 */
export function Segmented<T extends string>({
  options,
  value,
  onChange,
  ariaLabel,
  fullWidth = false,
  className,
}: SegmentedProps<T>): ReactNode {
  return (
    <div
      role="radiogroup"
      aria-label={ariaLabel}
      className={cn(
        "inline-flex rounded-lg bg-background-tertiary p-[3px]",
        fullWidth && "flex w-full",
        className
      )}
    >
      {options.map((opt) => {
        const selected = opt.value === value;
        return (
          <button
            key={opt.value}
            type="button"
            role="radio"
            aria-checked={selected}
            onClick={() => onChange(opt.value)}
            className={cn(
              "rounded-[7px] px-3 py-1.5 text-[13px] font-semibold transition-colors duration-150",
              fullWidth && "flex-1",
              selected
                ? "bg-primary text-primary-foreground shadow-sm"
                : "text-foreground-muted hover:text-foreground"
            )}
          >
            {opt.label}
          </button>
        );
      })}
    </div>
  );
}
```

- [ ] **Step 4: Run test to verify it passes**

Run: `pnpm -C packages/skrebe-web vitest run src/components/ui/__tests__/Segmented.test.tsx`
Expected: PASS (2 passing).

- [ ] **Step 5: Commit**

```bash
git add packages/skrebe-web/src/components/ui/Segmented.tsx packages/skrebe-web/src/components/ui/__tests__/Segmented.test.tsx
git commit -m "feat(skrebe-web): add generic Segmented control primitive"
```

---

## Task 2: `Slider` primitive

**Files:**

- Create: `src/components/ui/Slider.tsx`
- Test: `src/components/ui/__tests__/Slider.test.tsx`

- [ ] **Step 1: Write the failing test**

```tsx
// @vitest-environment jsdom
import { describe, expect, it, vi } from "vitest";
import { render, fireEvent } from "@testing-library/react";
import { Slider } from "../Slider";

describe("Slider", () => {
  it("renders the numeric value beside the track", () => {
    const { getByText, getByRole } = render(
      <Slider
        value={75}
        min={75}
        max={100}
        step={5}
        onChange={() => {}}
        ariaLabel="Threshold"
        suffix="%"
      />
    );
    expect(getByRole("slider", { name: "Threshold" })).toBeTruthy();
    expect(getByText("75%")).toBeTruthy();
  });

  it("fires onChange with the parsed number", () => {
    const onChange = vi.fn();
    const { getByRole } = render(
      <Slider
        value={75}
        min={75}
        max={100}
        step={5}
        onChange={onChange}
        ariaLabel="Threshold"
      />
    );
    fireEvent.change(getByRole("slider", { name: "Threshold" }), {
      target: { value: "90" },
    });
    expect(onChange).toHaveBeenCalledWith(90);
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `pnpm -C packages/skrebe-web vitest run src/components/ui/__tests__/Slider.test.tsx`
Expected: FAIL — `Cannot find module '../Slider'`.

- [ ] **Step 3: Write the implementation**

```tsx
"use client";

import type { ChangeEvent, ReactNode } from "react";
import { cn } from "@/lib/utils";

interface SliderProps {
  value: number;
  min: number;
  max: number;
  step: number;
  onChange: (value: number) => void;
  ariaLabel: string;
  /** Appended to the numeric readout, e.g. "%". */
  suffix?: string;
  className?: string;
}

/**
 * Styled range slider (handoff "Slider" spec): 6px track, `--primary` fill via
 * `accent-primary`, numeric value shown beside it in tabular figures. We keep
 * the native `<input type="range">` for accessibility and rely on `accent-color`
 * for the fill/knob tint (cross-browser, theme-tracking).
 */
export function Slider({
  value,
  min,
  max,
  step,
  onChange,
  ariaLabel,
  suffix = "",
  className,
}: SliderProps): ReactNode {
  const handleChange = (e: ChangeEvent<HTMLInputElement>): void => {
    onChange(Number(e.target.value));
  };

  return (
    <div className={cn("flex items-center gap-3", className)}>
      <input
        type="range"
        min={min}
        max={max}
        step={step}
        value={value}
        onChange={handleChange}
        aria-label={ariaLabel}
        className="h-1.5 w-28 cursor-pointer appearance-none rounded-full bg-background-tertiary accent-primary"
      />
      <span className="min-w-[3ch] text-right text-sm tabular-nums text-foreground-muted">
        {value}
        {suffix}
      </span>
    </div>
  );
}
```

- [ ] **Step 4: Run test to verify it passes**

Run: `pnpm -C packages/skrebe-web vitest run src/components/ui/__tests__/Slider.test.tsx`
Expected: PASS (2 passing).

- [ ] **Step 5: Commit**

```bash
git add packages/skrebe-web/src/components/ui/Slider.tsx packages/skrebe-web/src/components/ui/__tests__/Slider.test.tsx
git commit -m "feat(skrebe-web): add styled Slider primitive"
```

---

## Task 3: `SettingsSelectSheet` (mobile bottom-sheet picker)

**Files:**

- Create: `src/components/ui/SettingsSelectSheet.tsx`
- Test: `src/components/ui/__tests__/SettingsSelectSheet.test.tsx`

**Note:** This is a content-height picker distinct from the draggable `BottomSheet` (which is min-50%-height and drag-to-close). The handoff's picker is `max-height:78%`, anchored to the bottom with a grab handle, an uppercase title, a scrollable option list (selected option shows a primary check), and a full-width Cancel button.

- [ ] **Step 1: Write the failing test**

```tsx
// @vitest-environment jsdom
import { describe, expect, it, vi } from "vitest";
import { render, fireEvent } from "@testing-library/react";
import { SettingsSelectSheet } from "../SettingsSelectSheet";

const OPTIONS = [
  { value: "x", label: "Ex" },
  { value: "y", label: "Why" },
];

describe("SettingsSelectSheet", () => {
  it("renders options and marks the selected one with aria-selected", () => {
    const { getByRole } = render(
      <SettingsSelectSheet
        open
        title="Pick"
        options={OPTIONS}
        value="y"
        onSelect={() => {}}
        onClose={() => {}}
      />
    );
    expect(
      getByRole("option", { name: /Why/ }).getAttribute("aria-selected")
    ).toBe("true");
    expect(
      getByRole("option", { name: /Ex/ }).getAttribute("aria-selected")
    ).toBe("false");
  });

  it("calls onSelect then onClose when an option is tapped", () => {
    const onSelect = vi.fn();
    const onClose = vi.fn();
    const { getByRole } = render(
      <SettingsSelectSheet
        open
        title="Pick"
        options={OPTIONS}
        value="y"
        onSelect={onSelect}
        onClose={onClose}
      />
    );
    fireEvent.click(getByRole("option", { name: /Ex/ }));
    expect(onSelect).toHaveBeenCalledWith("x");
    expect(onClose).toHaveBeenCalled();
  });

  it("renders nothing when closed", () => {
    const { container } = render(
      <SettingsSelectSheet
        open={false}
        title="Pick"
        options={OPTIONS}
        value="y"
        onSelect={() => {}}
        onClose={() => {}}
      />
    );
    expect(container.firstChild).toBeNull();
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `pnpm -C packages/skrebe-web vitest run src/components/ui/__tests__/SettingsSelectSheet.test.tsx`
Expected: FAIL — `Cannot find module '../SettingsSelectSheet'`.

- [ ] **Step 3: Write the implementation**

```tsx
"use client";

import { useEffect, type ReactNode } from "react";
import { Check } from "lucide-react";
import { useBodyScrollLock } from "@/hooks/useBodyScrollLock";
import { cn } from "@/lib/utils";

export interface SelectSheetOption {
  value: string;
  label: string;
}

interface SettingsSelectSheetProps {
  open: boolean;
  title: string;
  options: readonly SelectSheetOption[];
  value: string;
  onSelect: (value: string) => void;
  onClose: () => void;
}

/**
 * Bottom-sheet option picker for mobile Selects (handoff "Bottom-sheet picker").
 * Scrim (tap to dismiss) + bottom-anchored sheet with a grab handle, uppercase
 * title, scrollable option list (selected = primary + trailing check), and a
 * full-width Cancel button. Selecting an option applies it and closes.
 */
export function SettingsSelectSheet({
  open,
  title,
  options,
  value,
  onSelect,
  onClose,
}: SettingsSelectSheetProps): ReactNode {
  useBodyScrollLock(open);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent): void => {
      if (e.key === "Escape") {
        e.preventDefault();
        onClose();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50">
      <div
        className="absolute inset-0 bg-[oklch(0_0_0/0.45)]"
        onClick={onClose}
        aria-hidden="true"
      />
      <div
        role="dialog"
        aria-modal="true"
        aria-label={title}
        className="absolute right-0 bottom-0 left-0 flex max-h-[78%] flex-col rounded-t-[22px] bg-background shadow-[0_-8px_30px_oklch(0_0_0/0.18)]"
      >
        <div className="flex justify-center py-3">
          <div className="h-[5px] w-10 rounded-full bg-foreground-faint/40" />
        </div>
        <p className="px-5 pb-2 text-[11px] font-bold tracking-[0.2em] text-foreground-faint uppercase">
          {title}
        </p>
        <ul role="listbox" className="flex-1 overflow-y-auto px-2 pb-2">
          {options.map((opt) => {
            const selected = opt.value === value;
            return (
              <li key={opt.value} role="presentation">
                <button
                  type="button"
                  role="option"
                  aria-selected={selected}
                  onClick={() => {
                    onSelect(opt.value);
                    onClose();
                  }}
                  className={cn(
                    "flex w-full items-center justify-between rounded-lg px-3 py-3 text-left text-base",
                    selected ? "font-semibold text-primary" : "text-foreground"
                  )}
                >
                  <span>{opt.label}</span>
                  {selected && (
                    <Check className="h-[19px] w-[19px] text-primary" />
                  )}
                </button>
              </li>
            );
          })}
        </ul>
        <div className="p-3">
          <button
            type="button"
            onClick={onClose}
            className="w-full rounded-xl bg-background-tertiary py-3 text-base font-semibold text-foreground"
          >
            Cancel
          </button>
        </div>
      </div>
    </div>
  );
}
```

- [ ] **Step 4: Run test to verify it passes**

Run: `pnpm -C packages/skrebe-web vitest run src/components/ui/__tests__/SettingsSelectSheet.test.tsx`
Expected: PASS (3 passing).

- [ ] **Step 5: Commit**

```bash
git add packages/skrebe-web/src/components/ui/SettingsSelectSheet.tsx packages/skrebe-web/src/components/ui/__tests__/SettingsSelectSheet.test.tsx
git commit -m "feat(skrebe-web): add mobile SettingsSelectSheet picker"
```

---

## Task 4: `ResponsiveSelect` (desktop native select / mobile sheet)

**Files:**

- Create: `src/components/ui/ResponsiveSelect.tsx`

**Note:** No new test file — exercised through the section/shell tests. It composes `useIsMobile` + `SettingsSelectSheet`.

- [ ] **Step 1: Write the implementation**

```tsx
"use client";

import { useState, type ReactNode } from "react";
import { ChevronDown } from "lucide-react";
import { useIsMobile } from "@/hooks/useIsMobile";
import {
  SettingsSelectSheet,
  type SelectSheetOption,
} from "./SettingsSelectSheet";
import { cn } from "@/lib/utils";

interface ResponsiveSelectProps {
  value: string;
  options: readonly SelectSheetOption[];
  onChange: (value: string) => void;
  ariaLabel: string;
  /** Uppercase title shown on the mobile picker sheet. */
  sheetTitle?: string;
  disabled?: boolean;
  id?: string;
}

/**
 * Settings Select (handoff "Select" spec). Desktop: a bordered native-styled
 * button labelled with the current option + chevron — but to keep keyboard/AT
 * parity we render a real <select> on desktop. Mobile: a button that opens the
 * `SettingsSelectSheet` picker. Disabled state dims to `--foreground-faint`.
 */
export function ResponsiveSelect({
  value,
  options,
  onChange,
  ariaLabel,
  sheetTitle,
  disabled = false,
  id,
}: ResponsiveSelectProps): ReactNode {
  const isMobile = useIsMobile(768);
  const [sheetOpen, setSheetOpen] = useState(false);
  const current = options.find((o) => o.value === value);

  if (!isMobile) {
    return (
      <div className="relative inline-flex items-center">
        <select
          id={id}
          value={value}
          disabled={disabled}
          aria-label={ariaLabel}
          onChange={(e) => onChange(e.target.value)}
          className={cn(
            "h-9 min-w-[158px] appearance-none rounded-lg border border-border bg-background pr-9 pl-3 text-sm focus:ring-2 focus:ring-ring focus:outline-none",
            disabled && "cursor-not-allowed text-foreground-faint opacity-60"
          )}
        >
          {options.map((o) => (
            <option key={o.value} value={o.value}>
              {o.label}
            </option>
          ))}
        </select>
        <ChevronDown className="pointer-events-none absolute right-3 h-4 w-4 text-foreground-faint" />
      </div>
    );
  }

  return (
    <>
      <button
        type="button"
        id={id}
        disabled={disabled}
        aria-label={ariaLabel}
        onClick={() => setSheetOpen(true)}
        className={cn(
          "flex w-full items-center justify-between rounded-lg border border-border bg-background px-3 py-2 text-sm",
          disabled && "cursor-not-allowed text-foreground-faint opacity-60"
        )}
      >
        <span>{current?.label ?? ""}</span>
        <ChevronDown className="h-4 w-4 text-foreground-faint" />
      </button>
      <SettingsSelectSheet
        open={sheetOpen}
        title={sheetTitle ?? ariaLabel}
        options={options}
        value={value}
        onSelect={onChange}
        onClose={() => setSheetOpen(false)}
      />
    </>
  );
}
```

- [ ] **Step 2: Verify it type-checks**

Run: `pnpm -C packages/skrebe-web exec tsc --noEmit`
Expected: no new errors referencing `ResponsiveSelect`.

- [ ] **Step 3: Commit**

```bash
git add packages/skrebe-web/src/components/ui/ResponsiveSelect.tsx
git commit -m "feat(skrebe-web): add ResponsiveSelect (native desktop / sheet mobile)"
```

---

## Task 5: Restyle `SettingsCard` / `SettingsRow` to the handoff spec

**Files:**

- Modify: `src/components/Settings/SettingsCard.tsx`
- Test: `src/components/Settings/__tests__/SettingsCard.test.tsx` (create)

**What changes:** `SettingsCard` keeps its `title` (eyebrow) + card shell but adopts spec radii/shadow. `SettingsRow` gains: a 26px icon column with a 20px icon, title `15px/600`, description `13px/1.45`, padding `16px 20px`; a new `control` prop (preferred over `children`); an optional `extra` block rendered below indented `pl-[60px]`; and `stackOnMobile` which, on mobile, drops the control to a full-width row indented `pl-[37px]`. Inline controls (Switch / link / Badge) keep `stackOnMobile={false}` (default).

- [ ] **Step 1: Write the failing test**

```tsx
// @vitest-environment jsdom
import { describe, expect, it } from "vitest";
import { render } from "@testing-library/react";
import { Moon } from "lucide-react";
import { SettingsCard, SettingsRow } from "../SettingsCard";

describe("SettingsCard / SettingsRow", () => {
  it("renders the card eyebrow title", () => {
    const { getByText } = render(
      <SettingsCard title="Theme">
        <SettingsRow label="Dark mode" control={<span>ctl</span>} />
      </SettingsCard>
    );
    expect(getByText("Theme")).toBeTruthy();
  });

  it("renders icon, title, description, and control", () => {
    const { getByText } = render(
      <SettingsCard title="Theme">
        <SettingsRow
          icon={Moon}
          label="Dark mode"
          description="Use dark color theme"
          control={<span>switch-here</span>}
        />
      </SettingsCard>
    );
    expect(getByText("Dark mode")).toBeTruthy();
    expect(getByText("Use dark color theme")).toBeTruthy();
    expect(getByText("switch-here")).toBeTruthy();
  });

  it("renders the extra block when provided", () => {
    const { getByText } = render(
      <SettingsCard title="AI">
        <SettingsRow
          label="API key"
          control={<span>badge</span>}
          extra={<span>key-input</span>}
        />
      </SettingsCard>
    );
    expect(getByText("key-input")).toBeTruthy();
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `pnpm -C packages/skrebe-web vitest run src/components/Settings/__tests__/SettingsCard.test.tsx`
Expected: FAIL — `control`/`extra` not supported (TS error or missing text).

- [ ] **Step 3: Rewrite `SettingsCard.tsx`**

```tsx
"use client";

import {
  cloneElement,
  isValidElement,
  useId,
  type ReactNode,
  type ReactElement,
} from "react";
import type { LucideIcon } from "lucide-react";

import { cn } from "@/lib/utils";

interface SettingsCardProps {
  title: string;
  children: ReactNode;
  className?: string;
}

/** Setting group: uppercase eyebrow + bordered card with shadow-sm. */
export function SettingsCard({
  title,
  children,
  className,
}: SettingsCardProps): ReactNode {
  return (
    <section className={cn("mb-7", className)}>
      <h2 className="mb-3 text-xs font-semibold tracking-[0.2em] text-foreground-faint uppercase">
        {title}
      </h2>
      <div className="overflow-hidden rounded-xl border border-border bg-card shadow-sm">
        {children}
      </div>
    </section>
  );
}

interface SettingsRowProps {
  icon?: LucideIcon;
  label: string;
  description?: string;
  /** The right-aligned control (Switch, Segmented, Select, Badge, link…). */
  control?: ReactNode;
  /** Legacy alias for `control`; prefer `control`. */
  children?: ReactNode;
  /** Full-width block rendered below the row, indented to align with the title. */
  extra?: ReactNode;
  /**
   * On mobile, drop the control to a full-width row below the title line
   * (handoff R1/R2). Use for Select/Segmented/Slider/full-width buttons.
   * Inline controls (Switch, link, Badge) keep the default `false`.
   */
  stackOnMobile?: boolean;
  className?: string;
}

export function SettingsRow({
  icon: Icon,
  label,
  description,
  control,
  children,
  extra,
  stackOnMobile = false,
  className,
}: SettingsRowProps): ReactNode {
  const id = useId();
  const node = control ?? children;
  const controlWithId = isValidElement(node)
    ? cloneElement(node as ReactElement<{ id?: string }>, { id })
    : node;

  return (
    <div className={cn("border-b border-border last:border-b-0", className)}>
      <div
        className={cn(
          "flex gap-[18px] px-5 py-4",
          stackOnMobile
            ? "flex-col sm:flex-row sm:items-center sm:justify-between"
            : "items-center justify-between"
        )}
      >
        <div className="flex items-start gap-3">
          {Icon && (
            <div className="flex w-[26px] shrink-0 justify-center pt-0.5">
              <Icon className="h-5 w-5 text-foreground-muted" />
            </div>
          )}
          <div className="space-y-0.5">
            <label
              htmlFor={id}
              className="block text-[15px] font-semibold text-foreground"
            >
              {label}
            </label>
            {description && (
              <p className="text-[13px] leading-[1.45] text-foreground-muted">
                {description}
              </p>
            )}
          </div>
        </div>
        <div
          className={cn(
            "shrink-0",
            stackOnMobile && Icon && "pl-[37px] sm:pl-0",
            stackOnMobile && !Icon && "pl-0"
          )}
        >
          {controlWithId}
        </div>
      </div>
      {extra && <div className="px-5 pb-4 pl-[60px]">{extra}</div>}
    </div>
  );
}
```

- [ ] **Step 4: Run test to verify it passes**

Run: `pnpm -C packages/skrebe-web vitest run src/components/Settings/__tests__/SettingsCard.test.tsx`
Expected: PASS (3 passing).

- [ ] **Step 5: Run the full Settings test set to catch regressions from the prop change**

Run: `pnpm -C packages/skrebe-web vitest run src/components/Settings`
Expected: PASS. (Existing sections still pass `children`; the `control ?? children` fallback preserves them.)

- [ ] **Step 6: Commit**

```bash
git add packages/skrebe-web/src/components/Settings/SettingsCard.tsx packages/skrebe-web/src/components/Settings/__tests__/SettingsCard.test.tsx
git commit -m "feat(skrebe-web): restyle SettingsRow/Card to redesign spec (control/extra/stackOnMobile)"
```

---

## Task 6: Relocate the line-numbers row → Appearance "Display" group

**Files:**

- Create: `src/components/Settings/AppearanceDisplaySection.tsx`
- Modify: `src/components/Settings/EditorSection.tsx` (remove the line-numbers row + unused `ListOrdered` import)
- Modify: `src/components/Settings/index.ts` (export new section)

- [ ] **Step 1: Create `AppearanceDisplaySection.tsx`**

```tsx
"use client";

import { useCallback, type ReactNode } from "react";
import { Hash } from "lucide-react";

import { useSettings } from "@/context/SettingsContext";
import { Switch } from "@/components/ui/Switch";
import { SettingsCard, SettingsRow } from "./SettingsCard";

interface AppearanceDisplaySectionProps {
  onSettingChange: () => void;
}

/** Appearance → Display group. Currently a single row: editor line numbers. */
export function AppearanceDisplaySection({
  onSettingChange,
}: AppearanceDisplaySectionProps): ReactNode {
  const { settings, setLineNumbers } = useSettings();

  const handleToggle = useCallback(
    (checked: boolean) => {
      setLineNumbers(checked);
      onSettingChange();
    },
    [setLineNumbers, onSettingChange]
  );

  return (
    <SettingsCard title="Display">
      <SettingsRow
        icon={Hash}
        label="Line numbers"
        description="Show line numbers in the monolingual editor. Bilingual mode always shows them."
        control={
          <Switch
            checked={settings.lineNumbers}
            onChange={handleToggle}
            aria-label="Toggle line numbers in monolingual editor"
          />
        }
      />
    </SettingsCard>
  );
}
```

- [ ] **Step 2: Remove the line-numbers row from `EditorSection.tsx`**

Delete the entire `<SettingsRow icon={ListOrdered} label="Line numbers" …>…</SettingsRow>` block (lines 76–86 in the current file) and remove `ListOrdered` from the lucide import on line 4 (`import { Languages, Clock } from "lucide-react";`). Also drop `setLineNumbers` from the `useSettings()` destructure on line 20–21 (it is no longer used here). Leave the Dialect + Autosave rows intact.

- [ ] **Step 3: Export the new section in `index.ts`**

Add to `src/components/Settings/index.ts`:

```ts
export { AppearanceDisplaySection } from "./AppearanceDisplaySection";
```

- [ ] **Step 4: Verify type-check + existing tests**

Run: `pnpm -C packages/skrebe-web exec tsc --noEmit && pnpm -C packages/skrebe-web vitest run src/components/Settings`
Expected: PASS, no unused-var errors.

- [ ] **Step 5: Commit**

```bash
git add packages/skrebe-web/src/components/Settings/AppearanceDisplaySection.tsx packages/skrebe-web/src/components/Settings/EditorSection.tsx packages/skrebe-web/src/components/Settings/index.ts
git commit -m "refactor(skrebe-web): move line-numbers row into Appearance Display group"
```

---

## Task 7: Relocate spec-strict row → Advanced "Linting" group

**Files:**

- Create: `src/components/Settings/LintingSection.tsx`
- Modify: `src/components/Settings/QualitySection.tsx` (remove spec-strict row + `Ruler` import + `setStrictSpec`)
- Modify: `src/components/Settings/index.ts`

- [ ] **Step 1: Create `LintingSection.tsx`**

```tsx
"use client";

import { useCallback, type ReactNode } from "react";
import { Ruler } from "lucide-react";

import { useSettings } from "@/context/SettingsContext";
import { Switch } from "@/components/ui/Switch";
import { SettingsCard, SettingsRow } from "./SettingsCard";

interface LintingSectionProps {
  onSettingChange: () => void;
}

/** Advanced → Linting group. Spec-strict "and" rules (off by default). */
export function LintingSection({
  onSettingChange,
}: LintingSectionProps): ReactNode {
  const { settings, setStrictSpec } = useSettings();

  const handleToggle = useCallback(
    (checked: boolean) => {
      setStrictSpec(checked);
      onSettingChange();
    },
    [setStrictSpec, onSettingChange]
  );

  return (
    <SettingsCard title="Linting">
      <SettingsRow
        icon={Ruler}
        label="Spec-strict “and” rules"
        description="Also flag e-as-and (warning) and nudge ku for noun phrases (info). Off by default: e is the copula “is”, so this can false-positive on valid sentences."
        control={
          <Switch
            checked={settings.strictSpec}
            onChange={handleToggle}
            aria-label="Toggle spec-strict and rules"
          />
        }
      />
    </SettingsCard>
  );
}
```

- [ ] **Step 2: Remove the spec-strict row from `QualitySection.tsx`**

Delete the `<SettingsRow icon={Ruler} label="Spec-strict …">…</SettingsRow>` block (lines 68–78), remove `Ruler` from the lucide import (line 4 → `import { SpellCheck, BookText } from "lucide-react";`), and remove `setStrictSpec` from the `useSettings()` destructure (line 17) plus the now-unused `handleStrictSpecToggle` callback (lines 36–42). Keep ALUPEC + Glossary rows.

- [ ] **Step 3: Export in `index.ts`**

```ts
export { LintingSection } from "./LintingSection";
```

- [ ] **Step 4: Verify**

Run: `pnpm -C packages/skrebe-web exec tsc --noEmit && pnpm -C packages/skrebe-web vitest run src/components/Settings`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add packages/skrebe-web/src/components/Settings/LintingSection.tsx packages/skrebe-web/src/components/Settings/QualitySection.tsx packages/skrebe-web/src/components/Settings/index.ts
git commit -m "refactor(skrebe-web): move spec-strict row into Advanced Linting group"
```

---

## Task 8: Adopt new control primitives in existing sections

**Files:**

- Modify: `src/components/Settings/AppearanceSection.tsx`
- Modify: `src/components/Settings/EditorSection.tsx`
- Modify: `src/components/Settings/AIProviderSection.tsx`
- Modify: `src/components/Settings/TranslationMemorySection.tsx`

This swaps raw `<select>`/`<input type=range>`/inline `DialectToggle` for the new primitives and converts TM mutating "links" into buttons (audit C1). Each row that now uses a stacked control passes `stackOnMobile`.

- [ ] **Step 1: `AppearanceSection.tsx` — relabel + ResponsiveSelect**

Replace the brand `<select>` (lines 53–66) and relabel the row. The new body:

```tsx
"use client";

import { useCallback, type ReactNode } from "react";
import { Moon, Palette, Sun } from "lucide-react";

import { useTheme } from "@/context/ThemeContext";
import { BRAND_OPTIONS, type BrandTheme } from "@/lib/settings/types";
import { Switch } from "@/components/ui/Switch";
import { ResponsiveSelect } from "@/components/ui/ResponsiveSelect";
import { SettingsCard, SettingsRow } from "./SettingsCard";

interface AppearanceSectionProps {
  onSettingChange: () => void;
}

export function AppearanceSection({
  onSettingChange,
}: AppearanceSectionProps): ReactNode {
  const { theme, setTheme, brandTheme, setBrandTheme } = useTheme();

  const handleThemeToggle = useCallback(
    (checked: boolean) => {
      setTheme(checked ? "dark" : "light");
      onSettingChange();
    },
    [setTheme, onSettingChange]
  );

  const handleBrandChange = useCallback(
    (value: string) => {
      setBrandTheme(value as BrandTheme);
      onSettingChange();
    },
    [setBrandTheme, onSettingChange]
  );

  return (
    <SettingsCard title="Theme">
      <SettingsRow
        icon={theme === "dark" ? Moon : Sun}
        label="Dark mode"
        description="Use dark color theme for the interface"
        control={
          <Switch
            checked={theme === "dark"}
            onChange={handleThemeToggle}
            aria-label="Toggle dark mode"
          />
        }
      />
      <SettingsRow
        icon={Palette}
        label="Color theme"
        description="Switch visual identity for evaluation"
        stackOnMobile
        control={
          <ResponsiveSelect
            value={brandTheme}
            options={BRAND_OPTIONS.map((o) => ({
              value: o.value,
              label: o.label,
            }))}
            onChange={handleBrandChange}
            ariaLabel="Select color theme"
            sheetTitle="Color theme"
          />
        }
      />
    </SettingsCard>
  );
}
```

- [ ] **Step 2: `EditorSection.tsx` — Segmented dialect + ResponsiveSelect autosave**

Rewrite the file (line-numbers already removed in Task 6). Replace the inline `DialectToggle` component and the autosave `<select>`:

```tsx
"use client";

import { useCallback, type ReactNode } from "react";
import { Languages, Clock } from "lucide-react";
import type { DialectPreference } from "@papia/text-core";

import { useSettings } from "@/context/SettingsContext";
import { AUTOSAVE_OPTIONS } from "@/lib/settings";
import { Segmented } from "@/components/ui/Segmented";
import { ResponsiveSelect } from "@/components/ui/ResponsiveSelect";
import { SettingsCard, SettingsRow } from "./SettingsCard";

interface EditorSectionProps {
  onSettingChange: () => void;
}

const DIALECT_OPTIONS: readonly { value: DialectPreference; label: string }[] =
  [
    { value: "sotavento", label: "Sotavento" },
    { value: "barlavento", label: "Barlavento" },
  ];

export function EditorSection({
  onSettingChange,
}: EditorSectionProps): ReactNode {
  const { settings, setDefaultDialect, setAutosaveInterval } = useSettings();

  const handleDialectChange = useCallback(
    (value: DialectPreference) => {
      setDefaultDialect(value);
      onSettingChange();
    },
    [setDefaultDialect, onSettingChange]
  );

  const handleAutosaveChange = useCallback(
    (value: string) => {
      setAutosaveInterval(parseInt(value, 10));
      onSettingChange();
    },
    [setAutosaveInterval, onSettingChange]
  );

  return (
    <SettingsCard title="Editor">
      <SettingsRow
        icon={Languages}
        label="Default dialect"
        description="Dialect used for new documents"
        stackOnMobile
        control={
          <Segmented
            options={DIALECT_OPTIONS}
            value={settings.defaultDialect}
            onChange={handleDialectChange}
            ariaLabel="Dialect selection"
          />
        }
      />
      <SettingsRow
        icon={Clock}
        label="Autosave"
        description="How often changes are saved automatically"
        stackOnMobile
        control={
          <ResponsiveSelect
            value={String(settings.autosaveInterval)}
            options={AUTOSAVE_OPTIONS.map((o) => ({
              value: String(o.value),
              label: o.label,
            }))}
            onChange={handleAutosaveChange}
            ariaLabel="Autosave interval"
            sheetTitle="Autosave"
          />
        }
      />
    </SettingsCard>
  );
}
```

- [ ] **Step 3: `AIProviderSection.tsx` — ResponsiveSelect for Provider + Model**

In `AIProviderSection.tsx`, replace the Provider `<select>` (lines 109–119) with:

```tsx
<ResponsiveSelect
  value={settings.aiProvider}
  options={PROVIDERS.map((p) => ({ value: p.value, label: p.label }))}
  onChange={(v) => {
    setAIProvider(v as AIProvider);
    onSettingChange();
  }}
  ariaLabel="AI provider"
  sheetTitle="Provider"
/>
```

Replace the Model `<select>` (lines 130–141) with:

```tsx
<ResponsiveSelect
  value={settings.aiModel}
  options={config.models.map((m) => ({ value: m.id, label: m.label }))}
  onChange={(v) => {
    setAIModel(v);
    onSettingChange();
  }}
  ariaLabel="AI model"
  sheetTitle="Model"
  disabled={config.hasServerKey && !saved}
/>
```

Add the import: `import { ResponsiveSelect } from "@/components/ui/ResponsiveSelect";`. Remove the now-unused `handleProviderChange`/`handleModelChange` `ChangeEvent` callbacks (lines 64–78) and the `ChangeEvent` type import if unused. Set `stackOnMobile` on the Provider and Model `<SettingsRow>`s. Keep the API-key `<SettingsRow>` and its key-input block — move the key-input `<div>` into the API-key row's `extra` prop instead of a sibling div, so it aligns under the row (handoff "extra block"). Concretely, change the API Key row to:

```tsx
<SettingsRow
  icon={Key}
  label="API key"
  description={
    config.hasServerKey
      ? "Use your own key for unlimited translations"
      : "API key required for this provider"
  }
  control={getStatusBadge(settings.aiProvider, savedKey !== null)}
  extra={
    <>
      <div className="flex items-center gap-2">
        {/* …existing Input + show/hide button + Save/Remove buttons… */}
      </div>
      {error && (
        <p className="mt-1.5 text-[11px] font-medium text-destructive">
          {error}
        </p>
      )}
      <p className="mt-2 text-[11px] leading-relaxed text-foreground-faint">
        {/* …existing storage note + Get a key link… */}
      </p>
    </>
  }
/>
```

Move the existing key-input markup (current lines 156–214's inner content) into that `extra` fragment verbatim, and delete the standalone `<div className="border-b border-border px-4 py-3 …">` wrapper.

- [ ] **Step 4: `TranslationMemorySection.tsx` — Slider + buttons + ConfirmDialog**

Apply these changes:

1. Import the Slider, Button, and ConfirmDialog:
   ```tsx
   import { Slider } from "@/components/ui/Slider";
   import { Button } from "@/components/ui/Button";
   import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
   ```
2. Replace the `<input type="range">` (lines 103–112) with:
   ```tsx
   <Slider
     value={settings.tmFuzzyThreshold}
     min={75}
     max={100}
     step={5}
     onChange={(v) => {
       setTMFuzzyThreshold(v);
       onSettingChange();
     }}
     ariaLabel="Fuzzy match threshold"
     suffix="%"
   />
   ```
   and mark that row `stackOnMobile`. Remove the now-unused `handleThresholdChange`.
3. Convert Export and Import from text "links" to `Button variant="secondary" size="sm"` (audit C1). Export row control:
   ```tsx
   <Button
     variant="secondary"
     size="sm"
     disabled={!entryCount}
     onClick={() => void handleExportTMX()}
   >
     Export
   </Button>
   ```
   For Import keep the hidden `<input type="file">` but wrap a `Button` styled label:
   ```tsx
   <Button asChild variant="secondary" size="sm">
     <label className="cursor-pointer">
       {isImporting ? "Importing…" : "Import"}
       <input
         ref={fileInputRef}
         type="file"
         accept=".tmx,.xml"
         onChange={(e) => void handleImportTMX(e)}
         className="hidden"
       />
     </label>
   </Button>
   ```
4. Convert Clear to a danger button + `ConfirmDialog`, replacing the `confirm()` call:
   - Add state: `const [confirmOpen, setConfirmOpen] = useState(false);`
   - Clear row control:
     ```tsx
     <Button
       variant="ghost"
       size="sm"
       disabled={!entryCount}
       onClick={() => setConfirmOpen(true)}
       className="border border-destructive text-destructive hover:bg-destructive/10"
     >
       Clear
     </Button>
     ```
   - Replace `handleClear` body to drop the `confirm()` and just clear:
     ```tsx
     const handleClear = useCallback(async () => {
       await TranslationMemoryService.clearAll();
       await refreshCount();
       onSettingChange();
     }, [refreshCount, onSettingChange]);
     ```
   - Render the dialog at the end of the returned fragment (wrap the `SettingsCard` and dialog in a `<>…</>`):
     ```tsx
     <ConfirmDialog
       open={confirmOpen}
       onClose={() => setConfirmOpen(false)}
       onConfirm={() => {
         void handleClear();
       }}
       title="Clear translation memory?"
       description="Delete all stored translations. This cannot be undone."
       confirmLabel="Clear memory"
       variant="destructive"
     />
     ```
   - **Before writing the dialog, read `src/components/ui/ConfirmDialog.tsx`** to confirm its exact prop names (`onConfirm`/`confirmLabel`/`variant` may differ — match the real signature).

- [ ] **Step 5: Verify type-check + tests**

Run: `pnpm -C packages/skrebe-web exec tsc --noEmit && pnpm -C packages/skrebe-web vitest run src/components/Settings`
Expected: PASS.

- [ ] **Step 6: Commit**

```bash
git add packages/skrebe-web/src/components/Settings/AppearanceSection.tsx packages/skrebe-web/src/components/Settings/EditorSection.tsx packages/skrebe-web/src/components/Settings/AIProviderSection.tsx packages/skrebe-web/src/components/Settings/TranslationMemorySection.tsx
git commit -m "feat(skrebe-web): adopt Segmented/Slider/ResponsiveSelect + button C1 in settings sections"
```

---

## Task 9: Category registry (`settingsIa.tsx`)

**Files:**

- Create: `src/components/Settings/settingsIa.tsx`
- Test: `src/components/Settings/__tests__/settingsIa.test.tsx`

The registry is the single source of truth consumed by both shells: category id, label, lucide icon, mobile icon-tile tint, optional badge, the ordered group components (functions of `{ onSettingChange }`), and a `subtitle(ctx)` selector for the mobile Home live-value line.

- [ ] **Step 1: Write the failing test**

```tsx
// @vitest-environment jsdom
import { describe, expect, it } from "vitest";
import { SETTINGS_CATEGORIES, mobileGroups } from "../settingsIa";

describe("settingsIa", () => {
  it("defines exactly the four redesign categories in order", () => {
    expect(SETTINGS_CATEGORIES.map((c) => c.id)).toEqual([
      "appearance",
      "editor",
      "translation",
      "advanced",
    ]);
  });

  it("tags Translation & AI with the demo badge", () => {
    const t = SETTINGS_CATEGORIES.find((c) => c.id === "translation");
    expect(t?.badge).toBe("Demo");
  });

  it("groups categories into General and Power for mobile home", () => {
    expect(mobileGroups.map((g) => g.title)).toEqual(["General", "Power"]);
    expect(mobileGroups[0]?.categoryIds).toEqual(["appearance", "editor"]);
    expect(mobileGroups[1]?.categoryIds).toEqual(["translation", "advanced"]);
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `pnpm -C packages/skrebe-web vitest run src/components/Settings/__tests__/settingsIa.test.tsx`
Expected: FAIL — `Cannot find module '../settingsIa'`.

- [ ] **Step 3: Write `settingsIa.tsx`**

```tsx
"use client";

import type { ComponentType, ReactNode } from "react";
import {
  Palette,
  PenLine,
  Sparkles,
  SlidersHorizontal,
  type LucideIcon,
} from "lucide-react";

import { AppearanceSection } from "./AppearanceSection";
import { AppearanceDisplaySection } from "./AppearanceDisplaySection";
import { EditorSection } from "./EditorSection";
import { QualitySection } from "./QualitySection";
import { DictionarySection } from "./DictionarySection";
import { AIProviderSection } from "./AIProviderSection";
import { TranslationMemorySection } from "./TranslationMemorySection";
import { SpeechSection } from "./SpeechSection";
import { MarketplaceSection } from "./MarketplaceSection";
import { LintingSection } from "./LintingSection";
import { AdvancedSection } from "./AdvancedSection";
import { PresetPriorityList } from "@/components/Marketplace/PresetPriorityList";

export type SettingsCategoryId =
  | "appearance"
  | "editor"
  | "translation"
  | "advanced";

interface GroupProps {
  onSettingChange: () => void;
}

/** A group renderer. Most take `{ onSettingChange }`; some take no props. */
type GroupComponent =
  | ComponentType<GroupProps>
  | ComponentType<Record<string, never>>;

export interface SettingsCategory {
  id: SettingsCategoryId;
  label: string;
  /** Right-pane description (desktop) + drill-in sub (mobile). */
  description: string;
  icon: LucideIcon;
  /** Mobile icon-tile tint (inline style values; track theme via oklch-from). */
  tileTint: { background: string; color: string };
  badge?: "Demo";
  groups: GroupComponent[];
}

export const SETTINGS_CATEGORIES: readonly SettingsCategory[] = [
  {
    id: "appearance",
    label: "Appearance",
    description: "Theme and display preferences for the interface.",
    icon: Palette,
    tileTint: {
      background: "oklch(from var(--primary) l c h / 0.12)",
      color: "var(--primary)",
    },
    groups: [AppearanceSection, AppearanceDisplaySection],
  },
  {
    id: "editor",
    label: "Editor & quality",
    description: "Editing defaults, quality checks, and the dictionary.",
    icon: PenLine,
    tileTint: {
      background: "oklch(from var(--success) l c h / 0.13)",
      color: "var(--success)",
    },
    groups: [EditorSection, QualitySection, DictionarySection],
  },
  {
    id: "translation",
    label: "Translation & AI",
    description: "Provider, translation memory, speech, and marketplace.",
    icon: Sparkles,
    tileTint: {
      background: "oklch(from var(--warning) l c h / 0.16)",
      color: "oklch(0.5 0.13 68)",
    },
    badge: "Demo",
    groups: [
      AIProviderSection,
      TranslationMemorySection,
      SpeechSection,
      MarketplaceSection,
    ],
  },
  {
    id: "advanced",
    label: "Advanced",
    description: "Power-user controls. Most people never need to change these.",
    icon: SlidersHorizontal,
    tileTint: {
      background: "var(--background-tertiary)",
      color: "var(--foreground-muted)",
    },
    groups: [LintingSection, PresetPriorityList, AdvancedSection],
  },
] as const;

/** Render one category's groups, passing `onSettingChange` to those that accept it. */
export function renderCategoryGroups(
  category: SettingsCategory,
  onSettingChange: () => void
): ReactNode {
  return category.groups.map((Group, i) => {
    const Comp = Group as ComponentType<GroupProps>;
    return <Comp key={i} onSettingChange={onSettingChange} />;
  });
}

export const mobileGroups = [
  {
    title: "General",
    categoryIds: ["appearance", "editor"] as SettingsCategoryId[],
  },
  {
    title: "Power",
    categoryIds: ["translation", "advanced"] as SettingsCategoryId[],
  },
] as const;

export function categoryById(id: SettingsCategoryId): SettingsCategory {
  const found = SETTINGS_CATEGORIES.find((c) => c.id === id);
  if (!found) throw new Error(`Unknown settings category: ${id}`);
  return found;
}
```

**Note on group props:** `DictionarySection`, `MarketplaceSection`, and `PresetPriorityList` currently take no props. Passing an extra `onSettingChange` to them is harmless (React ignores unknown props on components that don't read them). `renderCategoryGroups` types them via a cast.

- [ ] **Step 4: Run test to verify it passes**

Run: `pnpm -C packages/skrebe-web vitest run src/components/Settings/__tests__/settingsIa.test.tsx`
Expected: PASS (3 passing).

- [ ] **Step 5: Commit**

```bash
git add packages/skrebe-web/src/components/Settings/settingsIa.tsx packages/skrebe-web/src/components/Settings/__tests__/settingsIa.test.tsx
git commit -m "feat(skrebe-web): add settings IA category registry"
```

---

## Task 10: Mobile Home live-value subtitles

**Files:**

- Modify: `src/components/Settings/settingsIa.tsx` (add `useCategorySubtitle` hook)
- Test: extend `src/components/Settings/__tests__/settingsIa.test.tsx`

Subtitles read live context values (theme, dialect, provider, strict-spec). They must be a hook (they call `useSettings`/`useTheme`), so they live alongside the registry but are consumed only by the mobile shell.

- [ ] **Step 1: Add the failing test (append to settingsIa.test.tsx)**

```tsx
import { renderHook } from "@testing-library/react";
import { useCategorySubtitles } from "../settingsIa";
import { SettingsProvider } from "@/context/SettingsContext";
import { ThemeProvider } from "@/context/ThemeContext";

function Wrapper({ children }: { children: ReactNode }) {
  return (
    <ThemeProvider>
      <SettingsProvider>{children}</SettingsProvider>
    </ThemeProvider>
  );
}

describe("useCategorySubtitles", () => {
  it("returns a subtitle string per category id", () => {
    const { result } = renderHook(() => useCategorySubtitles(), {
      wrapper: Wrapper,
    });
    expect(typeof result.current.appearance).toBe("string");
    expect(result.current.appearance.length).toBeGreaterThan(0);
    expect(typeof result.current.translation).toBe("string");
  });
});
```

(Add `import type { ReactNode } from "react";` to the test imports if not present.)

- [ ] **Step 2: Run test to verify it fails**

Run: `pnpm -C packages/skrebe-web vitest run src/components/Settings/__tests__/settingsIa.test.tsx`
Expected: FAIL — `useCategorySubtitles` is not exported.

- [ ] **Step 3: Add the hook to `settingsIa.tsx`**

Append (and add the imports `useTheme`, `useSettings`, `BRAND_OPTIONS`, `AUTOSAVE_OPTIONS`, `PROVIDER_CONFIGS`):

```tsx
import { useSettings } from "@/context/SettingsContext";
import { useTheme } from "@/context/ThemeContext";
import { BRAND_OPTIONS } from "@/lib/settings/types";
import { PROVIDER_CONFIGS } from "@/lib/ai-providers";

/** Live "current value" subtitles for the mobile Home category rows. */
export function useCategorySubtitles(): Record<SettingsCategoryId, string> {
  const { settings } = useSettings();
  const { theme, brandTheme } = useTheme();

  const brandLabel =
    BRAND_OPTIONS.find((o) => o.value === brandTheme)?.label ?? "Classic";
  const dialectLabel =
    settings.defaultDialect === "barlavento" ? "Barlavento" : "Sotavento";
  const providerName = PROVIDER_CONFIGS[settings.aiProvider]?.name ?? "—";

  return {
    appearance: `${theme === "dark" ? "Dark" : "Light"} · ${brandLabel}`,
    editor: `${dialectLabel} · ALUPEC ${settings.alupecEnabled ? "on" : "off"}`,
    translation: providerName,
    advanced: `Spec-strict ${settings.strictSpec ? "on" : "off"}`,
  };
}
```

- [ ] **Step 4: Run test to verify it passes**

Run: `pnpm -C packages/skrebe-web vitest run src/components/Settings/__tests__/settingsIa.test.tsx`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add packages/skrebe-web/src/components/Settings/settingsIa.tsx packages/skrebe-web/src/components/Settings/__tests__/settingsIa.test.tsx
git commit -m "feat(skrebe-web): add live-value subtitles for mobile settings home"
```

---

## Task 11: Desktop two-pane shell (`SettingsDesktop`)

**Files:**

- Create: `src/components/Settings/SettingsDesktop.tsx`
- Test: `src/components/Settings/__tests__/SettingsDesktop.test.tsx`

- [ ] **Step 1: Write the failing test**

```tsx
// @vitest-environment jsdom
import { describe, expect, it } from "vitest";
import { render, fireEvent } from "@testing-library/react";
import { SettingsDesktop } from "../SettingsDesktop";
import { SettingsProvider } from "@/context/SettingsContext";
import { ThemeProvider } from "@/context/ThemeContext";

function renderShell() {
  return render(
    <ThemeProvider>
      <SettingsProvider>
        <SettingsDesktop onSettingChange={() => {}} />
      </SettingsProvider>
    </ThemeProvider>
  );
}

describe("SettingsDesktop", () => {
  it("renders the rail nav with all four categories and Appearance active by default", () => {
    const { getByRole } = renderShell();
    expect(
      getByRole("button", { name: /Appearance/ }).getAttribute("aria-current")
    ).toBe("page");
    expect(getByRole("button", { name: /Editor & quality/ })).toBeTruthy();
    expect(getByRole("button", { name: /Translation & AI/ })).toBeTruthy();
    expect(getByRole("button", { name: /Advanced/ })).toBeTruthy();
  });

  it("switches the active category when a nav item is clicked", () => {
    const { getByRole, getAllByText } = renderShell();
    fireEvent.click(getByRole("button", { name: /Advanced/ }));
    expect(
      getByRole("button", { name: /Advanced/ }).getAttribute("aria-current")
    ).toBe("page");
    // The Advanced pane heading is present.
    expect(getAllByText("Advanced").length).toBeGreaterThan(0);
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `pnpm -C packages/skrebe-web vitest run src/components/Settings/__tests__/SettingsDesktop.test.tsx`
Expected: FAIL — `Cannot find module '../SettingsDesktop'`.

- [ ] **Step 3: Write `SettingsDesktop.tsx`**

```tsx
"use client";

import { useState, type ReactNode } from "react";

import { Badge } from "@/components/ui/Badge";
import { cn } from "@/lib/utils";
import {
  SETTINGS_CATEGORIES,
  categoryById,
  renderCategoryGroups,
  type SettingsCategoryId,
} from "./settingsIa";

interface SettingsDesktopProps {
  onSettingChange: () => void;
}

/** Two-pane settings for ≥960px: fixed left rail nav + scrolling right pane. */
export function SettingsDesktop({
  onSettingChange,
}: SettingsDesktopProps): ReactNode {
  const [active, setActive] = useState<SettingsCategoryId>("appearance");
  const category = categoryById(active);

  return (
    <div className="mx-auto flex min-h-[calc(100vh-4rem)] max-w-[1080px]">
      <aside className="w-[252px] shrink-0 border-r border-border bg-background-secondary px-4 py-7">
        <h1 className="text-xl font-bold tracking-[-0.01em] text-foreground">
          Settings
        </h1>
        <p className="mt-1 text-xs text-foreground-faint">
          Changes save automatically
        </p>
        <nav className="mt-6 space-y-0.5">
          {SETTINGS_CATEGORIES.map((c) => {
            const isActive = c.id === active;
            const Icon = c.icon;
            return (
              <button
                key={c.id}
                type="button"
                aria-current={isActive ? "page" : undefined}
                onClick={() => setActive(c.id)}
                style={
                  isActive
                    ? { background: "oklch(from var(--primary) l c h / 0.09)" }
                    : undefined
                }
                className={cn(
                  "flex w-full items-center gap-[11px] rounded-lg px-3 py-[9px] text-sm transition-colors duration-150",
                  isActive
                    ? "font-semibold text-primary"
                    : "font-medium text-foreground-muted hover:text-foreground"
                )}
              >
                <Icon
                  className="h-[17px] w-[17px]"
                  style={{
                    color: isActive
                      ? "var(--primary)"
                      : "var(--foreground-faint)",
                  }}
                />
                <span className="flex-1 text-left">{c.label}</span>
                {c.badge && (
                  <Badge variant="warning" className="px-2 py-0.5 text-[11px]">
                    {c.badge}
                  </Badge>
                )}
              </button>
            );
          })}
        </nav>
      </aside>

      <main className="max-w-[684px] flex-1 px-10 pt-9 pb-16">
        <h2 className="text-[23px] font-bold tracking-[-0.012em] text-foreground">
          {category.label}
        </h2>
        <p className="mt-1 mb-7 max-w-[52ch] text-sm text-foreground-muted">
          {category.description}
        </p>
        {renderCategoryGroups(category, onSettingChange)}
      </main>
    </div>
  );
}
```

- [ ] **Step 4: Run test to verify it passes**

Run: `pnpm -C packages/skrebe-web vitest run src/components/Settings/__tests__/SettingsDesktop.test.tsx`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add packages/skrebe-web/src/components/Settings/SettingsDesktop.tsx packages/skrebe-web/src/components/Settings/__tests__/SettingsDesktop.test.tsx
git commit -m "feat(skrebe-web): add two-pane desktop settings shell"
```

---

## Task 12: Mobile drill-in shell (`SettingsMobile`)

**Files:**

- Create: `src/components/Settings/SettingsMobile.tsx`
- Test: `src/components/Settings/__tests__/SettingsMobile.test.tsx`

- [ ] **Step 1: Write the failing test**

```tsx
// @vitest-environment jsdom
import { describe, expect, it } from "vitest";
import { render, fireEvent } from "@testing-library/react";
import { SettingsMobile } from "../SettingsMobile";
import { SettingsProvider } from "@/context/SettingsContext";
import { ThemeProvider } from "@/context/ThemeContext";

function renderShell() {
  return render(
    <ThemeProvider>
      <SettingsProvider>
        <SettingsMobile onSettingChange={() => {}} />
      </SettingsProvider>
    </ThemeProvider>
  );
}

describe("SettingsMobile", () => {
  it("shows the home category list with the General and Power group eyebrows", () => {
    const { getByText } = renderShell();
    expect(getByText("General")).toBeTruthy();
    expect(getByText("Power")).toBeTruthy();
  });

  it("drills into a category and back", () => {
    const { getByRole, queryByText } = renderShell();
    fireEvent.click(getByRole("button", { name: /Appearance/ }));
    // Back affordance appears in detail.
    const back = getByRole("button", { name: /Settings/ });
    expect(back).toBeTruthy();
    fireEvent.click(back);
    // Home group eyebrow visible again.
    expect(queryByText("Power")).toBeTruthy();
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `pnpm -C packages/skrebe-web vitest run src/components/Settings/__tests__/SettingsMobile.test.tsx`
Expected: FAIL — `Cannot find module '../SettingsMobile'`.

- [ ] **Step 3: Write `SettingsMobile.tsx`**

```tsx
"use client";

import { useState, type ReactNode } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";

import { Badge } from "@/components/ui/Badge";
import {
  SETTINGS_CATEGORIES,
  categoryById,
  mobileGroups,
  renderCategoryGroups,
  useCategorySubtitles,
  type SettingsCategoryId,
} from "./settingsIa";

interface SettingsMobileProps {
  onSettingChange: () => void;
}

type Screen = "home" | SettingsCategoryId;

/** Drill-in settings for <960px: a category Home list + per-category Detail. */
export function SettingsMobile({
  onSettingChange,
}: SettingsMobileProps): ReactNode {
  const [screen, setScreen] = useState<Screen>("home");
  const subtitles = useCategorySubtitles();

  if (screen !== "home") {
    const category = categoryById(screen);
    return (
      <div className="px-4 pb-16">
        <button
          type="button"
          onClick={() => setScreen("home")}
          className="-ml-1 flex items-center gap-0.5 py-3 text-base font-medium text-primary"
        >
          <ChevronLeft className="h-[22px] w-[22px]" />
          Settings
        </button>
        <h1 className="text-3xl font-bold tracking-[-0.02em] text-foreground">
          {category.label}
        </h1>
        <p className="mt-1 mb-5 text-[13.5px] text-foreground-muted">
          {category.description}
        </p>
        {renderCategoryGroups(category, onSettingChange)}
      </div>
    );
  }

  return (
    <div className="px-4 pb-16">
      <h1 className="pt-2 text-3xl font-bold tracking-[-0.02em] text-foreground">
        Settings
      </h1>
      <p className="mt-1 mb-6 text-[13.5px] text-foreground-muted">
        Changes save automatically
      </p>

      {mobileGroups.map((group) => (
        <section key={group.title} className="mb-7">
          <h2 className="mb-3 text-xs font-semibold tracking-[0.2em] text-foreground-faint uppercase">
            {group.title}
          </h2>
          <div className="overflow-hidden rounded-2xl border border-border bg-card shadow-sm">
            {group.categoryIds.map((id) => {
              const c = categoryById(id);
              const Icon = c.icon;
              return (
                <button
                  key={c.id}
                  type="button"
                  onClick={() => setScreen(c.id)}
                  className="flex min-h-[60px] w-full items-center gap-[14px] border-b border-border px-4 py-[15px] text-left last:border-b-0"
                >
                  <span
                    className="flex h-[34px] w-[34px] shrink-0 items-center justify-center rounded-[9px]"
                    style={c.tileTint}
                  >
                    <Icon
                      className="h-[18px] w-[18px]"
                      style={{ color: c.tileTint.color }}
                    />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block text-base font-semibold text-foreground">
                      {c.label}
                    </span>
                    <span className="block truncate text-[13px] text-foreground-muted">
                      {subtitles[c.id]}
                    </span>
                  </span>
                  {c.badge && (
                    <Badge
                      variant="warning"
                      className="px-2 py-0.5 text-[11px]"
                    >
                      {c.badge}
                    </Badge>
                  )}
                  <ChevronRight className="h-[18px] w-[18px] shrink-0 text-foreground-faint" />
                </button>
              );
            })}
          </div>
        </section>
      ))}
    </div>
  );
}
```

- [ ] **Step 4: Run test to verify it passes**

Run: `pnpm -C packages/skrebe-web vitest run src/components/Settings/__tests__/SettingsMobile.test.tsx`
Expected: PASS.

- [ ] **Step 5: Commit**

```bash
git add packages/skrebe-web/src/components/Settings/SettingsMobile.tsx packages/skrebe-web/src/components/Settings/__tests__/SettingsMobile.test.tsx
git commit -m "feat(skrebe-web): add mobile drill-in settings shell"
```

---

## Task 13: Wire up `SettingsPage` — responsive switch + toast feedback

**Files:**

- Modify: `src/components/Settings/SettingsPage.tsx`

The page now: renders `AppHeader` with a constant "✓ All changes saved" status in `actions`; selects `SettingsMobile` vs `SettingsDesktop` via `useIsMobile(960)`; and `onSettingChange` fires a transient sonner toast (≈2s).

- [ ] **Step 1: Rewrite `SettingsPage.tsx`**

```tsx
"use client";

import { useCallback, type ReactNode } from "react";
import { Check } from "lucide-react";
import { toast } from "sonner";

import { AppHeader } from "@/components/AppHeader";
import { useIsMobile } from "@/hooks/useIsMobile";
import { SettingsDesktop } from "./SettingsDesktop";
import { SettingsMobile } from "./SettingsMobile";

export function SettingsPage(): ReactNode {
  const isMobile = useIsMobile(960);

  // Single feedback model (audit I3): the header carries a constant calm
  // "All changes saved" status; every mutation additionally fires a transient
  // toast that auto-dismisses (~2s, sonner default).
  const handleSettingChange = useCallback(() => {
    toast.success("Saved", { duration: 2000 });
  }, []);

  return (
    <div className="min-h-screen bg-background">
      <AppHeader
        actions={
          <div className="flex items-center gap-1.5 text-sm text-success">
            <Check className="h-4 w-4" />
            <span className="hidden sm:inline">All changes saved</span>
          </div>
        }
      />
      {isMobile ? (
        <SettingsMobile onSettingChange={handleSettingChange} />
      ) : (
        <SettingsDesktop onSettingChange={handleSettingChange} />
      )}
    </div>
  );
}
```

- [ ] **Step 2: Type-check + full settings suite**

Run: `pnpm -C packages/skrebe-web exec tsc --noEmit && pnpm -C packages/skrebe-web vitest run src/components/Settings`
Expected: PASS. Confirm no remaining imports of the now-unused old layout (`PresetPriorityList`, individual sections) linger in `SettingsPage.tsx`.

- [ ] **Step 3: Commit**

```bash
git add packages/skrebe-web/src/components/Settings/SettingsPage.tsx
git commit -m "feat(skrebe-web): responsive settings shell + unified toast feedback"
```

---

## Task 14: Full verification + visual check

**Files:** none (verification only)

- [ ] **Step 1: Lint + typecheck + the whole web test suite**

Run: `pnpm -C packages/skrebe-web exec tsc --noEmit && pnpm -C packages/skrebe-web test:web && pnpm lint`
Expected: all PASS, no lint errors. Fix any unused-import / exhaustive-deps fallout from the section edits.

- [ ] **Step 2: Visual verification with Playwright CLI**

Start the dev server (`pnpm dev:web`, port 3001) and use the `playwright:playwright-cli` skill to:

1. Navigate to `http://localhost:3001/settings` at viewport `1280×900` — confirm the two-pane layout, rail nav highlighting, category switching, the "Demo" badge on Translation & AI, and the toast firing on a toggle.
2. Resize to `390×800` — confirm the Home category list with live subtitles, drill-in to a category, the back button, a Select opening the bottom-sheet picker, and stacked rows.
3. Toggle Dark mode — confirm the whole surface re-themes and tints (rail active state, icon tiles) track the theme.

Capture a screenshot at each viewport. Expected: matches `Settings.dc.html` / `Settings Mobile.dc.html`.

- [ ] **Step 3: Manual control-parity pass**

Verify each migrated control still persists and reads back correctly: dark mode, color theme, line numbers, dialect, autosave, ALUPEC/glossary toggles, provider/model/API-key save+remove, TM fuzzy slider, TM export/import/clear (ConfirmDialog), speech backend, re-run onboarding, spec-strict, preset priority, catalog URL save/reset.

- [ ] **Step 4: Final commit (if any fixes were needed)**

```bash
git add -A
git commit -m "fix(skrebe-web): settings redesign verification fixes"
```

---

## Self-review notes (for the executor)

- **Spec coverage:** every audit category/group/row in the handoff table maps to a task — Appearance (T6/T8), Editor & quality (T7/T8/T9), Translation & AI (T8/T9), Advanced (T7/T9); controls (T1–T4); two-pane desktop (T11); mobile drill-in + bottom-sheet picker (T3/T12); feedback model (T13); dark mode (already in ThemeContext, verified T14).
- **Not yet covered intentionally:** the optional entry/sheet slide animations (handoff says they're optional and the prototype ships without them) — skip unless time allows.
- **Risk areas to watch:** (1) ConfirmDialog prop names — read the real file before T8 step 4. (2) `Button asChild` with a `<label>` wrapping a file input — verify the hidden input still triggers. (3) The `renderCategoryGroups` cast passing `onSettingChange` to propless components is intentional and safe. (4) `useIsMobile(960)` for the shell vs `useIsMobile(768)` inside `ResponsiveSelect` — these breakpoints are deliberately different (layout switch at 960; control-style switch at 768).
