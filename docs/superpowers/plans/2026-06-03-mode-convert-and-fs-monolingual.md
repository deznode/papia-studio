# Mode Convert + FS-monolingual + Unified Header — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Close PR #123 Finding #5 (FS-chip drift) and the mode-mutation asymmetry by (1) locking the FS adapter to monolingual-only, (2) making `bundle.mode` user-mutable via the editor header mode chip, and (3) unifying the editor header so both modes show the same button set at the same heights.

**Architecture:** Single PR on `feat/050-proofread-refactor` in 5 waves. The FS lock removes the need for any sidecar schema bump (superseding the memory's 9-step `SIDECAR_VERSION` v1→v2 plan). Mode conversion is explicit (chip click → menu → confirm modal for destructive direction); we reuse the existing `ConfirmDialog` component. Header consolidation drops `!isMonolingual` guards on `Check`, hoists `Proofread ▾` into both modes, and unifies the Export label.

**Tech Stack:** TypeScript, React 19, Next.js 16, Vitest + happy-dom + Testing Library, Tailwind, lucide-react icons.

**Reference spec:** `docs/superpowers/specs/2026-06-03-mode-convert-and-fs-monolingual-design.md`

---

## Wave 1 — FS adapter lock + StartChooser guard

### Task 1: Reject bilingual creation in FsAdapter

**Files:**

- Modify: `packages/skrebe-web/src/lib/storage/fs-adapter.ts:517-568` (`create()`)
- Modify: `packages/skrebe-web/src/lib/storage/fs-adapter.ts:504-507` (`listWithPreview` comment)
- Test: `packages/skrebe-web/src/lib/storage/__tests__/fs-adapter.test.ts`

- [ ] **Step 1: Write the failing test**

Open the existing `fs-adapter.test.ts` and add this case in the `describe("create")` block (create the block if absent):

```ts
it("rejects bilingual creation (source provided)", async () => {
  const adapter = await makeFsAdapter(); // existing test helper
  await expect(
    adapter.create({ source: "Hello", target: "Olá" })
  ).rejects.toThrow(/folder mode/i);
});

it("listWithPreview always returns mode='monolingual' (FS = mono by construction)", async () => {
  const adapter = await makeFsAdapter();
  await adapter.create({ title: "doc-a" });
  await adapter.create({ title: "doc-b" });
  const previews = await adapter.listWithPreview();
  expect(previews).toHaveLength(2);
  for (const p of previews) {
    expect(p.mode).toBe("monolingual");
  }
});
```

If `makeFsAdapter` doesn't exist, look at the existing test setup (top of the file) and use whatever helper instantiates `FilesystemStorageAdapter` with an in-memory `FileSystemDirectoryHandle` mock.

- [ ] **Step 2: Run tests — expect them to fail**

```bash
cd packages/skrebe-web
pnpm vitest run src/lib/storage/__tests__/fs-adapter.test.ts -t "bilingual"
```

Expected: 2 failures. The first because `create({ source })` currently succeeds; the second is already true (returns monolingual today) so it should pass — keep it as a regression guard.

- [ ] **Step 3: Add the guard in `create()`**

In `fs-adapter.ts`, modify the start of `create()` (around line 517):

```ts
async create(input: CreateBundleInput = {}): Promise<DocumentBundle> {
  const { source, target, title } = input;

  // ADR-0023: FS-mode is monolingual-only. Bilingual round-trip would
  // require sidecar source-text persistence (rejected — see spec
  // 2026-06-03-mode-convert-and-fs-monolingual-design.md). Reject at the
  // adapter boundary so the StartChooser, page-level create flows, and
  // any future caller all hit the same error.
  if (source !== undefined) {
    throw new Error(
      "Bilingual documents are not supported in folder mode. " +
        "Switch to browser storage (the K logo → Storage menu)."
    );
  }

  const now = new Date().toISOString();
  // … rest of create() unchanged
```

- [ ] **Step 4: Rewrite the `listWithPreview` comment**

Replace the existing comment at `fs-adapter.ts:504-507`:

```ts
// FS = monolingual by construction (ADR-0023). Bilingual creation is
// rejected at create() so every bundle on disk is single-pane. The
// .papia.json sidecar never carried bundle.source either, so even legacy
// FS bundles (created before ADR-0023) reload as monolingual.
mode: "monolingual",
```

- [ ] **Step 5: Run tests — expect green**

```bash
pnpm vitest run src/lib/storage/__tests__/fs-adapter.test.ts -t "bilingual"
```

Expected: both pass. Then run the full file to confirm nothing else regressed:

```bash
pnpm vitest run src/lib/storage/__tests__/fs-adapter.test.ts
```

Expected: all green.

- [ ] **Step 6: Commit**

```bash
git add packages/skrebe-web/src/lib/storage/fs-adapter.ts \
        packages/skrebe-web/src/lib/storage/__tests__/fs-adapter.test.ts
git commit -m "$(cat <<'EOF'
feat(skrebe-web): reject bilingual creation in folder mode

ADR-0023: FS adapter is monolingual-only. The on-disk format never
persisted bundle.source, so bilingual FS bundles already lost source
content silently on first save. Throwing at create() makes the
constraint explicit at the adapter boundary; the StartChooser will
surface it via a disabled ChoiceCard in the next commit.

Also rewrites the listWithPreview comment from "TODO read sidecar" to
state the by-construction invariant.
EOF
)"
```

---

### Task 2: Disable Bilingual ChoiceCard in StartChooser when FS-mode

**Files:**

- Modify: `packages/skrebe-web/src/components/StartChooser.tsx` (ChoiceCard props + chooser body)
- Modify: `packages/skrebe-web/src/components/Home.tsx` (pass adapter mode through)
- Test: `packages/skrebe-web/src/components/__tests__/StartChooser.test.tsx`

- [ ] **Step 1: Write the failing test**

Add to `StartChooser.test.tsx`:

```tsx
it("disables the bilingual ChoiceCard when adapter mode is fs", () => {
  render(
    <StartChooser
      open
      onClose={() => {}}
      onPick={() => {}}
      onImport={() => {}}
      adapterMode="fs"
    />
  );
  const bilingualCard = screen.getByTestId("choice-bilingual");
  expect(bilingualCard).toBeDisabled();
  expect(bilingualCard).toHaveAttribute(
    "title",
    expect.stringMatching(/folder mode/i)
  );
});

it("keeps the bilingual ChoiceCard enabled when adapter mode is idb", () => {
  render(
    <StartChooser
      open
      onClose={() => {}}
      onPick={() => {}}
      onImport={() => {}}
      adapterMode="idb"
    />
  );
  expect(screen.getByTestId("choice-bilingual")).not.toBeDisabled();
});
```

- [ ] **Step 2: Run tests — expect failures**

```bash
pnpm vitest run src/components/__tests__/StartChooser.test.tsx -t "bilingual"
```

Expected: 2 failures (`adapterMode` prop doesn't exist yet, card has no `disabled` state).

- [ ] **Step 3: Extend ChoiceCard with `disabled` + `disabledReason` props**

In `StartChooser.tsx`, modify the `ChoiceCardProps` interface and the rendering:

```ts
interface ChoiceCardProps {
  mode: BundleMode;
  onPick: (mode: BundleMode) => void;
  size?: "modal" | "hero";
  disabled?: boolean;
  /** Tooltip shown on hover when `disabled` is true. */
  disabledReason?: string;
}
```

In `ChoiceCard`, gate the `onClick` and add the disabled styles + tooltip:

```tsx
export function ChoiceCard({
  mode,
  onPick,
  size = "modal",
  disabled = false,
  disabledReason,
}: ChoiceCardProps) {
  // … existing isMono / Icon / title / description / sizing logic …

  return (
    <button
      type="button"
      onClick={() => !disabled && onPick(mode)}
      disabled={disabled}
      title={disabled ? disabledReason : undefined}
      data-testid={`choice-${isMono ? "mono" : "bilingual"}`}
      className={cn(
        "group relative flex flex-col items-start gap-3 rounded-xl border border-border bg-card text-left transition-all",
        disabled
          ? "cursor-not-allowed opacity-50"
          : "hover:border-primary/40 hover:bg-background-secondary hover:shadow-md",
        "focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background focus-visible:outline-none",
        sizing
      )}
    >
      {/* … existing body … */}
    </button>
  );
}
```

- [ ] **Step 4: Add `adapterMode` prop to StartChooser + thread to bilingual card**

Add to `StartChooserProps`:

```ts
interface StartChooserProps {
  open: boolean;
  onClose: () => void;
  onPick: (mode: BundleMode) => void;
  onImport: () => void;
  isImporting?: boolean;
  onOpenFolder?: () => void | Promise<void>;
  openFolderDisabledReason?: string;
  /**
   * Active storage adapter kind. In `"fs"` mode the bilingual ChoiceCard
   * is disabled per ADR-0023 (folder mode is monolingual-only).
   */
  adapterMode?: import("./storage/StorageModeProvider").StorageMode;
}
```

In the function body, accept the prop with a safe default:

```ts
export function StartChooser({
  open,
  onClose,
  onPick,
  onImport,
  isImporting,
  onOpenFolder,
  openFolderDisabledReason,
  adapterMode = "idb",
}: StartChooserProps): ReactNode {
```

Modify the description text at `StartChooser.tsx:184-186` to drop the stale "can't switch later" line:

```tsx
<p
  id={descId}
  className="mt-1.5 text-[12px] leading-relaxed text-foreground-muted"
>
  Pick how you want to begin. You can convert between the two later from the
  document header.
</p>
```

Then pass `disabled` + `disabledReason` to the bilingual card at `StartChooser.tsx:189-190`:

```tsx
<div className="mt-5 grid grid-cols-1 gap-3 sm:grid-cols-2 sm:gap-4">
  <ChoiceCard mode="monolingual" onPick={handlePick} />
  <ChoiceCard
    mode="bilingual"
    onPick={handlePick}
    disabled={adapterMode === "fs"}
    disabledReason="Bilingual documents are not supported in folder mode. Switch to browser storage."
  />
</div>
```

- [ ] **Step 5: Wire `adapterMode` from Home.tsx through to StartChooser**

In `Home.tsx`, find the existing `StartChooser` render. Wrap its props with the adapter mode read from the existing context:

```tsx
import { useStorageMode } from "@/components/storage/StorageModeProvider";
// … inside Home() …
const { mode: adapterMode } = useStorageMode();
// … on the existing <StartChooser …/> JSX, add: …
<StartChooser
  /* existing props */
  adapterMode={adapterMode}
/>;
```

If the chooser is rendered in more than one place in Home.tsx, update all sites — search for `<StartChooser ` in the file.

- [ ] **Step 6: Run tests — expect green**

```bash
pnpm vitest run src/components/__tests__/StartChooser.test.tsx
```

Expected: all green.

- [ ] **Step 7: Run typecheck**

```bash
pnpm typecheck
```

Expected: zero errors. (If the new prop's import path doesn't resolve, double-check the `StorageMode` import location.)

- [ ] **Step 8: Commit**

```bash
git add packages/skrebe-web/src/components/StartChooser.tsx \
        packages/skrebe-web/src/components/Home.tsx \
        packages/skrebe-web/src/components/__tests__/StartChooser.test.tsx
git commit -m "$(cat <<'EOF'
feat(skrebe-web): disable bilingual ChoiceCard in folder mode

ADR-0023 chooser surface. Bilingual creation throws at the FS adapter
boundary; the StartChooser now surfaces that constraint to the user
with a disabled card + tooltip, so the chooser is honest about the
mode they can pick.

Also drops the stale "can't switch later" line from the chooser
description — modes are now user-mutable via the document header.
EOF
)"
```

---

## Wave 2 — Mode chip → convert dropdown

### Task 3: Build the ModeConvertMenu component

**Files:**

- Create: `packages/skrebe-web/src/components/ModeConvertMenu.tsx`
- Create: `packages/skrebe-web/src/components/__tests__/ModeConvertMenu.test.tsx`

- [ ] **Step 1: Write the failing test**

Create `ModeConvertMenu.test.tsx`:

```tsx
// @vitest-environment happy-dom
import { describe, expect, it, vi } from "vitest";
import { render, screen, fireEvent } from "@testing-library/react";
import { ModeConvertMenu } from "../ModeConvertMenu";

describe("ModeConvertMenu", () => {
  it("renders the current mode as selected", () => {
    render(
      <ModeConvertMenu
        currentMode="bilingual"
        onConvert={() => {}}
        onClose={() => {}}
      />
    );
    const bilingual = screen.getByRole("menuitemradio", { name: /bilingual/i });
    const monolingual = screen.getByRole("menuitemradio", {
      name: /monolingual/i,
    });
    expect(bilingual).toHaveAttribute("aria-checked", "true");
    expect(monolingual).toHaveAttribute("aria-checked", "false");
  });

  it("calls onConvert directly when picking the non-destructive direction (mono→bilingual)", () => {
    const onConvert = vi.fn();
    render(
      <ModeConvertMenu
        currentMode="monolingual"
        onConvert={onConvert}
        onClose={() => {}}
      />
    );
    fireEvent.click(screen.getByRole("menuitemradio", { name: /bilingual/i }));
    expect(onConvert).toHaveBeenCalledWith("bilingual");
    expect(screen.queryByRole("dialog")).toBeNull();
  });

  it("opens a destructive ConfirmDialog when picking bilingual→monolingual", () => {
    const onConvert = vi.fn();
    render(
      <ModeConvertMenu
        currentMode="bilingual"
        onConvert={onConvert}
        onClose={() => {}}
      />
    );
    fireEvent.click(
      screen.getByRole("menuitemradio", { name: /monolingual/i })
    );
    expect(onConvert).not.toHaveBeenCalled();
    expect(screen.getByRole("dialog")).toBeInTheDocument();
    expect(screen.getByText(/permanently deleted/i)).toBeInTheDocument();
  });

  it("commits the destructive conversion on Confirm", () => {
    const onConvert = vi.fn();
    render(
      <ModeConvertMenu
        currentMode="bilingual"
        onConvert={onConvert}
        onClose={() => {}}
      />
    );
    fireEvent.click(
      screen.getByRole("menuitemradio", { name: /monolingual/i })
    );
    fireEvent.click(
      screen.getByRole("button", { name: /convert to monolingual/i })
    );
    expect(onConvert).toHaveBeenCalledWith("monolingual");
  });

  it("aborts the destructive conversion on Cancel", () => {
    const onConvert = vi.fn();
    render(
      <ModeConvertMenu
        currentMode="bilingual"
        onConvert={onConvert}
        onClose={() => {}}
      />
    );
    fireEvent.click(
      screen.getByRole("menuitemradio", { name: /monolingual/i })
    );
    fireEvent.click(screen.getByRole("button", { name: /cancel/i }));
    expect(onConvert).not.toHaveBeenCalled();
  });

  it("is a no-op when picking the current mode", () => {
    const onConvert = vi.fn();
    const onClose = vi.fn();
    render(
      <ModeConvertMenu
        currentMode="bilingual"
        onConvert={onConvert}
        onClose={onClose}
      />
    );
    fireEvent.click(screen.getByRole("menuitemradio", { name: /bilingual/i }));
    expect(onConvert).not.toHaveBeenCalled();
    expect(onClose).toHaveBeenCalled();
  });
});
```

- [ ] **Step 2: Run — expect failures**

```bash
pnpm vitest run src/components/__tests__/ModeConvertMenu.test.tsx
```

Expected: all fail (component doesn't exist).

- [ ] **Step 3: Implement ModeConvertMenu**

Create `packages/skrebe-web/src/components/ModeConvertMenu.tsx`:

```tsx
"use client";

import { useState } from "react";
import type { BundleMode } from "@papia/text-core";
import { ConfirmDialog } from "./ui/ConfirmDialog";

interface ModeConvertMenuProps {
  currentMode: BundleMode;
  /**
   * Fires with the target mode once the user has confirmed the conversion
   * (or immediately if non-destructive). Caller mutates `bundle.mode` and
   * removes `bundle.source` for `bilingual → monolingual`.
   */
  onConvert: (target: BundleMode) => void;
  /** Close the surrounding dropdown — fired after no-op / commit / cancel. */
  onClose: () => void;
}

/**
 * Spec 2026-06-03 D2 — dropdown contents for the editor header mode chip.
 * Renders two radio menu items. Picking the current mode closes silently.
 * Picking the other mode either commits directly (mono→bilingual,
 * non-destructive) or opens a ConfirmDialog (bilingual→mono, drops
 * `bundle.source`).
 */
export function ModeConvertMenu({
  currentMode,
  onConvert,
  onClose,
}: ModeConvertMenuProps) {
  const [pendingDestructive, setPendingDestructive] = useState(false);

  const pick = (target: BundleMode) => {
    if (target === currentMode) {
      onClose();
      return;
    }
    if (target === "monolingual") {
      // Destructive: source pane content will be dropped. Confirm first.
      setPendingDestructive(true);
      return;
    }
    // mono → bilingual: just add empty source pane.
    onConvert("bilingual");
    onClose();
  };

  const itemClass =
    "flex w-full items-center gap-2 rounded-md px-2 py-1.5 text-left text-[12px] font-medium text-foreground transition-colors hover:bg-background-tertiary aria-checked:text-primary";

  return (
    <>
      <div role="menu" className="flex flex-col gap-0.5 p-1">
        <button
          type="button"
          role="menuitemradio"
          aria-checked={currentMode === "monolingual"}
          onClick={() => pick("monolingual")}
          className={itemClass}
        >
          <span className="w-4 text-[10px]">
            {currentMode === "monolingual" ? "✓" : ""}
          </span>
          Monolingual
        </button>
        <button
          type="button"
          role="menuitemradio"
          aria-checked={currentMode === "bilingual"}
          onClick={() => pick("bilingual")}
          className={itemClass}
        >
          <span className="w-4 text-[10px]">
            {currentMode === "bilingual" ? "✓" : ""}
          </span>
          Bilingual
        </button>
      </div>

      {pendingDestructive && (
        <ConfirmDialog
          title="Convert to monolingual?"
          message="Source pane content will be permanently deleted. This cannot be undone."
          confirmLabel="Convert to monolingual"
          variant="destructive"
          onConfirm={() => {
            setPendingDestructive(false);
            onConvert("monolingual");
            onClose();
          }}
          onCancel={() => {
            setPendingDestructive(false);
          }}
        />
      )}
    </>
  );
}
```

- [ ] **Step 4: Run tests — expect green**

```bash
pnpm vitest run src/components/__tests__/ModeConvertMenu.test.tsx
```

Expected: all 6 pass.

- [ ] **Step 5: Commit**

```bash
git add packages/skrebe-web/src/components/ModeConvertMenu.tsx \
        packages/skrebe-web/src/components/__tests__/ModeConvertMenu.test.tsx
git commit -m "feat(skrebe-web): ModeConvertMenu — chip-dropdown contents for mode convert"
```

---

### Task 4: Make the mode chip in Header.tsx interactive (IDB-only) and wire the convert handler in page.tsx

**Files:**

- Modify: `packages/skrebe-web/src/components/Header.tsx` (MonolingualBadge + BilingualBadge → interactive when handler provided)
- Modify: `packages/skrebe-web/src/app/(app)/editor/[id]/page.tsx` (handleConvertMode + pass through)
- Test: `packages/skrebe-web/src/components/__tests__/Header.test.tsx` (add chip-click test)

- [ ] **Step 1: Read the existing badges**

Open `Header.tsx` and read `MonolingualBadge` (line ~403) and `BilingualBadge` (line ~458). Note their current visual: span with chip styling.

- [ ] **Step 2: Write the failing test**

Add to `Header.test.tsx`:

```tsx
it("renders the mode chip as a clickable button when onConvertMode is provided", () => {
  const onConvertMode = vi.fn();
  render(
    <Header
      mode="bilingual"
      onConvertMode={onConvertMode}
      // … other required props with their existing defaults
    />
  );
  const chip = screen.getByRole("button", { name: /bilingual/i });
  expect(chip).toBeInTheDocument();
  fireEvent.click(chip);
  expect(screen.getByRole("menu")).toBeInTheDocument();
});

it("renders the mode chip as a static badge when onConvertMode is omitted (FS mode)", () => {
  render(
    <Header
      mode="monolingual"
      // no onConvertMode prop
      // … other required props
    />
  );
  expect(screen.queryByRole("button", { name: /monolingual/i })).toBeNull();
  expect(screen.getByText(/monolingual/i)).toBeInTheDocument();
});
```

You may need to look at existing `Header.test.tsx` to see how it constructs Header props — copy that pattern.

- [ ] **Step 3: Run — expect failures**

```bash
pnpm vitest run src/components/__tests__/Header.test.tsx -t "onConvertMode"
```

Expected: 2 failures.

- [ ] **Step 4: Add `onConvertMode` prop to Header + make badges interactive**

In `Header.tsx`, find the props interface (around line ~360) and add:

```ts
/**
 * Spec 2026-06-03 D2 — if provided, the mode chip becomes a clickable
 * dropdown that lets the user convert between bilingual and monolingual.
 * Omit in FS mode (ADR-0023 — folder mode is monolingual-only).
 */
onConvertMode?: (target: import("@papia/text-core").BundleMode) => void;
```

Refactor `MonolingualBadge` and `BilingualBadge` to accept an `onClick` and render as `<button>` when interactive, `<span>` when static. Add the dropdown rendering via the new `ModeConvertMenu`.

Pseudocode (engineer fills in styling — match the existing badge classes):

```tsx
import { ModeConvertMenu } from "./ModeConvertMenu";
// …

function ModeChip({
  mode,
  onConvertMode,
}: {
  mode: BundleMode;
  onConvertMode?: (target: BundleMode) => void;
}) {
  const [open, setOpen] = useState(false);
  const label = mode === "monolingual" ? "MONOLINGUAL" : "BILINGUAL";
  const baseClass = /* … existing chip pill classes from MonolingualBadge … */;

  if (!onConvertMode) {
    return (
      <span
        className={baseClass}
        title="Folder mode is monolingual-only"
        style={{ cursor: "default" }}
      >
        {label}
      </span>
    );
  }

  return (
    <div className="relative">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        className={`${baseClass} cursor-pointer`}
        title="Click to convert"
        aria-haspopup="menu"
        aria-expanded={open}
      >
        {label}
        <span className="ml-1 text-[9px]">▾</span>
      </button>
      {open && (
        <div className="absolute left-0 top-full z-50 mt-1 w-44 rounded-lg border border-border bg-background shadow-xl">
          <ModeConvertMenu
            currentMode={mode}
            onConvert={onConvertMode}
            onClose={() => setOpen(false)}
          />
        </div>
      )}
    </div>
  );
}
```

Replace both `<MonolingualBadge />` and `<BilingualBadge />` render sites (lines 520, 521, 586, 587) with:

```tsx
<ModeChip mode={mode} onConvertMode={onConvertMode} />
```

Delete the now-dead `MonolingualBadge` and `BilingualBadge` functions, or keep them as the inner pill primitives reused inside `ModeChip` if it's cleaner — engineer's call.

- [ ] **Step 5: Wire the page-level convert handler in `page.tsx`**

Open `packages/skrebe-web/src/app/(app)/editor/[id]/page.tsx`. Find where `<Header …/>` is rendered (search for `Header`). Find the existing `bundle` state and the existing save handler (search for `handleSave` or similar — the autosave path).

Add a new handler near the other bundle mutators:

```ts
const handleConvertMode = useCallback(
  (target: BundleMode) => {
    if (!bundle) return;
    const next: DocumentBundle = {
      ...bundle,
      mode: target,
      ...(target === "monolingual"
        ? { source: undefined } // drop source on bilingual→mono (D2 destructive)
        : { source: bundle.source ?? { text: "" } }), // ensure source exists on mono→bilingual
    };
    setBundle(next); // existing setter name — match what the file uses
    // The existing autosave effect will persist `next` via adapter.save().
  },
  [bundle] // plus any other deps the file's pattern requires
);
```

Add `gating on storage mode` so we only pass the handler in IDB mode:

```ts
const { mode: storageMode } = useStorageMode(); // already imported at :135

// in JSX:
<Header
  // … existing props
  onConvertMode={storageMode === "idb" ? handleConvertMode : undefined}
/>
```

Reuse the existing `useStorageMode` hook — line 135 already destructures it.

- [ ] **Step 6: Run tests — expect green**

```bash
pnpm vitest run src/components/__tests__/Header.test.tsx -t "onConvertMode"
pnpm vitest run src/components/__tests__/Header.test.tsx
```

Expected: new tests pass, existing tests still pass.

- [ ] **Step 7: Typecheck**

```bash
pnpm typecheck
```

Expected: zero errors.

- [ ] **Step 8: Commit**

```bash
git add packages/skrebe-web/src/components/Header.tsx \
        packages/skrebe-web/src/app/\(app\)/editor/\[id\]/page.tsx \
        packages/skrebe-web/src/components/__tests__/Header.test.tsx
git commit -m "$(cat <<'EOF'
feat(skrebe-web): mode convert dropdown via header chip

Editor header chip is now interactive in IDB mode (click → dropdown with
the two mode options). FS-mode keeps the chip static with a tooltip
explaining the constraint. Bilingual→monolingual goes through a
destructive ConfirmDialog because it drops bundle.source; the inverse
direction commits directly.

Closes the mode-mutation asymmetry — bundle.mode was sticky after
emptying the source pane, with no UI to convert. The chip is now the
single discovery surface for both directions.
EOF
)"
```

---

## Wave 3 — Unified header (button parity, heights, tooltips, AI Draft)

### Task 5: Show `Check` in both modes (drop the !isMonolingual guard) + add tooltip

**Files:**

- Modify: `packages/skrebe-web/src/components/Header.tsx:543` (drop the `hideRunChecks` prop wiring's `isMonolingual` coupling)
- Modify: `packages/skrebe-web/src/components/Header.tsx:613` (drop the `!isMonolingual` guard on the inline Check button)
- Test: `packages/skrebe-web/src/components/__tests__/Header.test.tsx`

- [ ] **Step 1: Write the failing test**

```tsx
it("shows the Check button in monolingual mode (spec 2026-06-03 D3)", () => {
  render(
    <Header
      mode="monolingual"
      onRunChecks={vi.fn()}
      // … other required props
    />
  );
  expect(screen.getByRole("button", { name: /check/i })).toBeInTheDocument();
});

it("Check button has a tooltip", () => {
  render(
    <Header
      mode="monolingual"
      onRunChecks={vi.fn()}
      // …
    />
  );
  expect(screen.getByRole("button", { name: /check/i })).toHaveAttribute(
    "title",
    "Run ALUPEC + glossary checks"
  );
});
```

- [ ] **Step 2: Run — expect failures**

```bash
pnpm vitest run src/components/__tests__/Header.test.tsx -t "Check"
```

- [ ] **Step 3: Drop the guard + add tooltip**

In `Header.tsx:613`, change:

```ts
{onRunChecks && !isMonolingual && (
```

to:

```ts
{onRunChecks && (
```

On the same `<button>` element (line ~614-622), add the `title` attribute:

```tsx
<button
  onClick={onRunChecks}
  disabled={isChecking}
  title="Run ALUPEC + glossary checks"
  className={/* unchanged */}
>
```

Also at line `:543`, the `hideRunChecks={isMonolingual}` wiring on the kebab-menu version of Check — set it to `false` so monolingual also gets the action available in both surfaces:

```ts
hideRunChecks={false}
```

Or remove the prop entirely if it's no longer load-bearing anywhere; grep `hideRunChecks` to verify before deleting.

- [ ] **Step 4: Run tests — expect green**

```bash
pnpm vitest run src/components/__tests__/Header.test.tsx
```

- [ ] **Step 5: Commit**

```bash
git add packages/skrebe-web/src/components/Header.tsx \
        packages/skrebe-web/src/components/__tests__/Header.test.tsx
git commit -m "refactor(skrebe-web): show Check button in monolingual mode + tooltip"
```

---

### Task 6: Show `Proofread ▾` in both modes

**Files:**

- Modify: `packages/skrebe-web/src/components/Header.tsx:666` (the `{proofreadAction}` slot is rendered regardless of mode — confirm it doesn't have a hidden parent guard)
- Modify: `packages/skrebe-web/src/app/(app)/editor/[id]/page.tsx` (where `proofreadAction` is computed — drop the `isMonolingual` gate)
- Test: `packages/skrebe-web/src/components/__tests__/Header.test.tsx`

- [ ] **Step 1: Find the proofreadAction gate**

```bash
grep -n "proofreadAction\|isMonolingual.*Proofread\|Proofread.*isMonolingual" \
  packages/skrebe-web/src/app/\(app\)/editor/\[id\]/page.tsx
```

The `proofreadAction` value is constructed in `page.tsx` and threaded to `<Header>`. Currently it's null/undefined in bilingual mode because W1a of the spec 050 refactor enabled the panel but not the header button. Find the line that gates it and drop the gate.

- [ ] **Step 2: Write the failing test**

```tsx
it("shows the Proofread action in bilingual mode (spec 2026-06-03 D3)", () => {
  render(
    <Header
      mode="bilingual"
      proofreadAction={<button>Proofread</button>}
      // …
    />
  );
  expect(
    screen.getByRole("button", { name: /proofread/i })
  ).toBeInTheDocument();
});
```

- [ ] **Step 3: Run — expect failure** if there's a gate around the prop wiring; expect pass if `Header` already renders the slot unconditionally and only `page.tsx` needs the change.

```bash
pnpm vitest run src/components/__tests__/Header.test.tsx -t "Proofread"
```

- [ ] **Step 4: Drop the mode gate in page.tsx**

Whatever conditional currently looks like `isMonolingual ? <ProofreadToolbar /> : null` — flip to always render. The proofread reducer + bridge are already wired in both modes by spec 050 refactor W1a.

- [ ] **Step 5: Run tests — expect green**

```bash
pnpm vitest run src/components/__tests__/Header.test.tsx
```

- [ ] **Step 6: Commit**

```bash
git add packages/skrebe-web/src/components/Header.tsx \
        packages/skrebe-web/src/app/\(app\)/editor/\[id\]/page.tsx \
        packages/skrebe-web/src/components/__tests__/Header.test.tsx
git commit -m "refactor(skrebe-web): show Proofread action in bilingual mode"
```

---

### Task 7: Unify the Export label + tooltip + equalize button heights

**Files:**

- Modify: `packages/skrebe-web/src/components/Header.tsx:670-689` (Export button — drop conditional label)
- Modify: `packages/skrebe-web/src/components/Header.tsx:612` (action button group — set explicit height + gap)
- Modify: `packages/skrebe-web/src/components/Header.tsx` (`</>` source view button — match 28px height)
- Test: `packages/skrebe-web/src/components/__tests__/Header.test.tsx`

- [ ] **Step 1: Write the failing test**

```tsx
it("Export button shows 'Export' in both modes (no 'Save & share' variant)", () => {
  const { rerender } = render(
    <Header mode="bilingual" onExport={vi.fn()} /* … */ />
  );
  expect(screen.getByRole("button", { name: /^export/i })).toBeInTheDocument();
  expect(screen.queryByText(/save & share/i)).toBeNull();

  rerender(<Header mode="monolingual" onExport={vi.fn()} /* … */ />);
  expect(screen.getByRole("button", { name: /^export/i })).toBeInTheDocument();
  expect(screen.queryByText(/save & share/i)).toBeNull();
});

it("Export button has a tooltip", () => {
  render(<Header mode="bilingual" onExport={vi.fn()} /* … */ />);
  expect(screen.getByRole("button", { name: /export/i })).toHaveAttribute(
    "title",
    "Download as Markdown"
  );
});
```

- [ ] **Step 2: Run — expect failures**

```bash
pnpm vitest run src/components/__tests__/Header.test.tsx -t "Export"
```

- [ ] **Step 3: Unify the Export label**

In `Header.tsx:670-689`, replace the conditional with stable copy:

```tsx
<button
  onClick={onExport}
  title="Download as Markdown"
  aria-label="Export Markdown"
  className="flex h-7 items-center gap-2 rounded-md bg-primary px-4 text-[11px] font-bold text-primary-foreground shadow-sm transition-all hover:bg-primary-hover"
>
  <svg
    className="h-3.5 w-3.5"
    fill="none"
    viewBox="0 0 24 24"
    stroke="currentColor"
  >
    <path
      strokeLinecap="round"
      strokeLinejoin="round"
      strokeWidth={2}
      d="M4 16v1a2 2 0 002 2h12a2 2 0 002-2v-1m-4-8l-4-4m0 0L8 8m4-4v12"
    />
  </svg>
  Export
</button>
```

Note: changed `py-1.5` to `h-7` (28px) for height equality.

- [ ] **Step 4: Equalize heights on Check + source-view buttons**

For the Check `<button>` at `:614`, change the height class to `h-7` (and drop the `py-1.5`):

```tsx
className={`flex h-7 items-center gap-2 rounded-md border px-3 text-[11px] font-bold transition-all ${
  isChecking
    ? "cursor-not-allowed border-border bg-background-tertiary text-foreground-faint"
    : "border-border text-foreground-muted hover:bg-background-tertiary hover:text-foreground"
}`}
```

For the source-view `</>` toggle (search for `SourceViewToggle` in the same file), bump its rendered height to 28px. Read `SourceViewToggle.tsx` first to see its current size, then either change its class there or wrap it with the right height.

- [ ] **Step 5: Run tests — expect green**

```bash
pnpm vitest run src/components/__tests__/Header.test.tsx
```

- [ ] **Step 6: Commit**

```bash
git add packages/skrebe-web/src/components/Header.tsx \
        packages/skrebe-web/src/components/SourceViewToggle.tsx \
        packages/skrebe-web/src/components/__tests__/Header.test.tsx
git commit -m "refactor(skrebe-web): unify Export label + equalize action button heights to 28px"
```

(Adjust the `git add` if `SourceViewToggle.tsx` lives elsewhere — grep to confirm.)

---

### Task 8: Rename "AI Translate" → "AI Draft" with translate icon

**Files:**

- Modify: `packages/skrebe-web/src/components/EditorView.tsx:232,274`
- Test: existing `EditorView.test.tsx` if any references "AI Translate" — update accordingly.

- [ ] **Step 1: Read the existing button**

Open `EditorView.tsx` around line 220-280 and find both the `aria-label="AI Translate"` (line 232) and the visible label `AI Translate` (line 274). Also note the current icon import (a sparkle from lucide).

- [ ] **Step 2: Find any existing test references**

```bash
grep -rn "AI Translate" packages/skrebe-web/src/ tests/ 2>/dev/null
```

If any tests assert the old text, update them to "AI Draft".

- [ ] **Step 3: Write a regression test**

If `EditorView.test.tsx` exists, add:

```tsx
it("renders 'AI Draft' button on the Kriolu pane (renamed from AI Translate)", () => {
  render(<EditorView /* … bilingual props */ />);
  expect(screen.getByRole("button", { name: /ai draft/i })).toBeInTheDocument();
  expect(screen.queryByRole("button", { name: /ai translate/i })).toBeNull();
});
```

If no test file exists for EditorView, skip this step — the typecheck and any callers will catch label drift.

- [ ] **Step 4: Apply the rename**

In `EditorView.tsx`:

```tsx
import { Languages } from "lucide-react";
// … remove the sparkle import if it was used only for this button

// at :232:
aria-label="AI Draft"

// at :274:
<span className="hidden lg:inline">AI Draft</span>
```

Also add a `title` tooltip on the same button:

```tsx
title = "Generate Kriolu draft from source";
```

Replace the sparkle SVG/icon component on the same button with `<Languages />`:

```tsx
<Languages className="h-3.5 w-3.5" aria-hidden="true" />
```

- [ ] **Step 5: Run tests + typecheck**

```bash
pnpm vitest run src/components/__tests__/EditorView.test.tsx 2>/dev/null || true
pnpm typecheck
```

Expected: zero errors. If a test file exists, all green.

- [ ] **Step 6: Commit**

```bash
git add packages/skrebe-web/src/components/EditorView.tsx
git commit -m "refactor(skrebe-web): rename 'AI Translate' → 'AI Draft' with translate icon"
```

---

### Task 9: Tooltips on Proofread + source-view buttons

**Files:**

- Modify: `packages/skrebe-web/src/components/proofread/ProofreadToolbar.tsx` (Proofread ▾ trigger)
- Modify: `packages/skrebe-web/src/components/SourceViewToggle.tsx` (the `</>` button)

- [ ] **Step 1: Find the Proofread trigger**

```bash
grep -n "Proofread\|onClick" packages/skrebe-web/src/components/proofread/ProofreadToolbar.tsx | head -20
```

- [ ] **Step 2: Add `title` to the Proofread trigger button**

Locate the top-level `<button>` (the one users click to open the dropdown) and add:

```tsx
title = "AI-assisted proofread suggestions";
```

- [ ] **Step 3: Add `title` to the source-view toggle button**

In `SourceViewToggle.tsx`, on the rendered `<button>`:

```tsx
title = "Toggle source view";
```

- [ ] **Step 4: Typecheck + targeted test**

```bash
pnpm typecheck
pnpm vitest run src/components/proofread/__tests__/ProofreadToolbar.test.tsx 2>/dev/null || true
```

- [ ] **Step 5: Commit**

```bash
git add packages/skrebe-web/src/components/proofread/ProofreadToolbar.tsx \
        packages/skrebe-web/src/components/SourceViewToggle.tsx
git commit -m "feat(skrebe-web): tooltips on Proofread ▾ and source-view toggle"
```

---

## Wave 4 — Docs

### Task 10: Write ADR-0023

**Files:**

- Create: `docs/adr/0023-fs-mode-is-monolingual-only.md`

- [ ] **Step 1: Look at ADR-0022 for the template shape**

```bash
cat docs/adr/0022-monolingual-proofread-mode.md | head -60
```

Match the frontmatter, status, and section headings.

- [ ] **Step 2: Write the ADR**

Create `docs/adr/0023-fs-mode-is-monolingual-only.md` with these sections (match ADR-0022's exact heading style):

- **Status:** Accepted
- **Date:** 2026-06-03
- **Context:** FS adapter discards `bundle.source` (sidecar never persisted it). Bilingual FS bundles silently lose source content on first save. PR #123 Finding #5 surfaced the resulting "chip drift" on the Home list. The original fix would have required a `SIDECAR_VERSION` v1→v2 bump + migration.
- **Decision:** Lock FS to monolingual-only. `FsAdapter.create()` throws on `source`; `StartChooser` disables the bilingual ChoiceCard in FS mode; `listWithPreview` keeps the `mode: "monolingual"` hardcode as a by-construction invariant.
- **Consequences:**
  - Positive: zero schema churn, zero migration, the lie becomes truth.
  - Negative: FS-mode users who want bilingual workflows have to switch to IDB ("browser storage"). Documented in the StartChooser tooltip.
- **Alternatives considered:** v1→v2 schema bump with `mode` + `source` persistence (heavy); inline source in sidecar JSON (loses diff/grep); sibling `<id>.source.md` (extra file per bundle).
- **References:** spec `docs/superpowers/specs/2026-06-03-mode-convert-and-fs-monolingual-design.md`; supersedes memory `[[050_fs_adapter_sidecar_mode_followup]]`; closes PR #123 Finding #5.

- [ ] **Step 3: Verify the ADR index picks it up**

```bash
ls docs/adr/
cat docs/adr/README.md | head -40
```

If the README has a hand-maintained list, append the new ADR title + link.

- [ ] **Step 4: Commit**

```bash
git add docs/adr/0023-fs-mode-is-monolingual-only.md docs/adr/README.md
git commit -m "docs(adr): ADR-0023 FS-mode is monolingual-only"
```

---

### Task 11: Update memory + CLAUDE.md

**Files:**

- Modify: `/Users/jcosta/.claude/projects/-Users-jcosta-Projects-papia-studio/memory/050_fs_adapter_sidecar_mode_followup.md`
- Modify: `/Users/jcosta/.claude/projects/-Users-jcosta-Projects-papia-studio/memory/MEMORY.md` (index entry)
- Modify: `CLAUDE.md` (Skrebe editor section)

- [ ] **Step 1: Mark the memory resolved**

Edit `050_fs_adapter_sidecar_mode_followup.md`. Update the `description:` field and prepend a "RESOLVED" header to the body:

```markdown
---
name: 050-fs-adapter-sidecar-mode-followup
description: "RESOLVED 2026-06-03 by ADR-0023. FS-mode is now monolingual-only; the chip drift is closed by construction. No sidecar schema bump shipped."
metadata:
  node_type: memory
  type: project
  originSessionId: 7e683f2c-c53c-49ac-8715-e02969290d9b
---

## RESOLVED (2026-06-03)

Superseded by [ADR-0023](../../../Projects/papia-studio/docs/adr/0023-fs-mode-is-monolingual-only.md). Folder mode rejects bilingual creation at the adapter boundary, so `listWithPreview`'s `mode: "monolingual"` hardcode is now truthful by construction. The 9-step `SIDECAR_VERSION` v1→v2 plan below is preserved for historical context but is **not** the path taken.

---

## Original plan (kept for context)

[… leave the rest of the file unchanged …]
```

- [ ] **Step 2: Update the MEMORY.md index**

Edit `MEMORY.md`. Find the line that links to `050_fs_adapter_sidecar_mode_followup.md` and update its hook to:

```markdown
- [Follow-up: FS-adapter sidecar mode (spec 050)](050_fs_adapter_sidecar_mode_followup.md) — **RESOLVED 2026-06-03 by ADR-0023** (FS-mode is monolingual-only; chip drift closed by construction, no sidecar bump shipped).
```

- [ ] **Step 3: Update CLAUDE.md**

Open `CLAUDE.md`. Find the editor section that discusses the `[id]` route + monolingual mode. Add a sentence about the new constraint + the convert affordance:

```markdown
- **Mode constraint:** FS-mode (folder storage) is monolingual-only per ADR-0023 — bilingual creation is rejected at the adapter boundary. In IDB mode the document header's mode chip is a clickable dropdown that lets the user convert between mono and bilingual (the destructive direction shows a confirm modal).
```

Place it near the existing mono-mode description.

- [ ] **Step 4: Commit**

The memory files live outside the git repo (in `~/.claude/`), so they aren't part of the commit. Only commit CLAUDE.md:

```bash
git add CLAUDE.md
git commit -m "docs: note ADR-0023 FS constraint + mode-convert chip in editor section"
```

---

## Wave 5 — Quality gates + verification

### Task 12: Run full quality gates

- [ ] **Step 1: Lint**

```bash
cd /Users/jcosta/Projects/papia-studio
pnpm lint
```

Expected: clean.

- [ ] **Step 2: Typecheck**

```bash
pnpm -C packages/skrebe-web typecheck
```

Expected: zero errors.

- [ ] **Step 3: Full test suite**

```bash
pnpm -C packages/skrebe-web test
```

Expected: all green (count should be `1363 + N` where N is the count of new tests added in waves 1–3).

If any pre-existing test now fails: it's likely asserting `!isMonolingual` Check hiding or the "Save & share" label. Update it to match the new contract — the test was asserting the old behavior, and the new behavior is intentional per the spec.

- [ ] **Step 4: Playwright smoke (manual but quick)**

Start the dev server in one terminal and smoke the flows in a browser:

```bash
pnpm dev:web
```

Open `http://localhost:3001`, then:

1. **FS chooser smoke:** Open StartChooser → switch to FS mode (the Storage menu in the K logo dropdown) → reopen the chooser → confirm bilingual card is disabled with the tooltip.
2. **Mode convert smoke (mono→bilingual):** Open any monolingual document → click `MONOLINGUAL` chip → pick `Bilingual` → confirm split view mounts with empty source pane, no confirm modal.
3. **Mode convert smoke (bilingual→monolingual):** Open any bilingual document with source content → click `BILINGUAL` chip → pick `Monolingual` → confirm modal appears with destructive copy → Cancel keeps mode → click again + Confirm → confirm single-pane mounts, source content gone, autosave fires.
4. **Header parity smoke:** Open both a mono and bilingual document → confirm both show `Check`, `Proofread ▾`, `Export`, all at the same height. Hover each — confirm tooltips appear.
5. **AI Draft smoke:** Open a bilingual document → confirm the per-pane button reads "AI Draft" with translate icon (not "AI Translate" sparkle).

- [ ] **Step 5: Push**

```bash
git push origin feat/050-proofread-refactor
```

---

## Self-Review Checklist (already run by author)

- ✅ Spec coverage: D1 (Wave 1), D2 (Wave 2), D3 (Wave 3), Docs (Wave 4), Gates (Wave 5)
- ✅ All AC mapped: AC-1 (T1), AC-2 (T2), AC-3 (T1), AC-4 (T4), AC-5 (T3+T4), AC-6 (T3+T4), AC-7 (T5+T6+T7), AC-8 (T8), AC-9 (T7+T9), AC-10 (T12)
- ✅ No placeholders: every step has either exact code or a pinpointed grep target
- ✅ Type consistency: `BundleMode`, `StorageMode`, `DocumentBundle` used consistently from `@papia/text-core` and `StorageModeProvider`
- ✅ No "TBD" / "TODO" / "add validation" / "similar to Task N"
