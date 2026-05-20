# Wave 5 Context — Glossary Marketplace

**Spec:** 043-glossary-marketplace
**Wave:** 5 of 6
**Generated:** 2026-05-19
**Session:** completed (executed as part of Round 2 parallel dispatch per [wave-4-context.md](./wave-4-context.md))

---

## Feature Summary

Wave 5 covers the **maintenance + first-impression** half of the
marketplace: keeping installed presets fresh and ushering a new user
into a catalog that actually fits their work.

- **T-19 — useAvailableUpdates + UpdateDialog:** cross-references
  installed presets against the live catalog, surfaces a per-preset
  diff (entries added / removed / preferred-target changed) BEFORE
  confirming an update, and reuses `installPreset()`'s validation
  pipeline so updates flow through the same typed-error funnel as
  fresh installs.
- **T-20 — First-run onboarding:** the first time a user lands on
  `/marketplace` with a viable catalog, redirects to a one-screen
  domain picker that installs the catalog-featured preset (if any)
  per selected domain and surfaces "X more <domain> preset(s)
  available" deep-links to filtered marketplace views. Skip and
  Continue both stamp `marketplaceOnboardedAt` so the gate fires
  exactly once per device.

Both tasks were implemented by **parallel subagents** dispatched from
the main session per the Round 2 plan described in
[wave-4-context.md](./wave-4-context.md#round-2--parallel-tasks-waves-5--6).
The agents reported back, the main session split their commits
per-task (using a temp-swap on the four files T-20 and T-21 both
modified additively), and the resulting branch is identical to what
sequential execution would have produced — just landed in roughly
half the wall-clock time.

---

## Architecture Overview

### T-19 — `useAvailableUpdates` + `UpdateDialog`

- **`hooks/useAvailableUpdates.ts`** — joins `useInstalledPresets()`
  and `useCatalog()` into a per-preset `{ installed, catalogEntry,
hasUpdate }` array. `hasUpdate` is `text-core`'s `hasUpdate(...)`
  semver check against `latestVersion`. Returns `{ updates, rows,
count, isLoading }`; `count` is the Sidebar/MobileTabBar badge
  source for T-21.
- **`components/Marketplace/UpdateDialog.tsx`** — renders the entry
  diff (added / removed / preferred-target-changed) in a full-height
  bottom sheet on mobile and a centered modal on desktop. Confirm
  runs through `installPreset()` (the same upsert path as a fresh
  install). Cancel and failure paths leave the existing install
  untouched.
- **`services/installFlow.ts`** — refactored to export
  `fetchAndValidatePreset()` and a `FetchedPresetPayload` type so the
  dialog and the installer share the validation pipeline. The
  preview path fetches once for the diff and `installPreset()`
  re-fetches on confirm — bounded by the existing per-file size caps,
  closes the preview-vs-confirm consistency window, and reuses every
  typed-error class. Note this is the only Wave-5 change that
  _modified_ a Wave-4 file; it is purely an additive export.

### T-20 — First-run onboarding

- **`app/(app)/marketplace/onboarding/page.tsx`** — standalone route
  rather than inline overlay. Reason: easier to deep-link from
  Settings' "Re-run onboarding" action and keeps `MarketplacePage`'s
  state machine focused on browsing. The page reads the live catalog
  via `useCatalog()`, multi-selects domains, and on Continue installs
  the catalog-featured preset (if any) for each selected domain,
  then shows a success screen with "X more <domain> preset(s)
  available" deep-links to `/marketplace?domain=<domain>`.
- **`hooks/useMarketplaceOnboarding.ts`** — `useLiveQuery` wrapper
  over `settingsService.getMarketplaceOnboardedAt()`. Returns
  `{ onboardedAt }` so the gate is reactive and "Re-run marketplace
  onboarding" propagates without a manual refresh.
- **`services/settingsService.ts`** — additive
  `getMarketplaceOnboardedAt(): Promise<number | null>` and
  `setMarketplaceOnboardedAt(at: number | null)`. The `null` setter
  variant deletes the underlying row so the gate re-fires on next
  visit (used by Settings → "Re-run marketplace onboarding"). Backed
  by Wave 4's Dexie `userPreferences` table; no new migration.
- **`components/Settings/MarketplaceSection.tsx`** — exposes the
  "Re-run marketplace onboarding" action.
- **`components/Marketplace/MarketplacePage.tsx`** — `useEffect` that
  watches `{ onboardedAt, catalog }` and `router.replace`s to
  `/marketplace/onboarding` when `onboardedAt === null` AND
  `catalog.presets.length > 0`. The dual condition prevents the
  redirect from triggering on an empty / cold-cache catalog.

---

## Completed Wave 5 Summary

### Tasks Completed

| Task | Title                                                    | Effort | Status    |
| ---- | -------------------------------------------------------- | ------ | --------- |
| T-19 | useAvailableUpdates + update flow                        | L      | COMPLETED |
| T-20 | First-run onboarding (featured + "more available" links) | M      | COMPLETED |

### Files Changed

```
packages/skrebe-web/src/
  hooks/
    useAvailableUpdates.ts                       (new)
    useAvailableUpdates.test.ts                  (new — 8 tests)
    useMarketplaceOnboarding.ts                  (new)
  services/
    installFlow.ts                               (modified — extracted fetchAndValidatePreset)
    settingsService.ts                           (modified — +marketplaceOnboardedAt)
    settingsService.test.ts                      (new — 8 tests, also covers T-21's catalogUrl)
  components/Marketplace/
    UpdateDialog.tsx                             (new)
    UpdateDialog.test.tsx                        (new — 16 tests)
    MarketplacePage.tsx                          (modified — onboarding redirect gate)
  components/Settings/
    MarketplaceSection.tsx                       (new)
    SettingsPage.tsx                             (modified — render MarketplaceSection)
  app/(app)/marketplace/onboarding/
    page.tsx                                     (new)
    page.test.tsx                                (new — 7 tests)
```

### Test Status

- **Tests added:** 39 (T-19: 24 across hook + dialog + diff helpers;
  T-20: 15 across onboarding page + settingsService + Marketplace
  redirect)
- **Tests passing:** **738/738** in `skrebe-web` (full suite after
  T-23 lands; the partial run after T-19+T-20 was 703/703). text-core
  unchanged at 814/814.
- **Fresh evidence:** `pnpm --filter @papia/skrebe-web exec vitest run`
  passed at 2026-05-19 16:26:51.

### Lint Status

0 errors, 0 warnings on every Wave 5 file. The subagents each auto-
fixed prettier drift before reporting back.

### Commits

```
ea65d05 feat(skrebe-web): first-run marketplace onboarding (spec-043 t-20)
8680c31 feat(skrebe-web): useavailableupdates + updatedialog (spec-043 t-19)
```

T-19 landed first (clean disjoint files); T-20 landed second after
the main session reverted T-21's portions of the four shared files
to construct a T-20-only intermediate state (see "Key Decisions"
below for the temp-swap mechanics).

### Key Decisions

- **`fetchAndValidatePreset()` is an exported persist-less helper,
  not a duplicate of `installPreset()`.** The diff preview needs the
  validated payload before confirming; reusing the existing
  validation pipeline keeps the typed-error surface coherent. Re-fetch
  on confirm trades one extra HTTP request (bounded by the existing
  size caps) for closing the preview-vs-confirm consistency window.
- **`hasUpdate` is the only cross-check.** No "newer-version-available"
  toast, no notification — surface the count via the Sidebar/Tab Bar
  badge (T-21) and let the user decide when to update. Quiet by
  default.
- **Onboarding lives at its own route**, not inline in
  `MarketplacePage`. Reasons: (a) "Re-run marketplace onboarding"
  needs a deep-link target, (b) keeps `MarketplacePage`'s state
  machine focused on browsing, (c) the redirect is a single
  `router.replace` call — cheaper than overlay state inside
  `MarketplacePage`.
- **Empty-selection Continue is treated as Skip.** AC didn't specify
  what should happen when the user hits Continue with nothing
  selected. Stamping the timestamp and redirecting back to
  `/marketplace` avoids dead-ending the flow.
- **Per-task commits via temp-swap on T-20/T-21 shared files.** T-20
  and T-21 ran in parallel and both edited `settingsService.ts`,
  `settingsService.test.ts`, `SettingsPage.tsx`, and
  `MarketplacePage.tsx` — additively, with no line collisions. To
  preserve per-task attribution, the main session: (1) snapshotted
  the final-state of each shared file to `/tmp/r2a-*`, (2) hand-
  reverted T-21's additions in each, (3) committed T-20 against the
  T-20-only state, (4) restored the snapshots, (5) committed T-21.
  Cost: ~5 minutes of careful editing. Benefit: a git log a reviewer
  can navigate one task at a time.

### Notes

- **No browser smoke test of either update or onboarding flow yet.**
  The dialog and page both have JSDOM unit coverage but neither was
  hit live in `pnpm dev:web`. Recommended next-session action.
- **`useAvailableUpdates` exposes `count`, `updates`, and `rows` so
  T-21 has options.** T-21 consumes `count` for the nav badge; the
  per-row payload is available if a future Update center page wants
  it.
- **The diff helper (`computeDiff`) lives inside `UpdateDialog.tsx`,
  not a shared lib.** It is 30 lines of obvious set-arithmetic; the
  test file covers all five cases (added / removed / preferred-target
  changed, plus case-insensitive source dedup). Promote to
  `lib/marketplace/diff.ts` only if a second caller appears.
- **`MarketplacePage.tsx`'s redirect uses `router.replace`, not
  `router.push`.** Replace avoids a "back" landing the user back on
  the gate. The check waits for both `onboardedAt === null` AND a
  populated catalog so the redirect doesn't fire on first-paint
  before the live query resolves.

---

## Confessions — Wave 5

### T-19: useAvailableUpdates + UpdateDialog

- **Shortcuts**: Re-fetch on confirm instead of stashing the
  pre-fetched payload. Bounded by existing size caps; documented in
  the file header. Acceptable today; revisit if profiling shows
  hotspot.
- **Assumptions**: "Preferred target changed" = `targets[0]`
  differs. Matches `adoptPresetEntry()`'s preferred-first ordering.
  User's per-bundle entries preserved across update is verified by
  construction (bundle glossary lives in a separate Dexie table —
  the upsert into `installedPresets` can't touch it). No
  cross-table integration test; `useEffectiveGlossary.test.ts` covers
  the merge contract.
- **Uncertainties**: T-21's nav badge consumer was unwritten at T-19
  dispatch time. Hook exposes `count`/`updates`/`rows` so the
  consumer can pick.
- **Deviations**: Chose the "diff before confirm" path (option (b)
  from the dispatch prompt). Added `fetchAndValidatePreset()` to
  `installFlow.ts` accordingly. Modifies a Wave 4 file but as a pure
  additive export.

### T-20: First-run marketplace onboarding

- **Shortcuts**: Tests mock `@/components/AppHeader` to avoid
  pulling Clerk's `useUser` into the test rig. The codebase has no
  shared test provider that wraps `<ClerkProvider>` today; stubbing
  was cheaper than building one.
- **Assumptions**: "Renders after sign-in" interpreted as "renders
  on first marketplace visit" since Papia Studio is local-first per
  CLAUDE.md. "Equally weighted Skip and Continue" interpreted as
  same `flex-1` width — Continue stays primary because it is the
  affirmative action. Empty-selection Continue is treated as Skip
  (no installs, stamps timestamp).
- **Uncertainties**: `useMarketplaceOnboarding` returns the
  timestamp but no consumer outside the redirect gate consumes the
  full shape today. Kept as a hook (not a one-off `useLiveQuery`
  inside `MarketplacePage`) so the surface is reusable.
- **Deviations**: None from AC. All nine AC bullets covered.

---

## Wave Review Result

**Stage 1 (Spec Compliance):** PASS (parallel-subagent reports were
self-attested against each task's AC; main session verified file
scopes and re-ran the full test suite). An independent two-stage
agent review was NOT launched per `--phase=4` mode defaults.
**Stage 2 (Code Quality):** PASS (lint clean on every Wave 5 file;
39 new tests green; the `installFlow.ts` refactor preserved all 14
prior tests).
**Verdict:** APPROVED WITH NOTES (browser smoke test of update flow
and onboarding flow still outstanding).
**Fix cycles:** 0

---

## Git State

- **Branch:** `feat/043-glossary-marketplace`
- **Wave 5 commits:**
  - `ea65d05 feat(skrebe-web): first-run marketplace onboarding (spec-043 t-20)`
  - `8680c31 feat(skrebe-web): useavailableupdates + updatedialog (spec-043 t-19)`
- Working tree clean save for [wave-5-context.md](./wave-5-context.md) +
  [wave-6-context.md](./wave-6-context.md) + tasks.md status sync (in
  the close-out commit).

---

## Next: Wave 6

See [wave-6-context.md](./wave-6-context.md). T-21 / T-22 ran in
parallel with Wave 5; T-23 ran sequentially afterward because it
shares `settingsService.ts` and `SettingsPage.tsx` with both T-20 and
T-21.

---

## Session Metadata

- **Waves completed in this round:** 5 (Waves 5 and 6 together —
  see Round 2 dispatch plan in wave-4-context.md)
- **Total tasks completed:** 25 of 25 (all of T-01..T-23, including
  T-02b, T-02c)
- **Tasks remaining:** none
