# Glossary Marketplace Implementation Plan

**Spec:** 043-glossary-marketplace
**Created:** 2026-05-16
**Last revised:** 2026-05-19 (pre-Wave-1 reality check)
**Architecture:** Catalog Client + Local Install Store + Multi-Layer Merge

**Revision notes (2026-05-19):**

- Dexie target bumped v5 → v8 (codebase has landed v5/v6/v7 since this plan was drafted; new tables land at v8 and re-declare all six prior stores).
- Runtime schema validation uses `z.fromJSONSchema()` on the existing Zod 4.4.3 dependency, not Ajv. Saves ~30 KB gzip and avoids the `unsafe-eval` CSP requirement Ajv imposes. (Research: `~/.claude/plugins/research/entries/json-schema-runtime-validation-...`.)
- `GlossaryEntry` is _extended_ (optional `targetMeta`) rather than forked — preserves `targets: string[]` for existing consumers while carrying the catalog schema's richer per-target shape.
- `catalog-index.schema.json` is authored canonically in text-core (papia-presets has no index schema yet; we'll contribute upstream when convenient). The other two schemas remain mirrored copies of canonical upstreams.
- `PresetDialect` (island-level) is introduced as a distinct taxonomy from text-core's `Dialect` (badiu/sanpajudu/common); a mapping helper bridges where needed.
- Fetch-from-internet hardening: payload size caps, content-type sanity check, SHA-256 integrity on bundled schemas. Applies to FR-001 and FR-005 paths.

---

## Overview

Skrebe consumes the `papia-presets` catalog as a runtime artifact. A `CatalogClient` fetches the index from a configurable URL and caches it. An `InstalledPresetService` manages locally-installed presets in a new Dexie table. The existing `useEffectiveGlossary` hook is extended to merge a third layer (installed presets) below the existing global and per-bundle layers. The Marketplace page and detail view are new UI components mirroring the `/dictionary` route pattern.

No backend service is built. No build-time coupling to the catalog repo. Schema alignment between `papia-studio` and `papia-presets` is maintained by mirrored JSON Schemas and a nightly CI drift check.

---

## Technical Architecture

### Component Structure

```
text-core/src/marketplace/
├── types.ts                      ← CatalogIndex, IndexEntry, PresetManifest, InstalledPreset,
│                                   PresetDialect, GlossaryFileEntry (preset on-disk shape),
│                                   targetMeta extension on GlossaryEntry, typed-error family
├── catalog-client.ts             ← fetchIndex with size cap + content-type check + validation
├── validators.ts                 ← Zod validators built from bundled JSON Schemas via
│                                   z.fromJSONSchema(); SHA-256 integrity assert on import
├── preset-glossary.ts            ← adoptPresetEntry(): preset GlossaryFileEntry → text-core
│                                   GlossaryEntry (populates targets[] AND targetMeta)
├── dialect-map.ts                ← PresetDialect ↔ text-core Dialect mapping helper
├── version-compare.ts            ← semver compare helpers (hasUpdate, compareSemver)
├── constants.ts                  ← CATALOG_CACHE_TTL_MS (24h), DEFAULT_CATALOG_URL,
│                                   MAX_INDEX_BYTES, MAX_MANIFEST_BYTES, MAX_GLOSSARY_BYTES
└── index.ts                      ← barrel export

text-core/schemas/
├── preset-manifest.schema.json   ← mirror of papia-presets/schema/ (canonical upstream)
├── glossary-entry.schema.json    ← mirror of papia-presets/schema/ (canonical upstream)
├── catalog-index.schema.json     ← CANONICAL HERE (papia-presets has no upstream version yet)
├── integrity.json                ← generated at build: { filename: sha256hex } for all schemas above
└── HEADER.md                     ← canonical URLs, sync date, and "canonical here" note for the index schema

skrebe-web/src/
├── lib/storage/
│   ├── db.ts                     ← +installedPresets, +catalogCache, v8 migration
│   │                               (re-declares bundles, userWords, globalGlossary,
│   │                                wordCorrections, translationMemory, dirHandles)
│   ├── installed-presets.ts      ← InstalledPresetService (CRUD)
│   └── catalog-cache.ts          ← CatalogCacheService (TTL-aware get/set, 24h)
├── hooks/
│   ├── useCatalog.ts             ← Fetch + cache + stale-flag + refetch
│   ├── useEffectiveGlossary.ts   ← Extended for 4-layer merge w/ priority override
│   ├── useInstalledPresets.ts    ← Reactive list of installed
│   ├── usePresetPriorityOrder.ts ← Reactive priority array from SettingsService
│   └── useAvailableUpdates.ts    ← Cross-references catalog vs installed
├── services/
│   ├── installFlow.ts            ← Fetch glossary.json, validate, install
│   └── settingsService.ts        ← +presetPriorityOrder, +marketplaceOnboardedAt
├── app/marketplace/
│   ├── page.tsx                  ← /marketplace route
│   └── onboarding/page.tsx       ← First-run domain picker + "more available" links
├── components/Marketplace/
│   ├── PresetCard.tsx
│   ├── PresetDetail.tsx          ← Bottom sheet on mobile, side panel on desktop
│   ├── PresetSearchBar.tsx       ← Collapses to icon on mobile
│   ├── DomainFilterChips.tsx     ← Horizontally scrollable strip on mobile
│   ├── InstallButton.tsx
│   ├── UpdateDialog.tsx
│   ├── RefreshButton.tsx         ← Marketplace header action
│   ├── CatalogStaleBanner.tsx
│   └── PresetPriorityList.tsx    ← Reorderable list (drag on desktop, ↑↓ on mobile)
└── components/
    ├── GlossaryPanel.tsx         ← +preset origin badges
    ├── Sidebar.tsx               ← +Marketplace nav item +update badge
    └── SettingsPage.tsx          ← +Advanced: catalog URL, +Advanced: preset priority
```

### Data Flow

```mermaid
graph TD
    subgraph Remote
        GH[papia-presets repo<br/>index.json + glossary.json]
    end

    subgraph Storage [Dexie / IndexedDB]
        CC[catalogCache]
        IP[installedPresets]
        GG[globalGlossary]
        BD[bundles]
    end

    subgraph Hooks
        UC[useCatalog]
        UIP[useInstalledPresets]
        UAU[useAvailableUpdates]
        UEG[useEffectiveGlossary]
    end

    subgraph UI
        MP[/marketplace page/]
        GP[GlossaryPanel]
        SE[Source Editor highlights]
        TE[Target Editor autocomplete]
    end

    GH -->|CatalogClient.fetchIndex| CC
    GH -->|installFlow fetchGlossary| IP
    CC --> UC
    IP --> UIP
    UC --> UAU
    UIP --> UAU
    IP --> UEG
    GG --> UEG
    BD --> UEG
    UC --> MP
    UIP --> MP
    UAU --> MP
    UEG --> GP
    UEG --> SE
    UEG --> TE
```

### Key Files

| File                                              | Purpose                                                                                                                                                                                                                                                                                                                                                                                                                                                                                       |
| ------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `text-core/src/marketplace/types.ts`              | `CatalogIndex` (incl. `catalogName`, `catalogVersion`, `domains`, `presets`), `IndexEntry` (incl. `latestVersion`, `featured`, `manifestUrl`, `glossaryUrl`), `PresetManifest`, `GlossaryFileEntry` (preset on-disk shape), `InstalledPreset`, `PresetDialect`, typed-error family (`CatalogUnavailableError`, `CatalogPayloadError`, `CatalogSchemaVersionError`, `CatalogParseError`, `CatalogIntegrityError`, `PresetValidationError`); additive `targetMeta` extension on `GlossaryEntry` |
| `text-core/src/marketplace/catalog-client.ts`     | `fetchIndex(url)` — size-caps the response, checks content-type, validates via Zod (built from `catalog-index.schema.json`), returns typed `CatalogIndex`                                                                                                                                                                                                                                                                                                                                     |
| `text-core/src/marketplace/validators.ts`         | Builds `manifestValidator`, `glossaryFileValidator`, `indexValidator` via `z.fromJSONSchema()` from bundled JSON; asserts SHA-256 integrity vs `integrity.json` at module load                                                                                                                                                                                                                                                                                                                |
| `text-core/src/marketplace/preset-glossary.ts`    | `adoptPresetEntry(entry, preset)` — projects a `GlossaryFileEntry` (rich `targets: [{term, preferred?, dialect?, register?}]`) into text-core's `GlossaryEntry` (flat `targets: string[]` + optional `targetMeta`)                                                                                                                                                                                                                                                                            |
| `text-core/src/marketplace/dialect-map.ts`        | `presetDialectToDialect(d)` — island-level → `badiu`/`sanpajudu`/`common`. Used by linter integration paths                                                                                                                                                                                                                                                                                                                                                                                   |
| `text-core/src/marketplace/version-compare.ts`    | `hasUpdate(installed, latest): boolean`, `compareSemver(a, b): -1\|0\|1`                                                                                                                                                                                                                                                                                                                                                                                                                      |
| `text-core/src/marketplace/constants.ts`          | `CATALOG_CACHE_TTL_MS = 24 * 60 * 60 * 1000` (24h), `DEFAULT_CATALOG_URL`, `MAX_INDEX_BYTES = 200_000`, `MAX_MANIFEST_BYTES = 20_000`, `MAX_GLOSSARY_BYTES = 1_000_000`                                                                                                                                                                                                                                                                                                                       |
| `text-core/schemas/*.json` + `integrity.json`     | Three JSON Schemas (two mirrored, one canonical here) + build-time SHA-256 manifest                                                                                                                                                                                                                                                                                                                                                                                                           |
| `skrebe-web/src/lib/storage/db.ts`                | Adds `installedPresets` and `catalogCache` tables in **v8**; re-declares all six prior stores (`bundles, userWords, globalGlossary, wordCorrections, translationMemory, dirHandles`)                                                                                                                                                                                                                                                                                                          |
| `skrebe-web/src/lib/storage/installed-presets.ts` | `InstalledPresetService` — CRUD over `installedPresets`                                                                                                                                                                                                                                                                                                                                                                                                                                       |
| `skrebe-web/src/lib/storage/catalog-cache.ts`     | `CatalogCacheService` — TTL-aware get/set with stale fallback (24h TTL)                                                                                                                                                                                                                                                                                                                                                                                                                       |
| `skrebe-web/src/hooks/useCatalog.ts`              | Reactive catalog access: fresh fetch → cache fallback → typed error; exposes `refetch()`                                                                                                                                                                                                                                                                                                                                                                                                      |
| `skrebe-web/src/hooks/useEffectiveGlossary.ts`    | Existing hook, extended to merge `installedPresets` as the lowest-precedence layer, honoring `presetPriorityOrder` when set                                                                                                                                                                                                                                                                                                                                                                   |
| `skrebe-web/src/hooks/usePresetPriorityOrder.ts`  | Reactive read of `SettingsService.presetPriorityOrder`                                                                                                                                                                                                                                                                                                                                                                                                                                        |
| `skrebe-web/src/services/installFlow.ts`          | Orchestrates fetch + validate + InstalledPresetService.install                                                                                                                                                                                                                                                                                                                                                                                                                                |
| `skrebe-web/src/services/settingsService.ts`      | Adds `presetPriorityOrder: string[]` and `marketplaceOnboardedAt: number \| null`                                                                                                                                                                                                                                                                                                                                                                                                             |
| `skrebe-web/src/app/marketplace/page.tsx`         | Marketplace page shell + grid + Refresh button                                                                                                                                                                                                                                                                                                                                                                                                                                                |
| `skrebe-web/src/components/Marketplace/*`         | UI components for the marketplace (PresetCard, PresetDetail, RefreshButton, PresetPriorityList, etc.)                                                                                                                                                                                                                                                                                                                                                                                         |
| `skrebe-web/src/components/GlossaryPanel.tsx`     | Preset origin badges; "override in this document" prompt                                                                                                                                                                                                                                                                                                                                                                                                                                      |
| `skrebe-web/src/components/SettingsPage.tsx`      | +Advanced: catalog URL field; +Advanced: Preset priority list (visible when ≥2 presets installed)                                                                                                                                                                                                                                                                                                                                                                                             |

---

## Effective Glossary Merge (Extended)

The merge is the architectural heart of this spec. Today (post-022), `useEffectiveGlossary` looks roughly like:

```text
useLiveQuery(async () => {
  const [globalEntries, bundle] = await Promise.all([
    db.globalGlossary.toArray(),
    db.bundles.get(documentId),
  ]);
  const merged = new Map(globalEntries.map(e => [normalize(e.source), e]));
  for (const entry of bundle?.glossary ?? []) merged.set(normalize(entry.source), entry);
  return Array.from(merged.values());
}, [documentId]);
```

Post-043, it becomes:

```text
useLiveQuery(async () => {
  const [installed, globalEntries, bundle, priorityOrder] = await Promise.all([
    db.installedPresets.toArray(),
    db.globalGlossary.toArray(),
    db.bundles.get(documentId),
    settingsService.getPresetPriorityOrder(),  // string[] of preset IDs, possibly empty
  ]);

  const merged = new Map<string, GlossaryEntryWithOrigin>();

  // Layer 1: installed presets — order depends on user setting
  const presetsOrdered = orderPresets(installed, priorityOrder);
  // Iterate lowest-priority first so highest-priority overwrites in Map.set
  for (const preset of presetsOrdered) {
    for (const entry of preset.entries) {
      merged.set(normalize(entry.source), {
        ...entry,
        _origin: { kind: 'preset', presetId: preset.id, presetName: preset.manifest.name },
      });
    }
  }

  // Layer 2: global glossary
  for (const entry of globalEntries) {
    merged.set(normalize(entry.source), { ...entry, _origin: { kind: 'global' } });
  }

  // Layer 3: per-bundle (highest priority)
  for (const entry of bundle?.glossary ?? []) {
    merged.set(normalize(entry.source), { ...entry, _origin: { kind: 'bundle' } });
  }

  return Array.from(merged.values());
}, [documentId]);

// orderPresets:
//   - If priorityOrder is empty/unset: return installed sorted ascending by installedAt
//     (oldest-installed first → newest wins → last-installed-wins)
//   - If priorityOrder is set: partition installed into (a) those listed and (b) those not.
//     Order (a) by reversed priorityOrder (last entry in priority = lowest = iterated first).
//     Append (b) sorted by installedAt asc (newly-installed but not yet ordered land at the
//     bottom of the iteration → lowest priority among ordered-set, matching FR-008b).
```

**Why still a single `useLiveQuery`:** Dexie observes every IndexedDB read inside the callback. Any of the three tables changing triggers exactly one re-run, one state update, one re-render. Splitting into three hooks + a `useMemo` would cause intermediate render states and double work. Same rationale as the original spec 022 design.

**Why the priority list overrides install order rather than living alongside:** The priority list is an _escape hatch_. When unset, behavior is purely install-order-driven (the simple default). When set, it fully owns ordering — there's no half-applied state to debug. The hybrid model from spec 022's "Resolved Decisions" makes the default zero-friction and the override predictable.

**Why `_origin` metadata on every entry:** The GlossaryPanel and tooltips need to attribute terms to their source. Carrying origin through the merge avoids a second lookup. The `_origin` field is namespaced with an underscore to signal "not part of the wire format" — it never gets serialized to `.papia.json` exports.

---

## Mobile UX Patterns

Mobile responsive behavior is in scope for v1, not a polish-pass afterthought. Key patterns:

- **Sheet vs panel:** `PresetDetail`, `UpdateDialog`, and any modal-shaped UI render as bottom sheets on mobile (`< md` breakpoint, 768px) and side panels / centered modals on desktop. Sheets have drag handles, swipe-to-dismiss, and pin primary action buttons to the bottom safe-area.
- **Search collapse:** Search input collapses behind an icon on mobile; tapping expands to a fullscreen overlay search with cancel.
- **Chip strips:** Domain and dialect chips are horizontally scrollable on mobile (no wrap). Selected chips sort to the left so active filters are always visible.
- **Touch targets:** Install/Uninstall/Update buttons are ≥44×44 px.
- **Onboarding picker:** 2-column grid on mobile, 4-column on desktop. Skip/Continue buttons stack and stretch on mobile.
- **Priority list reorder:** Drag handles on desktop; up/down arrow buttons on mobile (drag-and-drop is brittle on touch).

These patterns are referenced from individual FR acceptance criteria in spec.md. The components implement them once via responsive Tailwind breakpoints — no separate mobile components.

---

## Implementation Phases

### Phase 1: Foundation (text-core + storage)

Types, schemas mirrored, catalog client with validation, Dexie v5 migration, services for installed presets and catalog cache. No UI yet. Testable in isolation.

### Phase 2: Marketplace Read-Only

The `/marketplace` route renders the catalog. Browse, search, filter, view details, **Refresh button**. No install yet — every preset shows a disabled "Install" button. This phase validates the catalog fetch and rendering before touching effective glossary. Mobile patterns (sheet detail, scrollable chips, search collapse) land here since this is the first user-facing UI.

### Phase 3: Install / Uninstall

Install flow end-to-end: button → fetch → validate → store → reactive UI update. Uninstall with confirmation. At this point installed presets exist in storage but don't yet appear in the editor — only in marketplace's "Installed" filter.

### Phase 4: Effective Glossary Integration

Extend `useEffectiveGlossary` for four-layer merge **with priority override support**. Update GlossaryPanel to show origin badges. Wire preset-origin into source-editor tooltips. This is the phase where installs actually start affecting the editor.

### Phase 5: Updates + Onboarding

`useAvailableUpdates` hook, update count badge on nav, per-preset update flow with diff preview. First-run domain picker on first launch with **"more available" deep-links to filtered marketplace**.

### Phase 6: Polish + Schema Sync

Custom catalog URL setting. **Preset priority list in Settings → Advanced.** Schema drift CI workflow in `papia-studio`. Generate TS types from JSON Schemas at build time. Accessibility pass. Mobile polish (visual QA across breakpoints — core mobile behavior already landed in Phase 2).

---

## Dependencies & Risks

### Dependencies

| Dep      | Version | Where     | Reason                                  |
| -------- | ------- | --------- | --------------------------------------- |
| `semver` | ^7.6.0  | text-core | Version comparison for update detection |

**Validation reuses existing `zod` 4.4.3** in text-core via `z.fromJSONSchema()` (Zod 4.3+, December 2025). No `ajv` / `ajv-formats` / `json-schema-to-typescript` / `json-schema-to-zod` added. Rationale:

- text-core's bundle already pays the Zod cost (~15 KB gzip) for `papia.config.json`, `papia.glossary.json`, `papia.tm.json` parsing.
- Adding Ajv would cost ~30 KB gzip and require `unsafe-eval` in our CSP (Ajv compiles validators via `Function` constructor).
- `z.fromJSONSchema()` handles in-document `$defs`/`$ref` (which is what papia-presets uses); external `$ref` is not required for our three schemas.
- Trade-off accepted: `z.fromJSONSchema()` is marked experimental and does not produce static TS types — types are hand-written in `types.ts` and the schema drives _runtime validation only_. Drift between hand-written types and the JSON Schemas is caught by validator construction (a missing/renamed field in the schema fails `z.fromJSONSchema` at module load) and by the nightly schema-drift CI job.

(Full research: `~/.claude/plugins/research/entries/json-schema-runtime-validation-best-practices-...`.)

### Risks

| Risk                                                              | Mitigation                                                                                                                                                                                                                                                                                                                             |
| ----------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Dexie v8 migration loses data                                     | Re-declare ALL six existing tables in v8 stores() call (bundles, userWords, globalGlossary, wordCorrections, translationMemory, dirHandles); Playwright migration test seeds v7 with realistic data across every table, upgrades, asserts every record present and that `installedPresets`/`catalogCache` are present and empty (T-08) |
| Catalog fetch fails on first launch (no cache)                    | Marketplace shows a friendly empty state with retry button, NOT an error screen; first-run onboarding becomes skippable                                                                                                                                                                                                                |
| Schemas drift between repos silently                              | Nightly `schema-drift.yml` CI job opens an issue if local copies of `preset-manifest.schema.json` / `glossary-entry.schema.json` differ from raw.githubusercontent.com canonical. `catalog-index.schema.json` is excluded (text-core is canonical there)                                                                               |
| Schema mutation between Skrebe releases (supply-chain)            | SHA-256 of each bundled schema is computed at text-core build time and embedded in `integrity.json`; `validators.ts` asserts the hash matches before constructing the Zod validator. A tampered schema in the published bundle fails fast at module load                                                                               |
| Fetched JSON is enormous / wrong content-type                     | Size-cap responses before `JSON.parse` (200 KB index, 20 KB manifest, 1 MB glossary); reject `text/html` (typically a GitHub error page); throw typed `CatalogPayloadError` / `PresetPayloadError` so the UI can show a friendly message instead of crashing the tab                                                                   |
| `z.fromJSONSchema()` is experimental and could regress            | Pinned Zod version (~4.4.3) in text-core; validator tests include a representative valid + invalid payload per schema and run on every PR; if Zod ships a breaking change we'll catch it at PR-time rather than at runtime                                                                                                             |
| User installs many large presets, IndexedDB quota fills           | Show per-preset entry count and aggregate "X entries installed" indicator in settings; warn at 80% of estimated quota                                                                                                                                                                                                                  |
| Preset author publishes a malicious target term (XSS via display) | All entry rendering uses React's default text escaping; no `dangerouslySetInnerHTML` anywhere in marketplace UI; CI in `papia-presets` flags presets containing suspicious characters                                                                                                                                                  |
| Last-installed-wins surprises users                               | Conflict badge in GlossaryPanel makes the source visible; future iteration can add per-term pinning if user-testing shows the default is wrong                                                                                                                                                                                         |
| Catalog goes offline permanently (repo deleted)                   | Installed presets continue to function (records are self-contained); marketplace shows a "catalog unavailable" message; user can switch to custom catalog URL                                                                                                                                                                          |
| Schema v2 introduced without coordination                         | `schemaVersion: 1` enforced on every fetch; mismatched versions surface "update Skrebe" not silent failure                                                                                                                                                                                                                             |
| Dialect taxonomy mismatch causes filter bugs                      | `PresetDialect` (island-level) is a distinct type from text-core `Dialect`; conversions only happen at the marketplace ↔ linter boundary via `dialect-map.ts`. UI filters operate on `PresetDialect` only                                                                                                                              |

---

## Decision Rationale

### Selected Approach

**Catalog Client + Local Install Store + Multi-Layer Merge**, with content fetched at runtime from a configurable URL.

### Alternatives Considered

**Option A — Bundled presets in the binary.** Ship a fixed set of presets compiled into `text-core` as static JSON. Rejected: no community contribution loop, every catalog update requires a Skrebe release, no path to custom catalogs or pluralism. Misses the entire point of the feature.

**Option B — Backend service hosting the catalog.** Build a small API (catalog list, install, telemetry, ratings). Rejected for v1: significant operational cost, kills the "fork to disagree" property, no need for the dynamic features (ratings, downloads) before product-market fit. Designed to be retrofittable later — swap `CatalogClient`'s URL for an API endpoint without client refactor.

**Option C — Git submodule of papia-presets.** Vendored at build time. Rejected: discussed at length earlier in this design conversation. Build-time coupling for a runtime artifact; friction for app developers; doesn't enable installable presets, only bundled ones.

### Key Factors

- Catalog content updates faster than the app release cycle; runtime fetch is the only option that supports that
- Forkability is a first-class value — pluralism via custom catalog URL is much cheaper to ship now than retrofit
- Existing `useEffectiveGlossary` already handles a two-layer merge; the third layer is a small, well-understood extension
- `InstalledPreset` records being self-contained (full manifest + entries embedded) means presets keep working even if the catalog goes away — important for trust and offline use

---

## Test Strategy

| Module                 | Type               | What to test                                                                                                                                                                                                                         |
| ---------------------- | ------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `validators.ts`        | Unit (Vitest)      | `z.fromJSONSchema()` succeeds on each bundled schema; valid payload passes `safeParse`; invalid payload fails with informative error path; `integrity.json` hash mismatch throws `CatalogIntegrityError` at module load              |
| `catalog-client.ts`    | Unit (Vitest)      | Schema-valid index parses; invalid index throws `CatalogParseError`; mismatched schemaVersion throws `CatalogSchemaVersionError`; oversized response throws `CatalogPayloadError`; `text/html` response throws `CatalogPayloadError` |
| `preset-glossary.ts`   | Unit               | `adoptPresetEntry` populates `targets[]` with preferred-first; `targetMeta` carries dialect/register; entries without explicit `preferred` flag default first target                                                                 |
| `dialect-map.ts`       | Unit               | All eight islands map to the correct group; `mixed` maps to `common`; unknown island falls back to `common` (or throws — TBD in implementation)                                                                                      |
| `version-compare.ts`   | Unit               | `hasUpdate('1.0.0', '1.0.1') === true`; pre-releases (`1.0.0-rc.1 < 1.0.0`); invalid input throws                                                                                                                                    |
| `useEffectiveGlossary` | Unit               | Four-layer merge order; case-insensitive source dedup; last-installed-wins; priority-override; `_origin` metadata propagates; `targetMeta` survives the merge                                                                        |
| `installed-presets.ts` | Unit               | CRUD operations; install replaces on same id+different version; uninstall doesn't touch other tables                                                                                                                                 |
| Dexie v8 migration     | Playwright         | Seed v7 with realistic data across all six existing tables → upgrade to v8 → assert all prior table data intact, `installedPresets` and `catalogCache` present and empty (T-08)                                                      |
| Install flow           | Playwright E2E     | Click Install → preset appears in editor's effective glossary; uninstall → disappears; data survives reload                                                                                                                          |
| Update flow            | Playwright E2E     | Mock newer catalog → "Update available" badge → tap Update → diff preview → confirm → version changes                                                                                                                                |
| First-run onboarding   | Playwright         | First launch → onboarding renders; skip → never shown again; select domains → presets installed                                                                                                                                      |
| Catalog cache TTL      | Unit + integration | Fresh fetch within TTL hits cache; stale TTL triggers refetch; offline returns cached with stale flag                                                                                                                                |

---

## Out of Plan (Defer to a Future Spec)

- Catalog API backend (when/if community scale requires it)
- Preset ratings, download counts, search ranking
- In-app preset authoring with PR submission flow
- Team/private catalogs with auth
- Preset dependencies (preset A requires preset B)
- Preset translations for non-English source languages
