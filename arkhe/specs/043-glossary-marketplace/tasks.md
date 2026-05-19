# Glossary Marketplace — Tasks

**Spec:** 043-glossary-marketplace
**Plan:** [plan.md](./plan.md)
**Total Tasks:** 23
**Estimated Effort:** ~55-85 hours

Effort scale: XS (<1h), S (1-2h), M (2-4h), L (4-8h), XL (8-16h)

---

## Wave 1: Foundation (text-core + storage layer)

### T-01: Define marketplace types

**Type:** feature
**Priority:** P1
**Effort:** S (1-2h)
**Status:** Not started
**Dependencies:** none
**Files:** `packages/text-core/src/marketplace/types.ts`, `packages/text-core/src/index.ts`

#### Description

Define TypeScript types for the catalog index, preset manifests, and installed presets. Mirror the JSON Schemas from `papia-presets/schema/`.

#### Acceptance Criteria

- [ ] `CatalogIndex` type matches `index.json` shape (schemaVersion, generatedAt, domains, presets[])
- [ ] `IndexEntry` type matches per-preset entries in the index
- [ ] `PresetManifest` type matches `manifest.json` shape
- [ ] `InstalledPreset` type: `{ id, manifest, entries, installedAt, installedVersion }`
- [ ] `CatalogUnavailableError` typed error class
- [ ] All types exported from text-core barrel

#### Technical Notes

Hand-write the types initially. T-22 generates them from JSON Schemas; until then this is the source of truth in text-core.

---

### T-02: Mirror JSON Schemas from papia-presets

**Type:** task
**Priority:** P1
**Effort:** XS (<1h)
**Status:** Not started
**Dependencies:** none
**Files:** `packages/text-core/schemas/preset-manifest.schema.json`, `packages/text-core/schemas/glossary-entry.schema.json`, `packages/text-core/schemas/HEADER.md`

#### Description

Copy the canonical JSON Schemas from `papia-presets/schema/` into text-core. Add a `HEADER.md` documenting that these are mirrors and where the canonical source lives.

#### Acceptance Criteria

- [ ] Two schema files copied verbatim
- [ ] `HEADER.md` lists canonical URL for each schema and the date the copy was made
- [ ] Schemas exported alongside types for runtime validation use

---

### T-03: CatalogClient with validation

**Type:** feature
**Priority:** P1
**Effort:** M (2-4h)
**Status:** Not started
**Dependencies:** [T-01, T-02]
**Files:** `packages/text-core/src/marketplace/catalog-client.ts`

#### Description

`fetchIndex(url)` function that GETs the catalog index, validates it against `index.schema.json` (subset of catalog types), and returns a typed `CatalogIndex` or throws `CatalogUnavailableError`.

#### Acceptance Criteria

- [ ] `fetchIndex(url: string): Promise<CatalogIndex>`
- [ ] Uses `Ajv2020` for schema validation (matches scripts in papia-presets repo)
- [ ] Schema version mismatch throws `CatalogSchemaVersionError` with current and expected versions
- [ ] Network failure throws `CatalogUnavailableError` with the underlying cause
- [ ] Invalid JSON throws `CatalogParseError`
- [ ] No retries at this layer — caller decides (catalog-cache handles fallback)

---

### T-04: Version comparison helpers

**Type:** feature
**Priority:** P1
**Effort:** XS (<1h)
**Status:** Not started
**Dependencies:** [T-01]
**Files:** `packages/text-core/src/marketplace/version-compare.ts`

#### Description

Thin wrapper around `semver` for the two comparisons we actually use.

#### Acceptance Criteria

- [ ] `hasUpdate(installed: string, latest: string): boolean`
- [ ] `compareSemver(a: string, b: string): -1 | 0 | 1`
- [ ] Pre-release versions handled correctly (1.0.0-rc.1 < 1.0.0)
- [ ] Invalid semver inputs throw with clear message

---

### T-05: Dexie v5 migration with installedPresets and catalogCache

**Type:** feature
**Priority:** P1
**Effort:** M (2-4h)
**Status:** Not started
**Dependencies:** [T-01]
**Files:** `packages/skrebe-web/src/lib/storage/db.ts`

#### Description

Add `installedPresets` and `catalogCache` tables in Dexie v5. Re-declare ALL existing tables to prevent data loss.

#### Acceptance Criteria

- [ ] v5 schema declared with: `bundles`, `userWords`, `globalGlossary`, `wordCorrections`, `installedPresets`, `catalogCache`
- [ ] `installedPresets` indexed on `id, manifest.domain, installedAt`
- [ ] `catalogCache` keyed on URL (string)
- [ ] No `upgrade()` callback needed (new tables only)
- [ ] TypeScript Dexie table declarations updated

---

### T-06: InstalledPresetService

**Type:** feature
**Priority:** P1
**Effort:** M (2-4h)
**Status:** Not started
**Dependencies:** [T-05]
**Files:** `packages/skrebe-web/src/lib/storage/installed-presets.ts`

#### Description

CRUD service for installed presets following the `WordCorrectionService` pattern.

#### Acceptance Criteria

- [ ] `install(record: InstalledPreset)` — upsert by id
- [ ] `uninstall(id: string)` — delete by id
- [ ] `getAll()` — returns all installed, ordered by installedAt asc
- [ ] `getById(id: string)` — single fetch
- [ ] `update(id: string, patch: Partial<InstalledPreset>)` — partial update
- [ ] `count()` — total count
- [ ] All methods async, error handling via thrown typed errors

---

### T-07: CatalogCacheService

**Type:** feature
**Priority:** P1
**Effort:** S (1-2h)
**Status:** Not started
**Dependencies:** [T-05]
**Files:** `packages/skrebe-web/src/lib/storage/catalog-cache.ts`, `packages/text-core/src/marketplace/constants.ts`

#### Description

TTL-aware caching for catalog index responses. TTL is **24h** by spec (FR-001), defined as a single exported constant in `text-core/src/marketplace/constants.ts` (`CATALOG_CACHE_TTL_MS`).

#### Acceptance Criteria

- [ ] `CATALOG_CACHE_TTL_MS` exported from `text-core/src/marketplace/constants.ts` = 24 _ 60 _ 60 \* 1000
- [ ] `get(url: string): Promise<{ index: CatalogIndex, fetchedAt: number, stale: boolean } | null>`
- [ ] `set(url: string, index: CatalogIndex): Promise<void>` — stamps with current time
- [ ] `clear(url?: string)` — clear one or all entries
- [ ] `get()` returns `stale: true` when entry is older than `CATALOG_CACHE_TTL_MS`
- [ ] Returns `null` (not stale fallback) when entry doesn't exist

---

### T-08: Dexie v5 migration test

**Type:** test
**Priority:** P1
**Effort:** M (2-4h)
**Status:** Not started
**Dependencies:** [T-05, T-06]
**Files:** `packages/skrebe-web/e2e/migration-v4-to-v5.spec.ts`

#### Description

Playwright test that seeds a v4 database with realistic data, triggers the upgrade, and asserts every table's data is intact.

#### Acceptance Criteria

- [ ] Seeds 5+ records across `bundles`, `userWords`, `globalGlossary`, `wordCorrections`
- [ ] Triggers v5 upgrade via app load
- [ ] Asserts every seeded record is present and unchanged
- [ ] Asserts new `installedPresets` and `catalogCache` tables exist and are empty
- [ ] Runs in CI on every PR touching `db.ts`

---

## Wave 2: Marketplace Read-Only

### T-09: useCatalog hook

**Type:** feature
**Priority:** P1
**Effort:** M (2-4h)
**Status:** Not started
**Dependencies:** [T-03, T-07]
**Files:** `packages/skrebe-web/src/hooks/useCatalog.ts`

#### Description

Reactive hook that returns the catalog with a stale flag. Tries fresh fetch, falls back to cache, errors only when both fail.

#### Acceptance Criteria

- [ ] `useCatalog(url?: string): { catalog, isLoading, isStale, error, refetch }`
- [ ] Default URL pulled from settings; if none set, uses canonical default
- [ ] On mount: try fresh fetch → on success cache + return; on failure → try cache → return with stale flag
- [ ] `refetch()` forces a fresh fetch, bypassing cache
- [ ] Loading state surfaces during fetch; error only when no cache AND fetch failed

---

### T-10: /marketplace route shell + Refresh button

**Type:** feature
**Priority:** P1
**Effort:** M (2-4h)
**Status:** Not started
**Dependencies:** [T-09]
**Files:** `packages/skrebe-web/src/app/marketplace/page.tsx`, `packages/skrebe-web/src/components/Marketplace/RefreshButton.tsx`

#### Description

Page shell following the `/dictionary` and `/settings` pattern. Header, breadcrumb, content area, layout responsive to mobile. Header includes a visible Refresh button that calls `useCatalog().refetch()`.

#### Acceptance Criteria

- [ ] Route registered at `/marketplace`
- [ ] Page shell matches `/dictionary` layout conventions
- [ ] Skeleton state during initial catalog fetch
- [ ] Error state with retry button when catalog unavailable
- [ ] Empty state when catalog has zero presets (catalog URL, link to contribute)
- [ ] Stale banner appears at top when `isStale === true` (cache older than 24h and refresh failed)
- [ ] Refresh button in header: spinner during fetch, success/failure toast, disabled while in-flight
- [ ] Mobile: card grid collapses to single column below `md` (768px); header actions accessible in a compact row

---

### T-11: PresetCard component

**Type:** feature
**Priority:** P1
**Effort:** M (2-4h)
**Status:** Not started
**Dependencies:** [T-10]
**Files:** `packages/skrebe-web/src/components/Marketplace/PresetCard.tsx`

#### Description

Card displaying a preset's metadata at-a-glance. Click opens detail view.

#### Acceptance Criteria

- [ ] Shows: name, nameKriolu (if present), domain badge, dialect badges, entry count, ALUPEC checkmark, install state
- [ ] Description truncated to 2 lines with ellipsis
- [ ] Featured presets get a subtle "Recommended" badge
- [ ] Install state derived from `useInstalledPresets()` + `useAvailableUpdates()`
- [ ] Tap/click opens detail view (sheet on mobile, side panel on desktop)
- [ ] Card is keyboard-navigable; Enter opens detail

---

### T-12: Search and filter

**Type:** feature
**Priority:** P1
**Effort:** M (2-4h)
**Status:** Not started
**Dependencies:** [T-10, T-11]
**Files:** `packages/skrebe-web/src/components/Marketplace/PresetSearchBar.tsx`, `packages/skrebe-web/src/components/Marketplace/DomainFilterChips.tsx`

#### Description

Search input + domain/dialect filter chips. State syncs to URL query params. Mobile: search collapses behind an icon; chips render in a horizontally-scrollable strip.

#### Acceptance Criteria

- [ ] Search input filters by name, nameKriolu, description, tags (case-insensitive)
- [ ] Domain chips derived from catalog's `domains` array, multi-select
- [ ] Dialect chips derived from catalog's preset dialects, multi-select
- [ ] "Installed only" toggle filters to currently-installed
- [ ] State persists in URL: `?q=health&domain=health&dialect=santiago&installed=true`
- [ ] Loading from URL on page mount restores filter state
- [ ] Mobile: search input collapses behind a search icon; tapping it opens a fullscreen overlay with cancel
- [ ] Mobile: chips render in a single horizontally-scrollable row (no wrap); selected chips sort to the left so active filters are always visible

---

### T-13: PresetDetail component (sheet on mobile, side panel on desktop)

**Type:** feature
**Priority:** P1
**Effort:** L (4-8h)
**Status:** Not started
**Dependencies:** [T-11]
**Files:** `packages/skrebe-web/src/components/Marketplace/PresetDetail.tsx`

#### Description

Expanded view showing full manifest, sources, authors, and a preview of the first ~10 glossary entries. Renders as bottom sheet on mobile (`< md`) and side panel on desktop.

#### Acceptance Criteria

- [ ] Renders full description, all authors with GitHub links, sources list (bulleted), dialect coverage, version, updatedAt, tags, minSkrebeVersion if present
- [ ] Lazy-fetches `glossary.json` on detail open, shows first 10 entries as preview table
- [ ] Preview rendering uses React text-escaping (no HTML interpretation)
- [ ] Primary action button reflects state ("Install", "Installed (v1.2.0)", "Update to v1.3.0", "Uninstall")
- [ ] Link to GitHub source (manifestUrl)
- [ ] Mobile bottom sheet: drag handle visible, swipe-down or ESC dismisses, primary action button pinned to the bottom safe-area
- [ ] Desktop side panel: ESC dismisses; focus is trapped while open; closing returns focus to the originating card
- [ ] Closable via browser back-button on mobile

---

## Wave 3: Install / Uninstall

### T-14: installFlow service

**Type:** feature
**Priority:** P1
**Effort:** M (2-4h)
**Status:** Not started
**Dependencies:** [T-06, T-13]
**Files:** `packages/skrebe-web/src/services/installFlow.ts`

#### Description

Orchestrates fetch + schema validation + InstalledPresetService.install. Single function callable from UI.

#### Acceptance Criteria

- [ ] `installPreset(indexEntry: IndexEntry): Promise<InstalledPreset>`
- [ ] Fetches manifest from `indexEntry.manifestUrl`, validates against schema
- [ ] Fetches glossary from `indexEntry.glossaryUrl`, validates against schema
- [ ] Checks `minSkrebeVersion` against `process.env.NEXT_PUBLIC_APP_VERSION`; throws if not met
- [ ] Calls `InstalledPresetService.install()` on success
- [ ] Returns the installed record; throws typed errors for each failure mode (network, validation, version)

---

### T-15: InstallButton + UninstallDialog

**Type:** feature
**Priority:** P1
**Effort:** M (2-4h)
**Status:** Not started
**Dependencies:** [T-14]
**Files:** `packages/skrebe-web/src/components/Marketplace/InstallButton.tsx`, `packages/skrebe-web/src/components/Marketplace/UninstallDialog.tsx`

#### Description

Install button with loading state. Uninstall confirmation dialog with reassurance about personal entries.

#### Acceptance Criteria

- [ ] Install button shows spinner during fetch; disabled while in-flight
- [ ] On success: toast "Installed <name>", button switches to "Installed" state
- [ ] On error: toast with typed error message ("Couldn't reach the catalog", "Your Skrebe version is too old", etc.)
- [ ] Uninstall dialog text: "Uninstall <name>? Your personal glossary entries will not be affected."
- [ ] Uninstall calls `InstalledPresetService.uninstall(id)`
- [ ] Effective glossary recomputes via Dexie liveQuery — no manual refresh needed
- [ ] Mobile: Install button is ≥44×44 px touch target; toasts appear above keyboard / tab bar
- [ ] Mobile: in-flight install state persists if user navigates away and back (do not silently abort)

---

## Wave 4: Effective Glossary Integration

### T-16: Extend useEffectiveGlossary for 4-layer merge with priority override

**Type:** feature
**Priority:** P1
**Effort:** M (2-4h)
**Status:** Not started
**Dependencies:** [T-06]
**Files:** `packages/skrebe-web/src/hooks/useEffectiveGlossary.ts`, `packages/skrebe-web/src/hooks/usePresetPriorityOrder.ts`

#### Description

Add installed presets as the lowest-precedence merge layer. Carry `_origin` metadata through. Honor `SettingsService.presetPriorityOrder` (from FR-008b) when set; fall back to last-installed-wins otherwise.

#### Acceptance Criteria

- [ ] Reads `db.installedPresets` + `presetPriorityOrder` (via settingsService) inside the existing `useLiveQuery` callback
- [ ] When `presetPriorityOrder` is empty/unset: presets iterated oldest-installed first so newest wins (Map.set overwrite semantics)
- [ ] When `presetPriorityOrder` is set: presets iterated lowest-priority first so highest-priority wins; presets not in the list iterate last (lowest priority) ordered by installedAt asc
- [ ] Every merged entry has `_origin: { kind: 'preset' | 'global' | 'bundle', presetId?, presetName? }`
- [ ] `_origin` is stripped before any `.papia.json` export (verify no leak via export test)
- [ ] React DevTools profiler shows single re-render when any of the four sources changes
- [ ] Existing tests for two-layer merge still pass; new tests cover four-layer cases AND priority-override cases

---

### T-17: Preset origin badges in GlossaryPanel

**Type:** feature
**Priority:** P1
**Effort:** M (2-4h)
**Status:** Not started
**Dependencies:** [T-16]
**Files:** `packages/skrebe-web/src/components/GlossaryPanel.tsx`

#### Description

Render small attribution badge on each row. Read-only enforcement for preset entries with override prompt.

#### Acceptance Criteria

- [ ] Each row shows a muted badge: "Global", "This document", or `<preset-name>` (truncated at ~20 chars)
- [ ] Hover tooltip shows full metadata for preset entries: name, version, install date
- [ ] Editing a preset-origin entry surfaces a confirmation: "This entry comes from <preset>. Override in this document?"
- [ ] On confirm, a per-bundle entry is created shadowing the preset entry
- [ ] Source editor coverage badges also surface preset origin in their tooltips

---

### T-18: useEffectiveGlossary test coverage

**Type:** test
**Priority:** P1
**Effort:** S (1-2h)
**Status:** Not started
**Dependencies:** [T-16]
**Files:** `packages/skrebe-web/src/hooks/useEffectiveGlossary.test.ts`

#### Description

Unit tests covering the merge semantics including the priority override path.

#### Acceptance Criteria

- [ ] Four-layer merge order is correct
- [ ] Case-insensitive source dedup across all layers
- [ ] Last-installed-wins between two presets defining the same source (default, no priority order set)
- [ ] **Priority override:** when `presetPriorityOrder` lists [A, B], A wins over B regardless of install order
- [ ] **Partial priority override:** a preset not in `presetPriorityOrder` ends up lower priority than any preset in the list
- [ ] Global entry wins over preset entry for the same source
- [ ] Bundle entry wins over global and preset entries for the same source
- [ ] `_origin` metadata correctly attributes each merged entry

---

## Wave 5: Updates + Onboarding

### T-19: useAvailableUpdates + update flow

**Type:** feature
**Priority:** P1
**Effort:** L (4-8h)
**Status:** Not started
**Dependencies:** [T-04, T-09, T-15]
**Files:** `packages/skrebe-web/src/hooks/useAvailableUpdates.ts`, `packages/skrebe-web/src/components/Marketplace/UpdateDialog.tsx`

#### Description

Cross-reference installed presets against the catalog, surface available updates, allow update with diff preview.

#### Acceptance Criteria

- [ ] `useAvailableUpdates(): Array<{ installed, catalogEntry, hasUpdate }>`
- [ ] Marketplace nav item shows badge with count of available updates
- [ ] "Update" button on preset card and detail when an update exists
- [ ] Update dialog shows diff summary: entries added (N), removed (M), preferred-target changed (K)
- [ ] On confirm: fetch new glossary, validate, replace `InstalledPreset.entries` and `installedVersion` atomically
- [ ] User's per-bundle entries that shadow preset entries preserved across update
- [ ] Failure path: existing install untouched, error toast
- [ ] Mobile: UpdateDialog renders as full-height sheet with diff summary at top and action buttons pinned to bottom safe-area

---

### T-20: First-run onboarding (featured + "more available" links)

**Type:** feature
**Priority:** P2
**Effort:** M (2-4h)
**Status:** Not started
**Dependencies:** [T-14]
**Files:** `packages/skrebe-web/src/app/marketplace/onboarding/page.tsx`, `packages/skrebe-web/src/services/settingsService.ts`

#### Description

One-screen onboarding flow on first launch, asking what domains the user works in. Installs the catalog-featured preset per selected domain; surfaces "more available" deep-links to filtered marketplace for domains with additional presets.

#### Acceptance Criteria

- [ ] Renders after sign-in (or first launch for anonymous) if `marketplaceOnboardedAt` is unset
- [ ] Multi-select of domains derived from current catalog
- [ ] Equally-weighted "Skip" and "Continue" buttons
- [ ] On Continue: install **featured** preset (if any) for each selected domain (one per domain)
- [ ] Onboarding success screen lists each domain that has additional non-featured presets with "X more <domain> preset(s) available — Browse marketplace" link → deep-links to `/marketplace?domain=<domain>`
- [ ] If a selected domain has zero featured presets, surface a non-blocking note ("No featured preset for <domain> yet; browse marketplace to install one")
- [ ] On Skip or Continue: set `marketplaceOnboardedAt` to current timestamp
- [ ] Settings has a "Re-run marketplace onboarding" action that clears the timestamp
- [ ] Mobile: domain picker uses 2-column grid (vs 4-column desktop); Skip/Continue buttons stack vertically and stretch to full width

---

## Wave 6: Polish + Schema Sync

### T-21: Custom catalog URL setting + navigation

**Type:** feature
**Priority:** P2
**Effort:** M (2-4h)
**Status:** Not started
**Dependencies:** [T-09, T-10]
**Files:** `packages/skrebe-web/src/components/SettingsPage.tsx`, `packages/skrebe-web/src/components/Sidebar.tsx`, `packages/skrebe-web/src/components/MobileTabBar.tsx`

#### Description

Add catalog URL field to Settings → Advanced. Add Marketplace top-level nav item. Custom catalog indicator.

#### Acceptance Criteria

- [ ] Settings → Advanced section with editable "Catalog URL" field (default visible)
- [ ] Save action validates catalog responds with `schemaVersion: 1`; inline error otherwise
- [ ] "Reset to default" button restores canonical URL
- [ ] Sidebar shows "Marketplace" between "My drafts" and "Dictionary"
- [ ] Update-count badge on sidebar item
- [ ] MobileTabBar includes Marketplace if room; otherwise under "More"
- [ ] When custom URL is set, marketplace header shows "Custom catalog" indicator

---

### T-22: Generated TS types + schema drift CI

**Type:** task
**Priority:** P2
**Effort:** M (2-4h)
**Status:** Not started
**Dependencies:** [T-02]
**Files:** `packages/text-core/scripts/generate-types.ts`, `.github/workflows/schema-drift.yml`

#### Description

Generate TS types from the bundled JSON Schemas at build time. Nightly CI job opens an issue when schemas drift from papia-presets canonical.

#### Acceptance Criteria

- [ ] `pnpm --filter @papia/text-core generate-types` produces TS types in `src/marketplace/generated/`
- [ ] Generated types are committed (not gitignored) so consumers don't need to run the script
- [ ] Hand-written types from T-01 swapped for generated types; barrel re-exports unchanged
- [ ] `.github/workflows/schema-drift.yml` runs nightly, fetches canonical schemas from `papia-presets` raw URL, compares
- [ ] On drift, opens (or updates) an issue tagged `schema-drift` with the diff

---

### T-23: Preset priority list (Settings → Advanced) — FR-008b

**Type:** feature
**Priority:** P2
**Effort:** M (2-4h)
**Status:** Not started
**Dependencies:** [T-06, T-16]
**Files:** `packages/skrebe-web/src/components/Marketplace/PresetPriorityList.tsx`, `packages/skrebe-web/src/services/settingsService.ts`, `packages/skrebe-web/src/components/SettingsPage.tsx`

#### Description

Escape-hatch UI for users who need stable, explicit conflict precedence between installed presets. Renders only when ≥2 presets are installed. Reorder via drag (desktop) or arrows (mobile). Order persists in `SettingsService.presetPriorityOrder` and is honored by `useEffectiveGlossary` (wired in T-16).

#### Acceptance Criteria

- [ ] `SettingsService.presetPriorityOrder: string[]` (array of preset IDs) with getter/setter that resolves Dexie-backed storage
- [ ] `PresetPriorityList` component renders reorderable list of currently-installed presets in priority order (top = highest priority)
- [ ] Desktop: drag handle on each row reorders via drag-and-drop
- [ ] Mobile: up/down arrow buttons reorder (no drag — too brittle on touch); fully keyboard-accessible on both
- [ ] Section is hidden in Settings when fewer than 2 presets are installed
- [ ] Uninstalling a preset removes its ID from `presetPriorityOrder` (handled in `InstalledPresetService.uninstall` or via Dexie hook)
- [ ] Installing a new preset appends its ID to the bottom of `presetPriorityOrder` if the array is non-empty (preserves user intent)
- [ ] "Reset to install order" button clears `presetPriorityOrder` (returns to last-installed-wins default)
- [ ] Reorder triggers immediate effective-glossary recomputation via Dexie liveQuery (no manual refresh)
- [ ] Unit test: reorder updates settings; uninstall removes from priority array; new install appends to bottom

---

## Dependency Graph

```
Wave 1 (foundation):
  T-01 ──┬── T-03
         ├── T-04
         └── T-05 ── T-06
                  └── T-07
  T-02 ──── T-03
  T-05 ──── T-08 (test)

Wave 2 (read-only UI):
  T-03 + T-07 ──── T-09 ──── T-10 ──── T-11 ──── T-12
                                    └── T-13

Wave 3 (lifecycle):
  T-06 + T-13 ──── T-14 ──── T-15

Wave 4 (effective glossary):
  T-06 ──── T-16 ──┬── T-17
                   └── T-18 (test)

Wave 5 (updates + onboarding):
  T-04 + T-09 + T-15 ──── T-19
  T-14 ──── T-20

Wave 6 (polish):
  T-09 + T-10 ──── T-21
  T-02 ──── T-22
  T-06 + T-16 ──── T-23  (preset priority list — wires up FR-008b)
```

## Risk Notes per Wave

- **Wave 1** is the riskiest because of the Dexie migration. Land T-08 (migration test) in the same PR as T-05.
- **Wave 4** is the integration point — landing T-16 changes behavior for every existing user. Feature-flag it during dogfood if possible. T-16 ships the priority-override _plumbing_ in `useEffectiveGlossary` even though the _UI_ (T-23) is Wave 6 — `presetPriorityOrder` defaults to empty so behavior is unchanged until T-23 lands.
- **Wave 5 T-19** has the trickiest UX work (diff preview). Consider a minimal version first (just count summaries) and iterate.
- **Wave 6 T-22** can be deferred entirely if generated types feel like premature optimization. The manual mirror + CI drift check from T-02 is sufficient for v1.
- **Wave 6 T-23** is genuinely optional — if user-testing post-Wave 4 shows last-installed-wins isn't causing real pain, defer T-23 to a follow-up. The plumbing in T-16 means shipping T-23 later is a small, isolated UI add.
