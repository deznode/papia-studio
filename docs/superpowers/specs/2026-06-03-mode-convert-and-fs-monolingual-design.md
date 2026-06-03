# Editor mode convert + FS-monolingual constraint + unified header

**Status:** Draft — pending review
**Date:** 2026-06-03
**Branch:** `feat/050-proofread-refactor`
**Related:** PR #123 Finding #5 (`[[050_fs_adapter_sidecar_mode_followup]]`), ADR-0012 (FS adapter), ADR-0022 (proofread / monolingual mode)

## Problem

Three related issues observed today:

1. **Finding #5 (chip drift)** — `fs-adapter.ts:507::listWithPreview` hardcodes `mode: "monolingual"` for every bundle. Documented as a known limitation; surfaced in the verified code review for `feat/050-proofread-refactor` (Finding 3, confidence 75).
2. **Mode-mutation asymmetry** — `bundle.mode` is persisted explicitly on `create()` when a source is present (`fs-adapter.ts:535`, `idb-adapter.ts:193`). `getBundleMode()` returns the explicit value when set; otherwise derives from `source.text` presence. Consequence:
   - Monolingual → bilingual: requires adding `source`, but **no UI exists** to do so. Stuck.
   - Bilingual → monolingual: user can empty the source pane, but `mode` stays `"bilingual"` (explicit override never clears). **Sticky bilingual.**
3. **Header drift between modes** — the editor toolbar shows different button sets in bilingual (`Check` + `Export`) vs monolingual (`</>` + `Proofread ▾` + `Save & share`). Heights are inconsistent. Naming differs for the same intent (`Export` vs `Save & share`). The "AI Translate" per-pane button uses a sparkle icon and a label that reads as "AI does the translating" rather than "AI drafts a translation for you to edit."

## Decisions

### D1: FS-mode is monolingual-only (closes Finding #5 by construction)

Folder mode is opt-in via the File System Access API and rarely used (per memory `[[050_fs_adapter_sidecar_mode_followup]]`). The on-disk format (`<id>.md` + optional `<id>.papia.json` sidecar) discards `bundle.source` already — bilingual FS bundles can't round-trip their source pane today, so they're effectively monolingual on reload.

**Lock the constraint:**

- `FsAdapter.create()` throws when `source !== undefined`. Error: _"Bilingual documents are not supported in folder mode."_
- `StartChooser` disables the Bilingual `ChoiceCard` when the active adapter is FS, with a tooltip explaining why.
- `Home.tsx::listWithPreview` keeps the `mode: "monolingual"` hardcode but the comment is rewritten from "TODO read sidecar" to "FS = mono by construction (ADR-0023)".
- Mode chip in FS-mode shows only the current value — no "Convert to bilingual" item in the dropdown.

**No sidecar schema bump, no migration.** The memory's 9-step `SIDECAR_VERSION` v1→v2 plan is superseded by this decision.

### D2: Mode is authoritative + user-mutable (closes asymmetry)

`DocumentBundle.mode` semantics unchanged:

- `mode: "bilingual" | "monolingual" | undefined`
- `getBundleMode()` keeps its current contract: explicit `mode` wins; otherwise derive from `source.text` presence
- **No auto-reconcile on save** — the user controls mode explicitly

User triggers conversion via the **mode chip in the editor header**. Click → dropdown menu with the two mode options. Selecting the current mode is a no-op; selecting the other mode commits the conversion.

| From        | To          | Effect                                                                                | Confirmation modal?                                        |
| ----------- | ----------- | ------------------------------------------------------------------------------------- | ---------------------------------------------------------- |
| monolingual | bilingual   | Add `source: { text: "" }`; set `mode: "bilingual"`; editor remounts to split-view    | No (non-destructive)                                       |
| bilingual   | monolingual | **Delete `bundle.source`**; set `mode: "monolingual"`; editor remounts to single-pane | Yes — _"Source pane content will be permanently deleted."_ |

**FS mode:** the chip is **not clickable** (rendered as a static badge with a different `cursor: default`). Tooltip: _"Folder mode is monolingual-only"_. Convert is only available in IDB mode.

**Affordance rationale (chip-as-dropdown vs. kebab item):** the editor header has no kebab today. Adding one to host a single rare action is heavier than reusing the chip — and the chip is already a high-affordance, distinctly-colored element next to the title. The destructive-mis-click risk (a glance-and-click that loses the source pane) is mitigated by the dropdown layer + confirmation modal — same protective layers a kebab item would have.

### D3: Header consolidation — same button set across modes

Toolbar shape becomes mode-invariant. Button set, naming, and heights match in bilingual and monolingual.

| Affordance                                                 | Today (bilingual)                  | Today (mono)                | Spec                                                                                 |
| ---------------------------------------------------------- | ---------------------------------- | --------------------------- | ------------------------------------------------------------------------------------ |
| Mode chip                                                  | `BILINGUAL` (static)               | `MONOLINGUAL` (static)      | IDB: clickable, dropdown opens with mode options. FS: static badge (no interaction). |
| Source view `</>`                                          | hidden                             | icon button, smaller height | Mono-only (no semantic in bilingual), 28px height to match row                       |
| Check                                                      | shown, with badge                  | **hidden**                  | Both modes shown, badge in both                                                      |
| Proofread ▾                                                | **hidden**                         | shown                       | Both modes shown (W1a spec 050 already enabled proofread in both modes)              |
| Save / Export                                              | label `Export`                     | label `Save & share`        | Both modes: label `Export`, same primary-blue style                                  |
| All buttons                                                | mixed 24–32px heights              | mixed                       | All 28px                                                                             |
| Tooltips                                                   | none on text buttons               | none on text buttons        | All action buttons get `title=` tooltips                                             |
| "AI Translate" (per-pane, Kriolu pane top, bilingual only) | sparkle icon, label "AI Translate" | n/a                         | Rename to **"AI Draft"**, swap to translate icon (`Languages` from lucide)           |

**Tooltip copy:**

- Mode chip: _"Click to convert"_ (IDB mode) / _"Folder mode is monolingual-only"_ (FS mode)
- Check: _"Run ALUPEC + glossary checks"_ (with badge showing issue count when > 0)
- Proofread ▾: _"AI-assisted proofread suggestions"_
- Export: _"Download as Markdown"_
- `</>` source view: _"Toggle source view"_
- AI Draft (per-pane): _"Generate Kriolu draft from source"_

## Non-goals (out of scope for this spec)

- `SIDECAR_VERSION` v1→v2 schema bump (superseded by D1)
- Persisting `source` in the FS sidecar (superseded by D1)
- Auto-reconcile mode on save (superseded by D2 — user controls)
- Sibling `<id>.source.md` file storage (superseded by D1)
- Editing the StartChooser's monolingual flow (no changes — only bilingual ChoiceCard gets the disabled state in FS mode)
- Right activity strip changes (already shipped via spec 050 refactor)

## Component & file changes

#### A. FS adapter lock + StartChooser

- `packages/skrebe-web/src/lib/storage/fs-adapter.ts`
  - `create()`: throw when `source !== undefined`
  - `listWithPreview` comment rewrite at `:504-507` (ADR ref)
- `packages/skrebe-web/src/components/StartChooser.tsx`: disable Bilingual `ChoiceCard` when adapter kind is FS; tooltip
- `packages/skrebe-web/src/components/Home.tsx`: pass adapter kind down to StartChooser

#### B. Mode chip → convert dropdown

- `packages/skrebe-web/src/components/Header.tsx`: `ModeChip` becomes interactive (click opens menu)
- New `packages/skrebe-web/src/components/ModeConvertMenu.tsx`: dropdown with the two mode options + confirmation modal for destructive direction
- `packages/skrebe-web/src/app/(app)/editor/[id]/page.tsx`: `handleConvertMode(target: BundleMode)` handler that mutates `bundle.mode` (+ deletes `bundle.source` for bilingual→mono); reuses existing save path

#### C. Header consolidation

- `packages/skrebe-web/src/components/Header.tsx`:
  - Drop `!isMonolingual` guard on Check at `:613`
  - Hoist `Proofread ▾` slot so it renders in both modes
  - Unify Export label at `:688` (drop conditional `Save & share`)
  - Equalize button heights to 28px; `</>` icon button matches
  - Add `title=` tooltips to every action button
- `packages/skrebe-web/src/components/EditorView.tsx:232,274`: rename "AI Translate" → "AI Draft"; swap sparkle → `Languages` icon

#### D. Tests

- `packages/skrebe-web/src/lib/storage/__tests__/fs-adapter.test.ts`:
  - `create({ source })` throws
  - `listWithPreview` mode invariant (always returns `monolingual`)
- New `packages/skrebe-web/src/components/__tests__/ModeConvertMenu.test.tsx`:
  - Menu renders both options
  - Destructive direction triggers confirm modal
  - Non-destructive direction commits directly
- `packages/skrebe-web/src/components/__tests__/Header.test.tsx`:
  - Check + Proofread + Export visible in both modes
  - Chip click opens convert menu (IDB) vs. shows static (FS)
- `packages/skrebe-web/src/components/__tests__/StartChooser.test.tsx`:
  - Bilingual ChoiceCard disabled-state when FS adapter

#### E. Docs

- New ADR (**ADR-0023**): "FS-mode is monolingual-only"
- Update memory `[[050_fs_adapter_sidecar_mode_followup]]` → mark resolved-by-different-mechanism (link to ADR-0023)
- `CLAUDE.md` editor section: note FS constraint + mode-conversion flow
- `docs/skrebe/20-architecture/`: note the unified-header pattern (optional, light)

## Sequencing — single PR, waved commits

| Wave | Scope                                                                             | Commit message                                             |
| ---- | --------------------------------------------------------------------------------- | ---------------------------------------------------------- |
| W1   | FS adapter lock + StartChooser guard + tests                                      | `feat(fs): reject bilingual creation in folder mode`       |
| W2   | ModeConvertMenu component + handler + modal + tests                               | `feat(editor): mode convert dropdown via chip`             |
| W3   | Header consolidation (button parity, heights, tooltips, AI Draft rename)          | `refactor(skrebe-web): unified editor header across modes` |
| W4   | ADR-0023 + memory update + CLAUDE.md note                                         | `docs: ADR-0023 FS-monolingual constraint`                 |
| W5   | Quality gates (lint, typecheck, full test suite) + Playwright smoke on both modes | (gates, no commit)                                         |

## Risks & mitigations

| Risk                                                                                       | Mitigation                                                                                                            |
| ------------------------------------------------------------------------------------------ | --------------------------------------------------------------------------------------------------------------------- |
| Existing FS bundles that were created `mode: "bilingual"` could be confusing on first load | They already reload as monolingual (mode + source were never persisted in the sidecar). No behavior change for users. |
| Users on IDB with a sticky bilingual bundle won't discover the convert affordance          | The clickable chip uses a `▾` caret and tooltip. Discovery cost is minor for a low-frequency action.                  |
| Destructive bilingual→mono is irreversible (source pane content gone)                      | Confirmation modal with explicit warning. (Future: undo toast — not in scope.)                                        |
| Header consolidation touches a hot file (`Header.tsx`) used in many tests                  | W3 tests verify both-mode parity; existing `Header.test.tsx` should mostly tighten, not loosen.                       |
| FS-mode users who need bilingual workflows have no path forward                            | Documented in ADR-0023 + StartChooser tooltip. They can switch to IDB ("browser storage").                            |

## Acceptance criteria

- **AC-1** FS-mode `create({ source: "..." })` throws with a clear error
- **AC-2** StartChooser Bilingual ChoiceCard is `disabled` + tooltip-explained in FS mode
- **AC-3** `listWithPreview` returns `mode: "monolingual"` for every FS bundle (test invariant)
- **AC-4** Chip click in IDB mode opens convert menu with both options
- **AC-5** Monolingual → bilingual conversion adds empty `source` + flips mode, no modal
- **AC-6** Bilingual → monolingual conversion shows confirm modal; on confirm, deletes `bundle.source` + flips mode
- **AC-7** Check, Proofread, Export visible in both modes; all 28px height
- **AC-8** "AI Translate" renamed to "AI Draft" with translate icon
- **AC-9** All action buttons have `title=` tooltips matching the copy table above
- **AC-10** Full test suite green; Playwright smoke confirms chip-convert flow in both directions
