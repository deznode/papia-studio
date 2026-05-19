# Wave 6 Context — Glossary Marketplace

**Spec:** 043-glossary-marketplace
**Wave:** 6 of 6 — **FINAL**
**Generated:** 2026-05-19
**Session:** completed (executed as part of Round 2 parallel dispatch — see [wave-4-context.md](./wave-4-context.md) and [wave-5-context.md](./wave-5-context.md))

---

## Feature Summary

Wave 6 closes out the spec with the polish surface and the explicit
escape hatches from FR-001 and FR-008b.

- **T-21 — Custom catalog URL + Marketplace navigation:** advanced
  users can point Skrebe at a forked catalog from Settings; Save
  validates the URL by hitting `fetchIndex` and surfaces typed-error
  copy on schema-version / fetch failures. Sidebar gains a
  "Marketplace" link with an update-count badge driven by T-19's
  `useAvailableUpdates`. The editor's MobileTabBar exposes
  Marketplace under its "More" affordance. The marketplace header
  shows a "Custom catalog" pill when the user is not on
  `DEFAULT_CATALOG_URL`.
- **T-22 — Schema drift CI:** a nightly GitHub Actions workflow
  fetches the two canonical schemas from `deznode/papia-presets`,
  diffs them against the local mirrors in `packages/text-core/schemas/`,
  and opens / updates / closes a `schema-drift`-labelled GitHub
  issue based on the diff result. `catalog-index.schema.json` is
  excluded — text-core is the canonical source for that schema.
- **T-23 — Preset priority list (FR-008b):** the explicit override
  UI for users whose conflict-precedence between installed presets
  needs to be deterministic. Drag-and-drop on desktop, up/down
  arrows on mobile. `InstalledPresetService.install` and `uninstall`
  keep `presetPriorityOrder` in lockstep with the
  `installedPresets` table — new installs append (only when the
  order is non-empty), uninstalls strip the id.

T-21 and T-22 were implemented in parallel with Wave 5's T-19 / T-20
(see [wave-5-context.md](./wave-5-context.md) for the Round 2
dispatch mechanics). **T-23 was implemented sequentially** after
Round 2a landed because it shares
`services/settingsService.ts` with T-20+T-21 and
`components/Settings/SettingsPage.tsx` with T-21 — running it in
parallel would have required a four-way temp-swap dance that wasn't
worth the time.

---

## Architecture Overview

### T-21 — Custom catalog URL + Marketplace navigation

- **`services/settingsService.ts`** — additive `getCatalogUrl():
Promise<string>` (returns the stored URL or `DEFAULT_CATALOG_URL`,
  defensive against non-string / empty stored values) and
  `setCatalogUrl(url: string)`. The "Reset to default" path persists
  `DEFAULT_CATALOG_URL` _explicitly_ rather than deleting the row
  so the value always round-trips cleanly.
- **`components/Settings/AdvancedSection.tsx`** — Catalog URL field
  with inline validation. Save invokes `fetchIndex(url)` and catches
  the typed-error family
  (`CatalogUnavailableError`, `CatalogSchemaVersionError`, etc.) to
  render specific copy. "Reset to default" calls
  `setCatalogUrl(DEFAULT_CATALOG_URL)`.
- **`components/Sidebar.tsx`** — adds "Marketplace" between Papia
  ASR and Dictionary, with an `ExpandedNav` strip so the badge is
  visible whether the sidebar is collapsed (icon + badge) or
  expanded (label + badge). Update count comes from
  `useAvailableUpdates().count` (T-19).
- **`components/MobileTabBar.tsx`** — extends the editor's panel
  switcher with a Marketplace link under the existing "More"
  affordance. The tab bar is the editor's per-document panel
  switcher rather than an app-wide nav, so a top-level slot would
  require a larger redesign — flagged as a deviation/assumption.
- **`components/Marketplace/MarketplacePage.tsx`** — hydrates the
  catalog URL from `settingsService.getCatalogUrl()` before kicking
  off `useCatalog()`, and renders a status pill in the header
  ("Custom catalog") when the URL differs from `DEFAULT_CATALOG_URL`.

### T-22 — Schema drift CI

- **`.github/workflows/schema-drift.yml`** — `cron: '0 7 * * *'` UTC
  - `workflow_dispatch`. Uses `curl` to fetch each canonical schema
    from `https://raw.githubusercontent.com/deznode/papia-presets/main/schema/`,
    `diff -u` against the local mirror, and `gh` CLI (which is
    pre-installed on `ubuntu-latest`) to open / update / close
    `schema-drift`-labelled issues. Runtime errors turn the run red;
    drift detection itself is a green run that surfaces via an issue —
    matches the AC's "drift = ✅ + issue, error = ❌" model.
    `peter-evans/*` actions were considered and rejected in favour of
    `gh` CLI for fewer moving parts.

### T-23 — Preset priority list

- **`components/Marketplace/PresetPriorityList.tsx`** — reorderable
  list of installed presets (top = highest priority). Hidden until
  `installed.length >= 2`. Desktop uses HTML5 native drag-and-drop
  on a grip handle; mobile uses up/down arrow buttons with
  `aria-label` for AT. "Reset to install order" sets the priority
  array to `[]`, which returns the merge to last-installed-wins.
- **`lib/storage/installed-presets.ts`** — `install()` appends a
  _new_ preset's id to the bottom of `presetPriorityOrder` ONLY when
  the order is non-empty (i.e. the user has set an explicit
  preference); otherwise nothing is seeded and the merge falls back
  to last-installed-wins. Re-installing (T-19 update path) is a
  no-op for the priority array. `uninstall()` strips the id from
  the priority array so it does not leave a dangling reference.
- **`components/Settings/SettingsPage.tsx`** — renders
  `<PresetPriorityList />` between `MarketplaceSection` and
  `AdvancedSection`. The component renders `null` when fewer than
  two presets are installed, so the section silently disappears
  rather than showing an empty stub.
- **Reactive plumbing** is already in place from Wave 4 T-16: the
  `usePresetPriorityOrder` hook reads via `useLiveQuery` over the
  Dexie `userPreferences` table, so any write — UI reorder,
  install-driven append, uninstall-driven strip — triggers
  `useEffectiveGlossary` to re-run its merge without any manual
  refresh.

---

## Completed Wave 6 Summary

### Tasks Completed

| Task | Title                                      | Effort | Status    |
| ---- | ------------------------------------------ | ------ | --------- |
| T-21 | Custom catalog URL setting + navigation    | M      | COMPLETED |
| T-22 | Schema drift CI                            | S      | COMPLETED |
| T-23 | Preset priority list (Settings → Advanced) | M      | COMPLETED |

### Files Changed

```
.github/workflows/
  schema-drift.yml                             (new — T-22)

packages/skrebe-web/src/
  services/
    settingsService.ts                         (modified — +catalogUrl, T-21)
    settingsService.test.ts                    (modified — +catalogUrl tests, T-21)
  components/Settings/
    AdvancedSection.tsx                        (new — T-21)
    AdvancedSection.test.tsx                   (new — T-21)
    SettingsPage.tsx                           (modified — render AdvancedSection + PresetPriorityList)
  components/Marketplace/
    MarketplacePage.tsx                        (modified — URL hydration + Custom catalog pill, T-21)
    MarketplacePage.test.tsx                   (new — T-21)
    PresetPriorityList.tsx                     (new — T-23)
    PresetPriorityList.test.tsx                (new — T-23, 9 tests)
  components/
    Sidebar.tsx                                (modified — Marketplace nav + badge, T-21)
    __tests__/Sidebar.test.tsx                 (new — T-21)
    MobileTabBar.tsx                           (modified — Marketplace under More, T-21)
    __tests__/MobileTabBar.test.tsx            (modified — +Marketplace tests, T-21)
  lib/
    sidebar-nav-items.tsx                      (modified — +Marketplace + Dictionary items, T-21)
    storage/installed-presets.ts               (modified — install/uninstall update priority array, T-23)
```

### Test Status

- **Tests added:** 9 (T-23) + ~16 across T-21's new tests (mixed
  AdvancedSection, Sidebar, MarketplacePage, MobileTabBar additions).
  T-22 is a CI workflow — no in-tree unit tests, validated via
  `python3 -c 'import yaml; yaml.safe_load(...)'` per the AC.
- **Tests passing:** **738/738** in `skrebe-web` (full suite).
  `text-core` unchanged at 814/814.
- **Fresh evidence:** `pnpm --filter @papia/skrebe-web exec vitest run`
  passed at 2026-05-19 16:26:51.

### Lint Status

0 errors, 0 warnings on every Wave 6 file (T-23 had two prettier
drifts auto-fixed before committing).

### Commits

```
e464167 feat(skrebe-web): preset priority list (spec-043 t-23)
89a9616 feat(skrebe-web): catalog url setting + marketplace nav (spec-043 t-21)
489348f ci:        nightly schema drift check vs papia-presets (spec-043 t-22)
```

### Key Decisions

- **T-22 uses `gh` CLI directly, not third-party actions.** Fewer
  moving parts, `gh` is pre-installed on `ubuntu-latest`,
  authenticates via `secrets.GITHUB_TOKEN` (already-granted with
  `permissions: { contents: read, issues: write }`).
- **`peter-evans/create-or-update-issue` was considered and
  declined.** Same outcome, more action-pinning + dependabot
  surface area. Direct `gh issue create/edit/close` with `--body-file`
  for multi-line bodies is straightforward and avoids extra
  registry surface.
- **"Reset to install order" persists `[]` rather than deleting the
  row.** `getCatalogUrl()` / `getPresetPriorityOrder()` both
  short-circuit empty/non-array stored values to their fallbacks
  anyway — explicit-write keeps the surface unsurprising in case a
  future migration needs to inspect "was this ever set?".
- **`PresetPriorityList` is hidden when < 2 presets are installed.**
  No priority to express with one. The component renders `null`
  rather than a "no presets to prioritize" stub.
- **`InstalledPresetService` wires the priority array** (rather than
  a Dexie hook). The service is the single chokepoint for install /
  uninstall today; a Dexie hook would race with the upsert and need
  its own transaction. Direct sequential calls inside the service's
  `try` block are simpler and the failure mode is "throw out of the
  service, nothing happened" — exactly what the typed-error funnel
  expects.
- **Sidebar's `ExpandedNav` strip is new.** The previous Sidebar
  rendered nav items only in collapsed mode; expanded mode showed
  the BundleList. Adding `ExpandedNav` makes the Marketplace update
  badge visible whether the sidebar is collapsed or expanded.
  Flagged as a deviation in case the design owner prefers
  collapsed-only.

### Notes

- **No browser smoke test of any Wave 6 surface.** Catalog URL
  validation flow, schema-drift workflow itself (can't be invoked
  locally), priority drag-and-drop, mobile arrow buttons — all
  unit-tested but unexercised live. Recommended first action in
  whichever session ships next.
- **Schema-drift workflow has never run on GitHub.** Its first run
  will be the next 07:00 UTC after merge (or whenever a maintainer
  triggers it via `workflow_dispatch`). Plan to check the run
  output the first time around — `gh` CLI auth, label creation
  (`gh label list/create`) — and confirm there are no opened issues
  to clean up. If the canonical schemas have drifted since T-02's
  copy, expect the first run to open the very first
  `schema-drift` issue.
- **T-23's `displayOrder` helper is the UI-facing inverse of
  Wave 4 T-16's `orderPresets`.** `orderPresets` returns lowest-
  priority-first (for `Map.set`-driven merge); `displayOrder`
  returns highest-priority-first (top of the UI list). Both share
  the same partition (listed → unlisted) + tiebreak rules — they
  just iterate in opposite directions.
- **The "Marketplace" nav item was added to BOTH Sidebar and
  MobileTabBar's More popover.** The desktop sidebar shows the
  update-count badge; mobile shows a count-less link inside More.
  Surfacing the badge on mobile would need a sticky header slot
  outside the MobileTabBar (which is per-document); flagged as a
  deferred polish item.

---

## Confessions — Wave 6

### T-21: Custom catalog URL + Marketplace nav

- **Shortcuts**: `useCatalog` is unchanged; URL plumbed from
  `MarketplacePage` rather than read from settings inside the hook.
  Cleaner seam; `useCatalog` stays generic.
- **Assumptions**: The Sidebar previously had no "My drafts" or
  "Dictionary" nav items — only New Document / Dashboard / Papia
  ASR. The AC referenced placement "between My drafts and
  Dictionary"; T-21 interpreted that as "Sidebar should _gain_
  Dictionary (added) and Marketplace (added between Papia ASR and
  Dictionary)". My drafts remains absent (no `/drafts` route exists).
- **Uncertainties**: The exact MobileTabBar slot. The tab bar is
  the editor's panel switcher (issues / glossary / dictionary /
  history) rather than an app-wide nav. Marketplace went under
  "More" inside the editor's mobile UI; it is only reachable while
  editing a document. App-wide mobile nav surfacing would be a
  larger redesign.
- **Deviations**: Sidebar test asserts Marketplace appears after
  Papia ASR rather than between "My drafts" and "Dictionary"
  (because "My drafts" does not exist as a nav item).

### T-22: Schema drift CI

- **Shortcuts**: None significant. `diff -u`'s tri-valued exit code
  is handled explicitly (0=match → close issue, 1=diff → open/update
  issue, >1=error → turn run red).
- **Assumptions**: (a) `ubuntu-latest` runners ship with `gh` and
  `curl` (standard since 2021); (b) `secrets.GITHUB_TOKEN` is
  granted with `permissions.issues: write` (set at job level);
  (c) only one `schema-drift` issue should be open at a time —
  multi-open is handled defensively (edit first, leave others alone;
  close-on-resolve closes all).
- **Uncertainties**: Workflow never run on GitHub (can't be locally
  invoked).
- **Deviations**: None from AC.

### T-23: Preset priority list

- **Shortcuts**: HTML5 native drag-and-drop rather than a library
  (`@dnd-kit`, `react-beautiful-dnd`). For a short static list,
  native is fine and avoids a new dependency. Drop indicator is
  minimal (opacity dim on the dragged row) — a sleeker insertion-bar
  could be added later.
- **Assumptions**: Mobile users prefer up/down arrows over
  drag-and-drop on touch (per spec). The arrow buttons are
  disabled at edges (idx=0 → up disabled; idx=last → down disabled)
  with `disabled:opacity-30` so they are visibly inactive.
- **Uncertainties**: Whether the Settings section should be hidden
  entirely when < 2 presets installed, or shown with an explanatory
  message. AC said hidden; took the AC literally. If the design owner
  prefers visible-with-empty-state, swap the early `return null`
  for a stub.
- **Deviations**: `InstalledPresetService.install`'s new-install
  side effect only fires when `priorityOrder` is non-empty. The AC
  says "Installing a new preset appends its ID to the bottom of
  `presetPriorityOrder` if the array is non-empty (preserves user
  intent)" — implemented to-the-letter. Two implications: (a)
  fresh-install users with no explicit priority see no priority
  list (it is hidden until 2+ installs anyway), (b) first explicit-
  ordering session seeds the array via the `PresetPriorityList`
  UI's first reorder, not via the install flow.

---

## Wave Review Result

**Stage 1 (Spec Compliance):** PASS (T-21/T-22 self-attested by
their subagents and verified by the main session against the AC;
T-23 implemented in-session against the AC line by line).
**Stage 2 (Code Quality):** PASS (lint clean on every Wave 6 file;
738/738 tests; the `InstalledPresetService` modification preserved
all six existing service tests; T-23's 9 new tests cover the AC's
named-test cases).
**Verdict:** APPROVED WITH NOTES (browser smoke tests outstanding
across Waves 4/5/6; the schema-drift workflow's first GitHub run
is the only way to validate T-22 end-to-end).
**Fix cycles:** 0

---

## Git State

- **Branch:** `feat/043-glossary-marketplace`
- **All 25 spec tasks committed** in per-task commits matching the
  established `<type>(<scope>): <subject> (spec-043 t-NN)` pattern.
- Working tree clean save for tasks.md status sync + this file +
  wave-5-context.md (rolled into the close-out commit).
- **Suggested next steps before merging to `main`:**
  1. `pnpm dev:web` browser walkthrough — install / update / uninstall
     a preset, run onboarding, set a custom catalog URL, reorder the
     priority list.
  2. Wait for the first `schema-drift.yml` nightly run (or trigger
     via `workflow_dispatch`) to validate the workflow end-to-end.
  3. Ship.

---

## Session Metadata

- **Total tasks completed:** 25 of 25 (all of T-01..T-23, including
  T-02b, T-02c)
- **Total commits this branch:** Waves 1–6 net to roughly 20
  per-task commits + 4 context docs + 1 spec-status sync.
- **Tasks remaining:** none.
- **Spec 043 status:** **READY FOR REVIEW + MERGE.**
