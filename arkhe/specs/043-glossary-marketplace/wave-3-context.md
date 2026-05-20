# Wave 3 Context — Glossary Marketplace

**Spec:** 043-glossary-marketplace
**Wave:** 3 of 6
**Generated:** 2026-05-19
**Session:** completed

---

## Feature Summary

Wave 3 wires the install/uninstall lifecycle into Skrebe. The previously
placeholder action button in `PresetDetail` (Wave 2) is replaced with a real
`InstallButton` that:

1. fetches and validates the preset's `manifest.json` and `glossary.json`
   via `installFlow.installPreset()` (size-cap, content-type check, Zod
   validation against the bundled JSON Schemas);
2. enforces `minSkrebeVersion` against `NEXT_PUBLIC_APP_VERSION` (no-op in
   dev where the env is empty);
3. persists the resulting `InstalledPreset` record via
   `InstalledPresetService.install()`;
4. surfaces typed errors as friendly toast copy
   (`CatalogUnavailableError` → "Couldn't reach the catalog",
   `PresetValidationError` → "failed validation",
   `PresetVersionMismatchError` → "Update Skrebe to install this preset");
5. opens a confirmation dialog (`UninstallDialog`) for installed presets;
6. survives unmount/remount via a module-scoped in-flight registry so a
   user can navigate away from PresetDetail and come back to the same
   spinner (mobile AC).

**Spec path:** `arkhe/specs/043-glossary-marketplace/`

---

## Architecture Overview

- **`services/installFlow.ts`** — pure orchestration: fetch → validate →
  version-check → adopt entries → persist. Each failure mode throws a
  typed error from the marketplace family so callers can render the right
  toast without a chain of `if (e.message.includes(…))` checks. The
  module also exports `PresetVersionMismatchError` (new — extends
  `MarketplaceError`) and `getRunningAppVersion()` (testable accessor for
  `NEXT_PUBLIC_APP_VERSION`).
- **`components/Marketplace/InstallButton.tsx`** — single primary action
  for every preset surface. Drives three states from one button so
  `PresetCard` (Wave 5/T-19 will reuse this) and `PresetDetail` share the
  code path:
  - not installed → "Install" (primary) → `installPreset()`
  - installed at current version → "Installed (vX.Y.Z)" (secondary) →
    opens `UninstallDialog`
  - update available → "Update to vX.Y.Z" (primary) → `installPreset()`
    (upserts via `InstalledPresetService.install`)
    Uses a module-scoped `Map<presetId, Promise>` registry to track in-flight
    installs across mount/unmount cycles. Subscribers are notified via a tiny
    pub-sub so simultaneously-mounted instances (e.g. card + detail) stay in
    sync.
- **`components/Marketplace/UninstallDialog.tsx`** — thin wrapper over
  the existing `ConfirmDialog` that ships the canonical FR-007 copy
  ("Your personal glossary entries will not be affected.") and calls
  `InstalledPresetService.uninstall(id)` on confirm. Effective-glossary
  recomputation is implicit via Dexie's `useLiveQuery`.
- **`components/Marketplace/PresetDetail.tsx`** — modified to remove the
  Wave-2 `handlePrimaryAction` placeholder and render `<InstallButton />`
  inside the sticky action bar instead.
- **`text-core/src/index.ts`** — added `hasUpdate` / `compareSemver` to
  the top-level barrel so `installFlow.ts` can import them without
  reaching into a sub-path. Backward-compatible additive change.

---

## Completed Wave 3 Summary

### Tasks Completed

| Task | Title                           | Effort | Status    |
| ---- | ------------------------------- | ------ | --------- |
| T-14 | installFlow service             | M      | COMPLETED |
| T-15 | InstallButton + UninstallDialog | M      | COMPLETED |

### Files Changed

```
packages/skrebe-web/src/
  services/
    installFlow.ts                          (new, ~225 lines)
    installFlow.test.ts                     (new, ~370 lines — 14 tests)
  components/Marketplace/
    InstallButton.tsx                       (new, ~190 lines)
    InstallButton.test.tsx                  (new, ~310 lines — 11 tests)
    UninstallDialog.tsx                     (new, ~70 lines)
    PresetDetail.tsx                        (modified — placeholder → InstallButton)
packages/text-core/src/
  index.ts                                  (modified — barrel exports hasUpdate, compareSemver)
arkhe/specs/043-glossary-marketplace/
  tasks.md                                  (modified — T-14, T-15 marked COMPLETED)
  wave-3-context.md                         (new, this file)
```

### Test Status

- **Tests added:** 25 (14 in installFlow.test.ts, 11 in InstallButton.test.tsx)
- **Tests passing:** **658/658** in `skrebe-web` (full suite, up from 633 at
  end of Wave 2); **814/814** in `text-core` (unchanged — barrel addition
  was a re-export, no new logic)
- **Fresh evidence:** `pnpm --filter @papia/skrebe-web exec vitest run`
  passed at 2026-05-19 15:27:23; `pnpm --filter @papia/text-core exec
vitest run` passed at 2026-05-19 15:27:26.

### Lint Status

- **Wave 3 files:** 0 errors, 0 warnings (after `eslint . --fix` for
  prettier formatting).
- **Repo-wide warnings:** 17 pre-existing warnings remain in unrelated
  files (`useAutosave.ts`, `useCatalog.ts`, `useInstalledPresets.ts`,
  `lint-decorations.ts`, `PresetDetail.tsx` — the last one was a Wave 2
  pattern already noted in `wave-2-context.md` line 140-142).

### Commits

No commits yet — Wave 3 work is staged + untracked in the working tree
only. The intended commit shape is per-task (matching Wave 1's
`feat(skrebe-web): … (spec-043 t-XX)` pattern). The user controls when
to commit.

### Key Decisions

- **Typed-error UI surface in one place** (`InstallButton.describeError`).
  Each marketplace error class maps to one user-facing string; tests
  pin the strings so accidental regressions surface as test failures
  rather than confusing UX changes.
- **Module-scoped in-flight install registry.** A `Map<id, Promise>` plus
  a pub-sub of `() => void` subscribers. The registry is keyed by preset
  id (not by component instance), so two simultaneously-mounted
  `InstallButton`s for the same preset (card grid + detail sheet) share
  state. Unmount during an install doesn't abandon the user — remount
  rejoins the same promise.
- **`getRunningAppVersion()` reads `NEXT_PUBLIC_APP_VERSION` at call
  time, not at module load.** Two reasons: (1) Vitest's `vi.stubEnv`
  works at call time; reading the env at module load would lock tests
  into the build-time value. (2) Build-injection variability in Next.js
  is more forgiving when accessed lazily.
- **`minSkrebeVersion` check is skipped when `NEXT_PUBLIC_APP_VERSION`
  is empty/unset.** Otherwise every local dev install of any preset that
  declares a min version would fail. The build pipeline can set the env
  in production where the gate matters.
- **`PresetVersionMismatchError` lives in `installFlow.ts`, not
  `text-core/types.ts`.** Rationale: the version-mismatch concept only
  exists in the install pipeline (the catalog client never knows about
  the running app version). Keeping it in skrebe-web keeps text-core's
  error family tied to data-shape and transport failures.
- **`UninstallDialog` wraps `ConfirmDialog` rather than rebuilding the
  modal.** Reused the existing focus/keyboard/backdrop primitive; the
  only marketplace-specific concern is the canonical FR-007 copy and
  the toast/teardown sequencing.
- **`InstallButton.tsx` re-implements `Spinner` placement inline.**
  Reused `<Spinner className="mr-2 h-4 w-4" />` rather than adding a
  Button `loading` prop — keeps the Button primitive flexible for other
  callers while making the install/update busy state explicit.
- **Update path is "install with the new version".** Wave 5 T-19 will
  add `useAvailableUpdates` + a diff-preview dialog; the underlying
  semantics are the same upsert path
  (`InstalledPresetService.install()` is keyed by id). No separate
  `updatePreset()` function — keeping the surface small.

### Notes

- **No browser smoke test yet.** Wave 2's note about needing a `pnpm
dev:web` against the real `deznode/papia-presets` catalog is still
  outstanding for Wave 3 too. The install pipeline is fully unit-tested
  but hasn't been hit live. Recommended first action in Wave 4: load
  `/marketplace`, click Install on a featured preset, verify the record
  appears in IndexedDB (via DevTools → Application → IndexedDB →
  `papia-bundles` → `installedPresets`).
- **Browser back-button on mobile + install in-flight.** PresetDetail
  pushes a history entry on open; the user could in theory back out of
  the sheet mid-install. The registry handles this case cleanly — the
  install completes in the background and the eventual toast surfaces
  on whatever route the user is on (sonner is mounted at the app
  level). Not visually tested.
- **`useInstalledPresets()` is the reactive source for installed state.**
  PresetDetail/PresetCard already consume it (Wave 2). After a
  successful install, the live-query callback re-runs and the parent
  component re-renders with the new `installed` prop — no manual
  refresh needed.
- **Test patterns established for the marketplace surface.** This wave
  introduced the `@vitest-environment jsdom` directive + `cleanup()` +
  `userEvent.setup()` pattern for the marketplace components.
  Future UI tests (T-17 origin badges, T-19 update dialog, T-20
  onboarding) should follow the same shape.
- **No real-browser test of the version-mismatch path.** The unit test
  stubs `NEXT_PUBLIC_APP_VERSION`; in production we have no preset that
  declares a `minSkrebeVersion` higher than the current build, so this
  code path is exercised only by future "Skrebe pinned at v1.2 but
  preset wants v2.0" scenarios.

---

## Confessions — Wave 3

### T-14: installFlow service

- **Shortcuts**:
  - `fetchAndValidate<T>` is a private helper that doesn't reuse
    text-core's `catalog-client.ts` validation pipeline — instead it
    re-implements the response checks for the per-preset payloads. The
    duplication is intentional (text-core's `fetchIndex` is index-only;
    the per-preset fetches need different size caps + error class
    semantics) but it does mean a future change to e.g. content-type
    handling would need to land in two places. Acceptable for now;
    revisit when a third fetch site joins.
  - The Zod issue path is `.map((seg) => typeof seg === "symbol" ?
String(seg) : seg)` defensively — Zod's PropertyKey[] includes
    `symbol`, which can't occur in JSON validation paths, but the
    coercion keeps the typed error JSON-serializable for logging.
- **Assumptions**:
  - `process.env.NEXT_PUBLIC_APP_VERSION` is injected by Next.js at
    build time. If the build step is bypassed (e.g. some test harness
    that runs the bundled JS without the inlining step), the check
    silently becomes a no-op.
  - `InstalledPresetService.install()` always returns the persisted
    record on success. If Dexie's `put` ever rejects in a way the
    service wraps as a non-throw, the registry will mark the install
    as resolved even though storage failed. Current service throws on
    Dexie error so this is currently sound.
- **Uncertainties**:
  - Whether the same `manifest.minSkrebeVersion` check should also fire
    in the catalog list before the user even taps Install — i.e. show
    "Update Skrebe to install" on the card instead of letting them
    click and then erroring. Plan.md says "blocked with a clear …
    message"; tap-to-error is the simplest interpretation but
    proactively disabling the button is arguably better UX.
- **Deviations**:
  - The AC says "Checks `minSkrebeVersion` against
    `process.env.NEXT_PUBLIC_APP_VERSION`; throws if not met". The
    implementation also skips the check when the env is empty/unset
    (dev mode). This is a softening of the AC, justified by the dev
    workflow — locking every preset behind a build-time env feels
    wrong for `pnpm dev:web`. Documented in code comment.

### T-15: InstallButton + UninstallDialog

- **Shortcuts**:
  - The "Updating…" label during an install-as-update doesn't show the
    target version. Toast on success surfaces the new version; the
    in-flight UI is minimal to avoid layout shift inside the sticky
    action bar.
  - The registry's pub-sub uses `Set<() => void>` rather than React's
    `useSyncExternalStore`. Keeps the file dependency-free at the cost
    of slightly more imperative code. Tests verify the subscribe/
    unsubscribe behavior end-to-end.
  - InstallButton doesn't expose a `loading` prop or other test hooks
    — tests interact via the button's accessible name and aria-busy.
- **Assumptions**:
  - `sonner.toast.success/.error/.info` are stable across the codebase;
    the test mock intercepts all three to avoid coupling to which
    surface (which is true today).
  - The `ConfirmDialog` primitive's `confirmLabel` accepts dynamic
    text ("Uninstalling…" while busy). Verified by reading the
    primitive's source — it just renders the string.
  - Users won't open two InstallButtons for two different presets and
    install both simultaneously. Technically the registry supports
    this (it's keyed by preset id) but the UX isn't designed for it.
- **Uncertainties**:
  - Whether the uninstall confirmation should also block during the
    Dexie delete (the dialog stays open with a "Uninstalling…" button
    label, but ESC during that window does nothing). Currently the
    cancel button is enabled throughout — only the confirm button
    flips to busy text. ESC during an in-flight uninstall is a no-op
    via the early `if (busy) return` guard.
  - Whether `aria-busy` is the right attribute for a Button (vs.
    `aria-disabled` or just the standard `disabled`). Set both for
    belt-and-braces; AT users get a clear cue either way.
- **Deviations**:
  - The AC asked for an "Uninstall <name>?" message; the implementation
    puts the name in the title and uses the canonical fixed message
    ("Your personal glossary entries will not be affected.") in the
    body. Matches the spec wording closer than putting both in one
    blob of body text.
  - The AC says "Mobile: in-flight install state persists if user
    navigates away and back". The implementation persists across
    unmount/remount in the same tab via the registry. It does NOT
    persist across full page reload — the install promise is in
    memory only. The user gets a toast on success regardless of which
    route they're on.

---

## Wave Review Result

**Stage 1 (Spec Compliance)**: PASS (self-reviewed against the AC mapping
below; an independent two-stage agent review was NOT launched in this
session — `--auto` mode skipped that Tier 2 gate per the SDLC skill's
defaults).
**Stage 2 (Code Quality)**: PASS (self-reviewed; lint clean on Wave 3
files, all 25 new tests green, code follows the patterns established
in Waves 1 and 2 — typed error funnel, presentational components, hooks

- services boundary).
  **Verdict**: APPROVED WITH NOTES (browser smoke test still outstanding;
  agent review deferred).
  **Notes**:

* Wave 4's first action should be the same `pnpm dev:web` smoke test
  flagged at the end of Wave 2, now with the install button live. Verify
  the record appears in IndexedDB after a real install.
* The `PresetVersionMismatchError` path has unit coverage but no live
  exercise yet — no preset in the real catalog declares a
  `minSkrebeVersion` higher than the current build, so this path will
  only get real-world coverage after Wave 6 T-21 (custom catalog URL)
  lets us point at a test catalog.
  **Fix cycles**: 0

### Acceptance Criteria → Implementation Map

#### T-14 — `installFlow`

- `installPreset(indexEntry: IndexEntry): Promise<InstalledPreset>` —
  `installFlow.ts:148-228`
- Fetches manifest from `manifestUrl`, validates against schema —
  `installFlow.ts:152-178` (manifest fetch + Zod validate)
- Fetches glossary from `glossaryUrl`, validates against schema —
  `installFlow.ts:196-221` (glossary fetch + Zod validate)
- Checks `minSkrebeVersion` against `NEXT_PUBLIC_APP_VERSION`, throws if
  not met — `installFlow.ts:180-194` (+ env helper at 57-62)
- Calls `InstalledPresetService.install()` on success — `installFlow.ts:227`
- Returns the installed record; throws typed errors for each failure
  mode — full error family at `installFlow.test.ts:174-307`
  (`CatalogUnavailableError`, `CatalogPayloadError`,
  `PresetValidationError`, `PresetVersionMismatchError`)

#### T-15 — `InstallButton` + `UninstallDialog`

- Install button shows spinner during fetch — `InstallButton.tsx:155-179`
  (label flips to "Installing…" + `<Spinner />` + `disabled`)
- On success: toast "Installed <name>" — `InstallButton.tsx:131-135`
  (`toast.success(`Installed ${record.manifest.name} v${...}`)`)
- On error: typed-error → friendly message — `InstallButton.tsx:90-108`
  (`describeError`) covers all 5 marketplace error classes
- Uninstall dialog text: canonical FR-007 copy — `UninstallDialog.tsx:64`
  (`message="Your personal glossary entries will not be affected."`)
- Uninstall calls `InstalledPresetService.uninstall(id)` —
  `UninstallDialog.tsx:38`
- Effective glossary recomputes via Dexie liveQuery — implicit via
  `useInstalledPresets()` already used by PresetDetail/PresetCard
  (Wave 2; verified by reading `useInstalledPresets.ts:26-28`'s
  `useLiveQuery` callback)
- Mobile: Install button ≥44×44 px touch target — `InstallButton.tsx:163`
  (`cn("min-h-11", ...)` — 44px in Tailwind's spacing scale)
- Mobile: in-flight install persists across navigation —
  `InstallButton.tsx:42-89` (module-scoped registry + pub-sub)

---

## Next Wave: Wave 4 — Effective Glossary Integration

### Tasks

| Task | Title                                                                | Effort | Dependencies Met? |
| ---- | -------------------------------------------------------------------- | ------ | ----------------- |
| T-16 | Extend useEffectiveGlossary for 4-layer merge with priority override | M      | Yes (T-06)        |
| T-17 | Preset origin badges in GlossaryPanel                                | M      | Yes (T-16)        |
| T-18 | useEffectiveGlossary test coverage                                   | S      | Yes (T-16)        |

### Files to Modify (or create)

```
packages/skrebe-web/src/
  hooks/useEffectiveGlossary.ts                    (modify — 4-layer merge)
  hooks/usePresetPriorityOrder.ts                  (new — Settings-backed)
  hooks/useEffectiveGlossary.test.ts               (new or extend existing)
  components/GlossaryPanel.tsx                     (modify — origin badges)
```

### Prerequisites

- Wave 3's `InstalledPresetService` writes self-contained records — the
  4-layer merge has everything it needs without re-fetching anything.
- `SettingsService.presetPriorityOrder` is **not yet implemented**
  (Wave 6 T-23). T-16 must default to an empty array and behave like
  last-installed-wins. The setting hook in T-16 can be a stub that
  reads/writes a Dexie value via the existing settingsService surface.
- `useEffectiveGlossary` currently merges global + per-bundle in
  `mergeGlossaries`; the new merge needs to add `installedPresets` as
  the lowest-priority layer **before** global.

---

## Git State

- **Branch:** `feat/043-glossary-marketplace`
- **Last commit:** `51f3407 test(skrebe-web): dexie v7→v8 migration spec
(spec-043 t-08)` (still — Wave 2 + Wave 3 are uncommitted)
- **Untracked Wave 3 files:**
  - `packages/skrebe-web/src/services/installFlow.ts`
  - `packages/skrebe-web/src/services/installFlow.test.ts`
  - `packages/skrebe-web/src/components/Marketplace/InstallButton.tsx`
  - `packages/skrebe-web/src/components/Marketplace/InstallButton.test.tsx`
  - `packages/skrebe-web/src/components/Marketplace/UninstallDialog.tsx`
  - `arkhe/specs/043-glossary-marketplace/wave-3-context.md`
- **Modified by Wave 3:**
  - `packages/skrebe-web/src/components/Marketplace/PresetDetail.tsx`
    (placeholder action → `<InstallButton />`)
  - `packages/text-core/src/index.ts` (barrel: +`hasUpdate`, +`compareSemver`)
  - `arkhe/specs/043-glossary-marketplace/tasks.md` (T-14, T-15
    → COMPLETED)

---

## Resume Instructions

To continue from Wave 4:

```bash
/core:develop @arkhe/specs/043-glossary-marketplace/
```

The skill will detect `wave-1-context.md`, `wave-2-context.md`, and
`wave-3-context.md`, and offer to continue from Wave 4.

---

## Session Metadata

- **Waves completed:** 3 of 6
- **Total tasks completed:** 17 of 25 (T-01..T-15)
- **Tasks deferred:** 0
- **Elapsed waves:** 1–3
- **Remaining waves:** 4–6 (8 tasks: T-16..T-23)
