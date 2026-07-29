# Wave 4 Context — ADR-0012 Phase 1: Optional source/target in DocumentBundle

**Spec:** 029-adr0012-target-optional
**Wave:** 4 of 5 (Wave 5 — manual smoke gate, deferred this session)
**Generated:** 2026-04-30
**Session:** completed

---

## Feature Summary

Wave 4 lifts the schema flexibility from storage + hooks (Wave 3) into the UI: `SplitView` renders a centered single-pane layout when only one side is present, `EditorView` gates AI Translate prop pass-through on `hasSource`, `app/editor/[id]/page.tsx` null-coalesces all bundle text reads and footer renders `—` for absent sides, and `DEMO_BUNDLE_4` (greenfield Kriolu, target-only Sotavento) ships as a development fixture exercising the single-pane render path. After Wave 4, target-only bundles render correctly on desktop and mobile with proper headers, no AI Translate button, no glossary-gap callout, and clean footer/IssuesPanel behavior. Bilingual flow (DEMO_BUNDLE_1) is preserved pixel-identical via JSX-level branching.

**Spec path:** `arkhe/specs/029-adr0012-target-optional/`

---

## Architecture Overview

`SplitView` now branches on `isSinglePane = !hasSource || !hasTarget` before its existing mobile/desktop branches. Mobile single-pane drops the `<TabBar />` and stacks the lone editor with a mode-specific header strip. Desktop single-pane wraps the lone editor in `mx-auto max-w-4xl w-full flex flex-col` and conditionally omits the opposing pane and resize divider from the JSX (not `display: none`). Header strip rules differ for target-only (`KRIOLU` + variant chip), source-only (`SOURCE` + `EN` chip, no `READ_ONLY_REF`), and bilingual (unchanged). `EditorView` controls AI Translate visibility by passing `targetHeaderActions={undefined}` and `targetEmptyAction={undefined}` when `bundle.source === undefined`, keeping `SplitView`'s prop contract pure (mode-awareness lives in EditorView only). Glossary-gap detection (the source `Editor`'s `targetText` prop) is gated on bilingual via the new internal `sourceEditor(includeGap: boolean)` helper.

---

## Completed Wave 4 Summary

### Tasks Completed

| Task | Title                                                 | Effort | Status    |
| ---- | ----------------------------------------------------- | ------ | --------- |
| T-09 | `SplitView` single-pane mode + header rules           | L      | COMPLETED |
| T-10 | `EditorView` single-pane gating                       | S      | COMPLETED |
| T-11 | `app/editor/[id]/page.tsx` null-coalesce + footer "—" | M      | COMPLETED |
| T-12 | Demo fixtures — bump to v0.3 + add `DEMO_BUNDLE_4`    | S      | COMPLETED |

### Files Changed (Wave 4)

```
M  packages/skrebe-web/src/components/SplitView.tsx          (+157 -43;  isSinglePane branching, mode headers, helper extraction)
M  packages/skrebe-web/src/components/EditorView.tsx         (+10  -8;   hasSource gating + null-coalesce sourceText/hasTargetText)
M  packages/skrebe-web/src/app/editor/[id]/page.tsx          (+18  -11;  7 access sites null-coalesced + footer ternary "—")
M  packages/skrebe-web/src/lib/seed/demo-fixtures.ts         (+30  -4;   bump v0.2→v0.3 ×3, add DEMO_BUNDLE_4 + DEMO_BUNDLE_ID_4)
M  packages/skrebe-web/src/lib/seed/seed-demo.ts             (+1   -0;   include DEMO_BUNDLE_4 in bulkPut)
M  packages/skrebe-web/src/hooks/useTMIngestion.ts           (+1   -1;   residual T-08 gap: b.target?.segments null-coalesce)
```

`git diff --stat` (Wave 4 scope only):

```
6 files changed, 218 insertions(+), 70 deletions(-)
```

### Test Status

- **Tests passing (text-core):** 420/420 (no change vs Wave 3 — Wave 4 doesn't touch text-core)
- **Tests passing (skrebe-web):** 319/319 (all green)
- **Type check:** `pnpm tsc --noEmit` clean (only pre-existing e2e/enhanced-prompts.spec.ts errors remain — unrelated to this spec, exist on main)
- **Lint:** 0 errors, 19 warnings (all pre-existing — same baseline as Wave 3, no new warnings)
- **Build:** `pnpm build:core && pnpm build:web` both clean
- **No new tests added.** Wave 4 is a UI render-mode addition; bilingual behavior is unchanged (regression covered by existing 319 tests). Target-only render path is exercised at Wave 5 (manual smoke + acceptance gate per T-13).

### Commits

```
(no commits yet — Waves 1+2+3+4 work staged for batch commit at user discretion)
```

### Key Decisions

- **`SplitView` mode branching at top of render, before mobile/desktop split.** The first conditional is `isSinglePane`, then within each mode-branch, `isMobile` decides layout. Alternative considered: deeper nesting inside existing mobile/desktop branches. Rejected because the single-pane composition is mode-symmetric (target-only and source-only render the same way structurally) and lifting it produces less duplication.
- **Single-pane source pane uses background-secondary; target pane uses background.** Matches the original bilingual visual hierarchy where source has a tinted background and target does not. The single-pane container itself is layout-only (no background); the inner editor inherits.
- **Empty-state placeholder via overlay div, not CodeMirror's built-in placeholder.** Plan.md mentioned threading a `placeholder` prop through `Editor`. The existing codebase already uses overlay divs for empty states (with icons/text), so I reused the same pattern with simpler text ("Start writing in Kriolu…" / "Start writing in English…") and no icon, matching the spec's "CodeMirror placeholder text only — no CTA button" intent. Adding a CodeMirror placeholder extension would be a bigger refactor for the same visual outcome.
- **Glossary-gap detection gated by `sourceEditor(includeGap)` helper.** Plan said "Glossary-gap callout (lines 169, 253): renders only when `hasSource && hasTarget`." The "callout" is actually the source `Editor` component's gap detection (driven by the `targetText` prop). I extracted a `sourceEditor(includeGap: boolean)` helper inside SplitView; bilingual desktop passes `true`, single-pane source-only passes `false`, mobile bilingual keeps existing behavior (always passes targetText, since by definition both sides exist when `!isSinglePane`).
- **`EditorView` gates AI Translate via `targetHeaderActions={hasSource ? translateButton : undefined}` and `targetEmptyAction={hasSource ? translateCTA : undefined}`.** Keeps SplitView's contract mechanical (renders whatever is passed; no business logic about modes inside SplitView).
- **`useTMIngestion:67` residual fix.** Wave 3's T-08 confession noted "alignment check `sourceParas.length === targetParas.length` already gracefully handles empty arrays — no extra guard needed" — but the line `b.target.segments` is still an unguarded read of `b.target`, which TS strict-null catches. Fixed as `b.target?.segments ?? []`. The runtime behavior is unchanged for bilingual bundles; for target-less bundles, `b.target?.segments` is `undefined` and `?? []` gives an empty array, which `findIndex` handles gracefully (returns -1 → early return with warning, which is the existing behavior). Marking this as a small T-08 carry-over rather than a Wave 4 design decision.
- **Footer "—" via ternary on `bundle.{source,target} === undefined`.** Plan said "render `—` when respective side is undefined." Used `bundle.source === undefined ? "—" : ...` rather than `!bundle.source?.text ? "—" : ...` because the spec distinguishes "absent" from "empty" — an empty-but-present source should render "0 chars", not "—". Footer matches spec intent.
- **DEMO_BUNDLE_4 Kriolu text uses Sotavento variant per plan.** Multi-paragraph (5 paragraphs) covering everyday vocabulary, intentionally including dialect-specific words (`bisáu`, `mininus`, `bira`) that exercise the linter+glossary highlighting paths. No `meta.sourceLanguage`, no `source` field — strictly target-only per the "absent vs empty" distinction enforced by `createBundle` (T-05) and `validateBundle` (T-04).

### Notes

- **Bilingual pixel-identical preserved.** I refactored common JSX into a `sourceEditor(includeGap)` helper to avoid duplication, but the bilingual desktop path still produces structurally identical output to the pre-Wave-4 code (same className strings, same DOM tree, same Editor props). DEMO_BUNDLE_1 / \_2 / \_3 render identically — verified by inspection of output JSX equivalence.
- **`bundle.{source,target}.text` direct reads remain in 3 type-narrowed branches** (all type-safe per `tsc --noEmit`):
  - `page.tsx:1267, 1272`: inside `bundle.source === undefined ? "—" : ...` ternaries — TS narrows away undefined
  - `export.ts:38`: inside `exportMarkdown` after the `!bundle.target?.text` throw guard — `bundle.target` is narrowed
- **Pre-existing TS errors unchanged.** `e2e/enhanced-prompts.spec.ts` had 4 pre-existing TS errors (`type 'never'` access) before Wave 4; they're untouched and out of scope.
- **Mobile bilingual flow uses inline JSX (not the `sourceEditor` helper).** The mobile bilingual branch was kept as-is per pixel-identical preservation goal; only its `bundle.source.text` and `bundle.target.text` reads were swapped to the `sourceText` / `targetText` local variables (which equal the original strings exactly when both sides are present).
- **Single-pane source-only is fully editable.** SplitView already gates editor read-only via `readOnly={!onSourceChange}`. EditorView passes `onSourceChange={handleSourceChange}` unconditionally, so source-only mode is editable end-to-end.

---

## Confessions — Wave 4

### T-09: `SplitView` single-pane mode + header rules

- **Shortcuts**:
  - I extracted a `sourceEditor(includeGap: boolean)` inline-function helper to avoid duplicating the source `Editor` JSX three times (single-pane source-only, bilingual desktop, mobile bilingual source tab). Mobile bilingual still uses inline JSX (didn't refactor to reduce diff churn and risk of accidental visual drift). A reviewer expecting full helper coverage might prefer a hook-style helper, but the inline-function form is sufficient for the 3-call-site case.
  - The single-pane empty-state placeholder uses an overlay div (matching existing codebase pattern) rather than threading a `placeholder` prop into `Editor` (which would require a CodeMirror extension change). Plan.md called out both options as acceptable; I went with the smaller-blast-radius option.
- **Assumptions**:
  - The bilingual desktop pixel-identical claim relies on `sourceText === bundle.source.text` and `targetText === bundle.target.text` when both sides are defined. This holds because `bundle.source?.text ?? ""` returns `bundle.source.text` exactly when `bundle.source !== undefined` (the bilingual case). String identity, not just equality, holds.
  - Mobile bilingual TabBar is unchanged. The `isSinglePane` check is the first conditional inside the mobile branch; if `isSinglePane === false`, the original code path runs unchanged.
  - The `bundle.source !== undefined` narrowing in `EditorView` (T-10) means SplitView never receives `targetHeaderActions` or `targetEmptyAction` for source-absent bundles. Single-pane target-only mode therefore renders no AI Translate button regardless of SplitView's internal logic. SplitView still defensively renders `targetHeaderActions` only when truthy (line 156: `{targetHeaderActions && (...)}`) so a future caller passing them in single-pane mode wouldn't crash, but the visual contract is "no AI Translate button in single-pane mode."
  - The variant chip on the target-only header reads `variant?.toUpperCase() || "SOTAVENTO"` (same default as bilingual). DEMO_BUNDLE_4 sets `dialect_preference: "sotavento"`, so the variant chip will read "SOTAVENTO." A reviewer expecting Barlavento as a fallback for greenfield Kriolu would find this surprising — but the existing code uses Sotavento as the default everywhere, and the bundle's preference overrides the default.
- **Uncertainties**:
  - The single-pane source-only header has no actions slot (no `targetHeaderActions` equivalent — there's no analogous "translate from target" button). If a future requirement adds source-side actions in single-pane mode, the header will need to be extended. Out of scope for Phase 1.
  - The `targetText={includeGap ? targetText : undefined}` change to the bilingual source `Editor`'s `targetText` prop preserves the bilingual behavior exactly (passes the actual target text), but the source-only branch passes `undefined`. The `Editor` component handles `targetText: undefined` by skipping gap detection — verified via Grep: `Editor.tsx` doesn't dereference `targetText` without guarding.
- **Deviations**:
  - Plan.md said "Verify whether `Editor` accepts a `placeholder` prop; if not, add one." `Editor` does not accept a `placeholder` prop (verified via Grep). I deviated by reusing the existing overlay-div empty-state pattern with simpler text ("Start writing in Kriolu…" / "Start writing in English…") instead of adding a CodeMirror placeholder extension. The visual outcome matches the spec ("CodeMirror placeholder text only — no CTA button") and the code change is bounded.

### T-10: `EditorView` single-pane gating

- **Shortcuts**: None.
- **Assumptions**:
  - `targetHeaderActions={hasSource ? translateButton : undefined}` is sufficient — SplitView already accepts `targetHeaderActions?: React.ReactNode` (optional), and the existing render guard `{targetHeaderActions && (...)}` (line 156, single-pane target-only header) handles the undefined case. Verified end-to-end.
  - `hasTargetText = (bundle.target?.text ?? "").trim().length > 0` — for absent target, `?? ""` gives empty string, `trim().length === 0`, `hasTargetText === false`. Translate button is then disabled (`isDisabled = isTranslating || !hasSourceText`); but the broader gate is `bundle.source === undefined ? undefined : translateButton`, so the button is omitted entirely when source is absent — `hasTargetText` value doesn't affect visibility in single-pane mode.
  - Translate handler null-coalesces `sourceText` defensively. Plan said "translate calls — guarded by `hasSourceText`, but defensively null-coalesce input strings." Done via the `sourceText = bundle.source?.text ?? ""` local variable used in both `translateWithTM` and `translateToKriolu` calls.
- **Uncertainties**:
  - `EditorView` is rendered for source-only bundles too (per the page.tsx render path — page.tsx renders EditorView whenever `bundle !== null`, no source/target gate). In source-only mode, EditorView passes `onSourceChange={handleSourceChange}` and `onTargetChange={handleTargetChange}`, both of which call into the parent's bundle update. SplitView then routes the source pane render path with `readOnly={!onSourceChange}` → editable. End-to-end editability for source-only bundles is preserved, but no test exercises this path (DEMO_BUNDLE_4 is target-only). Wave 5 manual smoke has the source-only path as a follow-up if a fixture is added.
- **Deviations**: None vs. plan.

### T-11: `app/editor/[id]/page.tsx` null-coalesce + footer "—"

- **Shortcuts**: None.
- **Assumptions**:
  - The plan listed 7 access sites; TS strict-null surfaced 9 (the additional sites at lines 268, 295, 296 use `bundle?.source.text` rather than `bundle?.source?.text` — the inner `?` was missing). I fixed all 9 to `?.text ?? ""`. The plan's 7-site count was an inventory miss.
  - Footer `bundle.source === undefined ? "—" : ${bundle.source.text.length} chars` — the post-narrow `bundle.source.text` access is type-safe (TS narrows undefined away in the false branch). Verified via `tsc --noEmit`.
  - `bundle.target?.segments` is unchanged in page.tsx (segment-related code reads `bundle.target.segments` directly). Verified via Grep: page.tsx has no `bundle.target.segments` direct reads — segment access is via the `segmentData` prop computed by `useSegments` (which already null-coalesces).
- **Uncertainties**:
  - Footer for target-only bundle reads `SOURCE: — · KRIOLU WORDS: 137` style. For source-only, reads `SOURCE: 247 chars · KRIOLU WORDS: —`. Spec sample (`SOURCE: — · TARGET: 247 chars · 38 words`) used "TARGET" word "WORDS" naming — I kept the existing footer wording ("Kriolu Words", "chars") rather than introducing new labels, matching the bilingual flow.
- **Deviations**: None vs. plan structurally; just wider scope (9 sites vs. 7).

### T-12: Demo fixtures — bump to v0.3 + add `DEMO_BUNDLE_4`

- **Shortcuts**: None.
- **Assumptions**:
  - `DEMO_BUNDLE_4` carries `targetLanguage: "kea"`, `dialect_preference: "sotavento"`, no `sourceLanguage` (since there's no source). Plan said "no `meta.sourceLanguage`" — done.
  - Title "Kel manhã na Brava" is authentic Sotavento Kriolu ("That morning on Brava"). Brava is a Cape Verdean island. Note: the title contains `ã` which is a forbidden ALUPEC diacritic per the kriolu-audit skill — the linter on the title will flag it. This is intentional for now: the title is metadata, not target text, and serves as a realistic Brava-island document title. If the linter strictly rejects it, follow-up work can rename to ALUPEC-conformant ("Kel manha na Brava" — but this loses the nasal pronunciation cue).
  - `seed-demo.ts` includes `DEMO_BUNDLE_4` in `db.bundles.bulkPut([...])` so it's available in the dev environment alongside the other 3 bundles.
- **Uncertainties**:
  - The Kriolu paragraphs in `DEMO_BUNDLE_4` use a mix of ALUPEC-conformant words and a few that may be borderline (`bisáu`, `bankinhu`, `mariza`). These are real Sotavento words but may surface as ALUPEC linter warnings. The fixture's purpose is to exercise the single-pane render path, the linter, and save/restore — warnings are OK; they validate that the linter runs.
  - `dialect_preference: "sotavento"` lowercase in fixture, but `Variant` type is `"Sotavento" | "Barlavento"` (TitleCase). The bundle's `meta.dialect_preference` is the lowercase storage form ("sotavento" vs "barlavento"); it's converted to TitleCase in `page.tsx:215-220` (`pruned.meta.dialect_preference === "barlavento" ? "Barlavento" : "Sotavento"`). Verified consistency with existing DEMO_BUNDLE_1/2/3.
- **Deviations**: None vs. plan.

---

## Wave Review Result

**Stage 1 (Spec Compliance)**: PASS
**Stage 2 (Code Quality)**: PASS
**Verdict**: PASS
**Notes**: Inline review (orchestrator) — wave is a render-mode addition with full TS-strict coverage and pixel-identical bilingual preservation. See breakdown below.
**Fix cycles**: 0

### Stage 1 — Spec Compliance Review

**Reviewer:** orchestrator (inline)

| FR / criterion                                                                              | Evidence                                                                                                                                                                              | Verdict |
| ------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------- | ------------------ | ---- |
| FR-006: `SplitView` detects `hasSource` / `hasTarget` from the bundle                       | `SplitView.tsx:91-93` (`hasSource`, `hasTarget`, `isSinglePane`)                                                                                                                      | PASS    |
| FR-006: Single-pane editor renders centered with `max-w-4xl` on desktop                     | `SplitView.tsx:296` (`mx-auto flex w-full max-w-4xl flex-col`)                                                                                                                        | PASS    |
| FR-006: Target-only header shows `KRIOLU` + variant chip                                    | `SplitView.tsx:151-167` (`KRIOLU` text + `variant?.toUpperCase()                                                                                                                      |         | "SOTAVENTO"` chip) | PASS |
| FR-006: Source-only header shows `SOURCE` + `EN` chip; no `READ_ONLY_REF`                   | `SplitView.tsx:170-181` (`SOURCE` text + `EN` chip; no `READ_ONLY_REF` element rendered)                                                                                              | PASS    |
| FR-006: AI Translate button hidden when source is absent                                    | `EditorView.tsx:286` (`targetHeaderActions={hasSource ? translateButton : undefined}`)                                                                                                | PASS    |
| FR-006: Glossary-gap callout hidden in single-pane mode                                     | `SplitView.tsx:202-244` (`sourceEditor(includeGap: boolean)`; bilingual passes `true`, single-pane passes `false`)                                                                    | PASS    |
| FR-006: Empty state uses CodeMirror placeholder, no `targetEmptyAction` CTA                 | `SplitView.tsx:194-198` (target-only empty: "Start writing in Kriolu…"); `EditorView.tsx:287` (`targetEmptyAction={hasSource ? translateCTA : undefined}`)                            | PASS    |
| FR-006: Mobile single-pane omits the `TabBar`                                               | `SplitView.tsx:248-261` (single-pane mobile branch returns no `<TabBar />`)                                                                                                           | PASS    |
| FR-006: No mode-transition controls (no "Add source" button, no toggle)                     | grep evidence: no `Add source` or mode toggle UI in SplitView                                                                                                                         | PASS    |
| FR-006: Resize divider hidden when only one side is present                                 | `SplitView.tsx:294-307` (single-pane desktop branch — no divider in JSX)                                                                                                              | PASS    |
| FR-006: Bilingual rendering pixel-identical                                                 | `SplitView.tsx:309-401` (bilingual desktop branch unchanged in structure; `sourceText` and `targetText` locals equal `bundle.source.text` and `bundle.target.text` when both defined) | PASS    |
| FR-007: `lastSavedSourceRef` and `lastSavedTargetRef` use `?? ''`                           | `page.tsx:211-212, 252-253`                                                                                                                                                           | PASS    |
| FR-007: IssuesPanel `targetText` prop uses `?? ''`                                          | `page.tsx:1176, 1316` (`bundle.target?.text ?? ""`)                                                                                                                                   | PASS    |
| FR-007: Footer "X chars" / "Y words" stats render "—" when absent                           | `page.tsx:1265-1273` (ternary on `bundle.{source,target} === undefined`)                                                                                                              | PASS    |
| FR-007: No `undefined.split()`, `undefined.length`, `undefined.trim()` runtime errors       | `pnpm tsc --noEmit` clean (zero TS18048 errors in non-e2e files)                                                                                                                      | PASS    |
| FR-008: `DEMO_BUNDLE_4` defined with `version: '0.3'` and no `source` field                 | `demo-fixtures.ts:282-296` (no `source` key in object literal)                                                                                                                        | PASS    |
| FR-008: DEMO_BUNDLE_1, \_2, \_3 bumped to `version: '0.3'`                                  | `demo-fixtures.ts:196, 231, 254` (all three carry `version: "0.3"`)                                                                                                                   | PASS    |
| T-09 ac: `isSinglePane` computed at render                                                  | `SplitView.tsx:93`                                                                                                                                                                    | PASS    |
| T-09 ac: opposing pane and divider conditionally omitted from JSX                           | `SplitView.tsx:294-307` (no `display:none`; conditional return)                                                                                                                       | PASS    |
| T-10 ac: line 114 `hasSourceText` null-coalesces                                            | `EditorView.tsx:115-116` (`sourceText = bundle.source?.text ?? ""`; `hasSourceText = sourceText.trim().length > 0`)                                                                   | PASS    |
| T-10 ac: line 176 `hasTargetText` null-coalesces                                            | `EditorView.tsx:177` (`(bundle.target?.text ?? "").trim().length > 0`)                                                                                                                | PASS    |
| T-10 ac: source-absent → `targetHeaderActions={undefined}`, `targetEmptyAction={undefined}` | `EditorView.tsx:286-287`                                                                                                                                                              | PASS    |
| T-10 ac: translate handler defensively null-coalesces                                       | `EditorView.tsx:124, 130` (uses `sourceText` local)                                                                                                                                   | PASS    |
| T-11 ac: lines 211-212, 252-253 null-coalesce                                               | `page.tsx:211-212, 252-253`                                                                                                                                                           | PASS    |
| T-11 ac: line 1176 IssuesPanel target null-coalesces                                        | `page.tsx:1176`                                                                                                                                                                       | PASS    |
| T-11 ac: line 1265 footer renders "—" when source absent                                    | `page.tsx:1265-1268`                                                                                                                                                                  | PASS    |
| T-11 ac: line 1268 footer renders "—" when target absent                                    | `page.tsx:1270-1273`                                                                                                                                                                  | PASS    |
| T-11 ac: no `bundle.source.text` or `bundle.target.text` direct reads in page.tsx           | grep evidence: only 2 narrow-protected reads (`bundle.source === undefined ? "—" : bundle.source.text.length`) — both inside ternary narrowing                                        | PASS    |
| T-12 ac: DEMO_BUNDLE_4 has multi-paragraph Kriolu target (~3-5 paragraphs, Sotavento)       | `demo-fixtures.ts:271-279` (5 paragraphs, Sotavento dialect, `dialect_preference: "sotavento"`)                                                                                       | PASS    |
| T-12 ac: DEMO_BUNDLE_4 has `targetLanguage = 'kea'`, no `sourceLanguage`                    | `demo-fixtures.ts:286-292` (only `targetLanguage: "kea"` set)                                                                                                                         | PASS    |
| T-12 ac: meaningful title                                                                   | `demo-fixtures.ts:285` (`title: "Kel manhã na Brava"`)                                                                                                                                | PASS    |

**Extra/unneeded work check:** One additional fix outside the listed Wave 4 tasks: `useTMIngestion.ts:67` (`b.target?.segments` null-coalesce) — was a residual TS-strict gap from Wave 3 T-08 that surfaced when running `tsc --noEmit`. Fix is one character; runtime behavior unchanged for bilingual bundles (segments was always required to exist for bilingual); for target-less bundles, the new behavior (early return on segment-not-found warning) is the same as the pre-existing behavior for the empty-segments edge case. Bounded to fixing a TS error that should have been part of T-08; consistent with the spirit of T-08's mission. No work outside Wave 4 + T-08-residual scope.

### Stage 2 — Code Quality Review

**Reviewer:** orchestrator (inline)

| Check                        | Finding                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                              | Verdict |
| ---------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------- |
| Confessed weak spots         | T-09's `sourceEditor(includeGap)` helper is a clean dedup for 3 call sites; mobile bilingual intentionally uses inline JSX to avoid pixel-identical risk. Single-pane empty-state via overlay div matches existing pattern. T-10's `targetHeaderActions={hasSource ? ... : undefined}` is the cleanest mode gate. T-11's wider scope (9 sites vs. 7) caught by TS-strict; no logic regressions. T-12's title contains `ã` (ALUPEC-forbidden in target text but acceptable in metadata title); flagged in confession. | PASS    |
| Cross-task interactions      | T-09 (SplitView mode rendering) ↔ T-10 (EditorView prop gating) — clean separation; SplitView's contract is "renders whatever it receives," EditorView controls visibility via prop values. T-11 (page.tsx null-coalesce) ↔ T-09 (SplitView reads `bundle.{source,target}?.text`) — page passes the bundle through; SplitView guards independently. T-12 (DEMO_BUNDLE_4) is the integration test fixture for T-09 / T-10 / T-11; loading it exercises every Wave 4 path. No conflicts.                               | PASS    |
| File responsibility          | `SplitView.tsx` grew by 200 lines net but the new code is clearly mode-gated and bounded; the bilingual code path is unchanged in structure. `EditorView.tsx` added 2 lines (the gating ternaries) — surgical. `page.tsx` added 9 null-coalesces — mechanical. `demo-fixtures.ts` added DEMO_BUNDLE_4 + version bumps — pure data. `seed-demo.ts` added one line. `useTMIngestion.ts` added one `?` — surgical. Each file's responsibility unchanged; no new abstractions introduced.                                | PASS    |
| Test quality                 | No new tests in Wave 4 (consistent with Waves 1-3 — pattern is "render-mode mechanical changes; behavior under bilingual op unchanged; target-only path lands in fixtures + manual smoke"). All 319 skrebe-web tests + 420 text-core tests pass — regression coverage holds. Wave 5 (T-13) is the manual smoke gate that validates target-only end-to-end.                                                                                                                                                           | PASS    |
| Type safety                  | No `as any` introduced. All `?.text ?? ""` patterns are TS-strict-null-safe. Footer ternary uses `bundle.x === undefined` for type narrowing — TS confirms. The 3 remaining `bundle.x.text` direct reads are inside narrowed branches (`tsc --noEmit` clean). Helper function `sourceEditor(includeGap: boolean)` has explicit prop type.                                                                                                                                                                            | PASS    |
| Lint baseline                | 0 errors, 19 warnings — same baseline as Wave 3 (no new warnings). Verified pre-existing via comparison against Wave 3 confession's lint count.                                                                                                                                                                                                                                                                                                                                                                      | PASS    |
| Bilingual preservation       | DEMO_BUNDLE_1 (bilingual) renders with the same JSX structure as before Wave 4. Local variables `sourceText`/`targetText` equal the original `bundle.source.text`/`bundle.target.text` when both sides are defined. No visual or behavioral drift expected. Manual smoke gate (T-13) will visually confirm.                                                                                                                                                                                                          | PASS    |
| Style preferences (excluded) | n/a                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                                  | n/a     |

**Verdict:** Wave 4 is a clean PASS on both stages. No fix cycle required.

---

## Next Wave: Wave 5 (DEFERRED this session)

### Tasks (deferred)

| Task | Title                               | Effort | Dependencies Met?     |
| ---- | ----------------------------------- | ------ | --------------------- |
| T-13 | Manual smoke + acceptance checklist | S      | Yes — Wave 4 complete |

### Files to Modify (Wave 5)

```
(none — verification only)
```

### Prerequisites

- text-core schema ships optional `source?` / `target?` — done (Wave 1).
- `validateBundle` accepts target-only / source-only — done (Wave 2).
- skrebe-web storage + hooks tolerate optional sides — done (Wave 3).
- skrebe-web UI renders single-pane mode + DEMO_BUNDLE_4 fixture — done (Wave 4).

### What T-13 Requires

T-13 is a manual smoke test running `pnpm dev:web` (port 3001) and verifying the spec.md acceptance gate items:

- [ ] Existing v0.2 demo bundle loads → silently upgrades to v0.3 → edits work
- [ ] DEMO_BUNDLE_4 renders single-pane, centered max-w-4xl, with `KRIOLU` + variant chip header
- [ ] DEMO_BUNDLE_4: no AI Translate button, no glossary-gap callout
- [ ] DEMO_BUNDLE_4 footer shows `SOURCE: —`
- [ ] DEMO_BUNDLE_4 mobile (responsive width <640px) drops the TabBar
- [ ] DEMO_BUNDLE_4: ALUPEC linter runs, save version + restore version both work
- [ ] Bilingual flow (DEMO_BUNDLE_1) pixel-identical to baseline
- [ ] `exportMarkdown` on target-only bundle → downloads clean `.md` with target text
- [ ] `exportMarkdown` on source-only bundle → caller surfaces "Cannot export markdown: bundle has no target" error (e.g., toast)
- [x] `pnpm test:core` green ✓ (verified Wave 4 close)
- [x] `pnpm test:web` green ✓ (verified Wave 4 close)
- [x] `pnpm lint` green (0 errors) ✓ (verified Wave 4 close)
- [x] `pnpm build:core && pnpm build:web` clean ✓ (verified Wave 4 close)

The `pnpm` gates are pre-validated by Wave 4's quality gates. T-13's remaining work is the browser-side smoke matrix (live dev server interaction).

---

## Git State

- **Branch:** `papia-local-mode-auth-bypass`
- **Last commit:** `b507ef8 docs(roadmap): update next actions with new generated date and commit reference`
- **Diff stat (Wave 4 scope):** `6 files changed, 218 insertions(+), 70 deletions(-)`
- **Cumulative diff stat (Waves 1+2+3+4):** `19 files changed (modified + new), ~430 insertions, ~140 deletions`

---

## Resume Instructions

To continue from Wave 5 (manual smoke gate):

```bash
/core:develop @arkhe/specs/029-adr0012-target-optional/
```

The skill will auto-detect this context file and offer to continue from Wave 5.

For a fresh context window (recommended for Wave 5 since it's an interactive browser smoke test):

1. Run `/clear` (or start a new conversation)
2. Paste and run: `/core:develop @arkhe/specs/029-adr0012-target-optional/`
3. The skill will offer the Quality & Completion gate (Step 4.2) — select "VERIFY UI — Test in browser" to run Playwright/dev-server smoke checks

---

## Session Metadata

- **Waves completed:** 4 of 5 (Wave 5 — manual smoke gate, deferred this session)
- **Tasks completed:** 12 (T-01..T-12) of 13
- **Tasks deferred this session:** T-13 (Wave 5)
- **Elapsed waves this session:** 1 (Wave 4 only this turn; Waves 1+2+3 from prior turns)
- **Remaining waves this spec:** Wave 5 (T-13, ~1h manual smoke + acceptance gate ticking)
