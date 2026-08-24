# Kriolu App Surface Locale — Component Reuse Matrix

**Spec:** 070-kriolu-app-locale
**Analysis Date:** 2026-08-23

---

## Summary

| Decision | Count | Components                                                                                                                                           |
| -------- | ----- | ---------------------------------------------------------------------------------------------------------------------------------------------------- |
| REUSE    | 7     | `src/i18n/{routing,request,navigation}.ts`, `HtmlLangSync`, `LocaleSwitcher`, `src/test/intl.tsx`, `__tests__/messages-parity.test.ts`               |
| ENHANCE  | 7     | `[locale]/layout.tsx`, `messages/{en,kea}.json`, `panel-companions.ts`, `rule-labels.ts`, `dictionary-constants.ts`, `proofread-overlay.ts`, `db.ts` |
| CREATE   | 2     | CI ALUPEC gate over `kea.json`, term glossary                                                                                                        |

**Headline — the inverse of spec 068's.** 068 found no i18n machinery but well-centralized
copy, turning extraction into mechanical transcription. 070 finds the machinery complete and
reusable, and the copy scattered across 86 files with 44% of it outside JSX. The reuse story
is therefore not about catalogs or routing — both are done — it is about **one architectural
assumption in `[locale]/layout.tsx` that spec 070 invalidates.**

---

## The finding that drives Phase 2

`packages/skrebe-web/src/app/[locale]/layout.tsx:20-23` maintains a hand-written allowlist:

```ts
const CLIENT_NAMESPACES = [
  "localeSwitcher", // components/LocaleSwitcher.tsx
  "nav", // components/marketing/MobileNavMenu.tsx
] as const;
```

Its own comment states the rationale precisely: left alone, `NextIntlClientProvider` ships
the whole catalog to the browser on every route, "while every other consumer (`Hero`,
`StudioGrid`, `MarketingHeader`, …) is a server component that already rendered its strings
to HTML. With `force-dynamic` in the root layout that payload is re-sent uncached on every
request."

That reasoning is correct for the marketing surface and **fails for the editor vertical**:

| Measure                                       | Marketing (068) | Editor vertical (070) |
| --------------------------------------------- | --------------- | --------------------- |
| Strings in `"use client"` files               | ~0              | **458 of 649 (70%)**  |
| Copy-bearing files that are client components | ~0              | **47 of 86**          |
| Namespaces needing to cross the RSC boundary  | 2               | effectively all       |

The remaining 191 strings are mostly in plain modules (`rule-labels.ts`,
`panel-companions.ts`, `dictionary-constants.ts`) imported _by_ those client components, so
they cross the boundary too. The allowlist would grow from 2 entries to substantially all of
them, at which point it stops being an optimization and becomes an unguarded maintenance
hazard — its comment already warns "keep this in sync when a _client_ component starts
calling `useTranslations`: a missing namespace throws on render."

**Phase 2 must decide** how the app-surface catalog reaches the client without re-shipping it
uncached on every editor load, on the route that is already the heaviest in the app. The
options to weigh are per-route-group namespace sets, split catalog files
(`messages/{locale}/app.json` vs `marketing.json`), or a provider at the `(app)` group rather
than at `[locale]`. This is the one genuine architecture decision in the spec; everything else
is extraction.

Note this is a **pre-existing** design, correct for what it was built for. Spec 070 changes
the workload, not the code's quality.

---

## REUSE — Use Existing As-Is

### `src/i18n/routing.ts`, `request.ts`, `navigation.ts`

Complete and locale-agnostic. `routing.ts` already types `HTML_LANG` and `OG_LOCALE` as
`Record<Locale, string>` so adding a locale is a type error rather than a silent fallback,
and `LOCALE_COOKIE` carries the 1-year `maxAge` ADR-0033 §3 requires. Nothing in spec 070
touches routing — the `[locale]` segment already wraps all 10 `(app)` routes.

### `src/components/HtmlLangSync.tsx`

Already closes the `<html lang>` client-navigation gap (root layout sits above `[locale]`
and never re-renders). Spec 070 exercises it far harder than 068 did, since the app surface
navigates client-side constantly — but the component needs no change. FR-008 verifies it
under app-route navigation rather than modifying it.

### `src/components/LocaleSwitcher.tsx`

Present in both headers already. No change.

### `src/__tests__/messages-parity.test.ts`

**Already built, and stronger than spec 070 originally assumed.** 6 passing tests: names the
missing keys rather than counting them, iterates `routing.locales`, compares full dotted leaf
paths, catches orphans left by a rename, and asserts array lengths so `hero.headingLines`
cannot silently collapse to one line. A second half checks the data-id↔catalog-key contract
for keys addressed through template literals (``t(`steps.${step.id}.title`)``) — breakage
neither the compiler nor a pure parity check can reach. Its comment already scopes it to
"Spec Waves 2–4 ... without editing this file". FR-007's parity requirement is satisfied on
arrival; no new test is needed.

### `src/test/intl.tsx`

Exports `CATALOGS` (`satisfies Record<Locale, …>`) and `IntlHarness`. The shape is exactly
what the 40 text-asserting tests need. Its documentation scopes itself to "marketing
components", but that is prose, not a constraint — FR-006 generalizes the docs and adds
router-mock coverage, not new machinery.

---

## ENHANCE — Extend Existing

### `src/app/[locale]/layout.tsx`

The `CLIENT_NAMESPACES` allowlist, per the finding above. This is the only file in the reuse
matrix whose change is architectural rather than mechanical.

### `messages/en.json` / `messages/kea.json`

Additive: 12 existing namespaces preserved untouched, new app-surface namespaces added
alongside. 068's `key-map.md` "keyed by name, never by index" rule carries forward.

### `src/lib/editor/panel-companions.ts`

`PANEL_LABELS: Record<PanelKey, string>` (`:48`) stops owning display strings; the six React
consumers resolve labels from `PanelKey`. The module keeps `companionsOf`, `canBeSecondary`,
and `getBadgeSeverity` unchanged — only the label record moves.

### `src/lib/proofread/rule-labels.ts`

Labels move to the catalog; the module's two documented guards stay — junk rule-ID filtering,
and title-case consistency between `categories[]` and `ruleIds[]`.

### `src/lib/dictionary-constants.ts`

Split per FR-002: POS **labels** are UI and move; POS **codes** are persisted data and stay.

### `src/lib/editor/proofread-overlay.ts`

Best-case enhancement: `ProofreadOverlayBridge` (`:122`) is already held in a `StateField`
(`bridgeField`, `:290`) and injected from React. Adding labels to the bridge needs no new
plumbing and keeps them reconfigurable on a locale change, rather than frozen at extension
construction. Three imperative `setAttribute` sites (`:357`, `:365`, `:825`) read from it.

### `src/lib/storage/db.ts`

One string only — the `"My words"` default collection name, translated at creation time.
The 20 Dexie index specifications in the same file do not move (FR-002).

---

## CREATE — Build New

### CI ALUPEC gate over `messages/kea.json` (FR-007)

Verified absent: no reference to `kea.json` in `.github/workflows/` or `scripts/`. The
linter exists (`@papia/text-core`) and is already used interactively; this wires it into CI.

### Term glossary (FR-005)

The fixed Kriolu rendering of _paragraph, proposal, glossary, dictionary, panel, draft,
accept, reject_ — settled before drafting so one concept cannot acquire three renderings
across three waves. No equivalent artifact exists; 068's 85-string catalog was small enough
to stay consistent without one.

---

## Integration points

| Boundary                         | Interaction                                                                               |
| -------------------------------- | ----------------------------------------------------------------------------------------- |
| `@papia/text-core` ALUPEC linter | Validates `kea.json` in CI. Its own finding messages stay English — deferred, see spec.md |
| Dexie (`db.*`)                   | Read-only w.r.t. this spec except `"My words"` at creation. No schema version change      |
| `api/translate`, `api/proofread` | **No interaction.** ADR-0021 byte-invariance holds; no catalog value may reach a prompt   |
| Desktop shell (ADR-0027)         | Loads the hosted app by URL; `papia://` deep links must still resolve under `/kea`        |
| CodeMirror 6                     | Overlay labels via `ProofreadOverlayBridge`; no change to the decoration hot path         |
