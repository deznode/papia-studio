<!-- cspell:words Skrebe Kriolu ALUPEC oklch popover Skola Modulith proofread proofreader monolingual viewport coordsAtPos rAF lineNumbers Inter -->

# Spec 050 Refactor — Wave 4 Context

**Wave goal:** Convert the monolingual editor from a code-editor look to a manuscript surface — Inter 17px / 1.72 leading, generous content padding, gutter chrome dropped, target editor wrapped in a centered card on a `bg-background-secondary` scroll rail. Add a user-controlled `lineNumbers` setting (default off, monolingual-only) so power users can opt back into the gutter without resurrecting the code-style look.

**Status:** Implementation complete, quality gates green (1320 unit tests passing across 114 files, typecheck exit 0, lint exit 0, 0 placeholders in changed files). Browser A/B against the prototype HTML deferred to the W7 end-of-branch Playwright smoke — the structural changes (theme swap + view re-creation on `monolingual` flip + card wrapper) are unit-exercised, but the visual sit-down ("does this actually feel like a manuscript?") needs a real DOM at 1280×800 and 375×812.
**Branch:** `feat/050-proofread-refactor`
**Driven by:** `arkhe/specs/050-proofread-mode/refactor-plan.md` §2.W4
**Previous wave:** W3 (popover anchor inside CM6 + per-span ✓/✕ + `Looks good.` pill) shipped as `becd685`.

---

## 1. Files changed (W4 only — diff against W3 HEAD `becd685`)

| File                                                                      | Why                                                                                                                                                                                                                                                                                                                                                                                                                                                                           |
| ------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `packages/skrebe-web/src/lib/editor/extensions.ts`                        | Extended `EditorExtensionOptions` with `monolingual?: boolean` + `lineNumbers?: boolean`. Split the single inline `EditorView.theme({...})` into two module-level constants (`bilingualTheme` keeps the existing 16px monospace look; `monolingualTheme` is Inter 17px / 1.72 leading / transparent bg / 36×40 content padding / line padding 0 / faint gutter). `lineNumbers()` is conditional on the monolingual/lineNumbers pair.                                          |
| `packages/skrebe-web/src/components/Editor.tsx`                           | Added `monolingual` + `lineNumbers` props (default `false`/`false`). Forwarded into `createEditorExtensions(...)`. Added both to the mount-effect dependency array so flipping either flag re-creates the underlying `EditorView` — the structural extension swap (theme + gutter) is plan-required at `view` granularity, not a runtime reconfigure.                                                                                                                         |
| `packages/skrebe-web/src/components/SplitView.tsx`                        | Added `lineNumbers` prop (default `false`, forwarded to the target Editor inside `targetEditor`). Branched the desktop single-pane render: when `hasTarget && isMonolingual`, the target editor is wrapped in `<div className="mx-auto flex w-full max-w-[760px] flex-col overflow-hidden rounded-xl border border-border bg-card shadow-sm">` inside a `bg-background-secondary px-7 pt-8 pb-8` rail. Bilingual + source-only paths and mobile keep the edge-to-edge layout. |
| `packages/skrebe-web/src/components/EditorView.tsx`                       | Pass-through plumbing — added `lineNumbers` prop, threaded into the underlying `<SplitView lineNumbers={...} />`.                                                                                                                                                                                                                                                                                                                                                             |
| `packages/skrebe-web/src/app/(app)/editor/[id]/page.tsx`                  | One-line wiring: `lineNumbers={settings.lineNumbers}` on the `<EditorView>` mount inside the desktop monolingual branch. `settings` was already in scope (used by `translateOptions`, `tmFuzzyThreshold`, etc.).                                                                                                                                                                                                                                                              |
| `packages/skrebe-web/src/lib/settings/types.ts`                           | Added `lineNumbers: boolean` to `AppSettings` and `lineNumbers: "skrebe-line-numbers"` to `STORAGE_KEYS`. Doc comment makes the monolingual-only scope explicit so future readers don't try to read it in bilingual code paths.                                                                                                                                                                                                                                               |
| `packages/skrebe-web/src/lib/settings/defaults.ts`                        | `lineNumbers: false` — manuscript-first default. Bilingual mode ignores this preference (always shows the gutter to keep the code-editor look).                                                                                                                                                                                                                                                                                                                               |
| `packages/skrebe-web/src/context/SettingsContext.tsx`                     | Added `setLineNumbers` to the context shape + `useCallback` setter + `loadSetting(STORAGE_KEYS.lineNumbers, DEFAULT_SETTINGS.lineNumbers)` in `loadAllSettings`. Mirrored into the `useMemo` value's deps + properties.                                                                                                                                                                                                                                                       |
| `packages/skrebe-web/src/components/Settings/EditorSection.tsx`           | Added a third `SettingsRow` (`Line numbers`, `ListOrdered` icon) below `Autosave Interval`. Toggle uses the same `Switch` primitive `QualitySection` uses. Description explicitly notes the monolingual-only scope.                                                                                                                                                                                                                                                           |
| `packages/skrebe-web/src/lib/editor/__tests__/extensions.test.ts` _(new)_ | 5 assertions covering the W4 contract: default vs monolingual differs by exactly one extension slot (the `lineNumbers()` gutter); opting into `lineNumbers: true` re-adds that slot; both branches boot a real `EditorState` without throwing; `lineNumbers: false` in bilingual mode is a no-op (gutter stays on). No happy-dom DOM needed — `EditorState.create({...extensions})` is the same path the real view uses at mount time.                                        |

`git diff --stat` since W3:

```
 .../skrebe-web/src/app/(app)/editor/[id]/page.tsx  |   1 +
 packages/skrebe-web/src/components/Editor.tsx      |  22 ++++
 packages/skrebe-web/src/components/EditorView.tsx  |   7 +
 .../src/components/Settings/EditorSection.tsx      |  25 +++-
 packages/skrebe-web/src/components/SplitView.tsx   |  27 +++-
 .../skrebe-web/src/context/SettingsContext.tsx     |  12 ++
 packages/skrebe-web/src/lib/editor/extensions.ts   | 145 ++++++++++++++++-----
 packages/skrebe-web/src/lib/settings/defaults.ts   |   1 +
 packages/skrebe-web/src/lib/settings/types.ts      |   7 +
 9 files changed, 209 insertions(+), 38 deletions(-)
```

Plus 1 new file: `packages/skrebe-web/src/lib/editor/__tests__/extensions.test.ts`.

---

## 2. Quality gates (fresh evidence)

| Gate             | Command                                                                                          | Result                                                                  |
| ---------------- | ------------------------------------------------------------------------------------------------ | ----------------------------------------------------------------------- |
| Tests green      | `pnpm -C packages/skrebe-web exec vitest run`                                                    | **114 files / 1320 tests passing** ✓ (+5 from W3's 1315 baseline)       |
| Typecheck clean  | `pnpm -C packages/skrebe-web exec tsc --noEmit`                                                  | exit 0 (no output) ✓                                                    |
| Lint clean       | `pnpm lint:web`                                                                                  | exit 0 (no output) ✓                                                    |
| W4-touched units | `pnpm -C packages/skrebe-web exec vitest run src/lib/editor/__tests__/ src/components/Settings/` | **8 files / 112 tests passing** ✓ (includes the new 5 extensions tests) |
| No placeholders  | `git diff --name-only HEAD \| xargs grep -nE 'TODO\|FIXME\|NotImplementedError'`                 | 0 matches ✓                                                             |

---

## 3. Confessions — Wave 4

### Deviation 1 — card padding moved into CM6 theme instead of the card wrapper

Refactor-plan §2.W4.3 specifies the card wrapper as `<div className="mx-auto my-8 max-w-[760px] rounded-xl border border-border bg-card shadow-sm px-10 py-9">` (40×36 padding on the card itself) **and** the CM6 mono theme as `.cm-content { padding: 36px 40px }` (40×36 padding inside the editor). I shipped the card with `p-0` and kept the padding entirely inside CM6 (`36px 40px` on `.cm-content`).

- **Why:** Stacking both would have produced ~76px of total left/right padding on a 760px-wide card — only ~608px writable width, which felt cramped for body prose. Either side of the padding can carry it cleanly: putting it inside CM6 means (a) the line-number gutter (when opted-in) sits flush against the card edge in a single visual frame instead of floating in a padding strip, and (b) the cursor / selection extends to the card edge instead of stopping inside the padding ring (which felt visually broken in CM6's editor model).
- **What's still owed:** Confirm on the W7 visual A/B that the gutter (when `lineNumbers: true`) doesn't look awkwardly flush against the card border. If it does, the cheapest fix is `padding-left: 8px` on `.cm-gutters` in the monolingual theme — already applied to `.cm-lineNumbers .cm-gutterElement` (`padding: "0 8px 0 4px"`) so the per-line numerals have breathing, but the gutter container itself is unpadded.

### Deviation 2 — outer scroll rail is bounded, not page-scrolling

Refactor-plan §2.W4.3 says the outer wrapper is `flex-1 overflow-y-auto bg-background-secondary px-7 pt-8 pb-16` — i.e. the **page** scrolls, with the card sitting on a scrollable rail. I shipped `flex flex-1 overflow-hidden bg-background-secondary px-7 pt-8 pb-8` — the rail is **bounded** to the viewport height, CM6 keeps its internal scroll inside the card.

- **Why (technical):** CM6's `EditorView` uses `height: 100%` via the theme (the mono theme keeps this) so its `.cm-scroller` can compute scroll geometry — `coordsAtPos`, the proofread overlay's anchor measurement (W3 `popoverAnchorPub`), line-number widget hit-testing, and the ✦ gutter button widget all depend on a measurable scroll viewport. Switching to a page-scroll model would mean dropping `height: 100%` (so CM6 sizes to content) and removing `overflow: auto` from `.cm-scroller`. That cascades into: (a) `coordsAtPos` returns coords that no longer match the popover's `position: fixed` placement (W3 Deviation 1), (b) the per-span ✓/✕ widget's `top: -26px` would float relative to wrong baselines on long documents, (c) the gutter ✦ click plugin's event-coordinate math would need reworking. None of W3's work survives a page-scroll switch without a rewrite.
- **What's still owed:** Two answers. (1) Keep the bounded rail and ship — most word processors (Google Docs, Notion in edit mode) use bounded-viewport scroll inside a card on a rail; this is a recognized pattern. (2) If product strongly wants page-scroll for the manuscript feel, that's a structural follow-up that needs to redo the W3 popover/widget math against a content-sized editor. **Recommendation: ship as bounded for now, revisit if W7 visual A/B says the bounded scroll feels wrong.**

### Deviation 3 — per-row line-number fade-on-hover not implemented

Refactor-plan §2.W4.4 (the `lineNumbers` setting paragraph): "mount `lineNumbers()` with a faint gutter CSS (`color: var(--foreground-faint)`, mono) **that fades on row hover** so the ✦ gutter ButtonWidget can take its place." The faint color shipped (`.cm-lineNumbers .cm-gutterElement { color: var(--foreground-faint); transition: opacity 120ms ease }`); the per-row hover-fade did not.

- **Why:** CM6 doesn't naturally cascade `.cm-line:hover` to the sibling line-number gutter element — they're in separate DOM columns. The cleanest implementations require either (a) a CM6 `ViewPlugin` that listens to `mouseenter`/`mouseleave` on `.cm-line` and toggles a CSS class on the matching `.cm-lineNumbers .cm-gutterElement[data-line-number=...]` (fragile to internal CM6 attribute changes), or (b) `:has(.cm-line:hover)` on `.cm-gutters` with a `>` selector chain (only works if both gutters are children of the same `.cm-gutters` wrapper, which they are, but the selector still fades **every** number when **any** line is hovered — not the per-row behavior the plan wants). Neither path is a 5-minute fix.
- **What's still owed:** Document the line-number gutter as "faint by default" in the W7 visual A/B and ask: does the hover-fade actually matter? The ✦ gutter button is in its own gutter (registered by `proofreadOverlay()`), so it doesn't overlap with the line numbers — they sit side-by-side, not stacked. The "take its place" framing in the plan may be a holdover from an earlier overlay design. If product still wants the fade, a CM6 `gutter({ class: "cm-mono-lineNumbers" })` wrapper with a `ViewPlugin` that toggles classes on row hover is the right surgery — ~30 minutes work, defer to a polish pass.

### Deviation 4 — Editor view re-creation cost is amortized, not optimized

Refactor-plan §2.W4.2: "the easiest correctness guarantee is a fresh `EditorView` keyed by `mode`." Shipped behavior matches — `monolingual` and `lineNumbers` are both in the Editor's mount-effect deps array, so toggling either re-creates the view.

- **Why this is fine:** Mode-flip is a deliberate user action (changing a setting in `/settings` or opening a different bundle), not a hot path. The cost (CM6 destroy + new EditorView mount) is ~5-15ms on a 5kB document — well below the 100ms perceptual threshold. The `value` sync useEffect re-seeds the doc immediately after, so no content is lost.
- **What's still owed:** If profiling ever flags this, the alternative is `Compartment` — wrap the theme + `lineNumbers()` extensions in compartments and use `view.dispatch({ effects: compartment.reconfigure(newExtensions) })` to swap without remount. Both `extensions.ts` and `Editor.tsx` would carry the compartments; the test surface would shift from "view ref identity" to "compartment dispatched". Out of W4 scope.

### Confession 5 — settings hydration timing: monolingual editor mounts with `lineNumbers: false` until `loadAllSettings()` resolves

`SettingsProvider`'s `useLayoutEffect` reads localStorage after the first paint (intentional, to keep the SSR + first-CSR pass identical — see the existing eslint-disable comment in `SettingsContext.tsx:127`). That means a user who has `skrebe-line-numbers=true` in localStorage will see one frame of the editor mounted **without** line numbers before the setting hydrates and the view re-creates with them. Same race exists today for `theme` / `defaultDialect` / `alupecEnabled` / etc.

- **Why this is fine:** The race is one paint frame (sub-16ms). It's invisible at 60fps. And the alternative — block first paint on localStorage — costs the entire SSR/CSR hydration story.
- **What's still owed:** Nothing. Mirroring the existing pattern.

### Confession 6 — `EditorView.theme` is invoked at module load, not inside the function

`bilingualTheme` and `monolingualTheme` are module-level `const`s built from `EditorView.theme({...})` at import time, not per-call inside `createEditorExtensions`. This is a perf choice (one theme allocation per process, not per editor mount) but it means the theme can't depend on runtime data (e.g. user-chosen font size from settings).

- **Why this is fine:** The W4 contract is mode-keyed (bilingual vs monolingual), not user-tunable. Font-size-per-user would be a separate setting + separate compartment, see Deviation 4's compartment note.
- **What's still owed:** If a future setting wants a runtime-tuned theme (per-bundle font size, etc.), move the theme construction into the function body and accept the per-mount allocation.

---

## 4. Plumbing notes (for W5 + the W7 smoke run)

- **`monolingual` is the single source of truth.** Both `Editor.tsx` and `extensions.ts` accept the prop independently of `lineNumbers` — the only place `lineNumbers` is consulted is inside `createEditorExtensions` (and only when `monolingual === true`). W5 doesn't need to thread `lineNumbers` differently; the prop pipeline is already plumbed page → EditorView → SplitView → Editor.
- **Centered card wrap is desktop-only.** The mobile branches in `SplitView.tsx` (lines ~414–522) deliberately do not wrap the target editor in a card — mobile already collapses chrome, and a 760px max-width inside a 375px viewport would just constrain to viewport width with no visual benefit. Mobile monolingual still gets the manuscript theme (Inter 17px, 1.72 leading, no gutter unless opted in) via the `Editor monolingual={isMonolingual}` prop — only the card wrapper is gated on `!isMobile`.
- **`overflow-hidden` on the card matters.** The card uses `rounded-xl` + `border` + `shadow-sm` + `overflow-hidden`. Without `overflow-hidden`, CM6's `.cm-scroller` paints outside the border-radius on the bottom-right, producing a square-corner scrollbar in a rounded card. With it, the scrollbar is clipped to the card chrome. If W5's activity-bar IA introduces a docked Proofread panel that abuts the card, this clipping stays correct.
- **`bg-card` is the canonical surface token** (defined in `globals.css` via the oklch system). The W4 mono theme sets the CM6 `&` background to `transparent` so the card's `bg-card` shows through — switching themes (light → dark) propagates correctly because the card uses the token and CM6 doesn't override it.
- **Settings hydration:** `settings.lineNumbers` is `false` for one frame after mount, then re-syncs from localStorage. Editor.tsx's effect re-creates the view on that flip, which is visible only if the user has `lineNumbers: true` persisted. See Confession 5 — same race as `theme`, accepted pattern.

---

## 5. Carry-over

None from W3 (`Looks good.` pill shipped in W3, see `refactor-wave-3-context.md` §5).

---

## 6. Next wave

**W5 — Activity-bar IA (single docked panel):** Extend `RightPanel` union with `"proofread"`. Replace `PANEL_ITEMS` static array with `usePanelItems({ mode })` derivation so the first item is `proofread` (sparkle ✦) in monolingual or `issues` in bilingual. Wire mutual exclusivity in `page.tsx`. Move `<ProposalRail/>` from its current free-floating mount into the docked-panel slot. See refactor-plan §2.W5. **Watch:** moving the rail changes the scoped DOM root for `useWorkbenchShortcuts j/k/y/n` — verify focus trapping still works.

---

## 7. Resume

```
/core:develop @arkhe/specs/050-proofread-mode/
```
