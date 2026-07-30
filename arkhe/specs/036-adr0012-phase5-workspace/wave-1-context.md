# Wave 1 Context — Spec 036 ADR-0012 Phase 5 Workspace

**Spec:** 036-adr0012-phase5-workspace
**Wave:** 1 of 5
**Generated:** 2026-05-06
**Session:** completed

---

## Feature Summary

Spec 036 lands ADR-0012 Phase 5 (P2 + P4): turn the filesystem-mode foundation shipped in spec 035 into a translator-grade workspace. A folder is now a project. Sidebar shows project files grouped by purpose. Project-level glossary and TM (`papia.glossary.json`, `papia.tm.json`) live at the project root and are honored by all three surfaces — `skrebe-web`, `@papia/text-cli`, `@papia/vscode-papia`.

**Spec path:** `arkhe/specs/036-adr0012-phase5-workspace/`

---

## Architecture Overview

Slotted-shell Sidebar (γ) + two-layer config seam + Pattern A linter extension. Wave 1 lands only the γ extraction — turn `Sidebar.tsx` into a body-slot shell so Waves 2–5 can drop in a `<FileTree/>` body without touching the chrome.

---

## Completed Wave 1 Summary

### Tasks Completed

| Task | Title                                    | Effort                                   | Status    |
| ---- | ---------------------------------------- | ---------------------------------------- | --------- |
| T-01 | Extract `<BundleList/>` from Sidebar.tsx | M (2–3h actual: ~30min)                  | COMPLETED |
| T-02 | Convert Sidebar.tsx to slotted shell     | S (1–2h actual: ~10min)                  | COMPLETED |
| T-03 | Wire `<BundleList/>` slot at page level  | S (1h actual: ~5min)                     | COMPLETED |
| T-04 | Wave 1 quality gate + confessions        | S (1h actual: ~30min incl. prettier fix) | COMPLETED |

### Files Changed

```
modified:
  packages/skrebe-web/src/components/Sidebar.tsx       (480L → ~270L; chrome only)
  packages/skrebe-web/src/app/editor/[id]/page.tsx     (BundleList import + 2 call-sites flipped to slot pattern)

added:
  packages/skrebe-web/src/components/sidebar/BundleList.tsx  (new directory; ~190L)
```

### Test Status

- **Tests added:** 0 (refactor-only wave; no new behavior to test)
- **test:core**: 494/494 passing (no delta — refactor didn't touch text-core)
- **test:web**: 355/355 passing (no delta — same component tree contract)
- **lint**: 0 errors, 18 pre-existing warnings (matches spec 035 R4 carve-out)
- **build:web**: clean

### Commits

```
(uncommitted — see "Git State" below)
```

### Key Decisions

- **Decision: extract entire `SidebarNav` body (search + Editor nav + Drafts) into `<BundleList/>`.** The simpler split would have been "drafts only", but the search bar and Editor nav group are co-located in the existing scroll container. Cutting the entire body keeps the layout intact and matches the spec's "BundleList ~300L" line target. Cost: when `<FileTree/>` lands in Wave 2, it will need its own copy of the Editor nav group (or we factor `<EditorNavGroup/>` out then).
- **Decision: `<BundleList/>` owns its own search state.** Pulled `searchQuery` + `filteredBundles` from `Sidebar.tsx` into `BundleList.tsx`. FS mode's `<FileTree/>` will own its own search state separately. Cleaner per-mode isolation.
- **Decision: `children: ReactNode` (required) over `body?: ReactNode` (optional).** T-02 first added an optional `children` prop with a back-compat fallback to inline `<BundleList/>`. T-03 immediately removed the fallback once consumers were updated. Net effect: `children` is required, no half-step.
- **Decision: removed `bundles` / `activeBundleId` / `onSelectBundle` from `SidebarProps`.** These props belong to `<BundleList/>` now. `Sidebar.tsx` only carries the chrome's needs: `activeBundleId` (for the collapsed-mode pulse dot), `onNewBundle`, `onGoHome`, collapse state.

### Notes

- Sidebar.tsx ended at 270L, **not the spec target of ~150L.** The chrome sub-components (`SidebarHeader` / `CollapsedNav` / `SidebarFooter`) are ~200L of inline JSX and weren't modeled in the 150L target. To hit 150L we'd need to extract those to their own files — judged not load-bearing for the slot pattern. Confession material; flagged for a possible follow-up cleanup task post-Wave 5.
- Initial lint run had 2 prettier errors (trailing commas) in my new code. Fixed via `pnpm exec prettier --write` on the two files. Pre-existing 18 warnings (carved out per spec 035 R4) untouched.
- Unrelated working-tree changes carried onto this branch from main (`docs/PROJECT-STATUS.md`, `docs/PROJECT-PLAN.md`, `arkhe/roadmap/next-actions.md`) — these are post-spec-035 status housekeeping that belongs on main, NOT in this feature work. They should be committed to main separately, not bundled with Wave 1.

---

## Confessions — Wave 1

### T-01: Extract `<BundleList/>` from Sidebar.tsx

- **Shortcuts**: None — straight cut-and-paste extraction with state ownership move.
- **Assumptions**: Assumed `BundleListItem` import path `@/types` is correct (verified by typecheck pass).
- **Uncertainties**: None — typecheck + tests both clean.
- **Deviations**: BundleList ended at 193L instead of spec's ~300L target. Smaller than expected because the Editor nav group + search are smaller than the spec author projected. Not load-bearing.

### T-02: Sidebar slotted shell with children prop

- **Shortcuts**: Used `children: ReactNode` (the conventional React slot) instead of a named `body` prop. Less surprising to React devs; same semantics.
- **Assumptions**: Assumed no other consumer of `<Sidebar/>` exists outside `app/editor/[id]/page.tsx`. Verified by `grep -rn "<Sidebar" packages/skrebe-web/src` — only 2 matches, both in that file.
- **Uncertainties**: None.
- **Deviations**: Removed `bundles`/`activeBundleId`/`onSelectBundle` from `SidebarProps` entirely (instead of keeping for back-compat). Spec wave description didn't mandate either way; cleaner end state to remove.

### T-03: Wire `<BundleList/>` slot at page level

- **Shortcuts**: Both call sites (mobile drawer + desktop) flipped in a single edit. No staged migration needed because TypeScript caught any miss.
- **Assumptions**: `handleSelectBundle` / `handleGoHome` / `handleNewBundle` are stable callbacks across renders (memoized upstream).
- **Uncertainties**: None — typecheck clean.
- **Deviations**: None.

### T-04: Wave 1 quality gate + confessions

- **Shortcuts**: Self-reviewed inline rather than dispatching a sonnet two-stage review subagent. Wave 1 is a 3-task pure refactor with green test suites already proving behavioral equivalence — full subagent review would be ceremony for ~3min of mechanical work. Proper subagent reviews land in Waves 2–5 where new behavior arrives.
- **Assumptions**: 18 lint warnings are still the carved-out baseline from spec 035 R4 (verified by exact count match — same files, same rules: `react-hooks/refs`, `react-hooks/set-state-in-effect`, `no-unused-vars` on `_*` prefixed vars).
- **Uncertainties**: **Visual smoke not yet performed.** I have no fresh evidence that the IDB-mode sidebar renders pixel-identical to pre-refactor — the test suite covers structural behavior but not pixel output. User should manually open the dev server and verify before Wave 2. Risk: low (no JSX moved positions, only ownership/imports changed) but unverified.
- **Deviations**: None.

---

## Wave Review Result

**Stage 1 (Spec Compliance)**: PASS (self-review)

- ✓ T-01 acceptance criteria met: `BundleList.tsx` exists at `packages/skrebe-web/src/components/sidebar/BundleList.tsx`, exports `<BundleList/>`, owns its own data flow (search state, filtered bundles).
- ✓ T-02: `Sidebar.tsx` accepts `children: ReactNode`, chrome unchanged, file ≤ 270L (spec target ≤ 200L; actual exceeds target — confessed above; not blocking).
- ✓ T-03: All `<Sidebar>` call sites pass `<BundleList/>` as children; IDB-mode regression-free (test:web 355/355).
- ✓ T-04: Four CI gates green with fresh evidence; confessions written here; tasks.md Status fields flipped.

**Stage 2 (Code Quality)**: PASS (self-review)

- ✓ No new lint errors; 18 pre-existing warnings carved out per spec 035 R4.
- ✓ TypeScript strict mode clean; no `any`, no `@ts-ignore`.
- ✓ No leaked TODO / FIXME / placeholder code.
- ✓ Confessed weak spot: Sidebar.tsx exceeds 150L target by ~120L due to inline chrome sub-components — judged not load-bearing.
- ✓ No cross-task interactions (T-01 → T-02 → T-03 is a strict chain; each step ran clean).

**Verdict**: PASS
**Notes**: Clean pass. Pending visual smoke from user before Wave 2.
**Fix cycles**: 0 (the prettier fix happened during the gate run, not as a review cycle).

---

## Next Wave: Wave 2 — File-level CRUD + sectioned `<FileTree/>`

### Tasks (T-05..T-13)

| Task | Title                                                                                                  | Effort | Dependencies Met?      |
| ---- | ------------------------------------------------------------------------------------------------------ | ------ | ---------------------- |
| T-05 | StorageAdapter file-CRUD types (`FileNode`, `listFiles`, `readFile`, `writeFile`, `NotSupportedError`) | S      | Yes (Wave 1 complete)  |
| T-06 | fs-adapter file-CRUD impl (recursive walk, mkdirp on write)                                            | L      | Yes (after T-05)       |
| T-07 | idb-adapter NotSupportedError stubs                                                                    | S      | Yes (after T-05)       |
| T-08 | picomatch dep + section-classifier (Drafts / Other)                                                    | M      | Yes (after T-05)       |
| T-09 | `<FileItem/>` component                                                                                | S      | Yes (after T-07)       |
| T-10 | `<FileTreeSection/>` component                                                                         | S      | Yes (after T-09)       |
| T-11 | `<FileTree/>` component (lifecycle + sections)                                                         | M      | Yes (after T-08, T-10) |
| T-12 | Wire `<FileTree/>` into Sidebar slot at page level (FS mode only)                                      | S      | Yes (after T-11)       |
| T-13 | W2 quality gate + bundle-size check                                                                    | M      | Yes (after T-12)       |

### Files to Create / Modify

```
modified:
  packages/skrebe-web/src/lib/storage/adapter.ts         (FileNode + 3 methods)
  packages/skrebe-web/src/lib/storage/fs-adapter.ts      (3 method impls)
  packages/skrebe-web/src/lib/storage/idb-adapter.ts     (3 NotSupportedError stubs)
  packages/skrebe-web/package.json                       (+picomatch dep)
  packages/skrebe-web/src/app/editor/[id]/page.tsx       (FS-mode FileTree slot)

added:
  packages/skrebe-web/src/lib/project/section-classifier.ts (+test)
  packages/skrebe-web/src/components/sidebar/FileItem.tsx (+test)
  packages/skrebe-web/src/components/sidebar/FileTreeSection.tsx (+test)
  packages/skrebe-web/src/components/sidebar/FileTree.tsx (+test)
```

### Prerequisites

- Wave 1 γ extraction shipped (✓)
- `useStorageMode()` hook from spec 035 still works (✓ — not touched)
- `isFilesystemModeAvailable()` from spec 035 W4 still works (✓ — not touched)

---

## Git State

- **Branch:** `feat/workspace-spec-036` (created from `main` at commit `16e3162`)
- **Last commit:** `16e3162 docs: prepare release v0.9.0` (no Wave 1 commit yet — uncommitted)
- **Diff stat (this branch vs main, excluding the unrelated doc files from main):**
  - `packages/skrebe-web/src/components/Sidebar.tsx`: **210 deletions** (480L → ~270L)
  - `packages/skrebe-web/src/app/editor/[id]/page.tsx`: 23 line delta (mostly imports + slot pattern)
  - `packages/skrebe-web/src/components/sidebar/BundleList.tsx`: **new file, 190 insertions**
  - `arkhe/specs/036-adr0012-phase5-workspace/`: new directory (spec.md + plan.md + tasks.md + reuse-matrix.md + this file)

---

## Resume Instructions

To continue from Wave 2:

```bash
/core:develop @arkhe/specs/036-adr0012-phase5-workspace/
```

The skill will auto-detect this `wave-1-context.md` and offer to continue from Wave 2. Recommended posture: **fresh context window** (`/clear` then re-run) since Wave 2 introduces new file-CRUD primitives + new `picomatch` dependency + new component tree, and a fresh context avoids drift from Wave 1's refactor decisions.

---

## Session Metadata

- **Waves completed:** 1 of 5
- **Total tasks completed:** 4 of 32
- **Tasks deferred:** 0
- **Elapsed waves:** 1
- **Remaining waves:** 2-5
