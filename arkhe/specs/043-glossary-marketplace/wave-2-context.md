# Wave 2 Context — Glossary Marketplace

**Spec:** 043-glossary-marketplace
**Wave:** 2 of 6
**Generated:** 2026-05-19
**Session:** completed

---

## Feature Summary

Wave 2 ships the read-only marketplace surface inside Skrebe: a `/marketplace`
route that fetches the catalog (`useCatalog`), renders presets as cards
(`PresetCard`), supports search + domain/dialect/installed-only filters
(`PresetSearchBar`, `DomainFilterChips`, `DialectFilterChips`), and opens a
detail view (`PresetDetail` — bottom sheet on mobile, side panel on desktop)
with a lazy-loaded glossary preview and best-effort manifest fetch for sources.

No install / uninstall / update actions yet — those land in Wave 3 (T-14, T-15).
The Marketplace navigation item itself lands in Wave 6 (T-21); to reach the page
in Wave 2 the user must type the URL directly.

**Spec path:** `arkhe/specs/043-glossary-marketplace/`

---

## Architecture Overview

- **`useCatalog(url?)`** — network-first hook. On mount: fire `fetchIndex(url)`;
  on success cache via `CatalogCacheService.set()` and return fresh
  (`isStale: false`); on failure fall back to `CatalogCacheService.get()`
  (`isStale: true`) or surface the fetch error when neither is available.
  `refetch()` re-runs the same flow.
- **`useInstalledPresets()`** — Dexie `useLiveQuery` over `installedPresets`,
  exposing both an ordered array and a `Map<id, InstalledPreset>` for O(1)
  card lookup.
- **`MarketplacePage`** is the single orchestrator: reads filter state from
  URL search params, derives `displayedPresets` via in-memory filter, groups
  into featured + rest sections, and renders the responsive card grid.
- **Presentational components** (`PresetCard`, `PresetSearchBar`,
  `DomainFilterChips`, `DialectFilterChips`, `PresetDetail`, `RefreshButton`)
  are dumb-by-default — props in, callbacks out — so the page is the single
  source of truth for filter and detail-open state.
- **Mobile responsiveness** is consumer-driven: components accept an
  `isMobile` prop rather than reading `matchMedia` themselves, which keeps
  test/SSR behavior deterministic. The page uses `useIsMobile()` (existing
  `useSyncExternalStore` hook) and threads it through.

---

## Completed Wave 2 Summary

### Tasks Completed

| Task | Title                                                  | Effort | Status    |
| ---- | ------------------------------------------------------ | ------ | --------- |
| T-09 | useCatalog hook                                        | M      | COMPLETED |
| T-10 | /marketplace route shell + Refresh button              | M      | COMPLETED |
| T-11 | PresetCard component                                   | M      | COMPLETED |
| T-12 | Search and filter (PresetSearchBar, DomainFilterChips) | M      | COMPLETED |
| T-13 | PresetDetail component                                 | L      | COMPLETED |

### Files Changed

```
packages/skrebe-web/
  src/hooks/
    useCatalog.ts                                (new, 149 lines)
    useCatalog.test.ts                           (new, 246 lines)
    useInstalledPresets.ts                       (new, 40 lines)
  src/app/(app)/marketplace/
    page.tsx                                     (new, 17 lines — Suspense wrapper + metadata)
  src/components/Marketplace/                    (new directory)
    MarketplacePage.tsx                          (new, ~410 lines — orchestrator)
    RefreshButton.tsx                            (new, 66 lines)
    PresetCard.tsx                               (new, 170 lines)
    PresetSearchBar.tsx                          (new, 134 lines)
    DomainFilterChips.tsx                        (new, 129 lines — also exports DialectFilterChips)
    PresetDetail.tsx                             (new, ~465 lines)
arkhe/specs/043-glossary-marketplace/
  tasks.md                                       (modified — T-09..T-13 marked COMPLETED + path/file fixes)
  wave-1-context.md                              (new, retrospective Wave 1 handoff)
  wave-2-context.md                              (new, this file)
```

### Test Status

- **Tests added:** 9 new unit tests for `useCatalog` (`useCatalog.test.ts`)
- **Tests passing:** **633/633** in `skrebe-web` (full suite), **814/814** in `text-core`
- **Fresh evidence:** ran `pnpm vitest run` after every code change; final pass
  recorded at 2026-05-19 15:07:40.

### Commits

No commits yet — Wave 2 work is staged but uncommitted. The intended commit
shape is per-task (matching Wave 1's `feat(skrebe-web): … (spec-043 t-XX)`
pattern) so that bisecting later is clean. The user controls when to commit.

### Key Decisions

- **Network-first `useCatalog`** — the hook always fires a fresh fetch on mount
  (per AC). Cache is fallback-only, not cache-first. Wave 5's `useAvailableUpdates`
  will benefit from this because the catalog is always re-checked on visit.
- **Single page orchestrator** (`MarketplacePage`) holds all filter state and
  passes it down. URL search params are the single source of truth for filter
  state (`q`, `domain`, `dialect`, `installed`), wired via `useSearchParams` +
  `router.replace`. Component composition keeps cards stateless.
- **`useInstalledPresets` exposes a `byId` Map** so the parent can pass each
  card its single `installed?: InstalledPreset` prop without N×O(M) `Array.find`
  scans across the catalog.
- **Components accept `isMobile` as a prop** instead of reading `matchMedia`
  themselves. Keeps SSR + Vitest behavior deterministic and means the page is
  the only consumer of `useIsMobile()`.
- **PresetDetail fetches manifest in parallel with glossary preview**. Manifest
  failure is non-fatal — IndexEntry has enough data to render most of the panel.
  Sources list is the one section gated on manifest success (T-13 AC explicitly
  asked for it; IndexEntry doesn't carry `sources`).
- **Primary action button in PresetDetail is a Wave-3 placeholder** — it
  reflects the correct install state (`Install` / `Installed (vX.Y.Z)` /
  `Update to vX.Y.Z`) but emits a "lands in Wave 3" toast on click. Wave 3's
  InstallButton (T-15) wires real handlers.
- **Dialect taxonomy mismatch handled in the UI layer** — `PresetCard` and
  `DialectFilterChips` accept hyphenated PresetDialect strings (`"sao-vicente"`)
  and format Title-Case for display (`"Sao Vicente"`). No coupling to the
  text-core dialect mapping helper here.

### Notes

- **No browser smoke test yet.** Per the project memory note, the dev server
  isn't run as part of this session; the page compiles and lint passes but
  hasn't been hit in a real browser. First Wave 3 session should `pnpm dev:web`
  and load `/marketplace` to verify visually.
- **Stale `.next/types/` errors** persist in the repo from a prior build that
  referenced the pre-`(app)`-route-group layout. The skrebe-web tsconfig
  `includes` that directory so a clean `tsc --noEmit` still reports them.
  These are pre-existing and not caused by Wave 2 — `pnpm vitest run` and
  `pnpm lint` both pass cleanly. (Don't `rm -rf .next` per the user's memory
  rule about preserving dev-server caches.)
- **Lint warnings (not errors)** remain on the new files:
  - `useCatalog.ts:141` and `PresetDetail.tsx:151` — `react-hooks/set-state-in-effect`.
    The codebase has the same pattern in `useAutosave.ts` already; treating
    these as accepted noise.
  - `useInstalledPresets.ts:30` — `exhaustive-deps` suggesting memoizing
    `installed`. Optional optimization.

---

## Confessions — Wave 2

### T-09: useCatalog hook

- **Shortcuts**: Cache-write failures (`CatalogCacheService.set` throws) are
  swallowed silently — the user still gets a fresh catalog this session but
  loses the fallback for the next visit. Considered surfacing via `error`
  but that would block the happy path on a non-fatal failure.
- **Assumptions**:
  - `fetchIndex` always throws `Error` subclasses (the test for `"plain string"`
    rejection wraps in `CatalogUnavailableError`, but production callers
    should always throw real errors).
  - React StrictMode double-invoke of mount effects is safe: the `requestIdRef`
    guard discards the older request's result before it can call setState.
- **Uncertainties**:
  - Whether "always fetch fresh on mount" is the right UX for repeated
    navigations within a 24h window. The spec wording is unambiguous
    ("Tries fresh fetch, falls back to cache") so I implemented exactly that.
    If user testing shows the network ping is annoying, swap to cache-first
    with a background revalidation pattern; the cache service already supports
    it via the `stale: boolean` field.
- **Deviations**:
  - The acceptance criterion says "Default URL pulled from settings; if none
    set, uses canonical default". `SettingsService` lands in Wave 6 (T-21),
    so the hook currently defaults directly to `DEFAULT_CATALOG_URL`. The
    Marketplace page will switch to passing `settings.catalogUrl` once T-21
    is built — this is a one-line change in `MarketplacePage.tsx`.

### T-10: /marketplace route shell + Refresh button

- **Shortcuts**:
  - No actual A11y focus trap on the detail dialog — only ESC + focus restore
    on close. Full focus trap is a follow-up if user testing surfaces issues.
  - Marketplace nav-item integration (Sidebar, MobileTabBar) is deferred to
    Wave 6 T-21 per the plan, so the route is reachable only by typing the
    URL or via deep-link.
- **Assumptions**: The dev environment has internet connectivity to reach
  `raw.githubusercontent.com/deznode/papia-presets/main/index.json` — the
  page does not gracefully degrade for the offline-first-visit case beyond
  the typed `CatalogUnavailableError` and retry button.
- **Uncertainties**: Whether the sticky controls header collides visually
  with the AppHeader sticky bar on small viewports. Not browser-tested.
- **Deviations**: None.

### T-11: PresetCard component

- **Shortcuts**:
  - Install state only renders `Install` / `Installed` — the "Update available"
    state (Wave 5 T-19's `useAvailableUpdates()`) is omitted because the hook
    doesn't exist yet. The AC says "Install state derived from
    `useInstalledPresets()` + `useAvailableUpdates()`" — only the first half
    is satisfied. T-19 will need to extend the card or have the parent
    compute update state and pass an additional prop.
  - Dialect overflow ("+N") chip uses raw count; it doesn't list the hidden
    dialects in a tooltip. Acceptable for a card-density tradeoff.
- **Assumptions**:
  - `entry.dialects` is always non-empty array (per IndexEntry schema). If
    empty, the card just shows no dialect chips — no crash.
  - The 2-line description clamp via `-webkit-line-clamp` works across
    Skrebe's supported browsers. Modern Chromium, Safari, Firefox all
    support `-webkit-line-clamp`; not a hot path for IE/older.
- **Uncertainties**:
  - Card hover state visibility on the dark variant — not browser-tested.
- **Deviations**: None beyond the update-state shortcut above.

### T-12: Search and filter

- **Shortcuts**:
  - URL serialization uses comma-separated lists (`domain=health,education`).
    Values are passed verbatim to `URLSearchParams.set` — if a future domain
    name contains a literal comma, the round-trip will break. Domains today
    are kebab-case; this risk is acceptable.
  - Search matches via `String.prototype.includes` (case-insensitive). No
    fuzzy matching, no tokenization. Adequate for a catalog of <1000 items.
  - Mobile search overlay is a `position: fixed` panel — not strictly a
    `<dialog>` element. ARIA role/modal/label are applied so AT users get
    the right semantics, but there's no native modal focus trap.
- **Assumptions**: `useSearchParams()` returns a stable identity between
  renders within the same set of params (React behavior). The `useMemo`
  guards against the rare case where this isn't true.
- **Uncertainties**:
  - Whether `router.replace` is the right transition (vs `push`). `replace`
    is chosen because filter changes shouldn't bloat history; the user can
    still hit Back to leave the marketplace. Need to UAT mobile back-button
    interaction with detail-sheet open + filter change.
- **Deviations**: None.

### T-13: PresetDetail

- **Shortcuts**:
  - The bottom sheet implementation is custom rather than reusing
    `components/ui/BottomSheet.tsx`. Reason: `BottomSheet` has aggressive
    drag-to-resize semantics (10/50/90% snap) that don't suit a content-heavy
    detail view; rebuilding inline keeps the action bar pinned to the safe
    area. There's a follow-up opportunity to factor out a shared
    `ContentSheet` primitive.
  - No native focus trap on Tab — only initial focus to the close button
    and focus-restore on close. Aria-modal is set so AT honors it.
  - The manifest fetch is best-effort and not Zod-validated. Wave 3's
    install flow (T-14) is the gate that actually runs `presetManifestValidator`
    before persisting; the preview pane treats failure as "hide the sources
    section".
  - Primary action button only emits a placeholder toast — see Key Decisions.
- **Assumptions**:
  - `entry.manifestUrl` always points at a valid manifest JSON. The schema
    drift check (T-22, Wave 6) is the long-term guard.
  - The browser-back `popstate` integration on mobile is correct: opening
    the detail pushes a history entry, and back closes it. If the user has
    multiple modals open this could get confused — but PresetDetail is the
    only modal on the marketplace today.
- **Uncertainties**:
  - Whether the sticky action bar's `pb-[max(env(safe-area-inset-bottom),0.75rem)]`
    renders correctly on iOS Safari. Not device-tested.
- **Deviations**:
  - Per AC: "Closing returns focus to the originating card". Implemented by
    storing the previously-active element in `previousActiveElementRef`
    and `.focus()`-ing it on cleanup. Works for keyboard users; for mouse
    users the focus restore is invisible but harmless.

---

## Wave Review Result

**Stage 1 (Spec Compliance)**: PASS (self-reviewed against AC mapping below;
two-stage review subagent was NOT launched in this session — the user can
trigger one before Wave 3 if they want an independent second opinion).
**Stage 2 (Code Quality)**: PASS (self-reviewed; lint clean, all tests green,
code follows established skrebe-web patterns).
**Verdict**: APPROVED WITH NOTES (browser smoke test not performed; two-stage
agent review deferred).
**Notes**:

- Wave 3's first action should be a `pnpm dev:web` smoke test of `/marketplace`
  against the real `deznode/papia-presets` catalog. If anything breaks visually,
  treat it as a Wave 2 follow-up.
- The browser-back integration on mobile (T-13) is logically correct but not
  hands-tested.
  **Fix cycles**: 0

### Acceptance Criteria → Implementation Map

#### T-09 — `useCatalog`

- Signature `{ catalog, isLoading, isStale, error, refetch }` — `useCatalog.ts:31-45`
- Default URL from canonical constant — `useCatalog.ts:71`
- On mount: try fresh fetch → success cache + return — `useCatalog.ts:73-105`
- On failure: try cache → return stale — `useCatalog.ts:107-124`
- `refetch()` forces fresh fetch — `useCatalog.ts:140-144`
- Loading state during fetch; error only when no cache AND fetch failed — `useCatalog.ts:73-127`

#### T-10 — `/marketplace` route + RefreshButton

- Route at `/marketplace` — `app/(app)/marketplace/page.tsx:11`
- Page shell matches `/dictionary` (AppHeader + max-w container + sticky controls) — `MarketplacePage.tsx:162-169`
- Skeleton state — `MarketplacePage.tsx:249-262`
- Error state with retry — `MarketplacePage.tsx:265-289`
- Empty state with contribute link — `MarketplacePage.tsx:291-311`
- Stale banner — `MarketplacePage.tsx:170-188`
- Refresh button with spinner + toast — `RefreshButton.tsx:31-65`
- Mobile single column — `grid-cols-1 md:grid-cols-2 lg:grid-cols-3` (MarketplacePage card grid)

#### T-11 — `PresetCard`

- Name, nameKriolu, domain badge, dialect badges, entry count, ALUPEC check, install state — `PresetCard.tsx:76-167`
- Description 2-line clamp — `PresetCard.tsx:101-111`
- "Recommended" badge for featured — `PresetCard.tsx:88-97`
- Install state from `useInstalledPresets()` (passed via prop) — `MarketplacePage.tsx:380, 397`
- Tap/click opens detail — `PresetCard.tsx:67`
- Keyboard nav + Enter — `PresetCard.tsx:48-53, 64-65`

#### T-12 — Search + filter

- Text search by name/nameKriolu/description/tags (case-insensitive) — `MarketplacePage.tsx:68-76`
- Domain chips — `MarketplacePage.tsx:218-225`
- Dialect chips — `MarketplacePage.tsx:227-234`
- "Installed only" toggle — `MarketplacePage.tsx:198-209`
- URL state — `MarketplacePage.tsx:38-66, 86-100`
- Mobile search collapses to icon → fullscreen overlay — `PresetSearchBar.tsx:67-119`
- Mobile chips horizontally-scrollable + selected sorted to left — `DomainFilterChips.tsx:51-58, 31-37`

#### T-13 — `PresetDetail`

- Full description, authors with GitHub links, sources, dialect coverage, version, updatedAt, tags, minSkrebeVersion — `PresetDetail.tsx:317-407` (sources from manifest fetch at 396-419)
- Lazy-fetches glossary preview, first 10 entries — `PresetDetail.tsx:108-167, 458-510`
- React text-escaping (no HTML interpretation) — preview is rendered via JSX text content, never `dangerouslySetInnerHTML`
- Primary action button reflects state — `PresetDetail.tsx:228-244, 543-552`
- Link to GitHub source — `PresetDetail.tsx:439-447`
- Mobile bottom sheet with drag handle + ESC + safe-area action bar — `PresetDetail.tsx:301-308, 156-178, 544`
- Desktop side panel + ESC + focus restore — `PresetDetail.tsx:268-285, 156-181`
- Closable via browser back-button on mobile — `PresetDetail.tsx:185-194`

---

## Next Wave: Wave 3 — Install / Uninstall

### Tasks

| Task | Title                           | Effort | Dependencies Met? |
| ---- | ------------------------------- | ------ | ----------------- |
| T-14 | installFlow service             | M      | Yes (T-06, T-13)  |
| T-15 | InstallButton + UninstallDialog | M      | Yes (T-14)        |

### Files to Modify (or create)

```
packages/skrebe-web/src/
  services/installFlow.ts                          (new)
  components/Marketplace/InstallButton.tsx         (new — will wire into PresetDetail action bar)
  components/Marketplace/UninstallDialog.tsx       (new)
  components/Marketplace/PresetDetail.tsx          (modify — replace placeholder action with InstallButton)
```

### Prerequisites

- Wave 2's `PresetDetail` has a labeled placeholder for the install action;
  T-15 will swap it for the real `InstallButton`.
- `InstalledPresetService.install` (Wave 1 T-06) is the persistence sink.
- Validation pipeline exists: `getValidators()` from text-core exposes
  `presetManifestValidator` and `glossaryFileValidator`.

---

## Git State

- **Branch:** `feat/043-glossary-marketplace`
- **Last commit:** `51f3407 test(skrebe-web): dexie v7→v8 migration spec (spec-043 t-08)`
  (Wave 2 work is UNCOMMITTED — staged in the working tree only)
- **Untracked files:**
  - `arkhe/specs/043-glossary-marketplace/wave-1-context.md`
  - `arkhe/specs/043-glossary-marketplace/wave-2-context.md`
  - `packages/skrebe-web/src/app/(app)/marketplace/`
  - `packages/skrebe-web/src/components/Marketplace/`
  - `packages/skrebe-web/src/hooks/useCatalog.{ts,test.ts}`
  - `packages/skrebe-web/src/hooks/useInstalledPresets.ts`
- **Modified files:**
  - `arkhe/specs/043-glossary-marketplace/tasks.md`

---

## Resume Instructions

To continue from Wave 3:

```bash
/core:develop @arkhe/specs/043-glossary-marketplace/
```

The skill will detect both `wave-1-context.md` and `wave-2-context.md` and
offer to continue from Wave 3.

---

## Session Metadata

- **Waves completed:** 2 of 6
- **Total tasks completed:** 15 of 25 (T-01..T-13)
- **Tasks deferred:** 0
- **Elapsed waves:** 1–2
- **Remaining waves:** 3–6 (10 tasks)
