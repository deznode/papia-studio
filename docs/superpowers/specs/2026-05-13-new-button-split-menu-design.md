# Design — Skrebe header "New" split-button menu

**Date:** 2026-05-13
**Status:** Draft for implementation
**Author:** Joaquim (with Claude)

## Problem

The Skrebe home header currently shows three desktop buttons in a row:

1. `Open folder` — conditional: only rendered when `fsAvailable && mode === "idb"`
2. `Import` — always rendered
3. `+ New` (primary blue) — always rendered

Three buttons of similar visual weight competing for attention obscures the primary action (create a new document) and adds horizontal chrome to a content-first surface that's supposed to fade into the background. We want one clear primary action with the other two demoted into a dropdown.

## Goal

Replace the three desktop header buttons with a single **unified split button**:

- The body of the button creates a new document (one click, no menu hop).
- A caret on the right opens a dropdown containing `Open folder` and `Import`.

Mobile is untouched: it keeps the existing `+` FAB and hamburger-menu Import item.

## Non-goals

- Touching mobile. The File System Access API is unsupported on every mobile browser we ship to, so there is no useful version of `Open folder` to put on mobile.
- Adding a menu library. Existing `UserMenu.tsx` already implements the popover pattern (portal + outside-click + Escape) without one.
- Introducing a new tooltip component. The disabled `Open folder` reason uses the native `title` attribute.
- Changing the existing `onImport` plumbing through `AppHeader` → `UserMenu` for the mobile hamburger. That stays.

## Design

### Visual

Variant A from the brainstorming mockup (`docs/superpowers/specs/scratch/new-button-variants.html`): a single primary-color (blue) button with a thin vertical divider separating the `+ New` body from a small caret on the right. Looks like one button with two click zones.

Token usage (no new tokens introduced):

- Background: `bg-primary`, hover `bg-primary-hover`
- Text: `text-primary-foreground`
- Divider: 1px line at `oklch(1 0 0 / 0.22)` over primary, vertical, inset 8px top/bottom
- Border radius: `rounded-md` (matches existing primary button)
- Height: `min-h-[44px]` (matches existing primary button, meets touch target)

Menu (dropdown panel):

- White card on light theme / `--background` token
- 1px `border`, `rounded-lg`, soft shadow
- Items: 13.5px medium weight, leading icon (`lucide-react`: `FolderOpen`, `Upload`)
- Disabled items: `text-foreground-faint`, no hover background, `cursor-not-allowed`

### Component

New file: `packages/skrebe-web/src/components/NewBundleButton.tsx`

```tsx
interface NewBundleButtonProps {
  onNewBundle: () => void;
  onImport: () => void;
  onOpenFolder?: () => void; // undefined → disabled
  openFolderDisabledReason?: string; // tooltip text when disabled
  isImporting?: boolean;
}
```

Disabled-state contract for `Open folder`:

- `onOpenFolder === undefined` → item is disabled, `title` defaults to `"Folder access isn't supported in this browser. Try Chrome or Edge on desktop."`
- `onOpenFolder` defined but `openFolderDisabledReason` set → item disabled, `title` shows the reason (e.g., `"Already using folder: papers"`)
- Both `onOpenFolder` defined and `openFolderDisabledReason` undefined → item enabled

`Import` item is disabled while `isImporting === true` and shows a spinner inline.

Renders only at `sm:` and above (`hidden sm:inline-flex`). Mobile breakpoints render nothing.

### Behavior & accessibility

Trigger DOM (a single inline-flex container wrapping two buttons):

- **Body button:** `aria-label="New document"`. Click and `Enter`/`Space` fire `onNewBundle`. Does not toggle the menu.
- **Caret button:** `aria-haspopup="menu"`, `aria-expanded={isOpen}`, `aria-controls="new-bundle-menu"`. Click toggles. `Enter`/`Space`/`ArrowDown` open and focus the first menu item.

Menu (portal'd to `document.body`):

- `role="menu"`, `id="new-bundle-menu"`. Items have `role="menuitem"`.
- Anchored to the right edge of the trigger, 6px below.
- Closes on: item click (for enabled items), outside click (`useOnClickOutside`), `Escape`, focus leaving the menu+trigger group.
- On close, focus returns to the caret button.
- Keyboard nav inside menu: `ArrowDown`/`ArrowUp` move focus, `Home`/`End` jump to ends, `Enter` activates, `Escape` closes. Disabled items are **focusable** but not activatable so screen-reader users hear the disabled reason via the `title` attribute (announced as the item's accessible description).

Disabled `Open folder` rendering:

```tsx
<button
  role="menuitem"
  aria-disabled={isDisabled}
  title={isDisabled ? disabledReason : undefined}
  onClick={isDisabled ? undefined : onOpenFolder}
  className={isDisabled ? disabledClasses : enabledClasses}
>
  <FolderOpen className="h-4 w-4" />
  Open folder
</button>
```

### Wiring

**`packages/skrebe-web/src/app/(app)/skrebe/SkrebeApp.tsx`:**

Compute the disabled reason and the conditional handler:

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

Remove the existing `headerExtraActions` block and the `OpenFolderButton` import. Pass the new props through to `<Home>`:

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
  storageBar={...}
/>
```

**`packages/skrebe-web/src/components/Home.tsx`:**

- Drop the `headerExtraActions` prop from the interface and destructure.
- Add `onOpenFolder`, `openFolderDisabledReason` to the props interface.
- Replace the entire `actions={...}` block (lines ~258–309 — the desktop-only Import and New buttons) with:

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

Untouched in `Home.tsx`:

- The mobile `+` FAB at the bottom of the file (lines ~361–368)
- The `onImport={handleImportClick}` passed into `AppHeader` (used by the mobile hamburger via `UserMenu`)
- The hidden file input + `handleFileChange`/`handleImportClick` logic

**`packages/skrebe-web/src/components/storage/StorageBar.tsx`:**

- Delete `OpenFolderButton` and its `OpenFolderButtonProps` interface (no remaining consumers; verified via grep).
- `StorageModeBar` is untouched.

## Testing

### Unit tests

New file: `packages/skrebe-web/src/components/__tests__/NewBundleButton.test.tsx`, Vitest + Testing Library, following the existing component-test style.

Cases:

1. Renders body button and caret in default closed state.
2. Body click calls `onNewBundle` and does **not** open the menu.
3. Caret click opens the menu; second click closes it.
4. Menu shows `Open folder` and `Import`; clicking each enabled item fires the right handler and closes the menu.
5. `onOpenFolder={undefined}` → `Open folder` has `aria-disabled="true"` and a `title` with the default browser-not-supported reason; click is a no-op.
6. `onOpenFolder` defined + `openFolderDisabledReason="Already using folder: papers"` → `Open folder` is disabled with that exact tooltip; click is a no-op.
7. `isImporting={true}` → `Import` is disabled, spinner visible, click is a no-op. `Open folder` remains independently enabled/disabled per its own props.
8. `Escape` while menu is open: closes menu, returns focus to caret button.
9. Outside click closes the menu.
10. `ArrowDown`/`ArrowUp` move focus between menu items, including across disabled items (they remain focusable).

### Smoke check (manual)

Run `pnpm dev:web` and verify in two browsers:

- **Chrome desktop** (FS supported): `Open folder` is enabled by default, disabled with "Already using folder: …" after picking a folder.
- **Safari desktop** (FS unsupported): `Open folder` is permanently disabled with the browser-not-supported tooltip.

In both browsers, verify keyboard navigation: Tab to caret, `Enter` opens menu, arrow keys move, `Enter` activates, `Escape` closes.

No Playwright/e2e tests — project doesn't have a Playwright suite and the component is small.

## Risk / failure modes

- **Focus management bug:** if the menu doesn't return focus to the caret on close, keyboard users get lost. Mitigated by the explicit test case (#8) and matching the `UserMenu` pattern that already does this correctly.
- **z-index conflict with `AppHeader`:** the header is `z-20`. Portal'd menu needs to be higher. Use `z-50` to match the project's existing overlay convention.
- **Storage mode change while menu is open:** if the user switches between IDB and FS mode while the menu is open (unlikely path), the disabled state for `Open folder` could go stale. Acceptable — the menu re-renders when props change, and the worst case is one stale click that no-ops.
- **Mobile regression:** none expected, but verify the FAB still appears at `<sm:` and `hidden sm:inline-flex` doesn't accidentally hide the new button at exactly `sm`.

## Out of scope

- Mobile changes (FAB stays, hamburger stays, no `Open folder` on mobile)
- New design tokens
- New dependencies (no Radix Menu/Popover)
- New tooltip component (native `title` is enough)
- Refactor of `StorageModeBar` — only `OpenFolderButton` export gets deleted
- Touching the `onImport` prop on `AppHeader`/`UserMenu` (still used by mobile)

## Decision log

| Question                              | Decision                                            | Rationale                                                                                  |
| ------------------------------------- | --------------------------------------------------- | ------------------------------------------------------------------------------------------ |
| Visual style                          | Variant A — unified split button                    | Reads as "one button with options," matches user's framing and project's minimal aesthetic |
| `Open folder` when FS unsupported     | Visible but disabled with tooltip                   | Discoverability across browsers; user can switch to Chrome/Edge                            |
| `Open folder` when already in FS mode | Visible but disabled with "Already using folder: …" | Clear feedback that the action is satisfied                                                |
| Mobile                                | Unchanged                                           | FS API doesn't work on mobile; nothing useful to add                                       |
| Menu library                          | Homegrown (mirror `UserMenu`)                       | Project pattern; no new dep cost                                                           |
| Tooltip                               | Native `title`                                      | Already keyboard- and screen-reader-friendly; low ceremony                                 |
