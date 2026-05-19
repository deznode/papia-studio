# Wave 1 Context — Glossary Marketplace

**Spec:** 043-glossary-marketplace
**Wave:** 1 of 6
**Generated:** 2026-05-19 (retrospective — wave landed in commits before sdlc-develop wave context flow was used)
**Session:** completed

---

## Feature Summary

Browseable, installable glossary preset catalog inside Skrebe. Users discover curated
domain-specific glossaries from a community catalog (`deznode/papia-presets`), install
them, and get their entries merged transparently into the effective glossary that drives
source highlighting, target autocomplete, and lint annotations. Catalog is fetched at
runtime; no backend service; no build-time coupling to the catalog repo.

**Spec path:** `arkhe/specs/043-glossary-marketplace/`

---

## Architecture Overview

- **text-core** ships the marketplace surface — types, runtime helpers, JSON schemas,
  Zod validators (via `z.fromJSONSchema()` on Zod 4.4.3+), `fetchIndex()` client, and
  semver helpers.
- **Bundled JSON Schemas** mirror canonical upstream (`preset-manifest`,
  `glossary-entry`) plus a text-core-canonical `catalog-index.schema.json`.
- **Build-time SHA-256 integrity** (`schemas/integrity.json`) is asserted at runtime
  before validators are constructed — defends against schema tampering between
  Skrebe releases.
- **skrebe-web** owns the storage layer: Dexie v8 adds `installedPresets` and
  `catalogCache` tables, served by `InstalledPresetService` and `CatalogCacheService`.
- **Migration path**: v7→v8 re-declares all six prior stores (`bundles`, `userWords`,
  `globalGlossary`, `wordCorrections`, `translationMemory`, `dirHandles`) and adds
  the two new ones. Additive only — no `upgrade()` callback.
- **Cache TTL**: 24h, single constant `CATALOG_CACHE_TTL_MS` in `text-core` consumed by
  the cache service. Staleness flag derived at read time, not stored.

---

## Completed Wave 1 Summary

### Tasks Completed

| Task  | Title                                                   | Effort | Status    |
| ----- | ------------------------------------------------------- | ------ | --------- |
| T-01  | Define marketplace types                                | M      | COMPLETED |
| T-02  | Mirror JSON Schemas from papia-presets                  | XS     | COMPLETED |
| T-02b | Build-time SHA-256 integrity for bundled schemas        | S      | COMPLETED |
| T-02c | Author canonical catalog-index.schema.json in text-core | S      | COMPLETED |
| T-03  | CatalogClient with z.fromJSONSchema + hardening         | M      | COMPLETED |
| T-04  | Version comparison helpers                              | XS     | COMPLETED |
| T-05  | Dexie v8 migration with installedPresets + catalogCache | M      | COMPLETED |
| T-06  | InstalledPresetService                                  | M      | COMPLETED |
| T-07  | CatalogCacheService                                     | S      | COMPLETED |
| T-08  | Dexie v7→v8 migration test                              | M      | COMPLETED |

### Files Changed

```
packages/text-core/
  schemas/
    HEADER.md                              (new)
    catalog-index.schema.json              (new, canonical here)
    glossary-entry.schema.json             (new, mirrored)
    preset-manifest.schema.json            (new, mirrored)
    integrity.json                         (new, build-generated)
  scripts/
    build-schema-integrity.mjs             (new)
  src/
    dialect/mapping.ts                     (extended: PresetDialect added)
    glossary.ts                            (extended: targetMeta on GlossaryEntry)
    index.ts                               (extended: marketplace barrel exports)
    marketplace/
      constants.ts                         (new)
      types.ts                             (new)
      validators.ts                        (new)
      catalog-client.ts                    (new)
      dialect-map.ts                       (new)
      preset-glossary.ts                   (new)
      version-compare.ts                   (new)
      index.ts                             (new — barrel)
      *.test.ts (×8)                       (new — full coverage)
  package.json                             (build script prepended with integrity.mjs)

packages/skrebe-web/
  src/lib/storage/
    db.ts                                  (Dexie v8: new tables + types)
    installed-presets.ts                   (new)
    catalog-cache.ts                       (new)
  e2e/migration-v7-to-v8.spec.ts           (new — Playwright)
```

### Test Status

- **Tests added:** 8 unit test files in `text-core/src/marketplace/` + 1 Playwright spec
- **Tests passing:** ALL green at HEAD (per CI on the merged commits)
- **Coverage:** comprehensive at the text-core layer; Dexie migration verified e2e

### Commits

```
51f3407 test(skrebe-web): dexie v7→v8 migration spec (spec-043 t-08)
7a9cc68 feat(skrebe-web): catalogcacheservice ttl cache (spec-043 t-07)
f57edbd feat(skrebe-web): installedpresetservice crud (spec-043 t-06)
99a2112 feat(skrebe-web): dexie v8 — installedpresets + catalogcache (spec-043 t-05)
1c11a98 feat(text-core): add version comparison helpers (spec-043 t-04)
3b5d4d2 feat(text-core): add catalog client + zod validators with sha-256 integrity (spec-043 t-03)
7b59a23 feat(text-core): add build-time sha-256 integrity for bundled schemas (spec-043 t-02b)
a2142e6 feat(text-core): mirror upstream schemas + author catalog-index schema (spec-043 t-02, t-02c)
5dccf51 feat(text-core): add marketplace types, dialect map, glossary adoption (spec-043 wave 1)
```

Diff stat (5dccf51^..51f3407): 34 files changed, 3,738 insertions(+), 90 deletions(-).

### Key Decisions

- **Zod over Ajv** for runtime validation: `z.fromJSONSchema()` keeps bundle size
  ~30 KB smaller and avoids the `unsafe-eval` CSP requirement Ajv imposes. Wave 2 will
  rely on this validator surface through `fetchIndex()`.
- **PresetDialect lives in `text-core/src/dialect/mapping.ts`** and is re-exported
  from the marketplace barrel; `presetDialectToDialect()` bridges island-level
  taxonomy (santiago/sao-vicente/...) to text-core's badiu/sanpajudu/common.
- **`GlossaryEntry` extended additively** with optional `targetMeta` — preserves
  `targets: string[]` for existing consumers while carrying preset richness.
- **Schema integrity check is a hard runtime gate**: any hash mismatch fails closed
  with `CatalogIntegrityError`. Treat any test failure on this path as P0.
- **Dexie target is v8, not v5** as the original spec draft assumed — codebase had
  landed v5/v6/v7 since the draft. All six prior stores re-declared, no `upgrade()`.

### Notes

- No `useCatalog` hook yet — that's Wave 2 T-09.
- No marketplace UI yet — that's Wave 2 T-10 through T-13.
- `InstalledPresetService.update()` ignores `id` patches (Dexie limitation); document
  it in the JSDoc so consumers don't try.
- The mobile test of the migration is the e2e Playwright spec; unit-level checks of
  v8 schema declarations are not separately tested (the e2e covers the actual
  migration semantics).

---

## Confessions — Wave 1

Wave 1 landed before the sdlc-develop confession-recording protocol was applied to
this spec. The closest substitute is what's visible from the code:

### T-01: Define marketplace types

- **Shortcuts**: None visible — types match the `papia-presets` IndexEntry/PresetManifest
  shape verbatim and discriminated-union-free.
- **Assumptions**: Upstream schema field set is stable enough that hand-written types
  won't drift. CI drift check (T-22, deferred to Wave 6) backstops this.
- **Uncertainties**: None at this layer.
- **Deviations**: None.

### T-02 / T-02b / T-02c: Schema mirroring + integrity + canonical index schema

- **Shortcuts**: `catalog-index.schema.json` was authored here rather than upstream; an
  upstream contribution PR is deferred to "when convenient".
- **Assumptions**: SHA-256 is sufficient supply-chain hardening for a build-time
  artifact distributed via the same npm-style tarball.
- **Uncertainties**: None.
- **Deviations**: None.

### T-03: CatalogClient + validators

- **Shortcuts**: No retry/backoff at this layer — caller (Wave 2's `useCatalog`)
  decides cache fallback. Intentional per plan.md.
- **Assumptions**: `text/plain` content-type from `raw.githubusercontent.com` will
  stay stable. If GitHub Pages or a CDN intermediary serves it as `application/octet-stream`
  someday, the validator gates the response anyway — but the `CatalogPayloadError`
  path will fire before validation.
- **Uncertainties**: Whether `crypto.subtle.digest('SHA-256', …)` works in all
  supported runtimes (Node test environment vs browser). Tests cover both.
- **Deviations**: None.

### T-04: Version comparison helpers

- **Shortcuts**: Thin wrapper around `semver` — no inlined SemVer parser. Acceptable.
- **Assumptions**: All preset versions are valid semver. Bad input throws a clear
  error; UI surfaces it.
- **Uncertainties**: None.
- **Deviations**: None.

### T-05: Dexie v8 migration

- **Shortcuts**: None — all six prior stores re-declared, no `upgrade()` because
  it's additive.
- **Assumptions**: No upstream code paths assume the _absence_ of `installedPresets`
  or `catalogCache` tables (e.g., zero-table assertion in a test).
- **Uncertainties**: None.
- **Deviations**: None.

### T-06: InstalledPresetService

- **Shortcuts**: `update()` silently ignores `id` patches — documented in JSDoc.
- **Assumptions**: Caller writes self-contained records (manifest + entries embedded)
  so offline reads work post-install.
- **Uncertainties**: None.
- **Deviations**: None.

### T-07: CatalogCacheService

- **Shortcuts**: Stamps `fetchedAt` at write time, not at fetch start. Wave 2's
  `useCatalog` should be aware that a slow fetch can push the recorded fetch time
  past the actual network event — fine for a 24h TTL.
- **Assumptions**: Multiple catalog URLs (user override via Wave 6 T-21) coexist as
  separate cache rows. Verified by Dexie's URL keyPath.
- **Uncertainties**: None.
- **Deviations**: None.

### T-08: Dexie v7→v8 migration test

- **Shortcuts**: Seeds via IDB-direct bypass of the Dexie singleton — necessary to
  control the schema version, but it does couple the test to Dexie's IDB layout.
- **Assumptions**: Browser IDB behavior in Playwright matches production.
- **Uncertainties**: None — runs against the same Chromium that ships to users.
- **Deviations**: None.

## Wave Review Result

**Stage 1 (Spec Compliance)**: NOT RUN — Wave 1 landed before the sdlc-develop review
flow was applied. Acceptance criteria in tasks.md are marked complete by the
implementer; spot-checking the diff confirms each criterion has file:line evidence.
**Stage 2 (Code Quality)**: NOT RUN. Same reason. CI lint/typecheck/tests gate the
merges; no two-stage review was performed.
**Verdict**: APPROVED RETROACTIVELY (pre-process)
**Notes**: Wave 2 begins from a clean Wave 1 surface. Any issues surfaced during
Wave 2 implementation should be filed back as Wave 1 follow-ups rather than blocking.
**Fix cycles**: 0

---

## Next Wave: Wave 2 — Marketplace Read-Only

### Tasks

| Task | Title                                     | Effort | Dependencies Met? |
| ---- | ----------------------------------------- | ------ | ----------------- |
| T-09 | useCatalog hook                           | M      | Yes (T-03, T-07)  |
| T-10 | /marketplace route shell + Refresh button | M      | Yes (T-09)        |
| T-11 | PresetCard component                      | M      | Yes (T-10)        |
| T-12 | Search and filter                         | M      | Yes (T-10, T-11)  |
| T-13 | PresetDetail component                    | L      | Yes (T-11)        |

### Files to Modify (or create)

```
packages/skrebe-web/src/
  hooks/useCatalog.ts                              (new)
  hooks/useCatalog.test.ts                         (new)
  app/(app)/marketplace/page.tsx                   (new)
  components/Marketplace/                          (new dir)
    RefreshButton.tsx                              (new)
    PresetCard.tsx                                 (new)
    PresetSearchBar.tsx                            (new)
    DomainFilterChips.tsx                          (new)
    PresetDetail.tsx                               (new)
```

### Prerequisites

- `text-core` exports `fetchIndex`, `DEFAULT_CATALOG_URL`, the error family.
  Verified via `index.ts` barrel above.
- `skrebe-web` storage exposes `CatalogCacheService` and `InstalledPresetService`.
  Verified.
- `useLiveQuery` from `dexie-react-hooks` is the established hook pattern for
  Dexie reads.
- `sonner` is the toast library. `lucide-react` for icons. UI primitives at
  `src/components/ui/` (Badge, Button, Card, BottomSheet, Drawer, SearchInput,
  Spinner) are in place.
- `useIsMobile(breakpoint = 768)` is SSR-safe via `useSyncExternalStore`.

---

## Git State

- **Branch:** `feat/043-glossary-marketplace`
- **Last commit:** `51f3407 test(skrebe-web): dexie v7→v8 migration spec (spec-043 t-08)`
- **Diff stat (Wave 1, 5dccf51^..51f3407):** 34 files changed, 3,738 insertions(+), 90 deletions(-)

---

## Resume Instructions

To continue from Wave 2:

```bash
/core:develop @arkhe/specs/043-glossary-marketplace/
```

The skill will detect this context file and offer to continue from Wave 2.

---

## Session Metadata

- **Waves completed:** 1 of 6
- **Total tasks completed:** 10 of 25 (T-01, T-02, T-02b, T-02c, T-03, T-04, T-05, T-06, T-07, T-08)
- **Tasks deferred:** 0
- **Elapsed waves:** 1
- **Remaining waves:** 2-6 (15 tasks)
