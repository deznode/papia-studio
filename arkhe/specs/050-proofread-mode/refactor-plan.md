<!-- cspell:words Skrebe Kriolu ALUPEC Sotavento Barlavento Menlo Dexie monolingual lineNumbers oklch popover proofread popovers ruleId ruleIds proofreader -->

# Spec 050 — Proofread Mode Refactor Plan

**Status:** W1 + W2 + W3 + W4 shipped (1406732 / 945c94f / becd685 / 52eceac). W5 implementation complete + gates green (1339 tests, typecheck/lint clean) — activity-bar IA, sparkle ✦ in monolingual, `ProposalRail` docked into the right-strip panel slot, mode-coercion on bundle-mode flip, mobile parity in `MobileTabBar`. `useProofread.run` widened to return `ProofreadRunResult` so the editor can auto-open the dock on a non-empty whole-doc run. Five deviations from plan-as-written captured in `refactor-wave-5-context.md` Confessions 1–5 — most notably (a) Accept-all leaves the dock open on the "All set" empty state, and (b) mobile sparkle tap with zero proposals is a no-op (intentional, defers to the Header's [Proofread ▾] as the run entry point). W6–W7 pending.
**Branch:** `feat/050-proofread-refactor` (off `main` @ `d9b2a55`)
**Visual verification:** W1 A/B'd against handoff @ 2026-06-02 — screenshots `.playwright-cli/w1-0{1..4}-*.png` (mono-empty, mono-populated, proofread-dropdown, drafts-modechip). All audit IDs in W1 scope resolved (A1, A2 override, A10, C9, E2, E3, E5). Editor body font + line-number gutter + centered card stay as expected gaps for W4.
**Driven by:** `.claude-design/Skrebe Proofread/design_handoff_proofread_mode_refactor/README.md` + `arkhe/specs/050-proofread-mode/visual-audit.md`
**PR posture:** Single branch, single PR at end (W1–W7 land as wave-tagged commits).

This is a **follow-up** to the already-shipped spec 050. Behavior (FR-001…FR-009, API contract, paragraph segmentation, hash-based stale detection) is unchanged. The refactor only reshapes the chrome, editor surface, and sidebar IA around the existing pipeline.

---

## 0. Scope summary (delta from shipped 050)

| Wave | Theme                                  | Audit IDs addressed         | New decisions added                                                                                                         |
| ---- | -------------------------------------- | --------------------------- | --------------------------------------------------------------------------------------------------------------------------- |
| W1   | Chrome mode-branch (cheap, reversible) | A1, A6, A7, A10, E2, E4, E5 | §3 single header (merge `Header` + `ProofreadToolbar`), §4 keep dialect toggle (overrides A2), §10 mode chip on draft cards |
| W2   | Rail/card + small behavior             | B5, B6, B7, C2, C3, C4      | none                                                                                                                        |
| W3   | Overlay anchoring + per-span ✓/✕       | B3, B4                      | none                                                                                                                        |
| W4   | Editor surface (manuscript)            | A3, A4, A5                  | §9 line-number user setting                                                                                                 |
| W5   | Activity bar IA                        | C9 (IA half of A1), E3, E6  | §5 mutually-exclusive panels; Proofread occupies the Issues slot in monolingual mode; sparkle ✦ icon                        |
| W6   | Spec.md §Visual Direction update       | —                           | A2 override documented                                                                                                      |
| W7   | Quality gates + single PR              | —                           | —                                                                                                                           |

**Out of scope (do not touch):**

- The `/api/proofread` route, `proofreadService`, prompt builders, or eval harness — locked by FR-005 + ADR-0021 prompt-cache invariance.
- `useProofread` reducer, `applyProposalInEditor`, paragraph-hash stale detector, accept-all reverse-order logic — already verified.
- Bilingual mode chrome (everything stays as today; we only branch the monolingual surface).
- Conversion between mono ↔ bilingual modes — still a deliberate edit, never a one-click toggle.
- `vscode-papia`, `text-cli`, eval pipeline, ASR.

---

## 1. Repo anchors (ground truth)

| Concern                                      | File                                                                                         | Lines                                                                                                                                                  |
| -------------------------------------------- | -------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Header (title, dialect, Check, Save, Export) | `packages/skrebe-web/src/components/Header.tsx`                                              | 339–580                                                                                                                                                |
| Proofread toolbar (current 2nd band)         | `packages/skrebe-web/src/components/proofread/ProofreadToolbar.tsx`                          | full                                                                                                                                                   |
| `+ Add English source` button (audit A1)     | `packages/skrebe-web/src/components/SplitView.tsx`                                           | 271–296 (`targetOnlyHeader`)                                                                                                                           |
| Editor route + state orchestration           | `packages/skrebe-web/src/app/(app)/editor/[id]/page.tsx`                                     | 597–605 (`bundleMode`/`isMonolingual`), 1295–1319 (panel toggle factory), 2262 (`ProposalRail` mount), 2412–2422 (status bar `approved` + `TM PAUSED`) |
| Right activity strip                         | `packages/skrebe-web/src/components/PanelIconStrip.tsx`                                      | full (5 panels today; sparkle ✦ + `proofread` slot is the new item)                                                                                    |
| CM6 extensions (font + line numbers)         | `packages/skrebe-web/src/lib/editor/extensions.ts`                                           | 70–119 (`createEditorExtensions`), 72 (`lineNumbers()`), 85–117 (`EditorView.theme`)                                                                   |
| Editor wrapper                               | `packages/skrebe-web/src/components/Editor.tsx` (where `createEditorExtensions()` is called) | TBD per wave                                                                                                                                           |
| Proofread popover                            | `packages/skrebe-web/src/components/proofread/ProofreadPopover.tsx`                          | full                                                                                                                                                   |
| Proofread overlay (CM6)                      | `packages/skrebe-web/src/lib/editor/proofread-overlay.ts`                                    | full                                                                                                                                                   |
| Proposal card (chips, diff)                  | `packages/skrebe-web/src/components/proofread/ProposalCard.tsx`                              | chip derivation around `clamp3([...categories, ...ruleIds])`                                                                                           |
| Skrebe drafts home                           | `packages/skrebe-web/src/app/(app)/skrebe/SkrebeApp.tsx` + `components/Home.tsx`             | draft-card render site for §10                                                                                                                         |
| Design tokens                                | `packages/skrebe-web/src/app/globals.css`                                                    | oklch token system (unchanged — refactor only consumes)                                                                                                |
| Prototype reference                          | `.claude-design/Skrebe Proofread/design_handoff_proofread_mode_refactor/`                    | non-shipping HTML/React-via-Babel; behavioral parity required                                                                                          |

---

## 2. Wave-by-wave edit map

### W1 — Chrome mode-branch (cheap, reversible)

**Goal:** collapse the two header bands into one, move per-run controls into a dropdown, fix the wrong audit-A1 affordance, and gate translation-only status segments.

**Edits**

1. **`SplitView.tsx` §271–296** — accept `mode?: BundleMode` prop. When `mode === "monolingual"`, **do not render** `targetOnlyHeader` at all (no eyebrow, no `+ Add English source`). Bilingual + source-only paths unchanged. Plumb `mode={bundleMode}` from `page.tsx` (already in scope at line 597–605). Fixes **A1 / C9**.

2. **`Header.tsx`** — keep variant toggle visible **in all modes** (audit-A2 override). No edit needed; the desktop branch (lines 499–512) already renders it. Mobile `OverflowMenu` (181–337) keeps the dialect submenu. Update `mode` prop docstring to note A2 override.

3. **`Header.tsx` §515–553 (desktop right cluster)** — conditionally hide the `[Check (N)]` button when `mode === "monolingual"`. Fixes **A10**. Mobile `OverflowMenu` (line 232–258) hides the `Check my Kriolu` row in mono too.

4. **`ProofreadToolbar.tsx`** — move `Register` select + `Skip style rewrites` checkbox into the `Proofread ▾` dropdown (one `RUN OPTIONS` section, ~10px uppercase eyebrow). Remove the right-aligned `✦ Hover a paragraph to quick polish` hint (E3 — gutter ✦ is self-revealing). Toolbar collapses to: `[Proofread ▾]` button only.
   - Toolbar component becomes very thin (almost just the dropdown trigger). Decision: keep it as its own component for clean test surface; mount inline in the consolidated header (next item).
   - **Register / Skip semantics unchanged** — still per-run, still in parent `useState`, still filtered defensively client-side.

5. **`page.tsx`** — render `<ProofreadToolbar>` **inside** the `<Header>` desktop right cluster when `isMonolingual`, immediately left of `[Save status]`. On mobile, surface the `Proofread ▾` trigger in `OverflowMenu` (one menuitem that opens a nested run-options menu, or a full-screen mobile sheet — pick whichever fits `useOnClickOutside` cleanly).

6. **Status bar (`page.tsx` §2412–2422)** — wrap the `{approvedCount}/{totalCount} approved` and `TM PAUSED` segments in `{!isMonolingual && …}`. Fixes **E2**. Keep `Modified <time>`, word count, and right-aligned Markdown/ALUPEC tags.

7. **Skrebe drafts home (`SkrebeApp.tsx` / `Home.tsx` draft-card render)** — add a `<ModeChip>` to each card: `Monolingual` (primary tint, 9.5px uppercase, `rounded-full`) vs `Bilingual` (neutral tint). Derive from `bundle.meta.mode ?? (bundle.source?.text ? "bilingual" : "monolingual")` via `getBundleMode()`. Fixes **E5**.

**Tests**

- `Header.test.tsx`: in `mode="monolingual"`, dialect toggle is **present**, Check button is **absent**.
- `SplitView.test.tsx`: target-only header is **not rendered** when `mode="monolingual"`.
- `ProofreadToolbar.test.tsx`: opening the menu reveals `RUN OPTIONS` section with both Register select and Skip-style checkbox; the inline right-aligned hint is **gone**.
- Drafts home test: each draft renders a `[data-testid="mode-chip"]` with `Monolingual` / `Bilingual`.

**Risk:** mobile parity — the `OverflowMenu` is already crowded. If nesting the run-options menu inside `OverflowMenu` is awkward, hoist them to a `BottomSheet` (spec 047 primitive) triggered by a `Proofread settings` menu item. Decide at implementation time, document in W1 confession.

---

### W2 — Rail / card + small behavior

**Goal:** make proposals readable and inline overlay close cleanly. No structural changes.

**Edits**

1. **`ProposalCard.tsx` — chip derivation.**
   - Tighten the proofread response schema: `ruleId` must match `/^[a-z][a-z0-9._-]{2,}$/`. Anything else falls out at parse time and stops polluting chips. Schema lives next to `proofreadService` types — update once, both rail + popover benefit.
   - Add a lookup table `ruleIdToLabel: Record<string, string>` (e.g. `"alupec.tx-digraph" → "Digraph"`, `"gloss.avoid.*" → "Glossary"`, `"style.runon" → "Style"`). Default for unknown ruleIds: title-case the leaf segment. Replace the raw `[...categories, ...ruleIds]` spread with `mappedFromRuleIds.concat(categoryLabels)`, dedup, clamp to 3.
   - Drop the Tailwind `uppercase` class from chips; labels are authored title-case (`Digraph`, not `DIGRAPH`).
   - Verify the same lookup is used in `ProofreadPopover.tsx` header (B7).

2. **`InlineDiff.tsx` (or wherever `ProposalCard` renders the diff body) — segment spacing.**
   - Apply `blocks` treatment: `del` = line-through on `oklch(from var(--destructive) l c h / 0.12)` bg, radius 4px; `ins` = `oklch(from var(--success) l c h / 0.16)` bg, radius 4px, `margin-left: 2px`. (Tokens are theme-reactive.)
   - Decision: rely on the CSS margin rule rather than mutating segment whitespace, because `fast-diff` segments are the source of truth and the API contract assumes they round-trip into `applyProposalInEditor`. CSS-only keeps the apply path untouched.

3. **`page.tsx` Accept-all completion hook (around the call to `runAcceptAll` / the per-span apply pipeline)** —
   - On the path that empties the overlay's hunks (paragraph-level Accept all or last single-span resolve), fire `toast.success("Paragraph polished")`. Use `sonner` (already imported at the top of `page.tsx`).
   - In the same place, dispatch `clearProposalEffect.of(...)` on the editor so the popover closes (B6). The reverse-order Accept-all path already dispatches; confirm the per-span "resolve last" path does too.
   - For a paragraph trigger that produces **zero** proposals (Selection → "Looks good"), surface a 1.5s transient `Looks good.` pill in the paragraph gutter. Implement as a CM6 decoration with an `EditorView.updateListener` that schedules removal — keep it self-contained inside `proofread-overlay.ts` so the React tree doesn't blink.

**Tests**

- `ProposalCard.test.tsx`: a proposal with `ruleIds: ["3", "alupec.tx-digraph"]` and `categories: ["orthography"]` renders chips `["Orthography", "Digraph"]` (no `"3"`, no uppercase).
- `ProposalCard.test.tsx`: del+ins pair next to each other has a measurable gap (assert via inline style / class).
- Integration: Accept-all on a single-proposal paragraph dispatches `clearProposalEffect` (overlay decorations gone) and fires one `toast.success`.

**Risk:** existing `proofread-pairs.json` eval baselines may have ruleIds that no longer match the tightened regex. Run `pnpm eval:proofread` after; refresh baselines only if the change is structural (label-only) not behavioral.

---

### W3 — Overlay anchoring + per-span mini ✓/✕

**Goal:** fix the popover-floats-at-top-left blocker (B3) and ship the per-span mini toolbar the popover already advertises (B4).

**W2 carry-over (added 2026-06-02):** The `Looks good.` transient pill / toast for zero-proposal selection runs (originally W2 §2.W2.3 + parked OQ#2) ships here. The cleanest seam is in `handleProofreadSelection` once `runParagraph` returns its dispatched result (or via an effect-watcher on `lastRunAt` + paragraph-not-present-in-proposals). See `refactor-wave-2-context.md` Confession 2 for the technical reason this was punted from W2.

**Edits**

1. **`proofread-overlay.ts`** — expose `getSpanCoords(view, paragraphId, spanIndex): {x: number; y: number; width: number; height: number} | null`. Implement via `view.coordsAtPos(spanStart)` + `view.coordsAtPos(spanEnd)`. Cache nothing — recompute each measurement.

2. **`ProofreadPopover.tsx`** — anchor calculation:
   - Replace whatever currently positions it (the bug suggests fixed coords). New positioning: read the **first hunk's** span coords from `getSpanCoords()`. Place popover `y = spanRect.bottom + 6px`, `x = clamp(spanRect.left, 16, viewport.width - popoverWidth - 16)`.
   - Re-measure on `view.update` (debounce via `requestAnimationFrame`) so editor scroll + line wraps keep it pinned. Use the existing CM6 `ViewPlugin` slot in `proofread-overlay.ts`.
   - Apply `--shadow-md`, `--radius-lg`, `max-width: 520px` to the surface.

3. **Per-span mini toolbar (B4)** — new CM6 widget rendered in `proofread-overlay.ts`:
   - For each `del`/`ins` hunk decoration, add a sibling `WidgetType` that paints a floating 22×22 `✓ / ✕` pair centered above the span. Opacity 0 → 1 on hover (`:hover` on the parent span widget container; use a wrapper span with a stable class so CSS-only hover works without React).
   - ✓ default: `oklch(from var(--success) l c h / 0.15)`; hover: solid success bg. ✕ default: `oklch(from var(--destructive) l c h / 0.12)`; hover: solid destructive bg.
   - Click handlers: ✓ dispatches the single-hunk accept effect (reuse the same logic Accept-all uses for one hunk); ✕ dispatches the single-hunk reject effect (which should remove the hunk from the overlay but leave others). Both update the popover's pending count.
   - When the last hunk resolves via the mini toolbar, fire the W2 completion path (toast + `clearProposalEffect`).

**Tests**

- `proofread-overlay.test.ts`: `getSpanCoords` returns sensible coords for known offsets in a fixture editor.
- `ProofreadPopover.test.tsx`: anchor x/y computed from a stubbed `getSpanCoords()`.
- Integration test with a real `EditorView` (happy-dom is sufficient for coordsAtPos approximation, but mock `getSpanCoords` if jitter shows up): hover a `del` span → ✓/✕ widgets become visible; click ✓ → that span clears and pending count drops by 1.

**Risk:** happy-dom `coordsAtPos` returns `{top:0,left:0,bottom:0,right:0}` for un-laid-out content. Mock `getSpanCoords` in unit tests; cover the real path in the Playwright smoke in W7.

---

### W4 — Editor surface (manuscript)

**Goal:** the highest-impact single visual change — convert the monolingual editor from a code-editor look to a manuscript look.

**Edits**

1. **`extensions.ts`** — extend `EditorExtensionOptions` with `monolingual?: boolean`. Inside `createEditorExtensions()`:
   - If `monolingual === true`: **skip** `lineNumbers()` (drop from the extension array). When `false` (default), behavior unchanged.
   - Replace the static `EditorView.theme({...})` call with a function that picks one of two theme objects based on `options.monolingual`:
     - Monolingual: `fontSize: "17px"`, `lineHeight: "1.72"`, `fontFamily: 'var(--font-sans), Inter, system-ui, sans-serif'`, `.cm-content { padding: "36px 40px" }`, `.cm-line { padding: 0 }`.
     - Bilingual: existing 16px monospace (unchanged).

2. **`Editor.tsx`** — accept and forward a `monolingual?: boolean` prop into `createEditorExtensions({ monolingual })`. Re-create the view on `monolingual` change (it's a structural extension swap; the easiest correctness guarantee is a fresh `EditorView` keyed by `mode`).

3. **`SplitView.tsx`** — when `mode === "monolingual"` (single-pane target), wrap the target editor `<Editor>` in a centered card container:

   ```tsx
   <div className="mx-auto my-8 max-w-[760px] rounded-xl border border-border bg-card shadow-sm px-10 py-9">
     <Editor … monolingual />
   </div>
   ```

   Outer scroll region: `flex-1 overflow-y-auto bg-background-secondary px-7 pt-8 pb-16`. Bilingual + source-only paths keep their edge-to-edge layout.

4. **Line-numbers user setting (§9, new decision)** — add `lineNumbers: boolean` to the existing settings store (`SettingsContext`), default `false`. In monolingual mode, if the setting is `true`, mount `lineNumbers()` with a faint gutter CSS (`color: var(--foreground-faint)`, mono) that **fades on row hover** so the ✦ gutter ButtonWidget can take its place. Expose the toggle in `/settings` under an "Editor" group.

**Tests**

- `extensions.test.ts`: `createEditorExtensions({ monolingual: true })` does not include the `lineNumbers` field; `monolingual: false` (or omitted) does.
- `Editor.test.tsx`: changing the `monolingual` prop re-creates the underlying `EditorView` (assert via key change or a mounted `View` ref).
- Snapshot the card wrapper class in `SplitView.test.tsx` for the mono branch.

**Risk:** the centered card changes the editor scroll viewport. CM6 `view.coordsAtPos()` (W3) measures relative to the scroller — confirm popover anchoring still lands correctly after this change. Test by running W3 + W4 together at end of W4.

---

### W5 — Activity-bar IA (single docked panel)

**Goal:** make the right strip a real VS Code–style activity bar — exactly one panel docked at a time, Proofread occupies the Issues slot in monolingual mode.

**Edits**

1. **`types.ts`** — extend `RightPanel` union to include `"proofread"`. Today: `"none" | "issues" | "history" | "reviewlog" | "glossary" | "wordlist"`. Becomes: `… | "proofread"`.

2. **`PanelIconStrip.tsx`** — replace static `PANEL_ITEMS` array with a `usePanelItems({ mode })` derivation:
   - Common items (always present): `history`, `reviewlog`, `glossary`, `wordlist`.
   - First (top) item, mode-dependent:
     - `mode === "monolingual"` → `{ id: "proofread", label: "Proofread", icon: <SparkleIcon/>, shortcut: "⌘⇧P" }`. Badge count = `proofreadProposalCount`, severity `primary`.
     - `mode === "bilingual"` → existing `issues` item.
   - Insert a hairline `<div className="mt-1 mb-2 h-px w-6 bg-border" />` between the first item and the common four.
   - New `SparkleIcon` (4-point star) lives in `components/icons/SparkleIcon.tsx`. Matches the gutter ✦ widget glyph (must be visually identical — pull both from one shared source).
   - `aria-label` for the proofread item: `Toggle Proofread panel`.

3. **`page.tsx`** — wire mutual exclusivity for proofread:
   - Add `toggleProofreadPanel = togglePanel("proofread")` next to the existing factories (1295–1319).
   - Pass `proofreadProposalCount` into `<PanelIconStrip … />` so the badge stays live.
   - Move the `<ProposalRail …/>` mount (currently at line 2262, floating) into the **single docked panel slot** alongside `IssuesPanel`, `VersionHistoryPanel`, `GlossaryPanel`, `WordListPanel`, `ReviewLogPanel`. Wrap in `{activeRightPanel === "proofread" && …}`. Same flush positioning as the other panels (no floating-card margin — `border-l`, square corners, full editor-area height, `bg-background-secondary`).
   - When `handleProofreadWholeDoc()` returns a non-empty proposal set, dispatch `setActiveRightPanel("proofread")` so the panel auto-opens (and closes whatever was there).
   - When `handleProofreadSelection()` opens an inline overlay, do **not** auto-open the panel (selection path is overlay-only).
   - In `mode === "monolingual"`, never resolve `activeRightPanel === "issues"` — coerce to `"proofread"` on mode switch. Likewise in bilingual mode, coerce `"proofread"` → `"issues"`.

4. **Mobile parity (FR-009)** — the activity-bar pattern collapses on mobile to: persistent bottom tab bar (existing `MobileTabBar`) + `ProposalSheet` for proofread (50/90 snap, already shipped). No new sheet needed; just confirm the entry-point button in `MobileTabBar` shows the sparkle ✦ + proposal count badge when in monolingual mode.

5. **Playwright smoke** — add to existing `050-smoke` flow:
   - Open monolingual draft → click sparkle ✦ in activity bar → Proofread panel docks → click clock (History) → Proofread panel closes, History opens (exclusivity).
   - "Skipped N outdated cards" toast smoke (D6 from audit).

**Tests**

- `PanelIconStrip.test.tsx`: in `mode="monolingual"`, the first item is `proofread` with sparkle icon; in `mode="bilingual"`, the first item is `issues`.
- `page.test.tsx` (or integration): triggering `handleProofreadWholeDoc` with mock proposals sets `activeRightPanel === "proofread"`; toggling another panel closes the proofread one.

**Risk:** moving `ProposalRail` from its current free-floating mount into the docked-panel slot may change the keyboard-shortcut surface (`useWorkbenchShortcuts j/k/y/n`) — verify focus trapping inside the docked panel still works. The shortcut hook is panel-aware already; just confirm the new mount is its scoped DOM root.

---

### W6 — Spec.md §Visual Direction update + ADR note

**Edits**

1. `arkhe/specs/050-proofread-mode/spec.md` — append a `## Visual Direction (monolingual, post-refactor)` table mirroring §11 of the handoff README. Explicitly document the A2 override (dialect toggle kept).

2. `arkhe/specs/050-proofread-mode/visual-audit.md` — append a `## Refactor delta (2026-06-XX)` section that cross-references each audit ID against the wave that resolved it.

3. **ADR** — decision: do we need a new ADR for "right strip = activity bar, single docked panel"? Today's `RightPanel` union already enforces mutual exclusion at the type level; the change is mostly UI semantics + the proofread slot. **Default: no new ADR.** Instead add a one-paragraph note to `docs/adr/0022-…` (proofread mode) under a `## Refactor follow-up (2026-06)` heading. Revisit if review surfaces a stronger structural argument.

---

### W7 — Quality gates + single PR

1. `pnpm lint`, `pnpm typecheck`, `pnpm test:web` — all green.
2. `pnpm eval:proofread` — no regression vs the baseline snapshot from W6/T-34. If chip-label changes shift baselines, refresh and commit.
3. Playwright smoke: 5 monolingual flows + bilingual regression (Issues panel still works, dialect toggle still present in mono, no `+ Add English source` in mono).
4. Capture before/after screenshots for the PR body using `playwright-cli`.
5. Open one PR off `feat/050-proofread-refactor` → `main`. PR body includes the audit IDs ✓/✗ matrix.

---

## 3. Token contract (reference, not new)

All values come from existing `globals.css` oklch tokens. No new tokens introduced.

| Token                     | Usage in refactor                                                      |
| ------------------------- | ---------------------------------------------------------------------- |
| `--primary`               | sparkle ✦, primary chips, active activity-bar item, `MonolingualBadge` |
| `--success`               | `Saved locally`, ins-diff bg, `Looks good.` pill                       |
| `--destructive`           | del-diff bg, error chips                                               |
| `--background-secondary`  | docked panel surface                                                   |
| `--card`                  | centered editor card (W4)                                              |
| `--border`                | hairline panel border                                                  |
| `--shadow-sm / -md / -lg` | card rest / popover / sheet                                            |

Diff tints use `oklch(from var(--token) l c h / <alpha>)` so dark mode stays reactive.

---

## 4. Non-goals (explicit)

- No new API contract; no prompt edits; no eval-pipeline changes.
- No conversion command between mono ↔ bilingual.
- No persisted Register / Skip-style preference (FR-005 stays per-run).
- No new design tokens.
- No vscode-papia / text-cli changes.
- Drafts home: only adds a chip — does not restructure list / sort / filters.

---

## 5. Open questions parked for implementation

1. **Mobile run-options** (W1): nested `OverflowMenu` submenu vs hoist to `BottomSheet`. Pick at W1 impl time.
2. **`Looks good.` pill** (W2): pure CM6 widget vs React portal — keep self-contained in `proofread-overlay.ts` to avoid React-tree blink, but if hover/scroll re-mounting is finicky, fall back to a `sonner` toast.
3. **Coordinate measurement under reduced motion** (W3): if `prefers-reduced-motion`, skip the `requestAnimationFrame` debounce and re-measure synchronously on update; document in W3 confession.

---

## 6. Per-wave exit criteria

| Wave | Done means                                                                                                                                                                                                                                                     |
| ---- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| W1   | Visual A/B against `Proofread Mode v2.html` Tweaks toggle: monolingual editor opens with one header band, dialect toggle still visible, no `+ Add English source`, draft cards show mode chip, status bar drops translation segments. All W1 unit tests green. |
| W2   | A `del + ins` chip set renders title-case, with measurable horizontal gap; Accept-all closes overlay + fires toast; `Looks good.` pill appears for empty proofread result.                                                                                     |
| W3   | Popover anchors directly under the first changed line in 5 different cursor positions; hovering a span surfaces ✓ / ✕; clicking ✓ resolves only that span.                                                                                                     |
| W4   | Monolingual editor renders Inter 17px / 1.72 inside a centered card on a `bg-background-secondary` rail; line numbers gone; `/settings` toggle restores them.                                                                                                  |
| W5   | Right strip shows sparkle in monolingual; clicking opens Proofread panel and closes whatever else was open; bilingual still shows Issues.                                                                                                                      |
| W6   | spec.md + visual-audit.md updated; no new ADR.                                                                                                                                                                                                                 |
| W7   | Single PR open, gates green, screenshots embedded.                                                                                                                                                                                                             |
