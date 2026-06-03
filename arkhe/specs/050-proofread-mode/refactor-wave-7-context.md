<!-- cspell:words Skrebe Kriolu ALUPEC Sotavento Barlavento monolingual lineNumbers oklch popover proofread Inter localStorage Dexie bundleId -->

# Spec 050 — Proofread Mode Refactor / Wave 7 Context

**Status:** W7 shipped. The two NEW decisions from the
[`design_handoff_proofread_mode_refactor`](../../../.claude-design/kriolu-proofread-mode-specification/project/Skrebe%20Proofread/design_handoff_proofread_mode_refactor/README.md)
that were not part of the original audit (and were therefore NOT covered by
W1–W6) are now in the code: **§10b "Start a document" chooser** and **§9
`</>` Source view toggle**. The W6 doc explicitly parked §10b ("Treated as a
follow-up spec, not a refactor blocker"); this wave closes it. §9 is brand-new
from this design session.

**Branch:** `feat/050-proofread-refactor`
**Driven by:** the delta handoff
[`design_handoff_proofread_mode_refactor/README.md`](../../../.claude-design/kriolu-proofread-mode-specification/project/Skrebe%20Proofread/design_handoff_proofread_mode_refactor/README.md)
§§9 and 10b, plus the W6 follow-up paragraph in
[`refactor-wave-6-context.md` §5](./refactor-wave-6-context.md).

---

## 1. Files changed (W7 only — diff against W6 HEAD `9c982ce`)

```
 packages/skrebe-web/src/app/(app)/editor/[id]/page.tsx           |  +35 / -2
 packages/skrebe-web/src/app/(app)/skrebe/SkrebeApp.tsx           |  +15 / -3
 packages/skrebe-web/src/components/Editor.tsx                    |  +11 / -1
 packages/skrebe-web/src/components/EditorView.tsx                |  +14 / -3
 packages/skrebe-web/src/components/Header.tsx                    |  +85 / -1
 packages/skrebe-web/src/components/Home.tsx                      |  +51 / -47
 packages/skrebe-web/src/components/NewBundleButton.tsx           |    DELETED (-211)
 packages/skrebe-web/src/components/SplitView.tsx                 |  +20 / -1
 packages/skrebe-web/src/components/StartChooser.tsx              |     NEW (+239)
 packages/skrebe-web/src/components/__tests__/NewBundleButton.test.tsx │ DELETED (-179)
 packages/skrebe-web/src/components/__tests__/StartChooser.test.tsx    │ NEW (+141)
 packages/skrebe-web/src/lib/editor/__tests__/extensions.test.ts  |  +66 / 0
 packages/skrebe-web/src/lib/editor/extensions.ts                 |  +29 / -3
 packages/skrebe-web/src/lib/storage/fs-adapter.ts                |  +9 / -1
 packages/skrebe-web/src/lib/storage/idb-adapter.ts               |  +11 / -1
 arkhe/specs/050-proofread-mode/spec.md                           |  +3 / -1
 arkhe/specs/050-proofread-mode/refactor-wave-7-context.md        |     NEW (this file)
```

### W7d — §10b "Start a document" chooser (closes the bilingual-create dead end)

| File                                                      | What changed                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                  |
| --------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `components/StartChooser.tsx` (NEW)                       | `StartChooser` modal built on the spec-047 `Modal` shell. Two equal `ChoiceCard`s with mini single-pane / split-pane previews — the previews are the payload, since a plain text menu can't show the consequence. Secondary footer hosts the previous caret-menu actions (Open folder… / Import .papia.json…). Also exports `StartChooserTrigger` — the `+ New` button that replaces the old caret-split `NewBundleButton`. `ChoiceCard` accepts a `size` variant so it can be reused full-bleed in the empty-state hero (large preview, breathing room) and inside the modal (compact pair). |
| `components/Home.tsx`                                     | Owns the chooser state internally. Renames `onNewBundle: () => void` → `onCreateBundle: (mode) => void`. Mobile FAB + the zero-drafts empty-state hero both promote the same two `ChoiceCard`s (full-bleed when there's nothing else on screen). Removes `NewBundleButton` import; uses `StartChooserTrigger` in the header `actions` slot.                                                                                                                                                                                                                                                   |
| `app/(app)/skrebe/SkrebeApp.tsx`                          | `handleNewBundle(mode)` branches: `bilingual` passes `{ source: "", target: "" }` (the already-existing but UI-unused signature) so the bundle is born bilingual; `monolingual` keeps today's zero-arg path. The `Home` prop rename ripples through (`onCreateBundle={handleNewBundle}`).                                                                                                                                                                                                                                                                                                     |
| `lib/storage/idb-adapter.ts`, `lib/storage/fs-adapter.ts` | Both adapters set an explicit `mode: "bilingual"` on bundles created with a `source` argument (even empty string). Necessary because `getBundleMode()` treats whitespace-only source as monolingual to keep proofread mode safe against blank source panes — without the explicit field, the chooser's `source: ""` sentinel would silently round-trip back to monolingual after the next load.                                                                                                                                                                                               |
| `components/NewBundleButton.tsx` + test (REMOVED)         | Superseded by `StartChooser`. The caret-split `[+ New] [▾]` pattern is replaced by a single trigger that opens the chooser — there's nothing for the caret to drop now that the chooser is the single entry point.                                                                                                                                                                                                                                                                                                                                                                            |
| `components/__tests__/StartChooser.test.tsx` (NEW)        | 11 RTL cases: `ChoiceCard` titles + onPick payload for both modes; `StartChooser` open=false short-circuit; both cards render; card click invokes `onPick` + `onClose`; Open folder / Import wiring; disabled states for both folder (no handler / unsupported reason) and import (`isImporting`).                                                                                                                                                                                                                                                                                            |

### W7f — §10b bilingual destination chrome (Bilingual badge + Make-a-draft CTA)

| File                        | What changed                                                                                                                                                                                                                                                                                                                                                                               |
| --------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `components/Header.tsx`     | New `BilingualBadge` component (neutral border, muted text) mirroring `MonolingualBadge`. Rendered next to the document title in both the desktop and mobile header layouts when `mode === "bilingual"`.                                                                                                                                                                                   |
| `components/EditorView.tsx` | The empty-target CTA (rendered when `hasSource && !hasTargetText` in bilingual mode) is rewritten to community voice per the design system §Voice: "Make a draft" headline with a sparkle icon and "Skrebe reads your English source and writes a first Kriolu draft — you review and polish every line." The button still routes to `handleAutoTranslate`; only the label and icon shift. |

### W7e — §9 `</>` Source view toggle (IDE-mode editor surface)

| File                                      | What changed                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                             |
| ----------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `lib/editor/extensions.ts`                | New `sourceView` option. When monolingual + sourceView, the manuscript theme is swapped for the bilingual monospace theme and the `lineNumbers` gutter is forced on (line numbers are inherent to IDE mode and ignore the user `lineNumbers: false` opt-out, otherwise the gutter would be empty and the IDE look would break). The proofread inline overlay extension is **suppressed** in source view so the gutter belongs to line numbers; the companion stale detector follows the overlay (it's part of the inline workflow, not the rail). Proofreading stays reachable via Proofread ▾ + the docked review rail. |
| `components/Editor.tsx`                   | New `sourceView` prop; flipping it remounts the underlying `EditorView` (theme + lineNumbers + extension set are structural, not runtime-reconfigurable — matches the W4 pattern for `monolingual` / `lineNumbers`).                                                                                                                                                                                                                                                                                                                                                                                                     |
| `components/SplitView.tsx`                | Accepts `sourceView` and skips the centered manuscript card wrapper when monolingual + sourceView so the monospace surface fills the editor pane edge-to-edge. The card would otherwise re-introduce the reading-mode padding and undo the IDE look.                                                                                                                                                                                                                                                                                                                                                                     |
| `components/EditorView.tsx`               | New `sourceView` prop forwarded through to SplitView → Editor.                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                           |
| `components/Header.tsx`                   | New `SourceViewToggle` component: 34×34 icon button with the `</>` glyph, primary tint + filled bg when on, neutral border otherwise. `aria-pressed` carries state for AT. Sits **left of** `proofreadAction` in the desktop right cluster, monolingual-only.                                                                                                                                                                                                                                                                                                                                                            |
| `app/(app)/editor/[id]/page.tsx`          | `sourceView` state with localStorage persistence keyed `papia.editor.sourceView.<bundleId>`. Persisted there rather than added to the `DocumentBundle` schema: it's a view preference (like which sidebar panel is open), not content — keeping it out of the bundle keeps `.papia.json` round-trips byte-identical and avoids a schema bump. Threaded into Header (`sourceView`, `onToggleSourceView`) and EditorView (`sourceView`).                                                                                                                                                                                   |
| `lib/editor/__tests__/extensions.test.ts` | Five new cases under `describe("createEditorExtensions — W7 §9 source view switch")`: sourceView re-mounts lineNumbers the manuscript dropped; sourceView ignores `lineNumbers: false`; sourceView suppresses the proofread overlay extension (the structural delta math confirms two extensions drop when overlay + stale detector get gated off, and re-adding lineNumbers offsets one of those); sourceView is ignored in bilingual mode (a no-op); monolingual + sourceView boots a real `EditorState` cleanly.                                                                                                      |

---

## 2. Quality gates (fresh evidence)

| Gate                                | Method                                                                                          | Result                                                                                                                             |
| ----------------------------------- | ----------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------- |
| `pnpm lint` (skrebe-web)            | `pnpm lint`                                                                                     | PASS — clean (lefthook prettier + eslint-web hooks also clean on the W7d and W7e commits)                                          |
| `pnpm tsc --noEmit` (skrebe-web)    | `pnpm tsc --noEmit`                                                                             | PASS — no diagnostics                                                                                                              |
| `pnpm test` (full skrebe-web suite) | `pnpm test`                                                                                     | PASS — **1344 tests across 115 files** green. W7 adds 11 chooser tests + 5 source-view tests (+16 net vs the W6 baseline of 1328). |
| Storage-mode parity                 | Both `IndexedDBStorageAdapter` and `FilesystemStorageAdapter` set `mode: "bilingual"` on create | Verified by reading the diff; chooser's `source: ""` sentinel now produces a born-bilingual bundle in both modes.                  |
| Adapter source-of-truth invariance  | `DocumentBundle.mode` field already exists (additive optional, spec 050 W1)                     | PASS — no schema bump, no migration needed. `getBundleMode()` already prefers explicit `mode` over derivation.                     |
| `.papia.json` round-trip            | `sourceView` lives in localStorage, not in the bundle                                           | PASS — bundle JSON is byte-identical to pre-W7 for the same content; view preference is per-device.                                |

---

## 3. Confessions — Wave 7

### Deviation 1 — Sidebar `+ New` (inside the editor) still defaults to monolingual

The handoff README §10b says: "The chevron caret and the body click both open the chooser; **neither creates a doc directly** anymore." That's clearly aimed at the Home `[+ New]` button, which is now compliant. The editor-page sidebar also has a `+ New` quick-create button (rendered by `SidebarHeader` inside `editor/[id]/page.tsx`); the spec is silent on whether that should also open the chooser. Shipped as-is — the sidebar `+ New` continues to call `handleNewBundle()` with no args, defaulting to monolingual. Rationale: the curator is already inside an editor when they hit that button, the "I want another draft" intent is already implied to be the same mode they're in, and adding a second chooser entry point would double the modal surface for a workflow the chooser already covers from Home. If usability testing flags this, the fix is to wire the sidebar `+ New` to a small state that also opens `StartChooser`.

### Deviation 2 — Made-a-draft CTA reuses the existing `handleAutoTranslate` action, not a new draft-only verb

The handoff §10b shows two distinct verbs in the bilingual editor header: a primary "Make a draft" when `!drafted` and a tonal "Try another version" when `drafted`. The codebase already has a single "AI Translate" button that handles both cases (initial draft + re-translate). Shipped a label/icon refresh only — kept the single-button behavior. Rationale: the spec's two-verb pattern is a UX preference, not a behavior change; rewiring it would touch `EditorView`'s translate flow, the TM gutter setup, and the eval harness, all of which are out of W7 scope. The label "Make a draft" sells the community-voice intent (per design system §Voice) without forcing the behavior split.

### Deviation 3 — Source view persists in localStorage, not in `DocumentBundle.mode`-adjacent state

The handoff §9 says "Persist per-document/editor" — either-or. Shipped per-document via localStorage keyed `papia.editor.sourceView.<bundleId>`. Rationale: it's a view preference (like which sidebar panel is open), not content, and keeping it out of the bundle keeps `.papia.json` round-trips byte-identical (no schema bump, no migration, no spec-049 preset-bundle export delta). The trade-off is the preference is per-device, not per-document-across-devices — acceptable because a curator hitting `</>` is usually exploring the current document's structure, not setting a long-term preference.

### Deviation 4 — Source view suppresses the proofread inline overlay entirely, not just the gutter ✦

The handoff §9 says "the ✦ gutter trigger hides (the gutter shows line numbers)" — strictly, only the gutter button. Shipped: the entire proofread inline overlay extension (gutter ✦, the popover decoration ViewPlugin, the Tab/Enter/Esc keymap, and the stale detector) is gated off in source view. Rationale: simpler architecture (one boolean inside `createEditorExtensions` decides whether to push the overlay extensions vs. carrying a second runtime flag through the overlay code to hide just the gutter widget), and proofreading stays reachable via `Proofread ▾` and the docked review rail without any user-visible regression. If reviewers want the popover anchoring back in source view (so clicking a rail card still pops the diff over the editor), the fix is to split the overlay extension into a "rendering" half and a "trigger gutter" half and only gate the latter.

### Deviation 5 — Bilingual destination's "Make a draft" reuses the existing target-empty action wiring; no header-level "Try another version" button

The prototype `BilingualEditor.jsx` puts a `[✦ Make a draft]` / `[✦ Try another version]` button in the consolidated header alongside `Save & share`. The codebase already has a `translateButton` in `SplitView`'s `targetHeaderActions` slot that handles both states (with the "AI Translate" → "Translating…" label transition). Shipped: kept that header button (label still "AI Translate"; behavior unchanged) and updated the empty-target CTA (rendered when the target column is empty) to the community-voice "Make a draft". Rationale: the header-level button rename is cosmetic and would touch the translate-flow integration tests; the empty-target CTA is the user-visible primary action and is where the community-voice change lands. If the rename matters for the visual audit, the header `translateButton` label is a one-liner change in `EditorView.tsx`.

---

## 4. Acceptance criteria mapping (per handoff §10b / §9 + refactor-plan §6 W7)

| Criterion                                                                                                            | Evidence                                                                                                                                                                                                                                                                                                                 |
| -------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| §10b — Both body click + chevron open the chooser (neither creates directly)                                         | `Home.tsx` no longer renders `NewBundleButton`; `StartChooserTrigger` is a single primary button that opens the chooser. The caret has been removed. The mobile FAB also opens the chooser, not silent-create.                                                                                                           |
| §10b — `Kriolu draft` → `adapter.create({ target: "" })` → monolingual editor                                        | `SkrebeApp.handleNewBundle("monolingual")` → adapter zero-arg path → `getBundleMode() = "monolingual"`. Verified by `StartChooser.test.tsx::"fires onPick with the exact bundle mode"`.                                                                                                                                  |
| §10b — `English → Kriolu` → `adapter.create({ source: "", target: "" })` → bilingual editor                          | `SkrebeApp.handleNewBundle("bilingual")` → `adapter.create({ source: "", target: "" })`. Both adapters set `mode: "bilingual"` explicitly so `getBundleMode()` returns `bilingual` even though `source.text.trim()` is empty.                                                                                            |
| §10b — Empty / first-run state promotes the same two `ChoiceCard`s full-bleed                                        | `Home.tsx` zero-bundles branch renders `<ChoiceCard size="hero" />` for both modes inside a dashed-border container. Reuses the same `ChoiceCard` component as the modal.                                                                                                                                                |
| §10b — Bilingual destination shows a `Bilingual` badge + dialect toggle + "Make a draft" CTA on empty target         | `Header.tsx` renders `BilingualBadge` when `mode === "bilingual"`; the W1 dialect toggle (audit-A2 override) is unchanged and visible in both modes; `EditorView.tsx`'s `translateCTA` headline is now "Make a draft" with the community-voice description.                                                              |
| §10b — §4 non-goal preserved (no mid-document mono ↔ bilingual conversion)                                           | Verified: no changes to `+ Add English source` suppression in monolingual mode (`SplitView.tsx::!isMonolingual && targetOnlyHeader`); no new "Switch mode" command anywhere; the chooser fix lives entirely in the _create_ flow per the §10b reasoning.                                                                 |
| §9 — `</>` toggle in consolidated header, primary tint when on, aria-pressed                                         | `SourceViewToggle` in `Header.tsx`: 34×34, `</>` glyph, primary tint + filled bg when on, `aria-pressed={pressed}`. Rendered left of `proofreadAction`, monolingual-only.                                                                                                                                                |
| §9 — Source view: full-width edge-to-edge, JetBrains Mono / SF Mono fallback, line-numbered gutter, no centered card | `extensions.ts` uses `bilingualTheme` (monospace + edge-to-edge gutter) when monolingual + sourceView; forces lineNumbers on. `SplitView.tsx` skips the centered manuscript card wrapper when monolingual + sourceView.                                                                                                  |
| §9 — Source view decoupled from translation-mode chrome                                                              | Header stays clean: no Sotavento/Barlavento eyebrow added in source view (the dialect toggle is the consolidated W1 toggle, not the legacy two-band eyebrow); no `Check` button in monolingual mode (W1); no `+ Add English source` (suppressed in mono per W1). Status bar stays clean (no approved/TM in mono per W1). |
| §9 — Proofread stays reachable via `Proofread ▾` and the rail                                                        | The `Proofread ▾` trigger is rendered by `Header.tsx` independently of sourceView; the docked `ProposalRail` is mounted by `page.tsx` based on `activeRightPanel === "proofread"`, independent of sourceView; only the inline overlay extension is gated off.                                                            |
| §9 — Persist per-document                                                                                            | `page.tsx` reads / writes `localStorage["papia.editor.sourceView." + bundleId]`. Per-device, per-document. Bundle JSON is byte-identical to pre-W7.                                                                                                                                                                      |

---

## 5. Outstanding for PR open

- **Playwright smoke** — the 5 monolingual flows + bilingual regression from W6 §5 still need to be exercised at the branch tip. Add two new flows:
  - Open Home → click `+ New` → chooser modal opens → click bilingual → editor opens with `BilingualBadge` + empty-target "Make a draft" CTA.
  - Open monolingual draft → click `</>` in the consolidated header → editor surface flips to monospace + line numbers + edge-to-edge; reload → sourceView state restored from localStorage; click `</>` again → flips back to manuscript card.
- **Screenshots** for the PR body — add `home-empty-hero.png`, `start-chooser-open.png`, `bilingual-editor-empty-target.png`, `source-view-on.png`, `source-view-off.png` alongside the audit-ID before/after set from W6 §5.
- **PR body** — open one PR off `feat/050-proofread-refactor` → `main`. Include the audit-ID ✓/✗ matrix (now closed including §10b) and a "New decisions" section calling out §9 + §10b explicitly (since they were not in the original audit). Cross-link the handoff README so reviewers can flip the Tweaks-panel "Show pre-fix chrome" toggle in the prototype to A/B each before/after.
- **`docs/adr/0022-monolingual-proofread-mode.md`** — the existing `## Refactor follow-up (2026-06)` paragraph still says §10b is "parked." Update it to note the closure when the PR opens (single-line edit), or leave for a follow-up doc pass — non-blocking.

---

## 6. Resume

```bash
/core:develop @arkhe/specs/050-proofread-mode/
```

Wave 7 context saved to `arkhe/specs/050-proofread-mode/refactor-wave-7-context.md`.
Next: PR open with Playwright smoke + screenshots.
