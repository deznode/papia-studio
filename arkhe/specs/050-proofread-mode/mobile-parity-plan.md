# Mobile Parity Implementation Plan (spec 050)

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Close M1–M4 from `mobile-audit.md` plus the label-consistency drift surfaced during brainstorming. Mobile editor header collapses to `[☰] [Title] [⋯]`, OverflowMenu hosts the convert + source-view actions, and the proofread ✦ / per-span ✓/✕ become discoverable on touch via a cursor-bound engagement model.

**Architecture:** Three small surface changes in `Header.tsx` (OverflowMenu props + drop ModeChip on mobile), one CSS + ViewPlugin addition in `proofread-overlay.ts`, one wire-through in `editor/[id]/page.tsx`, plus a label normalization sweep across desktop strings. No new files, no new components.

**Tech Stack:** Next.js 16 + React 19 + CodeMirror 6, Vitest (jsdom for components, happy-dom for editor), Playwright CLI for mobile re-verify.

**Spec:** [`mobile-parity-spec.md`](./mobile-parity-spec.md). **Audit:** [`mobile-audit.md`](./mobile-audit.md).

---

## File Structure

| File                                                                     | Role                                                                                                                     |
| ------------------------------------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------ |
| `packages/skrebe-web/src/components/Header.tsx`                          | OverflowMenu prop extension + mobile branch drops ModeChip + desktop `Check`/`Export` visible-text rename + ellipsis fix |
| `packages/skrebe-web/src/components/ModeConvertMenu.tsx`                 | Title Case confirm dialog title + button label                                                                           |
| `packages/skrebe-web/src/lib/editor/proofread-overlay.ts`                | Add `engagedLinePlugin` ViewPlugin + `@media (hover: none) and (pointer: coarse)` block in `baseTheme`                   |
| `packages/skrebe-web/src/app/editor/[id]/page.tsx`                       | Pass `isSourceView`/`onToggleSourceView`/`mode`/`onConvertMode` into `<Header>` on mobile branch                         |
| `packages/skrebe-web/src/components/__tests__/Header.test.tsx`           | New cases for mobile OverflowMenu items + label consistency                                                              |
| `packages/skrebe-web/src/components/__tests__/ModeConvertMenu.test.tsx`  | Update for Title Case                                                                                                    |
| `packages/skrebe-web/src/lib/editor/__tests__/proofread-overlay.test.ts` | Add `engagedLinePlugin` selection-tracking test                                                                          |
| `arkhe/specs/050-proofread-mode/mobile-audit.md`                         | Close-out M1–M4                                                                                                          |
| `arkhe/specs/050-proofread-mode/mobile-parity-spec.md`                   | Flip Status from Draft → Complete in final commit                                                                        |

---

# Commit 1 — Label consistency sweep

Pure string + typography. Zero behavior change. Lowest blast radius — ships first so a regression is impossible to misattribute.

### Task 1: Inventory the label drift

**Files:**

- Read-only audit

- [ ] **Step 1: Confirm all drift loci**

```bash
cd packages/skrebe-web
grep -nE "Checking\.\.\." src/ -r
grep -nE ">Check<|>Export<" src/components/Header.tsx
grep -nE "Convert to monolingual" src/components/ModeConvertMenu.tsx
```

Expected matches (against current main):

- `src/components/Header.tsx:261` → `Checking...` (three dots inside OverflowMenu item)
- `src/components/Header.tsx:744` → `Check` visible text
- `src/components/Header.tsx:790` → `Export` visible text
- `src/components/ModeConvertMenu.tsx:102` → `title="Convert to monolingual?"`
- `src/components/ModeConvertMenu.tsx:104` → `confirmLabel="Convert to monolingual"`

If any expected hit is missing, the file has drifted since the spec was written — STOP and surface to the user before proceeding.

### Task 2: Rename desktop Check button visible text

**Files:**

- Modify: `packages/skrebe-web/src/components/Header.tsx:744`

- [ ] **Step 1: Update the visible text**

In the desktop Check button (line ~744), change:

```tsx
Check;
```

to:

```tsx
                Check my Kriolu
```

The `aria-label` already says nothing here (button uses visible text); no other change.

- [ ] **Step 2: Run typecheck**

```bash
pnpm -C packages/skrebe-web typecheck
```

Expected: PASS.

### Task 3: Rename desktop Export button visible text

**Files:**

- Modify: `packages/skrebe-web/src/components/Header.tsx:790`

- [ ] **Step 1: Update the visible text**

Change:

```tsx
Export;
```

to:

```tsx
          Export Markdown
```

The `aria-label="Export Markdown"` and `title="Download as Markdown"` already exist — visible text now matches `aria-label`.

### Task 4: Normalize three-dot ellipsis to U+2026

**Files:**

- Modify: `packages/skrebe-web/src/components/Header.tsx:261`

- [ ] **Step 1: Replace `...` with `…`**

In the OverflowMenu Check item, the ternary reads:

```tsx
{
  isChecking ? "Checking..." : "Check my Kriolu";
}
```

Change to:

```tsx
{
  isChecking ? "Checking…" : "Check my Kriolu";
}
```

- [ ] **Step 2: Sweep for any other `...` ellipsis drift**

```bash
grep -nE "[A-Za-z]\.\.\." packages/skrebe-web/src 2>/dev/null | grep -vE "node_modules|\.test\.|describe\(|it\(" | head
```

For every hit that is a UI string (not a JS spread, not a comment narrative), replace `...` with `…` and update the corresponding test if any.

### Task 5: Title-case ModeConvertMenu confirm strings

**Files:**

- Modify: `packages/skrebe-web/src/components/ModeConvertMenu.tsx:102-104`

- [ ] **Step 1: Capitalize the M**

Change:

```tsx
          title="Convert to monolingual?"
          ...
          confirmLabel="Convert to monolingual"
```

to:

```tsx
          title="Convert to Monolingual?"
          ...
          confirmLabel="Convert to Monolingual"
```

### Task 6: Update affected test snapshots

**Files:**

- Modify: `packages/skrebe-web/src/components/__tests__/Header.test.tsx`
- Modify: `packages/skrebe-web/src/components/__tests__/ModeConvertMenu.test.tsx`

- [ ] **Step 1: Run targeted tests and fix expected strings**

```bash
pnpm -C packages/skrebe-web test:web -- Header ModeConvertMenu
```

For each failure, update the expected string to match the new long-form / Title Case / em-ellipsis text. Do NOT update test logic — only strings.

- [ ] **Step 2: Re-run to confirm green**

```bash
pnpm -C packages/skrebe-web test:web -- Header ModeConvertMenu
```

Expected: all pass.

### Task 7: Commit C1

- [ ] **Step 1: Verify clean diff**

```bash
git status --short
git diff --stat
```

Should touch only `Header.tsx`, `ModeConvertMenu.tsx`, and the two `__tests__` files.

- [ ] **Step 2: Commit**

```bash
git add packages/skrebe-web/src/components/Header.tsx \
        packages/skrebe-web/src/components/ModeConvertMenu.tsx \
        packages/skrebe-web/src/components/__tests__/Header.test.tsx \
        packages/skrebe-web/src/components/__tests__/ModeConvertMenu.test.tsx
git commit -m "chore(skrebe-web): label consistency sweep (long-form + em-ellipsis + Title Case)"
```

---

# Commit 2 — Mobile OverflowMenu hosts Source view + Convert action (M1 + M4)

### Task 8: TDD — failing test for Source view item in mobile menu

**Files:**

- Modify: `packages/skrebe-web/src/components/__tests__/Header.test.tsx`

- [ ] **Step 1: Add a mobile-mode test**

At the bottom of the test file, add a `describe("mobile OverflowMenu", ...)` block:

```tsx
describe("mobile OverflowMenu", () => {
  beforeEach(() => {
    // re-stub matchMedia as MOBILE (matches: true for `(max-width: ...)`)
    vi.stubGlobal(
      "matchMedia",
      vi.fn(() => ({
        matches: true,
        addEventListener: vi.fn(),
        removeEventListener: vi.fn(),
      }))
    );
  });

  it("renders 'Source view' item when isMonolingual && onToggleSourceView", () => {
    const onToggleSourceView = vi.fn();
    render(
      <Header
        bundle={makeBundle()}
        mode="monolingual"
        onToggleSourceView={onToggleSourceView}
        sourceView={false}
        // ...minimum props the Header needs; mirror the existing test factory
      />
    );
    fireEvent.click(screen.getByLabelText("More actions"));
    expect(screen.getByText("Source view")).toBeInTheDocument();
  });

  it("does not render 'Source view' item when bilingual", () => {
    render(
      <Header
        bundle={makeBundle()}
        mode="bilingual"
        onToggleSourceView={vi.fn()}
        sourceView={false}
        // ...
      />
    );
    fireEvent.click(screen.getByLabelText("More actions"));
    expect(screen.queryByText("Source view")).not.toBeInTheDocument();
  });
});
```

- [ ] **Step 2: Run to confirm it fails**

```bash
pnpm -C packages/skrebe-web test:web -- Header
```

Expected: the two new tests FAIL because `OverflowMenu` doesn't accept `onToggleSourceView` yet and doesn't render the row.

### Task 9: TDD — failing tests for Convert action item

**Files:**

- Modify: `packages/skrebe-web/src/components/__tests__/Header.test.tsx`

- [ ] **Step 1: Add three Convert-action tests in the same `describe` block**

```tsx
it("renders 'Convert to Bilingual' when mode is monolingual + onConvertMode wired", () => {
  render(
    <Header
      bundle={makeBundle()}
      mode="monolingual"
      onConvertMode={vi.fn()}
      // ...
    />
  );
  fireEvent.click(screen.getByLabelText("More actions"));
  expect(screen.getByText("Convert to Bilingual")).toBeInTheDocument();
  expect(screen.queryByText("Convert to Monolingual")).not.toBeInTheDocument();
});

it("renders 'Convert to Monolingual' when mode is bilingual + onConvertMode wired", () => {
  render(
    <Header
      bundle={makeBundle()}
      mode="bilingual"
      onConvertMode={vi.fn()}
      // ...
    />
  );
  fireEvent.click(screen.getByLabelText("More actions"));
  expect(screen.getByText("Convert to Monolingual")).toBeInTheDocument();
});

it("renders neither Convert item when onConvertMode is undefined (FS mode)", () => {
  render(
    <Header
      bundle={makeBundle()}
      mode="monolingual"
      // onConvertMode omitted
    />
  );
  fireEvent.click(screen.getByLabelText("More actions"));
  expect(screen.queryByText(/Convert to/)).not.toBeInTheDocument();
});
```

- [ ] **Step 2: Run; expect FAIL on all three**

```bash
pnpm -C packages/skrebe-web test:web -- Header
```

### Task 10: TDD — failing test for ModeChip removal on mobile

**Files:**

- Modify: `packages/skrebe-web/src/components/__tests__/Header.test.tsx`

- [ ] **Step 1: Add an absence test**

In the same mobile describe block:

```tsx
it("does not render ModeChip on mobile branch", () => {
  render(
    <Header
      bundle={makeBundle()}
      mode="monolingual"
      // ...
    />
  );
  // ModeChip exposes a dropdown trigger with role="button" and aria-haspopup;
  // assert there is NO such control by its identifying aria-label.
  // Current chip label: `aria-label="Mode: Monolingual"` (or similar — confirm
  // by reading components/Header.tsx where ModeChip is defined).
  expect(
    screen.queryByRole("button", { name: /Mode:/i })
  ).not.toBeInTheDocument();
});
```

- [ ] **Step 2: Run; expect FAIL** (current mobile branch still renders the chip)

### Task 11: Extend OverflowMenu props + render new rows

**Files:**

- Modify: `packages/skrebe-web/src/components/Header.tsx:189-340` (OverflowMenu component)

- [ ] **Step 1: Add new props to the type**

In the OverflowMenu prop type (currently around line 195), add:

```tsx
}: {
  onRunChecks?: () => void;
  isChecking?: boolean;
  checkSummary?: CheckSummary | null;
  onExport: () => void;
  onSave: () => void;
  variant: Variant;
  onVariantChange: (v: Variant) => void;

  // New (all optional — desktop branch omits them; mobile passes them through).
  isSourceView?: boolean;
  onToggleSourceView?: () => void;
  mode?: BundleMode;
  onConvertMode?: (target: BundleMode) => void;
}) {
```

Make sure `BundleMode` is imported at the top of the file. Grep `import.*BundleMode` to find existing usage.

- [ ] **Step 2: Destructure the new props in the function signature**

```tsx
function OverflowMenu({
  onRunChecks,
  isChecking,
  checkSummary,
  onExport,
  onSave,
  variant,
  onVariantChange,
  isSourceView,
  onToggleSourceView,
  mode,
  onConvertMode,
}: { /* ...as above */ }) {
```

- [ ] **Step 3: Add Source view row after Check item, before Export**

Inside the menu `<div>` (after the Check button block, before the Export button block), insert:

```tsx
{
  mode === "monolingual" && onToggleSourceView && (
    <button
      onClick={() => {
        onToggleSourceView();
        setIsOpen(false);
      }}
      aria-pressed={isSourceView}
      className={menuItemClass}
    >
      {/* </> glyph — match the visual used by SourceViewToggle.tsx */}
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
          d="M8 9l-4 3 4 3M16 9l4 3-4 3M14 5l-4 14"
        />
      </svg>
      Source view
    </button>
  );
}
```

- [ ] **Step 4: Add Convert action row after Source view, before Export**

```tsx
{
  mode && onConvertMode && (
    <button
      onClick={() => {
        onConvertMode(mode === "monolingual" ? "bilingual" : "monolingual");
        setIsOpen(false);
      }}
      className={menuItemClass}
    >
      {/* arrows-left-right icon */}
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
          d="M8 7h12m0 0l-4-4m4 4l-4 4M16 17H4m0 0l4 4m-4-4l4-4"
        />
      </svg>
      {mode === "monolingual"
        ? "Convert to Bilingual"
        : "Convert to Monolingual"}
    </button>
  );
}
```

- [ ] **Step 5: Re-run mobile menu tests**

```bash
pnpm -C packages/skrebe-web test:web -- Header
```

Expected: Tasks 8 + 9 tests now PASS. Task 10 (chip removal) still FAILs.

### Task 12: Remove ModeChip from mobile Header branch

**Files:**

- Modify: `packages/skrebe-web/src/components/Header.tsx` — mobile branch (around line 590–640 per audit)

- [ ] **Step 1: Locate the mobile branch ModeChip render**

```bash
grep -n "ModeChip\|<ModeChip" packages/skrebe-web/src/components/Header.tsx
```

The mobile branch (gated by the `isMobile` check) renders something like:

```tsx
<ModeChip mode={mode} onConvert={...} />
```

- [ ] **Step 2: Delete that line in the mobile branch only**

The desktop branch ModeChip (the one rendered inside the toolbar group around line 446) **stays** — it's the desktop affordance per ADR-0023.

- [ ] **Step 3: Verify Task 10 now passes**

```bash
pnpm -C packages/skrebe-web test:web -- Header
```

Expected: all mobile-OverflowMenu tests pass.

### Task 13: Wire page.tsx to pass new props through

**Files:**

- Modify: `packages/skrebe-web/src/app/editor/[id]/page.tsx`

- [ ] **Step 1: Find the existing `<Header>` mobile invocation**

```bash
grep -n "<Header" packages/skrebe-web/src/app/editor/\[id\]/page.tsx
```

- [ ] **Step 2: Pass the four new props**

The desktop branch already wires `sourceView` + `setSourceView` + `mode` + `convertMode`. The mobile `<Header>` call needs them too. Add:

```tsx
<Header
  // ...existing props
  isSourceView={sourceView}
  onToggleSourceView={() => setSourceView((v) => !v)}
  mode={bundleMode}
  onConvertMode={onConvertMode}
/>
```

Use whatever variable names the desktop branch already uses for these — match exactly.

- [ ] **Step 3: Run typecheck + tests**

```bash
pnpm -C packages/skrebe-web typecheck && pnpm -C packages/skrebe-web test:web
```

Expected: green.

### Task 14: Commit C2

- [ ] **Step 1: Commit**

```bash
git add packages/skrebe-web/src/components/Header.tsx \
        packages/skrebe-web/src/app/editor/\[id\]/page.tsx \
        packages/skrebe-web/src/components/__tests__/Header.test.tsx
git commit -m "feat(skrebe-web): mobile OverflowMenu hosts Source view + Convert action; drop ModeChip on mobile

Closes M1 + M4 from mobile-audit.md. Title input regains full
middle width (audit H2 resolves naturally)."
```

---

# Commit 3 — Touch-engaged paragraph reveal (M2 + M3)

### Task 15: TDD — failing test for engaged-line decoration

**Files:**

- Modify: `packages/skrebe-web/src/lib/editor/__tests__/proofread-overlay.test.ts`

- [ ] **Step 1: Add a new describe block**

```tsx
describe("engagedLinePlugin", () => {
  it("marks the line containing selection.main.head with .cm-proofread-engaged", () => {
    const view = makeView("para one\n\npara two\n\npara three");
    // place cursor on line 3 (offset of "para two" + a bit)
    const line2From = view.state.doc.line(3).from; // 1-indexed, so line 3 = "para two"
    view.dispatch({ selection: { anchor: line2From + 2 } });

    const engaged = view.dom.querySelectorAll(".cm-line.cm-proofread-engaged");
    expect(engaged.length).toBe(1);
    expect(engaged[0].textContent).toContain("para two");
  });

  it("updates the engaged line when the selection moves", () => {
    const view = makeView("para one\n\npara two\n\npara three");
    const line1From = view.state.doc.line(1).from;
    const line5From = view.state.doc.line(5).from;

    view.dispatch({ selection: { anchor: line1From } });
    let engaged = view.dom.querySelectorAll(".cm-line.cm-proofread-engaged");
    expect(engaged[0].textContent).toContain("para one");

    view.dispatch({ selection: { anchor: line5From } });
    engaged = view.dom.querySelectorAll(".cm-line.cm-proofread-engaged");
    expect(engaged.length).toBe(1);
    expect(engaged[0].textContent).toContain("para three");
  });
});
```

- [ ] **Step 2: Run to confirm FAIL**

```bash
pnpm -C packages/skrebe-web test:web -- proofread-overlay
```

Expected: `engagedLinePlugin` tests FAIL ("0 elements found").

### Task 16: Implement engagedLinePlugin

**Files:**

- Modify: `packages/skrebe-web/src/lib/editor/proofread-overlay.ts`

- [ ] **Step 1: Add the ViewPlugin near the other ViewPlugin definitions in the file**

```ts
import {
  Decoration,
  EditorView,
  ViewPlugin,
  ViewUpdate,
  type DecorationSet,
} from "@codemirror/view";

// ... existing code ...

const proofreadEngagedLineDecoration = Decoration.line({
  class: "cm-proofread-engaged",
});

const engagedLinePlugin = ViewPlugin.fromClass(
  class {
    decorations: DecorationSet;
    constructor(view: EditorView) {
      this.decorations = this.compute(view);
    }
    update(update: ViewUpdate) {
      if (update.selectionSet || update.docChanged || update.viewportChanged) {
        this.decorations = this.compute(update.view);
      }
    }
    private compute(view: EditorView): DecorationSet {
      const head = view.state.selection.main.head;
      const line = view.state.doc.lineAt(head);
      return Decoration.set([proofreadEngagedLineDecoration.range(line.from)]);
    }
  },
  { decorations: (v) => v.decorations }
);
```

- [ ] **Step 2: Register the plugin inside `proofreadOverlay()` extension list**

Find the return of `proofreadOverlay()` (it returns an array of extensions). Append `engagedLinePlugin`:

```ts
export function proofreadOverlay(): Extension {
  return [
    // ...existing extensions...
    baseTheme,
    proposalField,
    looksGoodField,
    engagedLinePlugin, // <-- new
    // ...
  ];
}
```

- [ ] **Step 3: Run tests; expect PASS**

```bash
pnpm -C packages/skrebe-web test:web -- proofread-overlay
```

### Task 17: Add `@media (hover: none) and (pointer: coarse)` block to baseTheme

**Files:**

- Modify: `packages/skrebe-web/src/lib/editor/proofread-overlay.ts` — `baseTheme` definition

- [ ] **Step 1: Append the touch-media block**

Find the `baseTheme` (something like `const baseTheme = EditorView.baseTheme({ ... })`). Add a new key:

```ts
const baseTheme = EditorView.baseTheme({
  // ...existing keys (.cm-proofread-spark, .cm-proofread-hunk-actions-inner, etc.)...

  "@media (hover: none) and (pointer: coarse)": {
    ".cm-proofread-spark": {
      opacity: "0.4",
      width: "32px",
      height: "32px",
      fontSize: "16px",
    },
    ".cm-line.cm-proofread-engaged .cm-proofread-spark": {
      opacity: "1",
    },
    ".cm-proofread-hunk-actions-inner": {
      opacity: "0",
      pointerEvents: "none",
    },
    ".cm-line.cm-proofread-engaged .cm-proofread-hunk-actions-inner": {
      opacity: "1",
      pointerEvents: "auto",
    },
    ".cm-proofread-hunk-actions-inner > button": {
      width: "32px",
      height: "32px",
      borderRadius: "16px",
    },
  },
});
```

- [ ] **Step 2: Run all proofread-overlay tests to confirm no regression**

```bash
pnpm -C packages/skrebe-web test:web -- proofread-overlay
```

Expected: all green. (CSS media query is inert in happy-dom unless `matchMedia` is explicitly mocked, so existing tests pass through unchanged.)

### Task 18: Run full editor + component test suite

- [ ] **Step 1: Run everything in skrebe-web**

```bash
pnpm -C packages/skrebe-web test:web
```

Expected: green. If anything fails, it's most likely a snapshot containing the old visible text — update strings only, not logic.

### Task 19: Commit C3

- [ ] **Step 1: Commit**

```bash
git add packages/skrebe-web/src/lib/editor/proofread-overlay.ts \
        packages/skrebe-web/src/lib/editor/__tests__/proofread-overlay.test.ts
git commit -m "feat(skrebe-web): touch-engaged paragraph reveals proofread affordances

Closes M2 + M3. Cursor-bound engagement model (Option B from
mobile-audit.md). Persistent ✦ at 40% opacity on touch + 100%
on the engaged paragraph. Per-span ✓/✕ rendered only on the
engaged paragraph at 32×32."
```

---

# Commit 4 — Playwright re-verify + audit close-out

### Task 20: Mobile Playwright re-verification (D0–D5)

**Files:**

- Use: existing `.playwright/cli.config.json` (per CLAUDE.md, Playwright CLI skill)
- Capture under: `.claude-design/skrebe-proofread/mobile-audit-2026-06-03-postfix/`

- [ ] **Step 1: Start dev server**

```bash
pnpm dev:web
```

Wait for `localhost:3001`.

- [ ] **Step 2: Re-run D0–D5 mobile flows using the playwright-cli skill**

Use Playwright CLI to walk the 11 flows from `mobile-audit.md` at 375×812. For each flow, capture a screenshot under `.claude-design/skrebe-proofread/mobile-audit-2026-06-03-postfix/<flow>.png`.

D5a from the original audit is **deleted** (no chip on mobile); replace with `D5-convert-via-overflow.png`:

1. Open `/editor/<bundleId>` in a monolingual IDB doc on 375×812
2. Tap `⋯`
3. Verify "Convert to Bilingual" item visible
4. Tap it → verify pane structure flips to bilingual (Source / Kriolu tabs)
5. Tap `⋯` again → verify item now reads "Convert to Monolingual"

- [ ] **Step 3: Verify ✦ touch-engagement visually**

On `D1d-editor-with-text.png` (replacement capture):

1. Three paragraphs visible, each with ✦ at ~40% opacity (faint)
2. Cursor in paragraph 2 → paragraph-2 ✦ at 100% opacity, paragraphs 1 + 3 still at 40%
3. Per-span ✓/✕ visible only on paragraph 2 hunks

- [ ] **Step 4: Verify Source view item visible**

On `D1b-overflow-menu.png` (replacement): the menu now contains "Source view" and "Convert to Bilingual" between Check and Export.

### Task 21: Update mobile-audit.md close-out

**Files:**

- Modify: `arkhe/specs/050-proofread-mode/mobile-audit.md`

- [ ] **Step 1: Append a Close-out section**

At the end of the file, before the trailing `---` (if any), append:

```markdown
---

## Close-out (2026-06-03)

The mobile-parity follow-up spec ([`mobile-parity-spec.md`](./mobile-parity-spec.md)) shipped on branch `feat/050-mobile-parity` and closes the following findings:

- **M1** — Source-view now appears in mobile `OverflowMenu` between "Check my Kriolu" and "Convert to …". Closed by FR-MP-002.
- **M2 + M3** — `@media (hover: none) and (pointer: coarse)` block in `proofread-overlay.ts` + cursor-bound `engagedLinePlugin` reveals ✦ persistently at 40 % and per-span ✓/✕ at 100 % on the engaged paragraph. Closed by FR-MP-003.
- **M4** — Interactive ModeChip removed from mobile header; mode-convert action lives in `OverflowMenu` as a Title Case "Convert to {target}" row. Closed by FR-MP-001.

The label-consistency sweep (FR-MP-004) additionally fixed `Check`/`Export` desktop visible text, normalized `Checking...` → `Checking…`, and Title Cased `ModeConvertMenu` confirm strings.

Findings **H1 / H2 / H3** + strict-44 px gutter widening remain documented as known deviations / hygiene items.
```

### Task 22: Flip mobile-parity-spec.md status

**Files:**

- Modify: `arkhe/specs/050-proofread-mode/mobile-parity-spec.md` line 4

- [ ] **Step 1: Change `Status: Draft` to `Status: Complete`**

```diff
-**Status:** Draft
+**Status:** Complete
```

Append a completion date below if matching the spec.md convention:

```markdown
**Completed:** 2026-06-03
```

### Task 23: Final quality gates + commit

- [ ] **Step 1: Run the full gate**

```bash
pnpm lint && pnpm typecheck && pnpm test:web
```

Expected: green.

- [ ] **Step 2: Commit the docs**

```bash
git add arkhe/specs/050-proofread-mode/mobile-audit.md \
        arkhe/specs/050-proofread-mode/mobile-parity-spec.md \
        .claude-design/skrebe-proofread/mobile-audit-2026-06-03-postfix/
git commit -m "test(skrebe-web): mobile-parity Playwright re-verify + audit close-out

Re-walks D0-D5 from mobile-audit.md against the post-spec build.
Confirms M1/M2/M3/M4 closed; spec status flips to Complete."
```

---

## Verification checklist

After all commits, the engineer should be able to answer YES to each of:

- [ ] `pnpm lint && pnpm typecheck && pnpm test:web` exits green from repo root.
- [ ] On a desktop browser at ≥ `md` width, nothing visually changed except button labels: `Check` → `Check my Kriolu`, `Export` → `Export Markdown`.
- [ ] On a 375 px viewport, the editor header reads `[☰] [Title] [⋯]` with no chip between title and overflow.
- [ ] Tapping `⋯` on mobile shows (in order, for a monolingual IDB doc): Check my Kriolu, Source view, Convert to Bilingual, Export Markdown, Save Changes, Dialect: …
- [ ] On a touch viewport, every paragraph in the editor shows ✦ at ~40 % opacity; placing the cursor in a paragraph brightens its ✦ to 100 % and reveals per-span ✓/✕ buttons sized 32 × 32 next to inline diff spans.
- [ ] On desktop, hovering a paragraph still reveals ✦ / per-span ✓/✕ exactly as before — no regression.
- [ ] The `ModeConvertMenu` confirm dialog reads "Convert to Monolingual?" (Title Case) with confirm button "Convert to Monolingual".
- [ ] `mobile-audit.md` closes out M1–M4 in its Close-out section.

---

## Notes for the implementing engineer

- **Don't refactor neighboring code.** This is a tightly-scoped follow-up; don't unify `<button>` helper components, don't extract menu items into a separate component, don't introduce a `<Menu>` primitive. Use what's already there.
- **No new icon files.** Re-use inline SVGs to match the existing `OverflowMenu` row pattern (every existing row already inlines its icon — `Source view` and the convert arrows do the same).
- **The desktop branch is unchanged in behavior** — visible-text changes ONLY (Tasks 2, 3). If you find yourself touching desktop layout, stop and surface the surprise.
- **`engagedLinePlugin` is intentionally tiny.** Don't add throttling, memoization, or cleanup beyond what `ViewPlugin.fromClass` provides. It paints one decoration per update; cost is trivial.
- **Stale pending tasks #1531–#1535 referenced the pre-brainstorm Option A design.** They should be cancelled, not picked up. This plan supersedes them.
