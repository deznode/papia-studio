# Kriolu App Surface Locale Implementation Plan

**Spec:** 070-kriolu-app-locale
**Created:** 2026-08-23
**Architecture:** Option A — client provider relocated to the `(app)` route group

---

## Overview

Spec 068 built the locale machinery and translated the marketing surface. Spec 070 carries
`kea` into the editor vertical: 649 measured strings across 86 files, delivered in three
waves.

Almost all of this is extraction, and the reuse matrix says so — routing, `HtmlLangSync`,
`LocaleSwitcher`, and the `src/test/intl.tsx` harness are all reusable untouched. **There is
exactly one architectural decision**, and it exists because 068 made a correct optimization
whose premise 070 reverses.

`[locale]/layout.tsx:20` maintains `CLIENT_NAMESPACES` — a hand-written allowlist of the
namespaces worth serializing across the RSC boundary. Its comment explains why: on the
marketing surface, every consumer is a server component that already rendered its strings to
HTML, so shipping the whole catalog to the browser is pure waste, and `force-dynamic` in the
root layout means that waste is re-sent uncached on every request.

The editor vertical inverts that premise. **458 of 649 strings (70%) live in `"use client"`
files**, across 47 of the 86 copy-bearing files, and most of the remaining 191 sit in plain
modules imported _by_ those client components. The allowlist would have to grow from 2
entries to substantially all of them, at which point it is no longer an optimization — just
an unguarded list whose only failure signal is a render-time throw.

The chosen approach moves the client provider **down** into `(app)/layout.tsx`, which already
exists. Marketing pages keep their 2-namespace payload byte-for-byte; app pages ship app
namespaces and nothing else. Both surfaces get a payload sized to what they actually render,
and neither can regress the other.

**Not in scope:** removing `force-dynamic`. `src/app/layout.tsx:78-86` records it as an
ADR-0033 decision with a still-valid reason, and notes the consequence that
`generateStaticParams` is currently inert. Payload size is therefore a constraint this plan
designs around, not one it removes.

---

## Technical Architecture

### The provider-nesting constraint (verified, not assumed)

`use-intl`'s `IntlProvider` **replaces** messages; it does not merge them:

```js
// use-intl@4.13.7 dist/esm/development/react.js:44
messages: messages === undefined ? prevContext?.messages : messages,
```

An inner provider that passes `messages` discards the outer provider's entirely, inheriting
only when the prop is `undefined`. This is a trap for the chosen design, because
`LocaleSwitcher` renders in the **app** header (068 FR-006: "Present in the marketing header
and the app header") and reads the `localeSwitcher` namespace. A naive `(app)` provider
carrying only app namespaces would drop it and throw on render.

**Therefore:** the `(app)` provider's message set is the **union** of app namespaces and the
shared namespaces its subtree renders — currently `localeSwitcher`, and `nav` if any app-side
client component reads it. The union is computed from one declared source (below) so the two
lists cannot drift apart.

### Component structure

```
packages/skrebe-web/
├── messages/
│   ├── en.json                        ENHANCE  +app namespaces; 12 existing untouched
│   └── kea.json                       ENHANCE  same keys, Kriolu values
├── src/
│   ├── i18n/
│   │   ├── routing.ts                 UNCHANGED
│   │   ├── request.ts                 UNCHANGED
│   │   ├── navigation.ts              UNCHANGED
│   │   └── client-namespaces.ts       CREATE   single declaration of which namespaces
│   │                                           cross the RSC boundary, per route group
│   ├── app/
│   │   ├── layout.tsx                 UNCHANGED  force-dynamic stays (ADR-0033)
│   │   └── [locale]/
│   │       ├── layout.tsx             ENHANCE  stops owning CLIENT_NAMESPACES; keeps
│   │       │                                   locale validation, setRequestLocale,
│   │       │                                   HtmlLangSync
│   │       ├── (marketing)/layout.tsx ENHANCE  provider with MARKETING namespaces
│   │       └── (app)/layout.tsx       ENHANCE  provider with APP ∪ SHARED namespaces
│   ├── components/
│   │   ├── HtmlLangSync.tsx           UNCHANGED
│   │   ├── LocaleSwitcher.tsx         UNCHANGED
│   │   └── …47 client components      ENHANCE  useTranslations in place of literals
│   ├── lib/
│   │   ├── editor/
│   │   │   ├── panel-companions.ts    ENHANCE  PANEL_LABELS record → catalog keys
│   │   │   └── proofread-overlay.ts   ENHANCE  labels via ProofreadOverlayBridge
│   │   ├── proofread/rule-labels.ts   ENHANCE  chip labels → catalog
│   │   ├── dictionary-constants.ts    ENHANCE  POS labels move; POS codes stay
│   │   └── storage/db.ts              ENHANCE  "My words" translated at creation only
│   └── test/intl.tsx                  ENHANCE  generalized past marketing scope
└── src/__tests__/catalog-parity.test.ts  CREATE  FR-007 key parity across routing.locales
```

### Where the provider boundary sits

| Layer                    | Owns                                                                          |
| ------------------------ | ----------------------------------------------------------------------------- |
| `[locale]/layout.tsx`    | Locale validation (`notFound` on unknown), `setRequestLocale`, `HtmlLangSync` |
| `(marketing)/layout.tsx` | `NextIntlClientProvider` with the marketing client namespaces                 |
| `(app)/layout.tsx`       | `NextIntlClientProvider` with app ∪ shared client namespaces                  |

`src/i18n/client-namespaces.ts` exports both sets plus the shared list, typed against the
catalog's key union so that adding a namespace to a group without adding it to the catalog is
a type error rather than a render-time throw. This is the direct answer to the current
allowlist's only guard being "a missing namespace throws on render".

**Two mechanical facts the move depends on, both verified against the installed source:**

1. **Both group layouts are currently synchronous server components** — `(app)/layout.tsx` is
   24 lines wrapping `SettingsProvider` / `StorageModeProvider`, `(marketing)/layout.tsx` is
   21 lines wrapping `MarketingHeader` / `Footer`. Neither is `async` and neither takes
   `params`. Each must become `async` to `await getMessages()`. In `(app)`, the intl provider
   wraps the existing context providers, so client components beneath them resolve
   translations.
2. **No `locale` prop is needed.** `NextIntlClientProviderServer` resolves
   `locale: locale ?? (await getLocaleCached())` from the request, which is why the current
   `[locale]/layout.tsx` passes none. The group providers inherit the locale that
   `setRequestLocale` pinned in the parent. Passing `messages` explicitly still overrides the
   default whole-catalog load — that is the filtering lever, and it is unchanged.

### The three non-React copy routes (FR-003)

| Site                      | Mechanism                                                                                                                                                                                                                                     |
| ------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `proofread-overlay.ts`    | Labels added to `ProofreadOverlayBridge` (`:122`), already held in `bridgeField` `StateField` (`:290`) and injected from React. Reconfigurable on locale change; the three `setAttribute` sites (`:357`, `:365`, `:825`) read from the bridge |
| `panel-companions.ts`     | `PANEL_LABELS` stops holding display strings; the six consumers resolve from `PanelKey` via a `panels.*` lookup. `companionsOf` / `canBeSecondary` / `getBadgeSeverity` unchanged                                                             |
| `rule-labels.ts`          | Chip labels resolve through the catalog; junk rule-ID filtering and title-case consistency guards stay                                                                                                                                        |
| `dictionary-constants.ts` | POS **labels** move to the catalog; POS **codes** stay as persisted identifiers (FR-002)                                                                                                                                                      |
| `db.ts` `"My words"`      | Translated at collection-creation time only; an existing stored name is never rewritten by a locale change                                                                                                                                    |

The invariant behind all five: **no module-scope `const` holds a translated string.** Such a
constant is evaluated once per process and would freeze the first-seen locale for every
subsequent request.

---

## Implementation Phases

| Wave   | Scope                                                                                                                 | Strings | Files |
| ------ | --------------------------------------------------------------------------------------------------------------------- | ------: | ----: |
| **0**  | Provider relocation, `client-namespaces.ts`, parity test, CI ALUPEC gate, term glossary — no copy moves               |       0 |     6 |
| **2a** | Editor writing surface: chrome, `/skrebe`, `/editor/{id}`, `SplitView`, panels, TM, review log, `panel-companions.ts` |     380 |    56 |
| **2b** | Proofread + dictionary/glossary composers, `rule-labels.ts`, `dictionary-constants.ts`, `proofread-overlay.ts`        |     204 |    15 |
| **2c** | Storage, migration, sidebar, import/restore dialogs, settings-adjacent labels                                         |      65 |    15 |

**Wave 0 exists because the gates must precede the copy.** FR-007's parity test and CI ALUPEC
gate are worth little if written after 649 strings have landed — they would be authored to
pass whatever state the catalog happens to be in. Landing them first means every subsequent
wave is checked on arrival. Wave 0 also fixes the term glossary (FR-005), which is a blocking
input to all three copy waves: the Kriolu for _paragraph, proposal, glossary, dictionary,
panel, draft, accept, reject_ must be settled once, or one concept acquires three renderings
across three reviews and no single diff reveals it.

Wave 0 moves zero strings, so it is independently verifiable: catalogs unchanged, all tests
green, payloads measured before and after the provider move.

---

## Dependencies & Risks

| Risk                                                               | Likelihood | Mitigation                                                                                                                                           |
| ------------------------------------------------------------------ | ---------- | ---------------------------------------------------------------------------------------------------------------------------------------------------- |
| Nested provider drops a shared namespace → render throw            | **High**   | Verified mechanism above; `client-namespaces.ts` declares the union in one typed place. Wave 0 test renders `LocaleSwitcher` inside the `(app)` tree |
| Copy review stalls — 649 strings is 7.6× Wave 1                    | **High**   | Three waves, each one reviewable diff; term glossary fixed in Wave 0 so review is about naturalness, not consistency                                 |
| Text expansion breaks tight chrome                                 | Medium     | FR-005 names the four worst layouts; rule fixed in advance — shorten the string, don't loosen the layout                                             |
| A literal survives extraction and renders English on a Kriolu page | Medium     | `extraction-audit.md` is the checklist; FR-001 requires every string present or explicitly excluded with a reason                                    |
| Client payload grows on the heaviest route                         | Medium     | Provider split confines the app catalog to app routes; measured before/after in Wave 0 and reported                                                  |
| 40 text-asserting tests break mid-wave                             | Medium     | They assert English, and English comes from `en.json` — so they should keep passing unchanged. Any that don't indicate a real extraction error       |
| Kriolu plural forms guessed from English                           | Medium     | FR-004 routes all 12 through ICU; forms chosen by the reviewer, recorded in wave notes                                                               |
| A catalog value reaches an LLM prompt                              | Low        | FR-009 gate; ADR-0021 byte-invariance is independent of UI locale                                                                                    |

**Blocking input:** the term glossary needs a native speaker before Wave 2a drafting starts.
**Merge gate:** native-speaker review, per wave (FR-005).

---

## Decision Rationale

### Why the provider moves to `(app)` rather than the alternatives

**Considered — expand `CLIENT_NAMESPACES` in place.** Smallest diff, and rejected: every
marketing page would then ship the editor catalog it never renders, which inverts the exact
waste 068 removed. The list would reach ~20 hand-maintained entries whose only guard is a
render-time throw.

**Considered — split catalog files per surface** (`messages/{locale}/app.json`,
`marketing.json`). Same client-side benefit, and additionally keeps the server from loading
the whole catalog. Rejected for now on two counts: it doubles what FR-007's parity gate must
iterate (files × locales), and it splits the reviewer's `kea.json` into multiple diffs when
the review is already the scarcest resource in this spec. Worth revisiting if measured server
load justifies it — the provider split does not preclude it later.

**Chosen — provider at the `(app)` group.** Both group layouts already exist, so the change
is where the provider sits, not what the tree looks like. Nested providers are the idiomatic
App Router answer to "different subtrees need different context". Marketing keeps its payload
byte-for-byte, which means this spec structurally cannot regress the surface 068 shipped.

### Why Wave 0 comes before any copy

Gates authored after the fact are authored to pass. The parity test, the CI ALUPEC gate, and
the term glossary are all cheaper to land against an unchanged catalog and all three make
every later wave self-checking on arrival.

### Why waves follow module dependencies, not directories

A directory-shaped split would put `PanelIconStrip` in one wave and `panel-companions.ts`'s
`PANEL_LABELS` in another, shipping a panel strip whose icons are Kriolu and whose labels are
English. Each label module therefore travels with its consumers.

---

## Design Assets

**Source:** None — no new UI elements.
**Status:** Skipped.

This wave changes the source of existing strings, not the composition of any screen. The one
visual consideration is text expansion, handled as an FR-005 acceptance criterion against the
four tightest layouts (`PanelIconStrip`, `ProofreadToolbar`, `MobileTabBar` at 375px,
`BottomSheet` headers) with the resolution rule fixed in advance so a copy decision cannot
silently become a design change.

---

## Research References

No external research performed. The two questions that mattered were answered against the
installed source rather than documentation:

- **Nested provider merge semantics** — `use-intl@4.13.7` `dist/esm/development/react.js:44`
  confirms replace-not-merge. This drove the union requirement in `client-namespaces.ts`.
- **`force-dynamic` rationale** — `src/app/layout.tsx:78-86` records it as an ADR-0033
  decision, with `generateStaticParams` inertness as the known consequence. Confirms payload
  size is a constraint to design around rather than remove.

Prior art in-repo: spec 068's `plan.md` (Option A route-move rationale) and `key-map.md`
(the "keyed by name, never by index" rule this plan inherits).
