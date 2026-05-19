# Glossary Marketplace Specification

**ID:** 043-glossary-marketplace
**Created:** 2026-05-16
**Last revised:** 2026-05-19 (pre-Wave-1 reality check: DB v8, Zod validator, GlossaryEntry extension)
**Status:** Approved — Phase 4 Wave 1 starting
**Related:** [022-glossary-management](../022-glossary-management/spec.md), [025-dictionary-browser](../025-dictionary-browser/spec.md)
**Companion repo:** [deznode/papia-presets](https://github.com/deznode/papia-presets)

---

## Overview

Browseable, installable glossary preset catalog inside Skrebe. Users discover curated domain-specific glossaries from a community catalog, install the ones relevant to their work, and get their entries merged transparently into the effective glossary that drives source highlighting, target autocomplete, and lint annotations.

Catalog content lives in the separate `papia-presets` repo (CC BY-SA 4.0). Skrebe fetches the catalog index at runtime, caches it locally, and installs preset glossaries on demand. The architecture supports custom catalog URLs from day one, so curation disagreements can be resolved by forking rather than mediation.

---

## Stories

- **MKT-001** — Browse a marketplace of community glossary presets
- **MKT-002** — Install a preset with one tap
- **MKT-003** — Uninstall without losing personal glossary entries
- **MKT-004** — See which preset a glossary term came from
- **MKT-005** — Be notified when an installed preset has updates available
- **MKT-006** — On first launch, pick the domains I work in
- **MKT-007** — Use a custom catalog URL (advanced)

---

## Requirements

### FR-001: Catalog Client

**Description:** Fetch and cache the catalog `index.json` from a configurable URL, with graceful offline fallback.
**Acceptance Criteria:**

- [ ] `CatalogClient.fetchIndex()` retrieves `index.json` from the configured URL (default: `https://raw.githubusercontent.com/deznode/papia-presets/main/index.json`)
- [ ] Successful fetches are cached in a Dexie `catalogCache` table with a **24-hour TTL** (default; constant defined in one place)
- [ ] When offline or fetch fails, the cached index is returned with a `stale: true` flag
- [ ] When no cache exists and fetch fails, a typed `CatalogUnavailableError` is thrown
- [ ] Catalog `schemaVersion: 1` is enforced; mismatched versions surface a user-facing "update Skrebe to use this catalog" message

### FR-002: `/marketplace` Route

**Description:** Standalone marketplace page following the `/dictionary` route pattern.
**Acceptance Criteria:**

- [ ] Route `/marketplace` renders the catalog as a card grid
- [ ] Page shell follows existing `/dictionary` and `/settings` patterns (header, breadcrumb, content area)
- [ ] Each card shows: name (with Kriolu name if present), domain badge, entry count, dialect badges, ALUPEC-validated checkmark, install state ("Install" / "Installed" / "Update available"), brief description (1-2 lines, truncated)
- [ ] Featured presets render in a "Recommended" section at the top
- [ ] Empty catalog state shows helpful guidance (catalog URL, link to contribute)
- [ ] Stale-cache banner appears when index is older than 24h and refresh failed
- [ ] Visible **Refresh** button in the marketplace header triggers `CatalogClient.fetchIndex()` bypassing cache; shows spinner during fetch and a toast on success/failure
- [ ] Mobile: card grid collapses to single column; header actions (Refresh, filter toggle) accessible via a compact action row; sticky filter chip strip remains usable on small screens

### FR-002b: Marketplace Mobile Behavior

**Description:** Explicit mobile responsive behavior across the marketplace surface.
**Acceptance Criteria:**

- [ ] Below `md` (768px), card grid switches to single column with full-width cards
- [ ] `PresetDetail` renders as a bottom sheet (drag handle, swipe-to-dismiss) on mobile, side panel on desktop
- [ ] Search bar collapses behind a search icon on mobile; tapping it expands a fullscreen search input
- [ ] Filter chips render in a horizontally scrollable strip on mobile (no wrap)
- [ ] Install button on cards is at least 44×44 touch-target compliant
- [ ] Onboarding domain picker uses 2-column grid on mobile (not 4-column desktop layout)

### FR-003: Preset Detail View

**Description:** Expanded view of a single preset with full metadata before install.
**Acceptance Criteria:**

- [ ] Clicking a card opens a detail panel (bottom sheet on mobile, side panel on desktop)
- [ ] Detail shows: full description, every author with GitHub link, full sources list, dialect coverage, version + updatedAt, minSkrebeVersion if present, tags
- [ ] Preview pane shows the first ~10 entries from `glossary.json` (fetched lazily on detail open)
- [ ] Primary action button reflects state: "Install", "Installed (v1.2.0)", "Update to v1.3.0", "Uninstall"
- [ ] Link to the preset's source files on GitHub (manifestUrl)
- [ ] Mobile bottom sheet: drag handle visible, swipe-down or ESC closes, primary action button pinned to the bottom safe-area (above tab bar if visible)
- [ ] Desktop side panel: ESC closes; focus is trapped while open; closing returns focus to the originating card

### FR-004: Search and Filter

**Description:** Filter the catalog by domain, dialect, and free-text search.
**Acceptance Criteria:**

- [ ] Domain filter: chip selector for the domains present in the catalog
- [ ] Dialect filter: chip selector across the dialects represented
- [ ] Text search matches against `name`, `nameKriolu`, `description`, and `tags` (case-insensitive)
- [ ] Filter and search state persists in URL query params (`?q=health&domain=health`)
- [ ] "Installed only" toggle to view currently-installed presets
- [ ] Mobile: search input collapses behind a search icon in the header; tapping it expands a fullscreen overlay search with cancel button
- [ ] Mobile: domain and dialect chips render in a single horizontally-scrollable strip (no wrap), with active filters always visible (selected chips sort to the left)

### FR-005: Install Flow

**Description:** Download a preset's `glossary.json`, validate it, and store it locally.
**Acceptance Criteria:**

- [ ] Tapping "Install" fetches `manifestUrl` and `glossaryUrl` from the catalog entry
- [ ] HTTP responses are size-capped (manifest ≤20 KB, glossary ≤1 MB) and content-type checked before parsing; oversize / `text/html` responses throw `CatalogPayloadError`
- [ ] Downloaded manifest and glossary are validated against the bundled JSON Schemas via `z.fromJSONSchema()` before storage; validation failure shows a typed error toast (`PresetValidationError`)
- [ ] Each preset entry is adopted into text-core's `GlossaryEntry` shape by populating BOTH `targets: string[]` (terms only, preferred first) and the additive `targetMeta` array (full `{term, preferred?, dialect?, register?}` records); see Constraints → Compatibility
- [ ] On success, an `InstalledPreset` record is written to Dexie with `manifest`, `entries`, `installedAt`, `installedVersion`
- [ ] minSkrebeVersion check: if the running app version is older, install is blocked with a clear "update Skrebe to install this preset" message
- [ ] Install button shows a loading state during fetch; the rest of the UI remains interactive
- [ ] Mobile: Install button is ≥44×44 touch target; error/success toasts appear above the keyboard / tab bar and auto-dismiss after 4s
- [ ] Mobile: in-flight install state is preserved if the user navigates away and back (install does not silently abort)

### FR-006: `installedPresets` Storage

**Description:** New Dexie tables in schema v8 with safe migration. (Note: current Dexie schema is v7; this spec lands as v8. Earlier draft of this spec said v5 — the codebase has moved on since the draft was written.)
**Acceptance Criteria:**

- [ ] `installedPresets` and `catalogCache` tables added in Dexie v8
- [ ] `installedPresets` indexed on `id, manifest.domain, installedAt`; `catalogCache` keyed on `url` (string)
- [ ] v8 migration re-declares ALL six existing tables — `bundles, userWords, globalGlossary, wordCorrections, translationMemory, dirHandles` — to prevent data loss (per Dexie's deletion rules and the same convention that governed v3–v7)
- [ ] No `upgrade()` callback needed (new tables only; existing rows pass through unchanged)
- [ ] `InstalledPresetService` provides `install()`, `uninstall()`, `getAll()`, `getById()`, `update()`, `count()`
- [ ] Existing data in all prior tables survives the v8 upgrade (verified via Playwright migration test against a seeded v7 database)

### FR-007: Uninstall Flow

**Description:** Remove an installed preset without affecting the user's personal glossary entries.
**Acceptance Criteria:**

- [ ] Uninstall button shows a confirmation: "Uninstall <name>? Your personal glossary entries will not be affected."
- [ ] On confirm, the `InstalledPreset` record is deleted from Dexie
- [ ] The effective glossary recomputes immediately; entries from the uninstalled preset disappear from highlights and autocomplete
- [ ] User's `globalGlossary` and `bundle.glossary` entries are untouched
- [ ] Uninstall is reversible by re-installing from the marketplace (entries are re-fetched, not restored from a trash state — this is fine because presets are content-addressed by id+version)

### FR-008: Four-Layer Effective Glossary

**Description:** Extend `useEffectiveGlossary` to merge presets in addition to global and per-bundle entries.
**Acceptance Criteria:**

- [ ] Single `useLiveQuery` reads `installedPresets`, `globalGlossary`, and the active bundle's glossary atomically
- [ ] Merge order (later wins on duplicate `source` key, case-insensitive): installed presets → global glossary → per-bundle glossary
- [ ] **Default within preset layer:** when multiple installed presets define the same source term, the most recently installed wins (last-installed-wins)
- [ ] **Explicit override (FR-008b):** when the user has set an explicit preset priority list, that order takes precedence over install order
- [ ] Each merged entry carries `_origin` metadata: `{ kind: 'preset' | 'global' | 'bundle', presetId?, presetName? }` for UI attribution
- [ ] Preset-origin entries preserve their `targetMeta` (per-target `dialect` and `register`) through the merge so the GlossaryPanel and source-editor tooltips can surface it; global/bundle entries leave `targetMeta` undefined as today
- [ ] No double re-renders observed when any of the three sources changes (verified with React DevTools profiler)

### FR-008b: Optional Preset Priority Override

**Description:** Settings → Advanced surface for users who need stable, explicit precedence between installed presets (escape hatch for last-installed-wins surprises).
**Acceptance Criteria:**

- [ ] Settings → Advanced has a "Preset priority" section, visible only when ≥2 presets are installed
- [ ] Renders a reorderable list of installed presets (drag handle on desktop, up/down arrows on mobile, also fully keyboard-accessible)
- [ ] Top of the list = highest priority (wins on conflict); bottom = lowest
- [ ] Priority order persists in `SettingsService` as `presetPriorityOrder: string[]` (array of preset IDs)
- [ ] When `presetPriorityOrder` is empty/unset → behavior falls back to last-installed-wins
- [ ] When set, `useEffectiveGlossary` iterates presets in the user-defined order (lowest priority first so highest overwrites in Map.set) instead of by `installedAt`
- [ ] Uninstalling a preset removes it from `presetPriorityOrder`; installing a new preset appends to the bottom (preserves user intent: new install = lowest until they reorder)
- [ ] A "Reset to install order" button clears `presetPriorityOrder`

### FR-009: Conflict Attribution UI

**Description:** Show which source each glossary entry came from in the GlossaryPanel.
**Acceptance Criteria:**

- [ ] Each row in GlossaryPanel shows a small badge: "Global", "This document", or `<preset-name>` (truncated if long)
- [ ] Badge color is muted; semantic but not visually loud
- [ ] Hovering the badge shows full preset metadata (name, version, install date); when the entry's `targetMeta` carries a `dialect` or `register`, the tooltip also surfaces these (e.g. "santiago · formal")
- [ ] Entries from presets are read-only in the panel; editing surfaces a "This entry comes from <preset>. Override in this document?" prompt that creates a per-bundle entry shadowing the preset
- [ ] Source editor tooltip (existing yellow/blue/red coverage badges) also shows preset origin

### FR-010: Update Detection

**Description:** Compare installed versions against the catalog and surface available updates.
**Acceptance Criteria:**

- [ ] On marketplace page load (and once per app launch), compare each `InstalledPreset.installedVersion` against the catalog's `latestVersion` for the same id
- [ ] When `latestVersion > installedVersion` (semver compare), the preset card shows "Update available" with the new version number
- [ ] A small badge on the Marketplace navigation item shows the count of available updates
- [ ] Updates are never applied silently or automatically

### FR-011: Update Flow

**Description:** Replace an installed preset's entries with the new version, on user confirmation.
**Acceptance Criteria:**

- [ ] Tapping "Update" shows a diff preview: entries added, entries removed, entries with changed preferred targets (count summary, not full entry list)
- [ ] On confirm, the new `glossary.json` is fetched, validated, and replaces the existing `InstalledPreset.entries` atomically; `installedVersion` is updated to the new version
- [ ] On failure (network, validation), the existing install remains untouched; an error toast explains what went wrong
- [ ] User's per-bundle entries that shadow preset entries are preserved across updates
- [ ] Mobile: Update dialog renders as a full-height sheet with the diff summary at the top and the action buttons pinned to the bottom safe-area

### FR-012: First-Run Onboarding

**Description:** Optional one-screen flow on first launch that asks which domains the user works in and installs corresponding presets.
**Acceptance Criteria:**

- [ ] Onboarding step appears once, after sign-in (or on first launch for anonymous users), before the main editor
- [ ] Presents a multi-select of domains derived from the catalog's `domains` array
- [ ] "Skip" option is always visible and equally weighted with "Continue"
- [ ] On Continue, the **catalog-featured** preset (if any) for each selected domain is installed (one per domain)
- [ ] After install completes, the onboarding success screen shows a "X more <domain> preset(s) available — Browse marketplace" link for each domain that has additional non-featured presets in the catalog; tapping it deep-links to `/marketplace?domain=<domain>`
- [ ] If a selected domain has zero featured presets, surface a non-blocking note ("No featured preset for <domain> yet; browse marketplace to install one") and skip the install for that domain
- [ ] Onboarding completion is tracked in `SettingsService` as `marketplaceOnboardedAt`; never shown again once set
- [ ] Settings has a "Re-run marketplace onboarding" action for users who want to redo the flow
- [ ] Mobile: domain picker uses 2-column grid (vs 4-column desktop); "Skip" and "Continue" buttons stack vertically and stretch to full width

### FR-013: Custom Catalog URL

**Description:** Allow users to point Skrebe at a non-default catalog.
**Acceptance Criteria:**

- [ ] Settings → Advanced section has a "Catalog URL" field with the default value visible and editable
- [ ] Saving a custom URL validates that the response parses as catalog `schemaVersion: 1`; invalid responses show an inline error and don't save
- [ ] Switching catalogs does NOT uninstall currently-installed presets (they remain locally regardless of which catalog they came from)
- [ ] A "Reset to default" button restores the canonical URL
- [ ] When a custom URL is in use, a small "Custom catalog" indicator appears in the marketplace header

### FR-014: Marketplace Navigation

**Description:** Top-level navigation item for the marketplace.
**Acceptance Criteria:**

- [ ] Sidebar shows a "Marketplace" item with an appropriate icon (e.g. `lucide-react` `Store` or `Package`)
- [ ] Item placement: between "My drafts" and "Dictionary" (or following the existing nav order's logical grouping)
- [ ] Update-count badge appears on the item when one or more installed presets have updates available
- [ ] Mobile MobileTabBar includes Marketplace as a top-level destination if there's room, otherwise nested under a "More" overflow

### FR-015: Schema Sync

**Description:** Keep the JSON Schemas in `papia-studio` and `papia-presets` aligned without a runtime dependency, and validate fetched-from-internet payloads against the canonical schemas using the existing Zod 4 dependency (no Ajv).
**Acceptance Criteria:**

- [ ] `packages/text-core/schemas/preset-manifest.schema.json` and `glossary-entry.schema.json` are mirrors of the canonical files in `papia-presets/schema/` (text-core is the _consumer_ side; papia-presets is canonical for these two)
- [ ] `packages/text-core/schemas/catalog-index.schema.json` is **authored canonically in text-core** (no upstream version exists; papia-presets currently expresses the index shape only as a TS interface in `scripts/build-index.ts`); contribute upstream when convenient
- [ ] Each schema carries a header comment with its canonical URL (or "canonical here" for the index schema) and the date the copy was made
- [ ] Schemas are bundled as static JSON imports in text-core; SHA-256 hashes computed at build time and embedded; runtime asserts `crypto.subtle.digest` matches the embedded hash before use (defends against supply-chain tampering between releases)
- [ ] Runtime validation uses `z.fromJSONSchema(schema)` on the bundled schemas, producing Zod validators that run via `safeParse`. No `ajv` / `ajv-formats` dependency added
- [ ] A CI job (`schema-drift.yml`) runs nightly, fetches the two mirrored schemas from `raw.githubusercontent.com/deznode/papia-presets/main/schema/`, and opens (or updates) an issue tagged `schema-drift` if they differ from the local copies (the index schema is excluded — text-core is canonical there)
- [ ] TypeScript types for `IndexEntry`, `PresetManifest`, and `GlossaryFileEntry` are hand-written in `text-core/src/marketplace/types.ts` for stability; the JSON Schema drives _runtime validation only_. (If type generation is desired later, prefer `x-to-zod` codegen over the deprecated `json-schema-to-typescript`/`json-schema-to-zod`.)

---

## Out of Scope (Deferred)

- **MKT-008: Preset ratings or download counts.** Requires a backend; the GitHub-as-catalog architecture has no place to store this without one. Revisit if the catalog moves to a hosted backend.
- **MKT-009: In-app preset authoring + PR submission.** Authors export `.glossary.json` and submit via GitHub web UI. A "submit your own" button in the marketplace links to the PR template; no client-side PR creation.
- **MKT-010: Preset translations (non-English source).** Catalog supports `sourceLanguage: pt` in schema but UI defaults to English. Add a source-language filter when there's demand.
- **MKT-011: Private/team catalogs.** Custom catalog URL covers the technical mechanism; productizing it for orgs (auth, member management) is a separate workstream.
- **MKT-012: Preset dependencies.** A preset could in principle depend on another (e.g. "clinical-detail" extends "health-basic"). Adds complexity; defer until two real presets demand it.

---

## Constraints

### Performance

- Catalog fetch must complete within 2s on a typical connection; the marketplace shows a skeleton during fetch, never a blocking spinner
- The four-layer effective glossary merge must remain within the existing 300ms debounce budget; no measurable regression in lint annotation latency
- Glossary panel rendering with 500+ merged entries (large installed catalog scenario) must stay smooth — virtualize the list if it isn't already

### Compatibility

- Dexie v5 migration re-declares all existing tables (per Dexie's deletion rules); existing bundles, user words, global glossary entries, and word corrections survive
- The existing GlossaryEntry shape used in `bundle.glossary` and `globalGlossary` MUST remain unchanged — presets adopt it directly, no schema fork
- `.papia.json` export remains per-bundle-only; installed presets stay device-local (consistent with how `globalGlossary` was handled in spec 022)
- All existing keyboard shortcuts and GlossaryPanel behavior preserved

### Dependencies

- `semver` (^7.6.0) — for version comparison in update detection
- **No** `ajv` / `ajv-formats` (replaced by `z.fromJSONSchema()` on the existing Zod 4.4.3 dependency in text-core; saves ~30 KB gzip and avoids the `unsafe-eval` CSP requirement Ajv brings)
- **No** `json-schema-to-typescript` (TS types are hand-written; the deprecated `json-schema-to-zod` is intentionally avoided — see FR-015 note on `x-to-zod` as a future option)
- Catalog URL must be CORS-permissive for `raw.githubusercontent.com` (default URL is; custom URLs are user responsibility). Repo `deznode/papia-presets` was made public so unauthenticated raw fetch resolves

### Fetch-from-internet hardening (applies to FR-001 and FR-005)

- **Payload size caps before parse:** index ≤200 KB, manifest ≤20 KB, glossary ≤1 MB. Read response as text, check `text.length` against the cap, then `JSON.parse`. Oversize responses throw `CatalogPayloadError` / `PresetPayloadError`
- **Content-type sanity:** raw.githubusercontent.com returns `text/plain`. Accept `text/plain` and `application/json`; reject `text/html` (typically a GitHub error page rendered for missing files)
- **No `dangerouslySetInnerHTML` anywhere in marketplace UI** — preset text is always React-escaped (matches existing risk mitigation)
- **Schema validation before any IndexedDB write** — `safeParse` result must succeed before `db.put`; nothing unvalidated reaches storage
- **Bundled schema integrity:** SHA-256 of each bundled schema is computed at text-core build time and embedded; runtime asserts the hash matches before constructing the validator (cf. FR-015)

### Architecture Constraints

- Single `useLiveQuery` for the four-layer merge — extending the existing hook, not adding parallel hooks (same rationale as spec 022)
- Catalog cache lives in IndexedDB, not localStorage — consistent with the rest of the app's local-first storage policy
- `InstalledPreset` records are self-contained (full manifest + entries embedded) — no foreign keys into the catalog, so a preset that's later removed from the catalog continues to function locally
- Schemas in `text-core/schemas/` are copies (for manifest + glossary-entry) or canonical (for catalog-index); drift on the mirrored pair is caught by CI, not prevented by tooling
- **`GlossaryEntry` extension, not fork:** text-core's existing `GlossaryEntry { source, targets: string[], policy, ... }` is _additively extended_ with an optional `targetMeta?: Array<{term, preferred?, dialect?, register?}>`. Callers that only consume `targets[]` continue to work. Install flow populates both fields from preset payloads; export omits `targetMeta` so `.papia.json` exports remain wire-compatible
- **Preset dialect taxonomy is distinct from text-core `Dialect`:** the catalog schemas use island-level dialects (`santiago, sao-vicente, fogo, santo-antao, brava, maio, boavista, sal, mixed`) while text-core's `Dialect = 'badiu' | 'sanpajudu' | 'common'` groups them. A `PresetDialect` type and a `presetDialectToDialect()` mapping live in `text-core/src/marketplace/`; UI displays island-level dialects, ALUPEC linter consumes the grouped form

---

## Resolved Decisions

These were Open Questions in the draft spec; resolved during Phase 1 revision (2026-05-19) and the pre-Wave-1 codebase-reality check (2026-05-19).

1. **Conflict precedence between presets — Hybrid.** Default is last-installed-wins (FR-008). Settings → Advanced surfaces an optional explicit "Preset priority" list (FR-008b) as an escape hatch when the default behavior surprises power users. The priority list is hidden until ≥2 presets are installed, keeping the default experience zero-friction.

2. **Stale catalog TTL — 24 hours.** Default TTL is 24h (FR-001), with a visible Refresh button in the marketplace header (FR-002) as the user-facing escape hatch for "get fresh data now". Rationale: catalog content is curated and low-velocity, target audience includes low-connectivity users, and the Refresh button makes manual freshness reachable in one tap. Not exposed as a setting — one place to know, fewer knobs.

3. **Onboarding install strategy — Featured + "more available" link.** On Continue, install the catalog-featured preset per selected domain. The onboarding success screen surfaces "X more <domain> preset(s) available — Browse marketplace" links per domain that has additional presets (FR-012), deep-linking to `/marketplace?domain=<domain>`. Keeps the one-tap flow, but doesn't hide that more exists.

4. **Schema validation — `z.fromJSONSchema()`, not Ajv.** Validate manifest and glossary payloads at runtime via Zod 4's `z.fromJSONSchema()` (added in Zod 4.3, December 2025) applied to the bundled JSON Schemas. Rationale: Zod is already in the bundle for `papia.config.json` / `papia.glossary.json` / `papia.tm.json` parsing; adding Ajv would cost ~30 KB gzip _and_ require `unsafe-eval` in our CSP. The mirrored JSON Schemas remain the source of truth — papia-presets' CI continues to use Ajv as before. (Research cached at `~/.claude/plugins/research/entries/json-schema-runtime-validation-...`.)

5. **GlossaryEntry — extended, not forked.** text-core's `GlossaryEntry { source, targets: string[], policy }` is preserved and additively extended with an optional `targetMeta?: Array<{term, preferred?, dialect?, register?}>`. The catalog schema's richer per-target shape (preferred-flag, dialect, register) is carried in `targetMeta`; the existing flat `targets[]` is populated in parallel so the rest of the codebase (linter, source highlights, autocomplete, export) keeps working unchanged. `targetMeta` is excluded from `.papia.json` export so the wire format is unaffected.

6. **Dexie target version — v8.** The draft spec referenced "Dexie v5" because v4 was the latest at the time of writing. By 2026-05-19 the codebase had landed v5 (translationMemory), v6 (bundles `archived` index), and v7 (`dirHandles`). This spec lands as v8 and re-declares all six existing tables. T-08 is a `migration-v7-to-v8` Playwright test.

7. **Index schema authoring — canonical in text-core.** No `index.schema.json` exists in papia-presets today (the index shape is expressed only as a TS interface in `scripts/build-index.ts`). text-core writes `catalog-index.schema.json` as the canonical source; papia-presets receives it via PR when convenient. This is the inverse of the manifest/glossary direction but is the only consistent place to put it until the upstream repo wants to own it.
