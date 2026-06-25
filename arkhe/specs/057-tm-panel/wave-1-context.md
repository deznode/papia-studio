# Wave 1 Context — TM Panel (057)

**Completed:** T-01, T-02, T-03 (Foundation)
**Date:** 2026-06-24

## What shipped

- `lib/editor/tm-insert.ts` + `tm-insert.test.ts` — `replaceParagraphAtOffset`, `confidenceToBand`, `lookupBandToDisplayBand`, `DISPLAY_BAND_STYLES`, `TM_INSERT_USER_EVENT`. 11 tests pass.
- `hooks/useTranslationMemory.ts` — live `{ entries, count, deleteEntry, clearAll }`.
- `types.ts` — `"tm"` added to `RightPanel`.
- `lib/editor/panel-companions.ts` — `"tm"` in `REFERENCE_PANELS`, `PANEL_LABELS`, `COMPANION_REASONS`.

## Quality gates

- Tests: `tm-insert.test.ts` 11/11 pass (fresh).
- tsc: clean except **2 expected** union-driven errors — `OpenBesideChooser.tsx` (`Record<PanelKey,ReactNode>` needs `tm` icon) and `PanelIconStrip.tsx` `getBadge` (needs `tm` case). Both Wave 2.
- Placeholders: 0 in Wave 1 files.
- Side note: a **pre-existing** stale `@papia/skrebe-editor` dist surfaced `tmIngestionSkipMessage`/`onTMIngestionSkipped` errors in `page.tsx`; cleared by rebuilding `text-core` + `skrebe-editor` (`pnpm build:core` + `pnpm --filter @papia/skrebe-editor build`). Not caused by this work.

## Confessions — Wave 1

### T-01: TM insert + band utilities

- **Shortcuts**: None.
- **Assumptions**: A cursor offset lands inside exactly one `segmentParagraphs()` paragraph; offsets in blank-line gaps return `false` (acceptable — caller surfaces a hint).
- **Uncertainties**: None for the band helpers. `replaceParagraphAtOffset` tested via DOM-free `EditorState` + spy dispatch, not a live `EditorView`; the real view is exercised in T-07.
- **Deviations**: Plan said "optional `expectedHash` guard mirroring `applyProposalInEditor`". Implemented a sync **`expectedText`** guard instead (proofread's slice-equality check #2, minus the async hash layer). Rationale: TM insert is immediate (re-segments the live doc at dispatch), so there are no stored stale offsets to hash-guard; `expectedText` is the meaningful, synchronous race guard. Net behavior is stronger-than-needed and keeps the util sync/DOM-free.

### T-02: useTranslationMemory hook

- **Shortcuts**: None.
- **Assumptions**: `updatedAt` is indexed (verified in `db.ts` schema) so `orderBy("updatedAt")` is valid.
- **Uncertainties**: None.
- **Deviations**: Hook is parameterless (`useTranslationMemory()`), not `(bundleId?)` as the handoff sketched. Scope is a session-local in-panel filter, so the hook loads all entries once (single live subscription) — documented in plan.md decision #2.

### T-03: Register "tm" panel identity

- **Shortcuts**: None.
- **Assumptions**: TM belongs in `REFERENCE_PANELS` (pairs with Issues/Proofread) per the handoff.
- **Uncertainties**: None.
- **Deviations**: None.

## Next wave (Wave 2)

- T-04 `TranslationMemoryPanel.tsx` (deps T-01, T-02)
- T-05 `PanelIconStrip` TM item + badge + resolves `OpenBesideChooser`/`getBadge` errors (deps T-03)
- T-06 `MobileTabBar` TM tab + badge (deps T-03)
