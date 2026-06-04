# Spec 050 — Mobile Parity (post-audit follow-up)

**Spec ID:** 050-proofread-mode / mobile-parity
**Status:** Complete
**Created:** 2026-06-03
**Completed:** 2026-06-03
**Branch (suggested):** `feat/050-mobile-parity`
**Companion docs:** [`mobile-audit.md`](./mobile-audit.md), [`spec.md`](./spec.md)

---

## Summary

The [mobile audit](./mobile-audit.md) (2026-06-03) found four actionable gaps left after the W1–W5 refactor + ADR-0023: a feature regression (Source-view has no mobile entry point), two discoverability gaps (✦ gutter and per-span ✓/✕ are `:hover`-revealed and therefore invisible on touch), and one sub-44px tap target (mode chip @ 19 px). This spec resolves all four in a single PR, plus folds in a small label-consistency sweep surfaced during brainstorming.

The high-level design choices, locked during brainstorming:

- **Mobile header collapses to `[☰] [Title] [⋯]`** — the ModeChip is removed on mobile and its convert action moves into `OverflowMenu` (M4). Source-view also moves into `OverflowMenu` (M1). Same pattern, same place. Desktop chrome is unchanged.
- **Touch affordance is engagement-driven** — Option B from the audit's three proposals. The paragraph containing CM6's primary cursor is "engaged." ✦ is persistent at 40% opacity (idle) and brightens to 100% on the engaged paragraph; per-span ✓/✕ buttons render only on the engaged paragraph. No new state machine — engagement = `view.state.selection.main.head` (M2 + M3).
- **Label consistency sweep** — adopt the long, self-explanatory form everywhere ("Check my Kriolu", "Export Markdown"); normalize three-dot `...` to em-ellipsis `…`; Title Case the existing `ModeConvertMenu` confirm dialog strings.

Mobile-parity findings explicitly **out of scope**: H1 (ProposalSheet ✕), H2 (title squeeze — naturally fixed by chip removal), H3 (touch tooltips), and strict-44px gutter widening (would require a wider-gutter spec). These remain as documented audit hygiene items.

---

## Requirements

### FR-MP-001: Mobile header drops ModeChip; convert action moves to OverflowMenu

**Description:** On viewports below the `md` breakpoint, the editor header renders `[☰] [Title] [⋯]`. The interactive ModeChip is not rendered on mobile. The convert-mode action (previously the chip's only interactive role) becomes a row in `OverflowMenu`. The visible label encodes the _current_ mode by naming the _target_: when monolingual, the row reads "Convert to Bilingual"; when bilingual, the row reads "Convert to Monolingual". Bilingual → monolingual still routes through the existing `ConfirmDialog` from `ModeConvertMenu.tsx`. Desktop continues to render the dropdown chip as today (ADR-0023 unchanged).

**Acceptance Criteria:**

- [ ] Mobile `Header.tsx` render branch does not include `<ModeChip>` (interactive or static).
- [ ] On mobile, `OverflowMenu` renders one of two new items (mutually exclusive):
  - "Convert to Bilingual" — when `mode === "monolingual"` AND `onConvertMode` is wired (IDB mode).
  - "Convert to Monolingual" — when `mode === "bilingual"` AND `onConvertMode` is wired.
- [ ] In FS-mode (`onConvertMode` undefined, per ADR-0023), neither convert item renders.
- [ ] Selecting "Convert to Monolingual" opens the existing `ConfirmDialog`. Selecting "Convert to Bilingual" performs the conversion without a confirm (no data loss).
- [ ] Title input on mobile (empty placeholder state) measures ≥ 80 px wide — H2 from the audit resolves naturally because the chip is gone.
- [ ] Desktop renders the ModeChip exactly as today; no visual or behavior change at ≥ `md`.

### FR-MP-002: Source-view item in mobile OverflowMenu

**Description:** Mobile `OverflowMenu` gains a "Source view" row when `isMonolingual && onToggleSourceView`. The row's pressed state mirrors the current `sourceView` boolean. The `</>` glyph is reused from `SourceViewToggle.tsx`. Closes audit finding M1.

**Acceptance Criteria:**

- [ ] When the desktop branch would render `SourceViewToggle` (i.e. `isMonolingual && onToggleSourceView`), the mobile branch renders a "Source view" item in `OverflowMenu`.
- [ ] Item carries `aria-pressed={sourceView}` so screen readers report toggle state.
- [ ] Item is not rendered in bilingual mode or when `onToggleSourceView` is undefined.
- [ ] Tapping the item toggles `sourceView` via the same callback the desktop button uses.

### FR-MP-003: Touch-affordance — engaged paragraph reveal

**Description:** Inside `proofread-overlay.ts` `baseTheme`, a `@media (hover: none) and (pointer: coarse)` block replaces the existing `:hover` reveal with an engagement-driven reveal. The "engaged" paragraph is defined as the paragraph (CM6 `Line`) containing `view.state.selection.main.head`. A small ViewPlugin listens to `view.update` for selection changes and applies a `.cm-line.cm-proofread-engaged` decoration to that line. On touch:

- `.cm-proofread-spark` (gutter ✦): idle opacity `0.4`, engaged opacity `1`; box enlarged to `32 × 32` (font-size `16`).
- `.cm-proofread-hunk-actions-inner` (per-span ✓/✕ floating toolbar): hidden on idle paragraphs; on the engaged paragraph, opacity `1` with each `button` sized `32 × 32` (radius `16`).

This is **Option B from the audit** with the sticky engagement model decided during brainstorming. Closes audit findings M2 + M3. The 32 × 32 size is a known FR-009 deviation (strict-44px gutter widening is intentionally deferred — see "Out of scope").

**Acceptance Criteria:**

- [ ] On touch viewports, every paragraph in the editor displays a persistent ✦ at `0.4` opacity (regardless of cursor position).
- [ ] Placing the cursor inside a paragraph — whether by tap, programmatic dispatch, or keyboard — applies `.cm-proofread-engaged` to that line and removes it from any previously-engaged line.
- [ ] On the engaged paragraph: ✦ renders at opacity `1`; if the paragraph has accept-rejectable spans, the per-span ✓/✕ mini-toolbar renders at opacity `1` with 32 × 32 buttons.
- [ ] On non-engaged paragraphs: per-span ✓/✕ mini-toolbar is `display:none` (or `opacity:0` + `pointer-events:none`).
- [ ] Engagement persists while the cursor stays in the paragraph (sticky model) — typing, scroll, returning from a virtual-keyboard dismissal do not de-engage.
- [ ] On non-touch viewports (`hover: hover` AND `pointer: fine`), the existing `:hover` reveal continues to work — no regression on desktop.
- [ ] Tests: ViewPlugin updates the engaged-line decoration on selection change; CSS reveal asserted via JSDOM `matchMedia` mock or Playwright.

### FR-MP-004: Label consistency sweep

**Description:** Resolve label drift surfaced during brainstorming. Adopt the long, self-explanatory form everywhere; normalize ellipses; Title Case the convert-dialog strings.

**Acceptance Criteria:**

- [ ] Desktop "Check" button visible text reads "Check my Kriolu" (matches mobile `OverflowMenu` and desktop `aria-label`). The intermediate "Checking…" remains.
- [ ] Desktop "Export" button visible text reads "Export Markdown" (matches mobile `OverflowMenu` and existing `aria-label`).
- [ ] All instances of `Checking...` (three ASCII dots) normalize to `Checking…` (U+2026). Verified by `grep -nE 'Checking\.\.\.'` returning empty across `packages/skrebe-web/src`.
- [ ] `ModeConvertMenu.tsx` confirm dialog title becomes "Convert to Monolingual?" (Title Case).
- [ ] `ModeConvertMenu.tsx` confirm button label becomes "Convert to Monolingual" (Title Case).
- [ ] New mobile menu items use Title Case ("Convert to Bilingual", "Convert to Monolingual") — consistent with the confirm dialog.

### FR-MP-005: Playwright re-verification

**Description:** The 11 mobile flows D0–D5 from `mobile-audit.md` re-run after this spec lands. M1–M4 findings are removed from the audit (or struck through with date + "Closed by spec mobile-parity"). The audit's "What passed audit" list is preserved.

**Acceptance Criteria:**

- [ ] D0, D1, D1b, D1c, D1d, D2, D3, D3b, D5a, D5b, D5c re-run on a 375 × 812 viewport with screenshots captured.
- [ ] New D1b screenshot shows "Source view" + "Convert to Bilingual" rows present.
- [ ] New D1d screenshot (editor with text) shows ✦ visible at 40% opacity on all paragraphs and at 100% on the paragraph containing the cursor.
- [ ] New D2-equivalent screenshot shows per-span ✓/✕ at 32 × 32 on the engaged paragraph.
- [ ] D5a is **deleted** (chip dropdown no longer exists on mobile); replaced by a new "Convert via overflow" flow capturing OverflowMenu open → tap "Convert to Bilingual" → verify pane structure.
- [ ] `mobile-audit.md` is updated to mark M1 / M2 / M3 / M4 as Closed by this spec, dated 2026-06-03.

---

## Architecture

### File touch list

| File                                                      | Change                                                                                                                                                                                                                     |
| --------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `packages/skrebe-web/src/components/Header.tsx`           | Mobile branch drops `ModeChip`; `OverflowMenu` gains new props (`isSourceView`, `onToggleSourceView`, `mode`, `onConvertMode`); desktop `Check` + `Export` button visible text grows to long form.                         |
| `packages/skrebe-web/src/components/ModeConvertMenu.tsx`  | Confirm dialog title + button label Title Case.                                                                                                                                                                            |
| `packages/skrebe-web/src/lib/editor/proofread-overlay.ts` | Add `@media (hover: none) and (pointer: coarse)` block to `baseTheme`; add a ViewPlugin that watches `view.update` for selection changes and applies `.cm-proofread-engaged` to the line containing `selection.main.head`. |
| `packages/skrebe-web/src/app/editor/[id]/page.tsx`        | Pass `isSourceView`, `onToggleSourceView`, `mode`, `onConvertMode` into mobile `<Header>` so OverflowMenu can render the new items.                                                                                        |
| `mobile-audit.md`                                         | Strike M1–M4, append "Closed by mobile-parity-spec.md on 2026-06-03".                                                                                                                                                      |

No new components, no new files except this spec.

### Engagement ViewPlugin shape (M2 + M3)

```ts
// proofread-overlay.ts
const proofreadEngagedLineDecoration = Decoration.line({
  class: "cm-proofread-engaged",
});

const engagedLinePlugin = ViewPlugin.fromClass(
  class {
    decorations = Decoration.none;
    constructor(view: EditorView) {
      this.decorations = this.computeDecorations(view);
    }
    update(update: ViewUpdate) {
      if (update.selectionSet || update.docChanged || update.viewportChanged) {
        this.decorations = this.computeDecorations(update.view);
      }
    }
    private computeDecorations(view: EditorView): DecorationSet {
      const head = view.state.selection.main.head;
      const line = view.state.doc.lineAt(head);
      return Decoration.set([proofreadEngagedLineDecoration.range(line.from)]);
    }
  },
  { decorations: (v) => v.decorations }
);
```

The plugin is added to the existing `proofreadOverlay()` extension export. It only ever paints one decoration, so update cost is trivial.

### CSS block shape

```ts
// baseTheme inside proofread-overlay.ts (excerpt)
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
  // Override the existing :hover reveal — on touch, only the engaged paragraph reveals.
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
```

### OverflowMenu API delta

```ts
// Header.tsx — OverflowMenu props extend with:
type OverflowMenuProps = {
  // existing
  onRunChecks?: () => void;
  isChecking?: boolean;
  checkSummary?: CheckSummary | null;
  onExport: () => void;
  onSave: () => void;
  variant: Variant;
  onVariantChange: (v: Variant) => void;

  // new (all optional — desktop branch doesn't pass them)
  isSourceView?: boolean;
  onToggleSourceView?: () => void;
  mode?: BundleMode; // "monolingual" | "bilingual"
  onConvertMode?: (target: BundleMode) => void;
};
```

The "Convert to {other}" row is gated on `mode && onConvertMode`. The "Source view" row is gated on `mode === "monolingual" && onToggleSourceView`.

---

## Commit shape (suggested 4 commits)

1. **chore(skrebe-web): label consistency sweep** — desktop `Check`/`Export` visible text + ellipsis normalization + Title Case `ModeConvertMenu` confirm. No behavior change; pure string + typography.
2. **feat(skrebe-web): mobile OverflowMenu hosts Source view + Convert action** — M1 + M4 (header chip removed, OverflowMenu props extended, page.tsx wires the new props through).
3. **feat(skrebe-web): touch-engaged paragraph reveals proofread affordances** — M2 + M3 (`@media (hover: none)` block + engaged-line ViewPlugin + `.cm-proofread-engaged` decoration).
4. **test(skrebe-web): mobile-parity regression + audit close-out** — Vitest engagement-plugin test + Playwright re-verification of audit flows + `mobile-audit.md` close-out.

---

## Out of scope

These remain as documented audit hygiene items and are intentionally deferred:

- **H1 — ProposalSheet ✕ button.** iOS-native drag-down dismissal is intentional. Doc-block in `BottomSheet.tsx` is sufficient.
- **H2 — Title input minimum width.** Resolved as a side-effect of FR-MP-001 dropping the chip; no explicit `min-w-` needed.
- **H3 — Touch tooltips.** Acceptable — visible labels are self-describing.
- **Strict 44 px gutter widening.** The 32 × 32 ✦ on touch stays below FR-009's strict floor by design. Escalation path: a separate spec to widen `.cm-proofread-gutter` to 44 px would force document text inward and rework all gutter sizing tests. Not warranted by this audit; revisit only if a11y review demands it.

---

## Risks and mitigations

- **Cursor-bound engagement might surprise users who don't think in terms of cursor.** Mitigation: the persistent 40 %-opacity ✦ on every paragraph is the discoverable affordance; engagement is a polish layer, not the primary cue. If the engagement model proves unintuitive in practice, the persistent 40 % spark on every paragraph remains usable on its own — engagement can be turned off without losing core function.
- **`@media (hover: none) and (pointer: coarse)` false-negatives on hybrid devices (iPad with trackpad).** Mitigation: hybrid devices that report `hover: hover` will continue to use the existing `:hover` reveal, which already works there. Devices that incorrectly report `hover: none` fall back to the engagement model, which is still usable (just shows ✓/✕ only on the engaged paragraph). No regression on either path.
- **Label normalization may be picked up by snapshot tests.** Mitigation: scan `*.test.ts*` for the old strings before commit; update snapshots in the same commit.

---

## Definition of done

- [ ] All FR-MP-\* acceptance criteria pass.
- [ ] `pnpm lint && pnpm typecheck && pnpm test:web` green.
- [ ] Playwright re-verification of audit flows produces clean screenshots.
- [ ] `mobile-audit.md` closes out M1 / M2 / M3 / M4.
- [ ] PR merged to `main`; this file moves from Draft → Complete.
