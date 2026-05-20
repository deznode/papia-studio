# Glossary Marketplace — Tasks

**Spec:** 043-glossary-marketplace
**Plan:** [plan.md](./plan.md)
**Last revised:** 2026-05-19 (Waves 5+6 — every task landed; T-19..T-23 COMPLETED via hybrid parallel/sequential dispatch)
**Total Tasks:** 25 (was 23; +T-02b integrity hashes, +T-02c index schema; T-22 simplified)
**Estimated Effort:** ~58-90 hours

Effort scale: XS (<1h), S (1-2h), M (2-4h), L (4-8h), XL (8-16h)

---

## Wave 1: Foundation (text-core + storage layer)

### T-01: Define marketplace types

**Type:** feature
**Priority:** P1
**Effort:** M (2-4h)
**Status:** COMPLETED (2026-05-19)
**Dependencies:** none
**Files:** `packages/text-core/src/marketplace/types.ts`, `packages/text-core/src/marketplace/dialect-map.ts`, `packages/text-core/src/marketplace/preset-glossary.ts`, `packages/text-core/src/glossary.ts`, `packages/text-core/src/index.ts`

#### Description

Define TypeScript types for the catalog index, preset manifests, installed presets, and the preset-side dialect taxonomy. Additively extend the existing `GlossaryEntry` type with an optional `targetMeta` field so the catalog's richer per-target shape can flow through without forking. Hand-write all of these — the JSON Schemas drive _runtime validation only_ (per Resolved Decision 4 in spec.md).

#### Acceptance Criteria

- [ ] `CatalogIndex` type matches the real `index.json` shape: `schemaVersion`, `generatedAt`, **`catalogName`**, **`catalogVersion`**, `domains: string[]`, `presets: IndexEntry[]`
- [ ] `IndexEntry` type matches per-preset entries: `id, name, nameKriolu?, description, domain`, **`latestVersion`** (not `version`), `entryCount, dialects, sourceLanguage, targetLanguage, authors, alupecValidated, **featured**, minSkrebeVersion?, tags, **manifestUrl**, **glossaryUrl**, updatedAt`
- [ ] `PresetManifest` type matches the real `manifest.json` shape (verbatim from `preset-manifest.schema.json`): includes `schemaVersion, id, name, nameKriolu?, description, domain, version, license, entryCount, dialects?, sourceLanguage, targetLanguage, authors, maintainers?, sources, alupecValidated?, createdAt, updatedAt, minSkrebeVersion?, tags?`
- [ ] `GlossaryFileEntry` type matches the preset's on-disk entry shape from `glossary-entry.schema.json`: `id?, source, targets: Array<{term, preferred?, dialect?, register?}>, policy, notes?, partOfSpeech?, context?`
- [ ] `PresetDialect` enum type matches the schema's island-level set: `'santiago' | 'sao-vicente' | 'fogo' | 'santo-antao' | 'brava' | 'maio' | 'boavista' | 'sal' | 'mixed'` — distinct from text-core's `Dialect`
- [ ] `dialect-map.ts` exports `presetDialectToDialect(d: PresetDialect): Dialect` — sotavento islands (santiago, fogo, brava, maio) → `badiu`; barlavento islands (sao-vicente, santo-antao, sal, boavista) → `sanpajudu`; `mixed` → `common`
- [ ] `text-core/src/glossary.ts` `GlossaryEntry` is additively extended with `targetMeta?: Array<{term: string; preferred?: boolean; dialect?: PresetDialect; register?: 'formal'|'neutral'|'informal'|'slang'}>` — no breaking change to existing consumers
- [ ] `preset-glossary.ts` exports `adoptPresetEntry(entry: GlossaryFileEntry, preset: PresetManifest): GlossaryEntry` — populates `targets: string[]` (preferred first, then remaining), `targetMeta` (full rich array), `source`, `policy`, `context?` (from `entry.context`), `notes? (from entry.notes)`, `id` (entry.id or derived from `preset.id + source`)
- [ ] `InstalledPreset` type: `{ id: string; manifest: PresetManifest; entries: GlossaryEntry[]; installedAt: number; installedVersion: string }`
- [ ] Typed-error family exported: `CatalogUnavailableError`, `CatalogPayloadError`, `CatalogSchemaVersionError`, `CatalogParseError`, `CatalogIntegrityError`, `PresetValidationError` — all extending a base `MarketplaceError` for `instanceof` discrimination
- [ ] All types + error classes exported from the text-core barrel
- [ ] Type-level test: a synthetic IndexEntry/PresetManifest fixture compiles cleanly and matches a real fetched payload (use one of the `papia-presets/_example` files)

#### Technical Notes

Use TypeScript discriminated unions sparingly here — these are open object types that may gain fields when the upstream schema evolves. Mark `additionalProperties: false`-equivalent in tests via spread comparisons rather than `Exact<T>` gymnastics. The CI drift check will catch new fields in the upstream JSON Schemas; you don't need to detect them at the type level.

---

### T-02: Mirror JSON Schemas from papia-presets

**Type:** task
**Priority:** P1
**Effort:** XS (<1h)
**Status:** COMPLETED (2026-05-19)
**Dependencies:** none
**Files:** `packages/text-core/schemas/preset-manifest.schema.json`, `packages/text-core/schemas/glossary-entry.schema.json`, `packages/text-core/schemas/HEADER.md`

#### Description

Copy the two canonical JSON Schemas from `papia-presets/schema/` into text-core verbatim. Add a `HEADER.md` documenting that these are mirrors and where the canonical source lives.

#### Acceptance Criteria

- [ ] `preset-manifest.schema.json` is a byte-for-byte copy of `https://raw.githubusercontent.com/deznode/papia-presets/main/schema/preset-manifest.schema.json` (the repo is public; verify with `curl -s <url> | diff - packages/text-core/schemas/preset-manifest.schema.json`)
- [ ] `glossary-entry.schema.json` is a byte-for-byte copy of the corresponding canonical file
- [ ] `HEADER.md` lists the canonical URL for each mirrored schema, the date the copy was made, and a one-line "this is the consumer side; CI drift check in `schema-drift.yml` will fail if these diverge"
- [ ] Schemas are imported as JSON modules in `validators.ts` (no inline `JSON.parse`); TypeScript config already allows `resolveJsonModule`

---

### T-02b: Build-time SHA-256 integrity for bundled schemas

**Type:** task
**Priority:** P1
**Effort:** S (1-2h)
**Status:** COMPLETED (2026-05-19)
**Dependencies:** [T-02, T-02c]
**Files:** `packages/text-core/scripts/build-schema-integrity.mjs`, `packages/text-core/schemas/integrity.json`, `packages/text-core/package.json`

#### Description

Compute SHA-256 hashes of each bundled schema at text-core build time and emit `schemas/integrity.json` mapping filename → hex digest. `validators.ts` (T-03) asserts the runtime hash matches before constructing the validator — defends against supply-chain tampering between Skrebe releases.

#### Acceptance Criteria

- [ ] `scripts/build-schema-integrity.mjs` reads each `schemas/*.schema.json`, computes `sha256` via Node's `crypto.createHash`, and writes `schemas/integrity.json` with shape `{ "<filename>": "<hex>" }`
- [ ] `package.json` `build` script invokes the integrity script before `tsc` so `integrity.json` is up-to-date on every build
- [ ] `integrity.json` is committed (not gitignored) so consumers see the same hashes as CI
- [ ] Running the script twice in succession produces no diff (deterministic ordering)

---

### T-02c: Author canonical catalog-index.schema.json in text-core

**Type:** task
**Priority:** P1
**Effort:** S (1-2h)
**Status:** COMPLETED (2026-05-19)
**Dependencies:** [T-01]
**Files:** `packages/text-core/schemas/catalog-index.schema.json`, `packages/text-core/schemas/HEADER.md`

#### Description

papia-presets has no `index.schema.json` today (the IndexEntry shape lives only as a TS interface in `scripts/build-index.ts`). Author the canonical JSON Schema here in text-core; contribute upstream as a separate PR when convenient. The `HEADER.md` is updated to note that the index schema is canonical here, not mirrored.

#### Acceptance Criteria

- [ ] `catalog-index.schema.json` declares draft 2020-12, `$id` placeholder (`https://raw.githubusercontent.com/deznode/papia-presets/main/schema/index.schema.json`)
- [ ] Schema matches the actual `index.json` shape from the live repo: `schemaVersion: 1` const, `generatedAt` (ISO date-time string), `catalogName, catalogVersion, domains: string[]`, `presets: IndexEntry[]`
- [ ] `IndexEntry` definition uses `$defs` and matches T-01's TS shape exactly (incl. `latestVersion`, `featured`, `manifestUrl`, `glossaryUrl`)
- [ ] Schema rejects extra unknown top-level fields (`additionalProperties: false`) but allows future-safe additions inside `IndexEntry` (debate: `additionalProperties: true` for IndexEntry to support upstream evolution? Recommend `false` and rev `schemaVersion` on changes — matches how manifest schema is locked)
- [ ] Round-trips: validating the real fetched `https://raw.githubusercontent.com/deznode/papia-presets/main/index.json` against this schema succeeds in a test
- [ ] `HEADER.md` updated to note "canonical here" for this file

---

### T-03: CatalogClient with z.fromJSONSchema validation + hardening

**Type:** feature
**Priority:** P1
**Effort:** M (2-4h)
**Status:** COMPLETED (2026-05-19)
**Dependencies:** [T-01, T-02, T-02b, T-02c]
**Files:** `packages/text-core/src/marketplace/catalog-client.ts`, `packages/text-core/src/marketplace/validators.ts`, `packages/text-core/src/marketplace/constants.ts`

#### Description

`fetchIndex(url)` function that GETs the catalog index, size-caps and content-type-checks the response, validates it via `z.fromJSONSchema(catalogIndexSchema)` (Zod 4.4.3+, `z.fromJSONSchema` added in 4.3, December 2025), and returns a typed `CatalogIndex` or throws one of the typed errors from T-01. The validator module (`validators.ts`) asserts SHA-256 integrity of each bundled schema against `integrity.json` (from T-02b) at module load before constructing any validator.

#### Acceptance Criteria

- [ ] `fetchIndex(url: string): Promise<CatalogIndex>`
- [ ] `validators.ts` exports `catalogIndexValidator`, `presetManifestValidator`, `glossaryFileValidator` — each built once via `z.fromJSONSchema(schema)` and reused
- [ ] On `validators.ts` module load: each schema's runtime SHA-256 (`crypto.subtle.digest('SHA-256', ...)` or Node's `crypto` in tests) is compared against `integrity.json`; mismatch throws `CatalogIntegrityError`
- [ ] `fetchIndex` reads the response as text, asserts `text.length <= MAX_INDEX_BYTES` (200 KB) before `JSON.parse`; oversize throws `CatalogPayloadError`
- [ ] `fetchIndex` checks `response.headers.get('content-type')`; rejects `text/html` (`CatalogPayloadError`); accepts `text/plain` (raw.githubusercontent.com default) and `application/json`
- [ ] Validator failure throws `CatalogParseError` carrying the Zod issue path for debuggability
- [ ] Schema version mismatch (parsed `schemaVersion !== 1`) throws `CatalogSchemaVersionError` with both the catalog's version and the expected version
- [ ] Network failure (fetch throws, response.ok === false) throws `CatalogUnavailableError` with the underlying cause
- [ ] No retries at this layer — caller decides (T-07's `CatalogCacheService` handles cache fallback)
- [ ] `constants.ts` exports `MAX_INDEX_BYTES`, `MAX_MANIFEST_BYTES`, `MAX_GLOSSARY_BYTES`, `DEFAULT_CATALOG_URL = 'https://raw.githubusercontent.com/deznode/papia-presets/main/index.json'`
- [ ] Unit test: real fetched `index.json` round-trips; tampered payload (e.g. `schemaVersion: 2`) throws the right typed error
- [ ] **No** `ajv` / `ajv-formats` import anywhere

---

### T-04: Version comparison helpers

**Type:** feature
**Priority:** P1
**Effort:** XS (<1h)
**Status:** COMPLETED (2026-05-19)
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

### T-05: Dexie v8 migration with installedPresets and catalogCache

**Type:** feature
**Priority:** P1
**Effort:** M (2-4h)
**Status:** COMPLETED (2026-05-19)
**Dependencies:** [T-01]
**Files:** `packages/skrebe-web/src/lib/storage/db.ts`

#### Description

Add `installedPresets` and `catalogCache` tables in Dexie **v8** (current schema is v7 — adds `dirHandles`; v5 added `translationMemory`; v6 added `bundles.archived` index). Re-declare ALL six existing tables in the v8 stores() call to prevent data loss. New tables only — no `upgrade()` callback needed.

#### Acceptance Criteria

- [ ] v8 schema declared with all eight stores: `bundles, userWords, globalGlossary, wordCorrections, translationMemory, dirHandles, installedPresets, catalogCache`
- [ ] Each prior store carries the same index definition it had in v7 (don't accidentally drop indexes)
- [ ] `installedPresets` indexed on `id, manifest.domain, installedAt`
- [ ] `catalogCache` keyed on `url` (string) with secondary `fetchedAt` index for TTL queries
- [ ] No `upgrade()` callback (new tables only; existing rows pass through untouched)
- [ ] TypeScript Dexie table declarations updated on `BundleDatabase` (`installedPresets!: Table<InstalledPreset, string>`, `catalogCache!: Table<CatalogCacheEntry, string>`)
- [ ] Existing tests still pass; the v8 migration runs once on app load and is idempotent on subsequent loads

---

### T-06: InstalledPresetService

**Type:** feature
**Priority:** P1
**Effort:** M (2-4h)
**Status:** COMPLETED (2026-05-19)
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
**Status:** COMPLETED (2026-05-19)
**Dependencies:** [T-03, T-05]
**Files:** `packages/skrebe-web/src/lib/storage/catalog-cache.ts`, `packages/text-core/src/marketplace/constants.ts` (additive — T-03 creates this file; T-07 adds the TTL constant if not already present)

#### Description

TTL-aware caching for catalog index responses. TTL is **24h** by spec (FR-001), defined as a single exported constant `CATALOG_CACHE_TTL_MS` in `text-core/src/marketplace/constants.ts`. The cache reads/writes against the `catalogCache` table added in T-05.

#### Acceptance Criteria

- [ ] `CATALOG_CACHE_TTL_MS` exported from `text-core/src/marketplace/constants.ts` = `24 * 60 * 60 * 1000`
- [ ] `CatalogCacheEntry` type in storage: `{ url: string; index: CatalogIndex; fetchedAt: number }` (`url` is the Dexie keyPath)
- [ ] `CatalogCacheService.get(url: string): Promise<{ index: CatalogIndex; fetchedAt: number; stale: boolean } | null>`
- [ ] `set(url: string, index: CatalogIndex): Promise<void>` — stamps with `Date.now()`
- [ ] `clear(url?: string)` — clear one or all entries
- [ ] `get()` returns `stale: true` when `Date.now() - fetchedAt > CATALOG_CACHE_TTL_MS`
- [ ] Returns `null` (not a stale fallback) when no entry exists for the URL
- [ ] All methods async; error handling via thrown typed errors (no silent failure)

---

### T-08: Dexie v7→v8 migration test

**Type:** test
**Priority:** P1
**Effort:** M (2-4h)
**Status:** COMPLETED (2026-05-19)
**Dependencies:** [T-05, T-06]
**Files:** `packages/skrebe-web/e2e/migration-v7-to-v8.spec.ts`

#### Description

Playwright test that seeds a v7 database with realistic data across every existing table, triggers the v8 upgrade via app load, and asserts every record is intact and the new tables are present and empty.

#### Acceptance Criteria

- [ ] Seeds at least 2 records per existing table: `bundles, userWords, globalGlossary, wordCorrections, translationMemory, dirHandles` (10+ records total). Use a stable IDB-direct seeding pattern that bypasses the app's Dexie singleton (so we control the schema version)
- [ ] Loads the Skrebe app — triggers the v8 upgrade
- [ ] Asserts every seeded record is present and field-equal to the seed
- [ ] Asserts `installedPresets` and `catalogCache` tables exist and have `count() === 0`
- [ ] Asserts no `upgrade()` callback fired (no data transforms expected)
- [ ] Runs in CI on every PR that touches `db.ts` (workflow filter)

---

## Wave 2: Marketplace Read-Only

### T-09: useCatalog hook

**Type:** feature
**Priority:** P1
**Effort:** M (2-4h)
**Status:** COMPLETED (2026-05-19)
**Dependencies:** [T-03, T-07]
**Files:** `packages/skrebe-web/src/hooks/useCatalog.ts`, `packages/skrebe-web/src/hooks/useCatalog.test.ts`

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
**Status:** COMPLETED (2026-05-19)
**Dependencies:** [T-09]
**Files:** `packages/skrebe-web/src/app/(app)/marketplace/page.tsx`, `packages/skrebe-web/src/components/Marketplace/RefreshButton.tsx`, `packages/skrebe-web/src/components/Marketplace/MarketplacePage.tsx`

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
**Status:** COMPLETED (2026-05-19)
**Dependencies:** [T-10]
**Files:** `packages/skrebe-web/src/components/Marketplace/PresetCard.tsx`, `packages/skrebe-web/src/hooks/useInstalledPresets.ts`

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
**Status:** COMPLETED (2026-05-19)
**Dependencies:** [T-10, T-11]
**Files:** `packages/skrebe-web/src/components/Marketplace/PresetSearchBar.tsx`, `packages/skrebe-web/src/components/Marketplace/DomainFilterChips.tsx` (also exports `DialectFilterChips`)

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
**Status:** COMPLETED (2026-05-19)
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
**Status:** COMPLETED (2026-05-19)
**Dependencies:** [T-06, T-13]
**Files:** `packages/skrebe-web/src/services/installFlow.ts`, `packages/skrebe-web/src/services/installFlow.test.ts`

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
**Status:** COMPLETED (2026-05-19)
**Dependencies:** [T-14]
**Files:** `packages/skrebe-web/src/components/Marketplace/InstallButton.tsx`, `packages/skrebe-web/src/components/Marketplace/UninstallDialog.tsx`, `packages/skrebe-web/src/components/Marketplace/InstallButton.test.tsx`, `packages/skrebe-web/src/components/Marketplace/PresetDetail.tsx` (modified — placeholder → InstallButton)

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
**Status:** COMPLETED (2026-05-19)
**Dependencies:** [T-06]
**Files:** `packages/skrebe-web/src/hooks/useEffectiveGlossary.ts`, `packages/skrebe-web/src/hooks/usePresetPriorityOrder.ts`, `packages/skrebe-web/src/services/settingsService.ts`, `packages/skrebe-web/src/lib/storage/user-preferences.ts`, `packages/skrebe-web/src/lib/storage/db.ts` (v9), `packages/skrebe-web/src/components/GlossaryPanel.tsx` (minimal), `packages/skrebe-web/src/app/(app)/editor/[id]/page.tsx` (consumer updates)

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
**Status:** COMPLETED (2026-05-19)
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
**Status:** COMPLETED (2026-05-19)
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
**Status:** COMPLETED (2026-05-19)
**Dependencies:** [T-04, T-09, T-15]
**Files:** `packages/skrebe-web/src/hooks/useAvailableUpdates.ts`, `packages/skrebe-web/src/hooks/useAvailableUpdates.test.ts`, `packages/skrebe-web/src/components/Marketplace/UpdateDialog.tsx`, `packages/skrebe-web/src/components/Marketplace/UpdateDialog.test.tsx`, `packages/skrebe-web/src/services/installFlow.ts` (extracted `fetchAndValidatePreset`)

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
**Status:** COMPLETED (2026-05-19)
**Dependencies:** [T-14]
**Files:** `packages/skrebe-web/src/app/(app)/marketplace/onboarding/page.tsx`, `packages/skrebe-web/src/app/(app)/marketplace/onboarding/page.test.tsx`, `packages/skrebe-web/src/hooks/useMarketplaceOnboarding.ts`, `packages/skrebe-web/src/services/settingsService.ts` (additive `marketplaceOnboardedAt`), `packages/skrebe-web/src/services/settingsService.test.ts`, `packages/skrebe-web/src/components/Settings/MarketplaceSection.tsx`, `packages/skrebe-web/src/components/Settings/SettingsPage.tsx`, `packages/skrebe-web/src/components/Marketplace/MarketplacePage.tsx` (redirect gate)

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
**Status:** COMPLETED (2026-05-19)
**Dependencies:** [T-09, T-10]
**Files:** `packages/skrebe-web/src/components/Settings/AdvancedSection.tsx`, `packages/skrebe-web/src/components/Settings/AdvancedSection.test.tsx`, `packages/skrebe-web/src/components/Settings/SettingsPage.tsx`, `packages/skrebe-web/src/components/Sidebar.tsx`, `packages/skrebe-web/src/components/__tests__/Sidebar.test.tsx`, `packages/skrebe-web/src/components/MobileTabBar.tsx`, `packages/skrebe-web/src/components/__tests__/MobileTabBar.test.tsx`, `packages/skrebe-web/src/lib/sidebar-nav-items.tsx`, `packages/skrebe-web/src/components/Marketplace/MarketplacePage.tsx` (URL hydration + Custom catalog pill), `packages/skrebe-web/src/components/Marketplace/MarketplacePage.test.tsx`, `packages/skrebe-web/src/services/settingsService.ts` (additive `catalogUrl`), `packages/skrebe-web/src/services/settingsService.test.ts`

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

### T-22: Schema drift CI

**Type:** task
**Priority:** P2
**Effort:** S (1-2h)
**Status:** COMPLETED (2026-05-19)
**Dependencies:** [T-02, T-02b]
**Files:** `.github/workflows/schema-drift.yml`

#### Description

Nightly CI job that fetches the two canonical schemas from `papia-presets` and compares them against the local mirrors in `text-core/schemas/`. On drift, open or update a tracking issue. The integrity hashes in `integrity.json` (T-02b) catch _runtime_ tampering; this workflow catches _authoring_ drift between repos.

Note: TS type generation from JSON Schemas is **not** part of this task. Per Resolved Decision 4 (spec.md), types are hand-written in `types.ts` and the JSON Schemas drive runtime validation only. If type generation is desired later, use `x-to-zod` codegen (the deprecated `json-schema-to-typescript`/`json-schema-to-zod` are intentionally avoided).

#### Acceptance Criteria

- [ ] `.github/workflows/schema-drift.yml` runs on a nightly cron (e.g. `0 7 * * *` UTC) and on `workflow_dispatch`
- [ ] Workflow fetches `https://raw.githubusercontent.com/deznode/papia-presets/main/schema/preset-manifest.schema.json` and `glossary-entry.schema.json`
- [ ] Workflow `diff`s each against the corresponding `packages/text-core/schemas/*.schema.json`
- [ ] `catalog-index.schema.json` is **excluded** from drift comparison (text-core is canonical there)
- [ ] On any non-empty diff: workflow opens (or updates the body of an existing open) issue tagged `schema-drift` with the diff as a fenced code block and a link to the canonical raw URL
- [ ] If schemas match: any open `schema-drift` issue is closed with a "drift resolved" comment
- [ ] Workflow failure surfaces as a red ❌ on the repo's Actions tab; a drift detection is a green ✅ with an issue created (not a workflow failure)

---

### T-23: Preset priority list (Settings → Advanced) — FR-008b

**Type:** feature
**Priority:** P2
**Effort:** M (2-4h)
**Status:** COMPLETED (2026-05-19)
**Dependencies:** [T-06, T-16]
**Files:** `packages/skrebe-web/src/components/Marketplace/PresetPriorityList.tsx`, `packages/skrebe-web/src/components/Marketplace/PresetPriorityList.test.tsx`, `packages/skrebe-web/src/lib/storage/installed-presets.ts` (install/uninstall wired to priority array), `packages/skrebe-web/src/components/Settings/SettingsPage.tsx` (`PresetPriorityList` rendered after `MarketplaceSection`)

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
  T-01 ──┬── T-02c ──┐
         ├── T-03 ◄──┘
         ├── T-04
         └── T-05 ──┬── T-06
                    ├── T-07 (also depends on T-03 for constants)
                    └── T-08 (test, also depends on T-06)
  T-02 ──┬── T-02b ──── T-03
         └── T-03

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
  T-02 + T-02b ──── T-22
  T-06 + T-16 ──── T-23  (preset priority list — wires up FR-008b)
```

## Risk Notes per Wave

- **Wave 1** is the riskiest because of the Dexie migration. Land T-08 (migration test) in the same PR as T-05. The migration is **v7→v8** (not v4→v5 as the original plan said); seed data must cover all six existing tables including `translationMemory` and `dirHandles`.
- **T-02b's integrity hash** is a hard runtime gate: if `validators.ts` can't match the hash, _all_ marketplace functionality breaks at module load. Treat any test failure on this path as a P0.
- **Wave 4** is the integration point — landing T-16 changes behavior for every existing user. Feature-flag it during dogfood if possible. T-16 ships the priority-override _plumbing_ in `useEffectiveGlossary` even though the _UI_ (T-23) is Wave 6 — `presetPriorityOrder` defaults to empty so behavior is unchanged until T-23 lands.
- **Wave 5 T-19** has the trickiest UX work (diff preview). Consider a minimal version first (just count summaries) and iterate.
- **Wave 6 T-22** can be deferred entirely if generated types feel like premature optimization. The manual mirror + CI drift check from T-02 is sufficient for v1.
- **Wave 6 T-23** is genuinely optional — if user-testing post-Wave 4 shows last-installed-wins isn't causing real pain, defer T-23 to a follow-up. The plumbing in T-16 means shipping T-23 later is a small, isolated UI add.
