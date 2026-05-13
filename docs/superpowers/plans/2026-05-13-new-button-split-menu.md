# New Button Split-Menu Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Replace the three Skrebe-home desktop header buttons (Open folder, Import, + New) with a single unified split button — body fires "New", caret reveals a dropdown with Open folder + Import.

**Architecture:** New self-contained `NewBundleButton` component (homegrown menu, mirrors the `UserMenu` portal/outside-click/Escape pattern; no menu library). Owner pages (`SkrebeApp` → `Home`) compute and pass down enable/disable state. Mobile FAB and hamburger menu untouched.

**Tech Stack:** React 19 + TypeScript, Tailwind CSS 4, Vitest + `@testing-library/react`, `lucide-react` icons.

**Spec:** `docs/superpowers/specs/2026-05-13-new-button-split-menu-design.md`

---

## File Structure

**Create:**
- `packages/skrebe-web/src/components/NewBundleButton.tsx` — split-button trigger + portaled menu
- `packages/skrebe-web/src/components/__tests__/NewBundleButton.test.tsx` — unit tests (Vitest, JSDOM)

**Modify:**
- `packages/skrebe-web/src/app/(app)/skrebe/SkrebeApp.tsx` — compute disabled state, drop `OpenFolderButton`/`headerExtraActions`, pass new props to `Home`
- `packages/skrebe-web/src/components/Home.tsx` — accept new props, swap `actions` block, drop `headerExtraActions` prop
- `packages/skrebe-web/src/components/storage/StorageBar.tsx` — delete `OpenFolderButton` export (only consumer is going away)

**Test conventions in this repo:**
- File starts with `// @vitest-environment jsdom`
- `import { describe, it, expect, vi, afterEach } from "vitest";`
- `import { render, fireEvent, cleanup } from "@testing-library/react";`
- `afterEach(cleanup);`
- Run a single test file: `pnpm -C packages/skrebe-web exec vitest run src/components/__tests__/NewBundleButton.test.tsx`
- Run web type-check + lint: `pnpm -C packages/skrebe-web exec tsc --noEmit && pnpm -C packages/skrebe-web lint`

---

## Task 1: Component skeleton + closed-state render test

**Files:**
- Create: `packages/skrebe-web/src/components/NewBundleButton.tsx`
- Create: `packages/skrebe-web/src/components/__tests__/NewBundleButton.test.tsx`

- [ ] **Step 1: Write the failing test**

Write `packages/skrebe-web/src/components/__tests__/NewBundleButton.test.tsx`:

```tsx
// @vitest-environment jsdom
import { describe, it, expect, vi, afterEach } from "vitest";
import { render, cleanup } from "@testing-library/react";
import { NewBundleButton } from "../NewBundleButton";

afterEach(cleanup);

const defaultProps = {
  onNewBundle: vi.fn(),
  onImport: vi.fn(),
  onOpenFolder: vi.fn(),
};

describe("NewBundleButton", () => {
  it("renders body button and caret in closed state", () => {
    const { getByRole, queryByRole } = render(
      <NewBundleButton {...defaultProps} />
    );

    expect(getByRole("button", { name: /new document/i })).toBeTruthy();
    expect(
      getByRole("button", { name: /more options/i })
    ).toBeTruthy();
    expect(queryByRole("menu")).toBeNull();
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `pnpm -C packages/skrebe-web exec vitest run src/components/__tests__/NewBundleButton.test.tsx`

Expected: FAIL — `Cannot find module '../NewBundleButton'`

- [ ] **Step 3: Write minimal implementation**

Write `packages/skrebe-web/src/components/NewBundleButton.tsx`:

```tsx
"use client";

import { type ReactNode } from "react";
import { Plus, ChevronDown } from "lucide-react";

interface NewBundleButtonProps {
  onNewBundle: () => void;
  onImport: () => void;
  onOpenFolder?: () => void;
  openFolderDisabledReason?: string;
  isImporting?: boolean;
}

export function NewBundleButton(_props: NewBundleButtonProps): ReactNode {
  return (
    <div className="hidden h-11 items-stretch overflow-hidden rounded-md bg-primary text-primary-foreground shadow-sm sm:inline-flex">
      <button
        type="button"
        aria-label="New document"
        className="flex items-center gap-2 px-4 text-sm font-semibold transition-colors hover:bg-[oklch(0_0_0/0.10)]"
      >
        <Plus className="h-4 w-4" />
        New
      </button>
      <button
        type="button"
        aria-label="More options"
        aria-haspopup="menu"
        aria-expanded={false}
        aria-controls="new-bundle-menu"
        className="relative flex items-center px-2.5 transition-colors hover:bg-[oklch(0_0_0/0.10)] before:absolute before:top-2 before:bottom-2 before:left-0 before:w-px before:bg-[oklch(1_0_0/0.22)]"
      >
        <ChevronDown className="h-4 w-4" />
      </button>
    </div>
  );
}
```

- [ ] **Step 4: Run test to verify it passes**

Run: `pnpm -C packages/skrebe-web exec vitest run src/components/__tests__/NewBundleButton.test.tsx`

Expected: PASS — 1 test passed

- [ ] **Step 5: Commit**

```bash
git add packages/skrebe-web/src/components/NewBundleButton.tsx \
        packages/skrebe-web/src/components/__tests__/NewBundleButton.test.tsx
git commit -m "feat(skrebe): scaffold NewBundleButton with closed-state markup"
```

---

## Task 2: Body button fires `onNewBundle` (and does not open the menu)

**Files:**
- Modify: `packages/skrebe-web/src/components/NewBundleButton.tsx`
- Modify: `packages/skrebe-web/src/components/__tests__/NewBundleButton.test.tsx`

- [ ] **Step 1: Write the failing test**

Append to `__tests__/NewBundleButton.test.tsx` inside the `describe` block:

```tsx
  it("body click fires onNewBundle and does not open the menu", () => {
    const onNewBundle = vi.fn();
    const { getByRole, queryByRole } = render(
      <NewBundleButton {...defaultProps} onNewBundle={onNewBundle} />
    );

    fireEvent.click(getByRole("button", { name: /new document/i }));

    expect(onNewBundle).toHaveBeenCalledTimes(1);
    expect(queryByRole("menu")).toBeNull();
  });
```

(Add `fireEvent` to the imports at the top.)

- [ ] **Step 2: Run test to verify it fails**

Run: `pnpm -C packages/skrebe-web exec vitest run src/components/__tests__/NewBundleButton.test.tsx`

Expected: FAIL — `onNewBundle` not called.

- [ ] **Step 3: Wire the click handler**

In `NewBundleButton.tsx`, destructure props and pass `onNewBundle` to the body button's `onClick`:

```tsx
export function NewBundleButton({
  onNewBundle,
  onImport,
  onOpenFolder,
  openFolderDisabledReason,
  isImporting,
}: NewBundleButtonProps): ReactNode {
  return (
    <div className="hidden h-11 items-stretch overflow-hidden rounded-md bg-primary text-primary-foreground shadow-sm sm:inline-flex">
      <button
        type="button"
        aria-label="New document"
        onClick={onNewBundle}
        className="flex items-center gap-2 px-4 text-sm font-semibold transition-colors hover:bg-[oklch(0_0_0/0.10)]"
      >
        <Plus className="h-4 w-4" />
        New
      </button>
      <button
        type="button"
        aria-label="More options"
        aria-haspopup="menu"
        aria-expanded={false}
        aria-controls="new-bundle-menu"
        className="relative flex items-center px-2.5 transition-colors hover:bg-[oklch(0_0_0/0.10)] before:absolute before:top-2 before:bottom-2 before:left-0 before:w-px before:bg-[oklch(1_0_0/0.22)]"
      >
        <ChevronDown className="h-4 w-4" />
      </button>
    </div>
  );
}
```

Suppress unused-var warnings for now by referencing the remaining props in a comment block won't compile — instead, add an eslint-disable above the function: `// eslint-disable-next-line @typescript-eslint/no-unused-vars` is noisy. Instead, *intentionally leave them unused*; lint will not fail in this repo (`noUnusedParameters` is not strict). If lint does complain at the end of Task 1 / Task 2, run `pnpm -C packages/skrebe-web lint --fix` — but it shouldn't.

- [ ] **Step 4: Run test to verify it passes**

Run: `pnpm -C packages/skrebe-web exec vitest run src/components/__tests__/NewBundleButton.test.tsx`

Expected: PASS — 2 tests passed.

- [ ] **Step 5: Commit**

```bash
git add packages/skrebe-web/src/components/NewBundleButton.tsx \
        packages/skrebe-web/src/components/__tests__/NewBundleButton.test.tsx
git commit -m "feat(skrebe): wire body click on NewBundleButton"
```

---

## Task 3: Caret toggles the menu open/closed

**Files:**
- Modify: `packages/skrebe-web/src/components/NewBundleButton.tsx`
- Modify: `packages/skrebe-web/src/components/__tests__/NewBundleButton.test.tsx`

- [ ] **Step 1: Write the failing test**

Append to the describe block:

```tsx
  it("caret click opens the menu, second click closes it", () => {
    const { getByRole, queryByRole, getByText } = render(
      <NewBundleButton {...defaultProps} />
    );
    const caret = getByRole("button", { name: /more options/i });

    fireEvent.click(caret);
    expect(getByRole("menu")).toBeTruthy();
    expect(getByText(/open folder/i)).toBeTruthy();
    expect(getByText(/^import$/i)).toBeTruthy();
    expect(caret.getAttribute("aria-expanded")).toBe("true");

    fireEvent.click(caret);
    expect(queryByRole("menu")).toBeNull();
    expect(caret.getAttribute("aria-expanded")).toBe("false");
  });
```

- [ ] **Step 2: Run test to verify it fails**

Run: `pnpm -C packages/skrebe-web exec vitest run src/components/__tests__/NewBundleButton.test.tsx`

Expected: FAIL — `getByRole("menu")` throws.

- [ ] **Step 3: Add state, menu render, and toggle**

Update `NewBundleButton.tsx`:

```tsx
"use client";

import { useState, type ReactNode } from "react";
import { Plus, ChevronDown, FolderOpen, Upload } from "lucide-react";

interface NewBundleButtonProps {
  onNewBundle: () => void;
  onImport: () => void;
  onOpenFolder?: () => void;
  openFolderDisabledReason?: string;
  isImporting?: boolean;
}

export function NewBundleButton({
  onNewBundle,
  onImport,
  onOpenFolder,
  openFolderDisabledReason,
  isImporting,
}: NewBundleButtonProps): ReactNode {
  const [isOpen, setIsOpen] = useState(false);

  return (
    <div className="relative hidden sm:inline-flex">
      <div className="flex h-11 items-stretch overflow-hidden rounded-md bg-primary text-primary-foreground shadow-sm">
        <button
          type="button"
          aria-label="New document"
          onClick={onNewBundle}
          className="flex items-center gap-2 px-4 text-sm font-semibold transition-colors hover:bg-[oklch(0_0_0/0.10)]"
        >
          <Plus className="h-4 w-4" />
          New
        </button>
        <button
          type="button"
          aria-label="More options"
          aria-haspopup="menu"
          aria-expanded={isOpen}
          aria-controls="new-bundle-menu"
          onClick={() => setIsOpen((v) => !v)}
          className="relative flex items-center px-2.5 transition-colors hover:bg-[oklch(0_0_0/0.10)] before:absolute before:top-2 before:bottom-2 before:left-0 before:w-px before:bg-[oklch(1_0_0/0.22)]"
        >
          <ChevronDown className="h-4 w-4" />
        </button>
      </div>

      {isOpen && (
        <div
          id="new-bundle-menu"
          role="menu"
          className="absolute right-0 top-[calc(100%+6px)] z-50 min-w-[220px] rounded-lg border border-border bg-background p-1 shadow-lg"
        >
          <button
            type="button"
            role="menuitem"
            className="flex w-full items-center gap-2.5 rounded-md px-2.5 py-2 text-left text-sm font-medium text-foreground transition-colors hover:bg-background-secondary"
          >
            <FolderOpen className="h-4 w-4" />
            Open folder
          </button>
          <button
            type="button"
            role="menuitem"
            className="flex w-full items-center gap-2.5 rounded-md px-2.5 py-2 text-left text-sm font-medium text-foreground transition-colors hover:bg-background-secondary"
          >
            <Upload className="h-4 w-4" />
            Import
          </button>
        </div>
      )}
    </div>
  );
}
```

Note: rendering the menu inline (not via portal) for now. We'll keep it that way unless a real-world z-index issue surfaces during the smoke check; inline keeps tests simpler and we already have `z-50` against a `z-20` header.

- [ ] **Step 4: Run test to verify it passes**

Run: `pnpm -C packages/skrebe-web exec vitest run src/components/__tests__/NewBundleButton.test.tsx`

Expected: PASS — 3 tests passed.

- [ ] **Step 5: Commit**

```bash
git add packages/skrebe-web/src/components/NewBundleButton.tsx \
        packages/skrebe-web/src/components/__tests__/NewBundleButton.test.tsx
git commit -m "feat(skrebe): toggle dropdown menu on caret click"
```

---

## Task 4: Menu items fire handlers and close the menu

**Files:**
- Modify: `packages/skrebe-web/src/components/NewBundleButton.tsx`
- Modify: `packages/skrebe-web/src/components/__tests__/NewBundleButton.test.tsx`

- [ ] **Step 1: Write the failing test**

Append:

```tsx
  it("Open folder click fires onOpenFolder and closes the menu", () => {
    const onOpenFolder = vi.fn();
    const { getByRole, getByText, queryByRole } = render(
      <NewBundleButton {...defaultProps} onOpenFolder={onOpenFolder} />
    );
    fireEvent.click(getByRole("button", { name: /more options/i }));
    fireEvent.click(getByText(/open folder/i));

    expect(onOpenFolder).toHaveBeenCalledTimes(1);
    expect(queryByRole("menu")).toBeNull();
  });

  it("Import click fires onImport and closes the menu", () => {
    const onImport = vi.fn();
    const { getByRole, getByText, queryByRole } = render(
      <NewBundleButton {...defaultProps} onImport={onImport} />
    );
    fireEvent.click(getByRole("button", { name: /more options/i }));
    fireEvent.click(getByText(/^import$/i));

    expect(onImport).toHaveBeenCalledTimes(1);
    expect(queryByRole("menu")).toBeNull();
  });
```

- [ ] **Step 2: Run test to verify it fails**

Run: `pnpm -C packages/skrebe-web exec vitest run src/components/__tests__/NewBundleButton.test.tsx`

Expected: FAIL — neither handler is called.

- [ ] **Step 3: Wire menu item handlers**

In `NewBundleButton.tsx`, add a `close` helper and wire each item:

```tsx
  const close = () => setIsOpen(false);
  const handleOpenFolder = () => {
    onOpenFolder?.();
    close();
  };
  const handleImport = () => {
    onImport();
    close();
  };
```

Update the menu items to use these:

```tsx
<button
  type="button"
  role="menuitem"
  onClick={handleOpenFolder}
  className="flex w-full items-center gap-2.5 rounded-md px-2.5 py-2 text-left text-sm font-medium text-foreground transition-colors hover:bg-background-secondary"
>
  <FolderOpen className="h-4 w-4" />
  Open folder
</button>
<button
  type="button"
  role="menuitem"
  onClick={handleImport}
  className="flex w-full items-center gap-2.5 rounded-md px-2.5 py-2 text-left text-sm font-medium text-foreground transition-colors hover:bg-background-secondary"
>
  <Upload className="h-4 w-4" />
  Import
</button>
```

- [ ] **Step 4: Run test to verify it passes**

Run: `pnpm -C packages/skrebe-web exec vitest run src/components/__tests__/NewBundleButton.test.tsx`

Expected: PASS — 5 tests passed.

- [ ] **Step 5: Commit**

```bash
git add packages/skrebe-web/src/components/NewBundleButton.tsx \
        packages/skrebe-web/src/components/__tests__/NewBundleButton.test.tsx
git commit -m "feat(skrebe): wire menu item click handlers and auto-close"
```

---

## Task 5: Open folder disabled state (both paths)

**Files:**
- Modify: `packages/skrebe-web/src/components/NewBundleButton.tsx`
- Modify: `packages/skrebe-web/src/components/__tests__/NewBundleButton.test.tsx`

Two disable paths must work:
- `onOpenFolder` is `undefined` → disabled with default browser-not-supported reason.
- `onOpenFolder` is defined **and** `openFolderDisabledReason` is set → disabled with that reason.

- [ ] **Step 1: Write the failing tests**

Append:

```tsx
  it("disables Open folder when onOpenFolder is undefined", () => {
    const { getByRole, getByText } = render(
      <NewBundleButton
        {...defaultProps}
        onOpenFolder={undefined}
      />
    );
    fireEvent.click(getByRole("button", { name: /more options/i }));
    const item = getByText(/open folder/i).closest("button")!;

    expect(item.getAttribute("aria-disabled")).toBe("true");
    expect(item.getAttribute("title")).toMatch(
      /isn't supported in this browser/i
    );
  });

  it("does not fire onOpenFolder when disabled item is clicked", () => {
    const onOpenFolder = vi.fn();
    const { getByRole, getByText } = render(
      <NewBundleButton
        {...defaultProps}
        onOpenFolder={onOpenFolder}
        openFolderDisabledReason="Already using folder: papers"
      />
    );
    fireEvent.click(getByRole("button", { name: /more options/i }));
    const item = getByText(/open folder/i).closest("button")!;

    expect(item.getAttribute("title")).toBe("Already using folder: papers");
    fireEvent.click(item);
    expect(onOpenFolder).not.toHaveBeenCalled();
  });
```

- [ ] **Step 2: Run tests to verify they fail**

Run: `pnpm -C packages/skrebe-web exec vitest run src/components/__tests__/NewBundleButton.test.tsx`

Expected: FAIL — `aria-disabled` not present / `onOpenFolder` was called.

- [ ] **Step 3: Implement the disabled state**

In `NewBundleButton.tsx`, compute the disabled-ness above the JSX:

```tsx
  const DEFAULT_FS_UNSUPPORTED_REASON =
    "Folder access isn't supported in this browser. Try Chrome or Edge on desktop.";

  const openFolderDisabled = !onOpenFolder || Boolean(openFolderDisabledReason);
  const openFolderTitle = openFolderDisabled
    ? openFolderDisabledReason ?? DEFAULT_FS_UNSUPPORTED_REASON
    : undefined;
```

Replace the Open folder menu item with a conditional render:

```tsx
<button
  type="button"
  role="menuitem"
  aria-disabled={openFolderDisabled || undefined}
  title={openFolderTitle}
  onClick={openFolderDisabled ? undefined : handleOpenFolder}
  className={
    openFolderDisabled
      ? "flex w-full items-center gap-2.5 rounded-md px-2.5 py-2 text-left text-sm font-medium text-foreground-faint cursor-not-allowed"
      : "flex w-full items-center gap-2.5 rounded-md px-2.5 py-2 text-left text-sm font-medium text-foreground transition-colors hover:bg-background-secondary"
  }
>
  <FolderOpen className="h-4 w-4" />
  Open folder
</button>
```

- [ ] **Step 4: Run tests to verify they pass**

Run: `pnpm -C packages/skrebe-web exec vitest run src/components/__tests__/NewBundleButton.test.tsx`

Expected: PASS — 7 tests passed.

- [ ] **Step 5: Commit**

```bash
git add packages/skrebe-web/src/components/NewBundleButton.tsx \
        packages/skrebe-web/src/components/__tests__/NewBundleButton.test.tsx
git commit -m "feat(skrebe): disable Open folder when FS unsupported or already mounted"
```

---

## Task 6: `isImporting` disables Import and shows a spinner

**Files:**
- Modify: `packages/skrebe-web/src/components/NewBundleButton.tsx`
- Modify: `packages/skrebe-web/src/components/__tests__/NewBundleButton.test.tsx`

- [ ] **Step 1: Write the failing test**

Append:

```tsx
  it("disables Import and shows spinner when isImporting is true", () => {
    const onImport = vi.fn();
    const { getByRole, getByText, container } = render(
      <NewBundleButton
        {...defaultProps}
        onImport={onImport}
        isImporting={true}
      />
    );
    fireEvent.click(getByRole("button", { name: /more options/i }));
    const item = getByText(/import/i).closest("button")!;

    expect(item.getAttribute("aria-disabled")).toBe("true");
    expect(container.querySelector("[data-testid='import-spinner']")).toBeTruthy();

    fireEvent.click(item);
    expect(onImport).not.toHaveBeenCalled();
  });
```

- [ ] **Step 2: Run test to verify it fails**

Run: `pnpm -C packages/skrebe-web exec vitest run src/components/__tests__/NewBundleButton.test.tsx`

Expected: FAIL — `aria-disabled` not present / spinner missing.

- [ ] **Step 3: Implement**

Import `Spinner` at the top of `NewBundleButton.tsx`:

```tsx
import { Spinner } from "@/components/ui/Spinner";
```

Replace the Import menu item with:

```tsx
<button
  type="button"
  role="menuitem"
  aria-disabled={isImporting || undefined}
  onClick={isImporting ? undefined : handleImport}
  className={
    isImporting
      ? "flex w-full items-center gap-2.5 rounded-md px-2.5 py-2 text-left text-sm font-medium text-foreground-faint cursor-not-allowed"
      : "flex w-full items-center gap-2.5 rounded-md px-2.5 py-2 text-left text-sm font-medium text-foreground transition-colors hover:bg-background-secondary"
  }
>
  {isImporting ? (
    <Spinner className="h-4 w-4" data-testid="import-spinner" />
  ) : (
    <Upload className="h-4 w-4" />
  )}
  {isImporting ? "Importing…" : "Import"}
</button>
```

- [ ] **Step 4: Run test to verify it passes**

Run: `pnpm -C packages/skrebe-web exec vitest run src/components/__tests__/NewBundleButton.test.tsx`

Expected: PASS — 8 tests passed.

- [ ] **Step 5: Commit**

```bash
git add packages/skrebe-web/src/components/NewBundleButton.tsx \
        packages/skrebe-web/src/components/__tests__/NewBundleButton.test.tsx
git commit -m "feat(skrebe): show spinner and disable Import while importing"
```

---

## Task 7: Outside click closes the menu

**Files:**
- Modify: `packages/skrebe-web/src/components/NewBundleButton.tsx`
- Modify: `packages/skrebe-web/src/components/__tests__/NewBundleButton.test.tsx`

- [ ] **Step 1: Write the failing test**

Append:

```tsx
  it("closes the menu when a mousedown happens outside", () => {
    const { getByRole, queryByRole } = render(
      <div>
        <NewBundleButton {...defaultProps} />
        <button data-testid="outside">outside</button>
      </div>
    );
    fireEvent.click(getByRole("button", { name: /more options/i }));
    expect(getByRole("menu")).toBeTruthy();

    fireEvent.mouseDown(document.body);
    expect(queryByRole("menu")).toBeNull();
  });
```

- [ ] **Step 2: Run test to verify it fails**

Run: `pnpm -C packages/skrebe-web exec vitest run src/components/__tests__/NewBundleButton.test.tsx`

Expected: FAIL — menu still present.

- [ ] **Step 3: Add `useOnClickOutside` and a container ref**

In `NewBundleButton.tsx`, add imports and ref/hook usage:

```tsx
import { useRef, useState, type ReactNode } from "react";
import { useOnClickOutside } from "@/hooks/useOnClickOutside";
```

Inside the component, before the JSX:

```tsx
  const containerRef = useRef<HTMLDivElement>(null);
  useOnClickOutside(containerRef, () => setIsOpen(false), isOpen);
```

Attach the ref to the outer container `<div>`:

```tsx
<div ref={containerRef} className="relative hidden sm:inline-flex">
```

- [ ] **Step 4: Run test to verify it passes**

Run: `pnpm -C packages/skrebe-web exec vitest run src/components/__tests__/NewBundleButton.test.tsx`

Expected: PASS — 9 tests passed.

- [ ] **Step 5: Commit**

```bash
git add packages/skrebe-web/src/components/NewBundleButton.tsx \
        packages/skrebe-web/src/components/__tests__/NewBundleButton.test.tsx
git commit -m "feat(skrebe): close NewBundleButton menu on outside click"
```

---

## Task 8: Escape closes the menu and returns focus to the caret

**Files:**
- Modify: `packages/skrebe-web/src/components/NewBundleButton.tsx`
- Modify: `packages/skrebe-web/src/components/__tests__/NewBundleButton.test.tsx`

- [ ] **Step 1: Write the failing test**

Append:

```tsx
  it("closes the menu on Escape and returns focus to the caret", () => {
    const { getByRole, queryByRole } = render(
      <NewBundleButton {...defaultProps} />
    );
    const caret = getByRole("button", { name: /more options/i });
    fireEvent.click(caret);
    expect(getByRole("menu")).toBeTruthy();

    fireEvent.keyDown(document, { key: "Escape" });
    expect(queryByRole("menu")).toBeNull();
    expect(document.activeElement).toBe(caret);
  });
```

- [ ] **Step 2: Run test to verify it fails**

Run: `pnpm -C packages/skrebe-web exec vitest run src/components/__tests__/NewBundleButton.test.tsx`

Expected: FAIL — menu still open.

- [ ] **Step 3: Add Escape handler + caret ref**

Add `useEffect` to imports:

```tsx
import { useEffect, useRef, useState, type ReactNode } from "react";
```

Inside the component, add a caret ref and an Escape effect:

```tsx
  const caretRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!isOpen) return;
    const handler = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setIsOpen(false);
        caretRef.current?.focus();
      }
    };
    document.addEventListener("keydown", handler);
    return () => document.removeEventListener("keydown", handler);
  }, [isOpen]);
```

Attach the ref to the caret button:

```tsx
<button
  ref={caretRef}
  type="button"
  aria-label="More options"
  ...
```

- [ ] **Step 4: Run test to verify it passes**

Run: `pnpm -C packages/skrebe-web exec vitest run src/components/__tests__/NewBundleButton.test.tsx`

Expected: PASS — 10 tests passed.

- [ ] **Step 5: Commit**

```bash
git add packages/skrebe-web/src/components/NewBundleButton.tsx \
        packages/skrebe-web/src/components/__tests__/NewBundleButton.test.tsx
git commit -m "feat(skrebe): Escape closes NewBundleButton menu and restores focus"
```

---

## Task 9: Keyboard arrow navigation across menu items

**Files:**
- Modify: `packages/skrebe-web/src/components/NewBundleButton.tsx`
- Modify: `packages/skrebe-web/src/components/__tests__/NewBundleButton.test.tsx`

Disabled items remain focusable (per spec) so screen-reader users hear the disabled reason.

- [ ] **Step 1: Write the failing test**

Append:

```tsx
  it("ArrowDown / ArrowUp / Home / End navigate between menu items including disabled ones", () => {
    const { getByRole, getByText } = render(
      <NewBundleButton
        {...defaultProps}
        onOpenFolder={undefined} /* disabled */
      />
    );
    const caret = getByRole("button", { name: /more options/i });
    fireEvent.click(caret);

    const openFolderItem = getByText(/open folder/i).closest("button")!;
    const importItem = getByText(/^import$/i).closest("button")!;

    // ArrowDown from caret focuses first item (Open folder, disabled-but-focusable)
    fireEvent.keyDown(caret, { key: "ArrowDown" });
    expect(document.activeElement).toBe(openFolderItem);

    // ArrowDown moves to next item (Import)
    fireEvent.keyDown(openFolderItem, { key: "ArrowDown" });
    expect(document.activeElement).toBe(importItem);

    // ArrowUp goes back to Open folder
    fireEvent.keyDown(importItem, { key: "ArrowUp" });
    expect(document.activeElement).toBe(openFolderItem);

    // End jumps to last item
    fireEvent.keyDown(openFolderItem, { key: "End" });
    expect(document.activeElement).toBe(importItem);

    // Home jumps to first item
    fireEvent.keyDown(importItem, { key: "Home" });
    expect(document.activeElement).toBe(openFolderItem);
  });
```

- [ ] **Step 2: Run test to verify it fails**

Run: `pnpm -C packages/skrebe-web exec vitest run src/components/__tests__/NewBundleButton.test.tsx`

Expected: FAIL — focus does not move.

- [ ] **Step 3: Implement arrow nav**

The simplest correct implementation: attach an `onKeyDown` on the menu container that tracks which menuitem is focused via `tabIndex` + `data-index` attributes, and the trigger group container handles ArrowDown when the caret has focus.

Add an `itemRefs` array and handlers. Replace the menu block with:

```tsx
  const itemRefs = useRef<(HTMLButtonElement | null)[]>([]);

  const focusItem = (index: number) => {
    const items = itemRefs.current.filter((el): el is HTMLButtonElement =>
      Boolean(el)
    );
    if (items.length === 0) return;
    const wrapped = (index + items.length) % items.length;
    items[wrapped]?.focus();
  };

  const handleTriggerKeyDown = (e: React.KeyboardEvent<HTMLElement>) => {
    if (!isOpen) return;
    if (e.key === "ArrowDown") {
      e.preventDefault();
      focusItem(0);
    }
  };

  const handleItemKeyDown =
    (currentIndex: number) => (e: React.KeyboardEvent<HTMLButtonElement>) => {
      if (e.key === "ArrowDown") {
        e.preventDefault();
        focusItem(currentIndex + 1);
      } else if (e.key === "ArrowUp") {
        e.preventDefault();
        focusItem(currentIndex - 1);
      } else if (e.key === "Home") {
        e.preventDefault();
        focusItem(0);
      } else if (e.key === "End") {
        e.preventDefault();
        focusItem(itemRefs.current.length - 1);
      }
    };
```

Attach `onKeyDown={handleTriggerKeyDown}` to the caret button. Update each menu item to register its ref and key handler. Open folder item:

```tsx
<button
  ref={(el) => {
    itemRefs.current[0] = el;
  }}
  onKeyDown={handleItemKeyDown(0)}
  type="button"
  role="menuitem"
  ...
```

Import item gets `itemRefs.current[1] = el` and `handleItemKeyDown(1)`.

Add `import type React` (already there via the JSX namespace; not needed as a value import).

- [ ] **Step 4: Run test to verify it passes**

Run: `pnpm -C packages/skrebe-web exec vitest run src/components/__tests__/NewBundleButton.test.tsx`

Expected: PASS — 11 tests passed.

- [ ] **Step 5: Commit**

```bash
git add packages/skrebe-web/src/components/NewBundleButton.tsx \
        packages/skrebe-web/src/components/__tests__/NewBundleButton.test.tsx
git commit -m "feat(skrebe): keyboard arrow navigation in NewBundleButton menu"
```

---

## Task 10: Wire `NewBundleButton` into `SkrebeApp` + `Home`

**Files:**
- Modify: `packages/skrebe-web/src/app/(app)/skrebe/SkrebeApp.tsx`
- Modify: `packages/skrebe-web/src/components/Home.tsx`

This task touches both files in one commit. `SkrebeApp` passes new props down to `<Home>`; `Home` must accept them in the same change set or `tsc` will fail.

### Part A — `SkrebeApp.tsx`

- [ ] **Step 1: Remove the `OpenFolderButton` import**

Edit `SkrebeApp.tsx` lines 9-12. Replace:

```tsx
import {
  OpenFolderButton,
  StorageModeBar,
} from "@/components/storage/StorageBar";
```

with:

```tsx
import { StorageModeBar } from "@/components/storage/StorageBar";
```

- [ ] **Step 2: Replace the `headerExtraActions` block with disable state**

Find lines 246-249:

```tsx
  const headerExtraActions =
    fsAvailable && mode === "idb" ? (
      <OpenFolderButton onClick={handleOpenFolder} />
    ) : null;
```

Replace with:

```tsx
  const openFolderDisabledReason = !fsAvailable
    ? "Folder access isn't supported in this browser. Try Chrome or Edge on desktop."
    : mode === "fs"
      ? `Already using folder: ${directoryName ?? "current"}`
      : undefined;

  const openFolderHandler = openFolderDisabledReason
    ? undefined
    : handleOpenFolder;
```

- [ ] **Step 3: Update the `<Home>` props**

Find the `<Home>` element. Remove `headerExtraActions={headerExtraActions}` and add the two new props:

```tsx
<Home
  bundles={bundles}
  onSelectBundle={handleSelectBundle}
  onNewBundle={handleNewBundle}
  onImport={handleImport}
  onDeleteBundle={handleDeleteBundle}
  isImporting={isImporting}
  onOpenFolder={openFolderHandler}
  openFolderDisabledReason={openFolderDisabledReason}
  storageBar={
    <StorageModeBar
      mode={mode}
      directoryName={directoryName}
      fsAvailable={fsAvailable}
      showArchived={showArchived}
      onToggleShowArchived={handleToggleShowArchived}
      onSwitchToIdb={handleSwitchToIdb}
      savedDirectoryName={savedDirectoryName}
      onReopenFolder={handleReopenFolder}
    />
  }
/>
```

### Part B — `Home.tsx`

- [ ] **Step 4: Update the `HomeProps` interface (lines 11-22)**

Replace:

```tsx
interface HomeProps {
  bundles: BundleListItem[];
  onSelectBundle: (id: string) => void;
  onNewBundle: () => void;
  onImport: (file: File) => void;
  onDeleteBundle: (id: string) => void;
  isImporting?: boolean;
  /** Extra controls injected into the AppHeader actions slot (e.g., "Open Folder"). */
  headerExtraActions?: ReactNode;
  /** Banner area rendered between AppHeader and the search bar (e.g., storage mode chrome). */
  storageBar?: ReactNode;
}
```

with:

```tsx
interface HomeProps {
  bundles: BundleListItem[];
  onSelectBundle: (id: string) => void;
  onNewBundle: () => void;
  onImport: (file: File) => void;
  onDeleteBundle: (id: string) => void;
  isImporting?: boolean;
  /** Folder-picker click handler. `undefined` renders the menu item disabled. */
  onOpenFolder?: () => void;
  /** Tooltip explaining why "Open folder" is disabled. */
  openFolderDisabledReason?: string;
  /** Banner area rendered between AppHeader and the search bar (e.g., storage mode chrome). */
  storageBar?: ReactNode;
}
```

- [ ] **Step 5: Update the destructured props (lines 24-33)**

Replace:

```tsx
export function Home({
  bundles,
  onSelectBundle,
  onNewBundle,
  onImport,
  onDeleteBundle,
  isImporting,
  headerExtraActions,
  storageBar,
}: HomeProps): ReactNode {
```

with:

```tsx
export function Home({
  bundles,
  onSelectBundle,
  onNewBundle,
  onImport,
  onDeleteBundle,
  isImporting,
  onOpenFolder,
  openFolderDisabledReason,
  storageBar,
}: HomeProps): ReactNode {
```

- [ ] **Step 6: Add the `NewBundleButton` import**

Add at the top of `Home.tsx`:

```tsx
import { NewBundleButton } from "@/components/NewBundleButton";
```

- [ ] **Step 7: Replace the `actions` block**

In the `<AppHeader ... />` call (around lines 258-309), the current `actions={...}` prop contains: `{headerExtraActions}`, a desktop-only Import `<button>`, and a desktop-only New `<button>`. Replace the entire `actions={<>...</>}` JSX expression with:

```tsx
actions={
  <NewBundleButton
    onNewBundle={onNewBundle}
    onImport={handleImportClick}
    onOpenFolder={onOpenFolder}
    openFolderDisabledReason={openFolderDisabledReason}
    isImporting={isImporting}
  />
}
```

(`handleImportClick` is already defined in `Home.tsx` at line ~60. The mobile FAB and the rest of the file are untouched.)

- [ ] **Step 8: Run type-check, lint, and tests**

Run: `pnpm -C packages/skrebe-web exec tsc --noEmit`
Expected: no errors.

Run: `pnpm -C packages/skrebe-web lint`
Expected: no errors.

Run: `pnpm -C packages/skrebe-web exec vitest run src/components/__tests__/NewBundleButton.test.tsx`
Expected: PASS — 11 tests passed.

- [ ] **Step 9: Commit (SkrebeApp + Home together)**

```bash
git add packages/skrebe-web/src/app/\(app\)/skrebe/SkrebeApp.tsx \
        packages/skrebe-web/src/components/Home.tsx
git commit -m "feat(skrebe): use NewBundleButton in home header, remove triple-button row"
```

---

## Task 11: Delete the now-unused `OpenFolderButton` export

**Files:**
- Modify: `packages/skrebe-web/src/components/storage/StorageBar.tsx`

Verified during brainstorming that `SkrebeApp` was the only consumer. After Task 10 it's unused.

- [ ] **Step 1: Verify no remaining consumers**

Run: `grep -rn "OpenFolderButton" packages/skrebe-web/src --include="*.ts" --include="*.tsx"`

Expected: only `StorageBar.tsx` lines (the definition itself).

- [ ] **Step 2: Delete the `OpenFolderButton` interface and component**

In `StorageBar.tsx`, delete lines 1-41 selectively. Concretely, remove:

```tsx
interface OpenFolderButtonProps {
  onClick: () => void;
  /** Optional override label for narrow viewports. */
  label?: string;
}

/**
 * Compact "Open folder" CTA. Caller is responsible for hiding it when
 * `isFilesystemModeAvailable()` returns `false`.
 */
export function OpenFolderButton({
  onClick,
  label = "Open folder",
}: OpenFolderButtonProps): ReactNode {
  return (
    <button
      onClick={onClick}
      className="hidden min-h-[44px] min-w-[44px] items-center justify-center gap-2 rounded-md border border-border px-3 py-2 text-sm font-semibold whitespace-nowrap text-foreground-muted transition-all hover:bg-background-secondary sm:flex sm:px-4"
    >
      <svg
        className="h-4 w-4"
        fill="none"
        viewBox="0 0 24 24"
        stroke="currentColor"
      >
        <path
          strokeLinecap="round"
          strokeLinejoin="round"
          strokeWidth={2}
          d="M3 7a2 2 0 012-2h4l2 2h8a2 2 0 012 2v8a2 2 0 01-2 2H5a2 2 0 01-2-2V7z"
        />
      </svg>
      <span>{label}</span>
    </button>
  );
}
```

Leave the file's `"use client";`, `import type { ReactNode }`, `import type { StorageMode }`, and the entire `StorageModeBar` component intact.

- [ ] **Step 3: Run type-check and tests**

Run: `pnpm -C packages/skrebe-web exec tsc --noEmit && pnpm -C packages/skrebe-web exec vitest run`

Expected: no errors, all tests pass.

- [ ] **Step 4: Commit**

```bash
git add packages/skrebe-web/src/components/storage/StorageBar.tsx
git commit -m "refactor(skrebe): remove unused OpenFolderButton export"
```

---

## Task 12: Manual smoke check (no commits)

- [ ] **Step 1: Start the dev server**

Run: `pnpm dev:web`

Open: `http://localhost:3001`

- [ ] **Step 2: Verify the closed-state button**

Look at the right of the home header. Confirm:
- One blue button labeled `+ New` with a small caret on the right separated by a thin vertical line.
- The old `Open folder` and `Import` buttons are gone.
- The avatar / hamburger is still to the right of the new button.

- [ ] **Step 3: Verify body click**

Click the body (`+ New` area). Expected: navigates to a new untitled document (same behavior as before).

- [ ] **Step 4: Verify menu open + Open folder enabled state (Chrome only)**

In Chrome or Edge on desktop, click the caret. Expected:
- Menu opens beneath the button, right-aligned.
- `Open folder` is enabled (full-color text), no tooltip on hover.
- `Import` is enabled.

Click `Open folder`. Expected: folder-picker dialog appears (same as before).

- [ ] **Step 5: Verify Open folder disabled when in FS mode**

After picking a folder, the storage bar shows `Folder: <name>`. Re-open the caret menu. Expected:
- `Open folder` is greyed out.
- Hovering the item shows tooltip `Already using folder: <name>`.
- Clicking it does nothing.

- [ ] **Step 6: Verify Safari behavior**

Open the same page in Safari. Click the caret. Expected:
- `Open folder` is greyed out.
- Tooltip on hover: `Folder access isn't supported in this browser. Try Chrome or Edge on desktop.`

- [ ] **Step 7: Verify Import**

In any browser, click caret → `Import`. Expected: file picker opens. Pick a `.papia.json` file. Expected: the menu closes, `Import…` label appears in the menu briefly with a spinner if you re-open during import.

- [ ] **Step 8: Verify keyboard nav**

Tab through the header until focus lands on the caret button. Press `Enter` (or `ArrowDown`). Expected:
- Menu opens, focus moves to first menu item.
- `ArrowDown`/`ArrowUp` cycle between `Open folder` and `Import`.
- `Escape` closes the menu and focus returns to the caret.

- [ ] **Step 9: Verify mobile (Chrome devtools narrow viewport, <640px)**

In devtools, switch to a phone preset. Expected:
- New split button is hidden.
- The bottom-right `+` FAB is visible (unchanged).
- The hamburger menu still contains `Import` (unchanged).
- No new `Open folder` entry was added to the hamburger (out of scope).

- [ ] **Step 10: If any visual or behavioral issue surfaced, file follow-up notes inline in `docs/superpowers/specs/2026-05-13-new-button-split-menu-design.md` under a new "Smoke check findings" section, then commit only that doc change. No code changes in this task.**

---

## Done

After Task 11 (and optionally Task 12's doc note), the feature is shipped. Summary commit-trail:

1. `feat(skrebe): scaffold NewBundleButton with closed-state markup`
2. `feat(skrebe): wire body click on NewBundleButton`
3. `feat(skrebe): toggle dropdown menu on caret click`
4. `feat(skrebe): wire menu item click handlers and auto-close`
5. `feat(skrebe): disable Open folder when FS unsupported or already mounted`
6. `feat(skrebe): show spinner and disable Import while importing`
7. `feat(skrebe): close NewBundleButton menu on outside click`
8. `feat(skrebe): Escape closes NewBundleButton menu and restores focus`
9. `feat(skrebe): keyboard arrow navigation in NewBundleButton menu`
10. `feat(skrebe): use NewBundleButton in home header, remove triple-button row`
11. `refactor(skrebe): remove unused OpenFolderButton export`
