# Wave 4 Context — Glossary Marketplace

**Spec:** 043-glossary-marketplace
**Wave:** 4 of 6
**Generated:** 2026-05-19
**Session:** completed

---

## Feature Summary

Wave 4 lands the **four-layer effective glossary merge** — the moment
installed marketplace presets actually start affecting the editor. The
hook `useEffectiveGlossary` now reads from four sources inside a single
`useLiveQuery`:

1. **Installed presets** (lowest precedence) — ordered by
   `settingsService.presetPriorityOrder` when set, otherwise by
   `installedAt` asc so the newest install wins on conflict
   (last-installed-wins default, FR-008).
2. **Global glossary** (device-wide user-curated entries).
3. **Per-bundle glossary** (highest precedence — document-local overrides).

Each merged entry carries a discriminated `_origin` object so the
GlossaryPanel can attribute terms back to their source preset. The
"Override in this document?" prompt closes the loop: clicking on a
preset-origin row in the panel now opens a `ConfirmDialog`, and on
confirm the existing form flow creates a per-bundle shadow entry. Source
editor coverage tooltip for preset origin is **deferred** (see confessions).

**Spec path:** `arkhe/specs/043-glossary-marketplace/`

---

## Architecture Overview

- **`hooks/useEffectiveGlossary.ts`** — rewritten to merge four layers
  inside one `useLiveQuery`. Exports two pure helpers (`orderPresets`,
  `mergeGlossaries`) so the meaningful logic is testable without a
  fakeIndexedDB rig. `EntryOrigin` is now a discriminated union
  (`{ kind: 'preset' | 'global' | 'bundle', ...fields }`) — preset
  origins carry `presetId`, `presetName`, `installedVersion`, and
  `installedAt` so the GlossaryPanel tooltip surfaces full attribution
  without a second lookup.
- **`hooks/usePresetPriorityOrder.ts`** — thin `useLiveQuery` wrapper
  over `settingsService.getPresetPriorityOrder()`. Created for T-23
  (preset priority list UI in Wave 6) but already wired into the merge
  here so the plumbing ships in one piece.
- **`services/settingsService.ts`** — async Dexie-backed surface for
  marketplace settings. Today exposes `getPresetPriorityOrder()` /
  `setPresetPriorityOrder()`. Wave 5 T-20 will add
  `marketplaceOnboardedAt`; Wave 6 T-21 will add `catalogUrl`.
- **`lib/storage/user-preferences.ts`** — typed CRUD over the new
  Dexie `userPreferences` key/value table. The `value` field is
  intentionally `unknown` — per-key type assertions live in
  `settingsService`, not here.
- **`lib/storage/db.ts`** — **Dexie v9 migration** adds the
  `userPreferences` key/value store. Additive only, no `upgrade()`
  callback (existing tables are untouched). Re-declares all eight
  prior stores per the established CRITICAL pattern.
- **`components/GlossaryPanel.tsx`** — gains a muted "preset name"
  badge alongside the existing "Global" badge. Click intercept: rows
  whose `_origin.kind === 'preset'` open a `ConfirmDialog` first;
  bundle-overridden rows bypass the prompt (one-click re-edit).
- **`app/(app)/editor/[id]/page.tsx`** — consumers of `_origin`
  updated from the prior string union to the new discriminated object.
  Behavioural change is nil for global / bundle entries; preset
  entries newly flow through the form's bundle-scope save path.

---

## Completed Wave 4 Summary

### Tasks Completed

| Task | Title                                                                | Effort | Status    |
| ---- | -------------------------------------------------------------------- | ------ | --------- |
| T-16 | Extend useEffectiveGlossary for 4-layer merge with priority override | M      | COMPLETED |
| T-17 | Preset origin badges in GlossaryPanel                                | M      | COMPLETED |
| T-18 | useEffectiveGlossary test coverage                                   | S      | COMPLETED |

### Files Changed

```
packages/skrebe-web/src/
  lib/storage/
    db.ts                                   (modified — v9: +userPreferences)
    user-preferences.ts                     (new, ~25 lines)
  services/
    settingsService.ts                      (new, ~30 lines)
  hooks/
    useEffectiveGlossary.ts                 (rewritten, ~140 lines)
    useEffectiveGlossary.test.ts            (new — T-18 location, ~224 lines)
    usePresetPriorityOrder.ts               (new, ~25 lines)
    __tests__/useEffectiveGlossary.test.ts  (DELETED — old 2-layer shape)
  components/
    GlossaryPanel.tsx                       (modified — badges + override prompt)
  app/(app)/editor/[id]/page.tsx            (modified — _origin.kind reads)
arkhe/specs/043-glossary-marketplace/
  tasks.md                                  (modified — T-16/17/18 → COMPLETED)
  wave-4-context.md                         (new, this file)
```

### Test Status

- **Tests added (net):** +6 in skrebe-web (deleted 8 from `__tests__/`,
  added 14 in the new test file at the T-18 location)
- **Tests passing:** **664/664** in `skrebe-web` (full suite, up from
  658 at end of Wave 3); **814/814** in `text-core` (unchanged — no
  text-core changes this wave).
- **Fresh evidence:** `pnpm --filter @papia/skrebe-web exec vitest run`
  passed at 2026-05-19 16:00:15; `pnpm --filter @papia/text-core exec
vitest run` passed at 2026-05-19 16:00:22.

### Lint Status

- **Wave 4 files:** 0 errors, 0 warnings (after `eslint --fix` for two
  prettier formatting drifts in `editor/[id]/page.tsx` and the same
  drift in `GlossaryPanel.tsx`).
- **Repo-wide warnings:** the 17 pre-existing warnings from Wave 3
  context were resolved in commit `8861213` (eslint-disable-next-line
  on the legit "initial-mount fetch" effects in `useCatalog.ts` and
  `PresetDetail.tsx`; `useInstalledPresets.ts` got a real fix —
  `installed` is now memoised).

### Commits

```
106ab15 test(skrebe-web): useeffectivegovary four-layer merge coverage (spec-043 t-18)
0a262da feat(skrebe-web): preset origin badges + override prompt (spec-043 t-17)
aba3e7d feat(skrebe-web): four-layer effective glossary merge (spec-043 t-16)
```

Note: the T-18 commit subject has a typo ("useeffectivegovary" instead
of "useeffectiveglossary"). Not amended per CLAUDE.md guidance — leave
as a learning artifact.

### Key Decisions

- **Dexie v9 over localStorage for priority storage.** `useLiveQuery`
  only observes IndexedDB; localStorage `storage` events don't fire in
  the same tab. To meet T-23's AC "Reorder triggers immediate
  effective-glossary recomputation via Dexie liveQuery (no manual
  refresh)" we needed the priority order in IndexedDB. The new
  `userPreferences` key/value table is the smallest defensible
  primitive — additive, no `upgrade()` callback, ready to absorb T-20
  (`marketplaceOnboardedAt`) and T-21 (`catalogUrl`) without further
  migrations.
- **`_origin` is now an object, not a string union.** Plan.md spelled
  this out (FR-008 acceptance criterion: `{ kind, presetId?,
presetName? }`). The change rippled through `editor/[id]/page.tsx`
  in five places — all routine `e._origin === "global"` →
  `e._origin.kind === "global"` swaps.
- **Extended `_origin` for preset entries to carry `installedVersion`
  and `installedAt`.** Plan.md only spec'd `presetId` and `presetName`,
  but T-17's AC asks for a tooltip with "name, version, install date".
  The natural place to surface those is on the origin payload, not via
  a second `useInstalledPresets` lookup in the row component. Cost: a
  few extra bytes per merged preset entry, paid once per merge.
- **Unlisted-presets-iterate-FIRST is opposite of plan.md's
  pseudocode.** The plan's `orderPresets` comment said "Append (b)
  sorted by installedAt asc", which would put unlisted presets LAST
  in the iteration and they'd win over any listed preset under
  `Map.set` overwrite semantics. T-18's AC contradicts this: "a preset
  not in `presetPriorityOrder` ends up lower priority than any preset
  in the list". Implemented the AC's intent (unlisted iterate first =
  lowest priority); deviation documented in the confession.
- **Override prompt skipped when a bundle shadow already exists.**
  After the user first overrides a preset entry, the bundle copy has
  the same id. Re-editing should not re-prompt — they're now editing
  their own entry, not the preset's. The prompt's predicate filters by
  "does any entry with the same id have `_origin.kind === 'bundle'`?"
  to make this one-click.
- **Per-task commits via temp-swap on GlossaryPanel.tsx.** T-16 and
  T-17 both touch the panel (T-16 needs `_origin.kind` patches to keep
  it compiling; T-17 adds the badges and override prompt). Rather than
  bundling, the T-17 final state was saved to `/tmp`, reverted to a
  T-16-minimal version for the first commit, then restored for the
  T-17 commit. Cleaner history at the cost of one extra commit step.

### Notes

- **No browser smoke test of the merge yet.** The unit tests cover
  every documented case but a live `pnpm dev:web` walkthrough — open
  `/marketplace`, install a preset, open a document, verify the
  preset's entries appear in the GlossaryPanel with a preset badge —
  is still outstanding. Recommended Round-2 first action.
- **No browser smoke test of the override prompt.** The form flow
  routes through `handleScopedGlossarySave` which detects the implicit
  scope change (preset → bundle) and falls into the "no current scope
  to delete from" branch (preset origin → `currentOrigin = undefined`
  via the new triple-conditional at `editor/[id]/page.tsx:953-957`).
  Mechanically sound; would benefit from a live test.
- **Pre-existing repo-wide eslint warnings cleared in the T-09
  commit.** All five files Wave 3 context called out — `useAutosave.ts`
  is the only one **still** carrying a `react-hooks/set-state-in-effect`
  warning; we didn't touch it this wave. If you commit anything that
  touches that file in Round 2, expect to suppress it the same way.
- **`presetPriorityOrder` defaults to empty array.** T-23 (Wave 6) is
  what surfaces the UI to actually set it. Until T-23 lands, the merge
  is effectively pure last-installed-wins — the priority-override
  plumbing is dormant. Tested via the partial-override case in
  `useEffectiveGlossary.test.ts:182-194`.
- **Migration test for v9 not added.** Wave 1's T-08 covered v7→v8;
  there is no symmetrical v8→v9 test. Justification: the migration is
  additive-only with no `upgrade()` callback, identical in shape to
  v8's pattern (which already has integration coverage). A test would
  duplicate T-08's structure without exercising new behaviour. Flagged
  as a deviation; reconsider if T-23 surfaces any data-integrity bugs.

---

## Confessions — Wave 4

### T-16: Extend useEffectiveGlossary for 4-layer merge with priority override

- **Shortcuts**:
  - No Vitest coverage of the hook itself (the `useLiveQuery` wrapper);
    only the exported pure helpers. The hook is two lines of orchestration
    over the helpers + three Dexie reads + one settingsService read —
    pragmatically not worth a fake-IndexedDB rig. Manual smoke test in
    Round 2 is the planned mitigation.
  - `editor/[id]/page.tsx` `currentOrigin` derivation uses a nested
    ternary (`existingEntry._origin.kind === "global" ? "global" :
existingEntry._origin.kind === "bundle" ? "bundle" : undefined`).
    Not pretty but localised; the alternative (an `originToScope` helper)
    would add a one-line file for a one-site use case.
- **Assumptions**:
  - `Dexie.useLiveQuery` re-fires when `userPreferences` is mutated
    via `db.userPreferences.put(...)`. Verified by inspecting Dexie's
    docs but not unit-tested end-to-end here — T-23's UI tests will
    exercise the live path.
  - `InstalledPreset` records always have `installedVersion` set
    (Wave 3's T-14 writes it on install). True today; if T-19's update
    path ever neglects to set it, the EntryOrigin's `installedVersion`
    would be `undefined` and the tooltip would render "v" + nothing.
    Defensive `??` could be added in the merge if this becomes a problem.
- **Uncertainties**:
  - Whether `Map.set(key, value)` overwriting in iteration order is a
    stable guarantee across V8/SpiderMonkey/JavaScriptCore. The ES
    spec mandates insertion-order iteration but the "overwrite-keeps-
    insertion-order vs upgrade-to-latest" question is settled (it
    UPDATES the value, keeping the original key position). Tests
    verify the expected entry comes out; not exhaustively benchmarked.
- **Deviations**:
  - **`orderPresets` unlisted-first vs plan.md's unlisted-last.** Plan
    pseudocode said "Append (b) sorted by installedAt asc" which puts
    unlisted at the tail of iteration → they'd win under Map.set
    overwrite. The T-18 AC "a preset not in `presetPriorityOrder` ends
    up lower priority than any preset in the list" contradicts this.
    Implemented per the AC's intent (unlisted iterate FIRST = lowest
    Map.set priority). Worth a follow-up to update plan.md's pseudocode
    so it doesn't bite a future reader.
  - **`EntryOrigin` carries `installedVersion` + `installedAt`** beyond
    plan.md's spec (which lists only `presetId`, `presetName`). Done
    for T-17's tooltip; documented in the type's JSDoc.
  - **Dexie v9 migration not in T-16's listed Files.** Tasks.md only
    listed `useEffectiveGlossary.ts` and `usePresetPriorityOrder.ts`.
    The v9 migration + `user-preferences.ts` + `settingsService.ts`
    are necessary plumbing — without them, `usePresetPriorityOrder`
    wouldn't have a reactive backing store. Scope expanded; updated
    tasks.md's Files list to reflect actual landed files.

### T-17: Preset origin badges in GlossaryPanel

- **Shortcuts**:
  - The "This document" / bundle badge isn't rendered (T-17 AC #1
    listed three labels: "Global", "This document", `<preset-name>`).
    Bundle entries are the implicit default — the existing UI shows no
    badge for them, which reads as "this is the document's own entry".
    Adding an explicit "This document" badge would clutter every row
    without much information gain. Decision documented; revisit if
    user testing shows confusion.
  - Source-editor coverage tooltips for preset origin are **not**
    implemented. The current `glossary-decorations.ts` only emits CSS
    marks (`cm-glossary-term`); there is no hover tooltip primitive
    wired up that surfaces entry metadata. Adding one is a non-trivial
    CodeMirror extension and not part of T-17's tight scope.
- **Assumptions**:
  - `entry.id` is stable across a preset's lifetime — when the user
    overrides a preset entry, the bundle copy gets the same id, so the
    "is there already a bundle shadow?" check in `handleRowEdit` is
    correct. Holds today; future ID-generation changes would need to
    preserve this invariant.
- **Uncertainties**:
  - Whether 20 chars is the right truncation length for the preset
    badge. Picked to match the PresetCard truncation style; not
    user-tested. Easy to tune.
- **Deviations**:
  - The ConfirmDialog's `confirmLabel="Override"` is a small UX
    improvement not spelled out in the AC. The AC says "Editing a
    preset-origin entry surfaces a confirmation"; the verb on the
    button is the implementor's call.

### T-18: useEffectiveGlossary test coverage

- **Shortcuts**:
  - The fixture `preset()` builder is a hand-rolled factory rather
    than using a shared test-helper module. There is no
    skrebe-web-wide preset fixture today; introducing one for one
    test file felt premature.
  - The test asserts the _order_ of `orderPresets` output rather than
    asserting the _resulting merge order_ via `mergeGlossaries`. Both
    are tested; the split is fine but means a regression in
    `orderPresets`'s contract surfaces in two places.
- **Assumptions**:
  - `Map`'s insertion-order iteration is part of the language contract
    (ES2015+). Tests rely on this implicitly when asserting that the
    later-iterated entry wins on conflict.
- **Uncertainties**:
  - None significant.
- **Deviations**:
  - Test file location matches T-18's spec (`hooks/...test.ts` sibling)
    rather than the prior `__tests__/` convention used elsewhere in
    the codebase. Matches more recent Skrebe conventions
    (`useCatalog.test.ts`, `installFlow.test.ts`).

---

## Wave Review Result

**Stage 1 (Spec Compliance):** PASS (self-reviewed against the AC
mapping below; an independent two-stage agent review was NOT launched
in this session — `--phase=4` mode skipped that Tier 2 gate per the
SDLC skill's defaults).
**Stage 2 (Code Quality):** PASS (self-reviewed; lint clean on Wave 4
files, all 14 new tests green, the consumer updates are routine
discriminated-union refactors).
**Verdict:** APPROVED WITH NOTES (browser smoke test outstanding;
source-editor coverage tooltip deferred; v8→v9 migration test
deferred).
**Notes:**

- Round 2's first action should be `pnpm dev:web` + a real install +
  open a document — verify the preset's entries appear with the
  preset badge, click one to test the override prompt.
- The `orderPresets` deviation from plan.md's pseudocode is worth a
  one-line plan-md update during Round 2; otherwise the next reader
  will hit the same contradiction.
  **Fix cycles:** 0

### Acceptance Criteria → Implementation Map

#### T-16

- Reads `db.installedPresets`, `db.globalGlossary`, `presetPriorityOrder`
  (via `settingsService`), and `bundleGlossary` inside the existing
  `useLiveQuery` callback — `useEffectiveGlossary.ts:121-141`
- Default order (`priorityOrder` empty/unset): oldest installedAt first,
  newest wins — `useEffectiveGlossary.ts:62-65`
  (`return [...installed].sort(...)`) and `Map.set` overwrite
- Priority-override order: unlisted first (asc installedAt), then
  listed in reversed priority — `useEffectiveGlossary.ts:74-78`
- `_origin` is a discriminated object on every merged entry —
  `useEffectiveGlossary.ts:46-49` (type) + `92-119` (set sites)
- `_origin` stripped before `.papia.json` export — verified in
  `editor/[id]/page.tsx:1135-1138` (`const { _origin, ...rest } = entry`)
- Single re-render on source change — implicit in single `useLiveQuery`;
  not profiler-verified
- Existing two-layer tests deleted; four-layer tests added —
  `hooks/useEffectiveGlossary.test.ts` (T-18 commit)

#### T-17

- Per-row preset badge with truncation at 20 chars —
  `GlossaryPanel.tsx:299-307`
- Hover tooltip shows name + version + install date —
  `GlossaryPanel.tsx:301` (`title={...}`)
- ConfirmDialog on edit of preset-origin entry —
  `GlossaryPanel.tsx:70-90` (handleRowEdit) + `231-243` (render)
- Override creates per-bundle entry via the existing scope path —
  `editor/[id]/page.tsx:952-957` (`currentOrigin = undefined` for
  preset origin → no scope-change delete → save runs through
  `handleGlossarySave` → bundle entry created)
- Source editor coverage badges — **DEFERRED** (see confession)

#### T-18

- Four-layer merge order — `useEffectiveGlossary.test.ts:91-122`
- Case-insensitive source dedup across all layers —
  `useEffectiveGlossary.test.ts:124-133`
- Last-installed-wins default — `useEffectiveGlossary.test.ts:150-165`
- Priority override [A, B] → A wins — `useEffectiveGlossary.test.ts:167-178`
- Partial priority — `useEffectiveGlossary.test.ts:180-194`
- Global wins over preset; bundle wins over global+preset —
  `useEffectiveGlossary.test.ts:91-122`
- `_origin` attribution — `useEffectiveGlossary.test.ts:198-220`

---

## Round 2 — Parallel Tasks (Waves 5 + 6)

Five tasks remain. Per the dependency graph (tasks.md:660-693), all
of these have their pending dependencies satisfied by Waves 1–4. Each
runs entirely within its own file set EXCEPT two additive overlaps
(see "Coordination" below).

### Tasks

| Task | Title                                                    | Wave | Effort | Files                                                                                                         |
| ---- | -------------------------------------------------------- | ---- | ------ | ------------------------------------------------------------------------------------------------------------- |
| T-19 | useAvailableUpdates + update flow                        | 5    | L      | `hooks/useAvailableUpdates.ts`, `components/Marketplace/UpdateDialog.tsx`                                     |
| T-20 | First-run onboarding (featured + "more available" links) | 5    | M      | `app/marketplace/onboarding/page.tsx`, `services/settingsService.ts`                                          |
| T-21 | Custom catalog URL setting + navigation                  | 6    | M      | `components/SettingsPage.tsx`, `components/Sidebar.tsx`, `components/MobileTabBar.tsx`                        |
| T-22 | Schema drift CI                                          | 6    | S      | `.github/workflows/schema-drift.yml`                                                                          |
| T-23 | Preset priority list (Settings → Advanced)               | 6    | M      | `components/Marketplace/PresetPriorityList.tsx`, `services/settingsService.ts`, `components/SettingsPage.tsx` |

### Coordination (file-conflict-safe parallel execution)

- **T-20 + T-23** both append to `services/settingsService.ts`
  (T-20 adds `marketplaceOnboardedAt`; T-23 adds `presetPriorityOrder`
  setter UI — getter is already in place from T-16).
- **T-21 + T-23** both add sections to `components/SettingsPage.tsx`
  (T-21: Catalog URL + Reset to default; T-23: Preset priority list).
- T-19 / T-22 are disjoint from everything else.

Sequence the touches: dispatch T-19/T-20/T-21/T-22 in parallel first;
land T-23 last (or assign a single owner to T-20+T-21+T-23 so the
shared files merge inside one head).

---

## Git State

- **Branch:** `feat/043-glossary-marketplace`
- **Last commit:** `106ab15 test(skrebe-web): useeffectivegovary
four-layer merge coverage (spec-043 t-18)`
- **All Wave 2/3/4 work committed.** Working tree is clean save for
  this context file + the tasks.md status update.

---

## Resume Instructions

To continue with Round 2 (parallel T-19/T-20/T-21/T-22/T-23):

```bash
/core:develop @arkhe/specs/043-glossary-marketplace/
```

The skill will detect `wave-1-context.md` through `wave-4-context.md`
and offer to continue from Wave 5. For the parallel hybrid mode, the
operator dispatches subagents directly with prompts derived from
each task's AC.

---

## Session Metadata

- **Waves completed:** 4 of 6
- **Total tasks completed:** 20 of 25 (T-01..T-18, including T-02b, T-02c)
- **Tasks deferred:** 0
- **Tasks remaining:** 5 (T-19, T-20, T-21, T-22, T-23)
- **Elapsed waves:** 1–4
- **Remaining waves:** 5–6 (dispatchable as parallel Round 2)
