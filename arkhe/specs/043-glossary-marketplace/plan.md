# Glossary Marketplace Implementation Plan

**Spec:** 043-glossary-marketplace
**Created:** 2026-05-16
**Architecture:** Catalog Client + Local Install Store + Multi-Layer Merge

---

## Overview

Skrebe consumes the `papia-presets` catalog as a runtime artifact. A `CatalogClient` fetches the index from a configurable URL and caches it. An `InstalledPresetService` manages locally-installed presets in a new Dexie table. The existing `useEffectiveGlossary` hook is extended to merge a third layer (installed presets) below the existing global and per-bundle layers. The Marketplace page and detail view are new UI components mirroring the `/dictionary` route pattern.

No backend service is built. No build-time coupling to the catalog repo. Schema alignment between `papia-studio` and `papia-presets` is maintained by mirrored JSON Schemas and a nightly CI drift check.

---

## Technical Architecture

### Component Structure

```
text-core/src/marketplace/
├── types.ts                      ← CatalogIndex, IndexEntry, PresetManifest, InstalledPreset
├── catalog-client.ts             ← fetchIndex, validate, cache wrapper
├── version-compare.ts            ← semver compare helpers
├── constants.ts                  ← CATALOG_CACHE_TTL_MS (24h), DEFAULT_CATALOG_URL
└── index.ts                      ← barrel export

text-core/schemas/                  (mirrored from papia-presets/schema/)
├── preset-manifest.schema.json
├── glossary-entry.schema.json
└── HEADER.md                     ← canonical URLs + sync date

skrebe-web/src/
├── lib/storage/
│   ├── db.ts                     ← +InstalledPreset, +CatalogCache, v5 migration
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

| File                                              | Purpose                                                                                                                     |
| ------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------- |
| `text-core/src/marketplace/types.ts`              | `CatalogIndex`, `IndexEntry`, `PresetManifest`, `InstalledPreset`, `CatalogUnavailableError`                                |
| `text-core/src/marketplace/catalog-client.ts`     | `fetchIndex(url)`, schema-validates the response, returns typed `CatalogIndex`                                              |
| `text-core/src/marketplace/version-compare.ts`    | `hasUpdate(installed, latest): boolean`, `compareSemver(a, b): -1\|0\|1`                                                    |
| `text-core/src/marketplace/constants.ts`          | `CATALOG_CACHE_TTL_MS = 24 * 60 * 60 * 1000` (24h), `DEFAULT_CATALOG_URL`                                                   |
| `skrebe-web/src/lib/storage/db.ts`                | Adds `installedPresets` and `catalogCache` tables, v5 migration                                                             |
| `skrebe-web/src/lib/storage/installed-presets.ts` | `InstalledPresetService` — CRUD over `installedPresets`                                                                     |
| `skrebe-web/src/lib/storage/catalog-cache.ts`     | `CatalogCacheService` — TTL-aware get/set with stale fallback (24h TTL)                                                     |
| `skrebe-web/src/hooks/useCatalog.ts`              | Reactive catalog access: fresh fetch → cache fallback → typed error; exposes `refetch()`                                    |
| `skrebe-web/src/hooks/useEffectiveGlossary.ts`    | Existing hook, extended to merge `installedPresets` as the lowest-precedence layer, honoring `presetPriorityOrder` when set |
| `skrebe-web/src/hooks/usePresetPriorityOrder.ts`  | Reactive read of `SettingsService.presetPriorityOrder`                                                                      |
| `skrebe-web/src/services/installFlow.ts`          | Orchestrates fetch + validate + InstalledPresetService.install                                                              |
| `skrebe-web/src/services/settingsService.ts`      | Adds `presetPriorityOrder: string[]` and `marketplaceOnboardedAt: number \| null`                                           |
| `skrebe-web/src/app/marketplace/page.tsx`         | Marketplace page shell + grid + Refresh button                                                                              |
| `skrebe-web/src/components/Marketplace/*`         | UI components for the marketplace (PresetCard, PresetDetail, RefreshButton, PresetPriorityList, etc.)                       |
| `skrebe-web/src/components/GlossaryPanel.tsx`     | Preset origin badges; "override in this document" prompt                                                                    |
| `skrebe-web/src/components/SettingsPage.tsx`      | +Advanced: catalog URL field; +Advanced: Preset priority list (visible when ≥2 presets installed)                           |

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

| Dep                         | Version       | Reason                                                |
| --------------------------- | ------------- | ----------------------------------------------------- |
| `semver`                    | ^7.6.0        | Version comparison for update detection               |
| `json-schema-to-typescript` | ^14.0.0 (dev) | Generate TS types from bundled schemas                |
| `ajv` + `ajv-formats`       | ^8 / ^3       | Validate fetched catalog / preset payloads at runtime |

`ajv` may already be present transitively; verify and dedupe if so.

### Risks

| Risk                                                              | Mitigation                                                                                                                                                                            |
| ----------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Dexie v5 migration loses data                                     | Re-declare ALL existing tables in v5 stores() call; Playwright migration test that creates v4 data, upgrades, asserts every record present                                            |
| Catalog fetch fails on first launch (no cache)                    | Marketplace shows a friendly empty state with retry button, NOT an error screen; first-run onboarding becomes skippable                                                               |
| Schemas drift between repos silently                              | Nightly `schema-drift.yml` CI job opens an issue if local copies differ from raw.githubusercontent.com canonical                                                                      |
| User installs many large presets, IndexedDB quota fills           | Show per-preset entry count and aggregate "X entries installed" indicator in settings; warn at 80% of estimated quota                                                                 |
| Preset author publishes a malicious target term (XSS via display) | All entry rendering uses React's default text escaping; no `dangerouslySetInnerHTML` anywhere in marketplace UI; CI in `papia-presets` flags presets containing suspicious characters |
| Last-installed-wins surprises users                               | Conflict badge in GlossaryPanel makes the source visible; future iteration can add per-term pinning if user-testing shows the default is wrong                                        |
| Catalog goes offline permanently (repo deleted)                   | Installed presets continue to function (records are self-contained); marketplace shows a "catalog unavailable" message; user can switch to custom catalog URL                         |
| Schema v2 introduced without coordination                         | `schemaVersion: 1` enforced on every fetch; mismatched versions surface "update Skrebe" not silent failure                                                                            |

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

| Module                 | Type               | What to test                                                                                                |
| ---------------------- | ------------------ | ----------------------------------------------------------------------------------------------------------- |
| `catalog-client.ts`    | Unit (Vitest)      | Schema-valid index parses; invalid index throws typed error; mismatched schemaVersion throws specific error |
| `version-compare.ts`   | Unit               | `hasUpdate('1.0.0', '1.0.1') === true`; pre-releases, build metadata; equal versions return false           |
| `useEffectiveGlossary` | Unit               | Four-layer merge order; case-insensitive source dedup; last-installed-wins; `_origin` metadata propagates   |
| `installed-presets.ts` | Unit               | CRUD operations; install replaces on same id+different version; uninstall doesn't touch other tables        |
| Dexie v5 migration     | Playwright         | Seed v4 with realistic data → upgrade to v5 → assert all prior table data intact, new tables exist          |
| Install flow           | Playwright E2E     | Click Install → preset appears in editor's effective glossary; uninstall → disappears; data survives reload |
| Update flow            | Playwright E2E     | Mock newer catalog → "Update available" badge → tap Update → diff preview → confirm → version changes       |
| First-run onboarding   | Playwright         | First launch → onboarding renders; skip → never shown again; select domains → presets installed             |
| Catalog cache TTL      | Unit + integration | Fresh fetch within TTL hits cache; stale TTL triggers refetch; offline returns cached with stale flag       |

---

## Out of Plan (Defer to a Future Spec)

- Catalog API backend (when/if community scale requires it)
- Preset ratings, download counts, search ranking
- In-app preset authoring with PR submission flow
- Team/private catalogs with auth
- Preset dependencies (preset A requires preset B)
- Preset translations for non-English source languages
