# Kriolu (kea) UI Locale Tasks

**Spec:** 068-kriolu-ui-locale
**Total Tasks:** 12
**Estimated Effort:** ~36h
**This session's scope:** Waves A–B (T-01, T-02, T-03, T-04, T-12), stopping at the Kriolu
copy review point. Waves C–E are marked `DEFERRED` — planned, not dropped; resuming with
`/core:develop @arkhe/specs/068-kriolu-ui-locale/` re-selects them.
**Branch:** `feat/068-kriolu-ui-locale`

> **Terminology warning.** The spec calls this "**Spec Wave 1 of 4**" (the product-level
> split: marketing → app chrome → Settings → gates). This file's "Wave A–E" are _task_
> waves — parallel execution groups **inside** Spec Wave 1. They are not the same thing.

---

## Wave A (Parallel - No Dependencies)

### T-01: Install next-intl and create the i18n configuration module

**Type**: feature
**Priority**: P0
**Effort**: S
**Status**: COMPLETED
**Dependencies**: none
**Wave**: A
**Files**: `packages/skrebe-web/package.json`, `src/i18n/routing.ts`, `src/i18n/request.ts`, `src/i18n/navigation.ts`, `next.config.ts`

#### Description

Add `next-intl` and stand up its three configuration modules, plus the Next config plugin
wrapper. No routes move and no copy changes in this task — this is pure plumbing so that
everything downstream has something to import.

#### Acceptance Criteria

- [ ] `next-intl@^4.13.6` in `packages/skrebe-web/package.json`; `pnpm install` clean
- [ ] `src/i18n/routing.ts`: `locales: ["en","kea"]`, `defaultLocale: "en"`, `localePrefix: "as-needed"`
- [ ] `src/i18n/request.ts` throws on an unrecognised locale rather than silently defaulting
- [ ] `src/i18n/navigation.ts` exports `Link`, `redirect`, `usePathname`, `getPathname`
- [ ] `next.config.ts` wrapped in `createNextIntlPlugin()` with `output`, `outputFileTracingRoot`, `images`, and the whole `headers()` CSP block **unchanged**
- [ ] `pnpm build:web` still succeeds

#### Technical Notes

Wrap, don't rewrite, `next.config.ts` — the CSP array is load-bearing (Clerk origins, the
`127.0.0.1:8000` sidecar origin from ADR-0027 §3). `git diff next.config.ts` should show
only the import and the export wrapper.

#### Verification

```bash
cd packages/skrebe-web && pnpm build:web && git diff --stat next.config.ts
```

**Expected:** build succeeds; `next.config.ts` diff is ≤ 4 lines.

---

### T-02: Define catalog key structure and extract `messages/en.json`

**Type**: refactor
**Priority**: P0
**Effort**: M
**Status**: COMPLETED
**Dependencies**: none
**Wave**: A
**Files**: `messages/en.json`, `src/components/marketing/content.ts`, `tools.ts`, `nav-links.ts`

#### Description

Transcribe the user-visible strings out of the three marketing content modules into
`messages/en.json`, establishing the key namespace the Kriolu catalog will mirror. Components
are **not** rewired yet (that is T-06) — this task produces the catalog and the key map only,
so the Kriolu draft can start in parallel with the routing work.

#### Acceptance Criteria

- [ ] `messages/en.json` contains every user-visible string from `content.ts`, `tools.ts`, `nav-links.ts`
- [ ] `CONTAINER`, `GUTTER`, `MUTED_LINK` are **absent** from the catalog and still exported from `content.ts` (they are Tailwind class strings, not copy)
- [ ] All `href` values remain in the content modules; only `label` text is transcribed
- [ ] `HERO.headingLines` maps to a **two-element array**, preserving the deliberate line break
- [ ] Key namespaces are stable and surface-scoped (e.g. `hero.*`, `tools.*`, `nav.*`, `footer.*`, `docs.*`)
- [ ] A key map is written to the wave notes so T-03 can mirror it exactly

#### Technical Notes

`tools.ts` models featured cards as a discriminated union enforcing "sends you somewhere
**or** says it isn't ready — never neither, never both" (the Papia ASR coming-soon card).
Extract only the string fields; the union's shape must survive so exhaustiveness still
type-checks.

#### Verification

```bash
cd packages/skrebe-web && npx tsc --noEmit && \
  grep -c "CONTAINER\|GUTTER\|MUTED_LINK" messages/en.json
```

**Expected:** typecheck passes; grep prints `0`.

---

## Wave B (Depends on Wave A)

### T-03: Draft `messages/kea.json` and validate it with the ALUPEC linter

**Type**: feature
**Priority**: P0
**Effort**: M
**Status**: COMPLETED
**Dependencies**: [T-02]
**Wave**: B
**Files**: `messages/kea.json`, wave notes

#### Description

Author the Kriolu marketing copy against T-02's key map, in neutral dialect, and run it
through `@papia/text-core`'s ALUPEC linter — the product validating its own interface text.
**Surface this for native-speaker review before the route move lands**, per FR-005.

#### Acceptance Criteria

- [ ] Every key in `en.json` has a `kea.json` value; zero missing keys
- [ ] Zero `error`-severity ALUPEC findings
- [ ] Zero forbidden characters (`ç`, `ã`, `õ`, `ñ`); no `ch`/`j`/`li`/`ni` where `tx`/`dj`/`lh`/`nh` is correct
- [ ] **Zero occurrences of `mas` and `ma`** (blocked on #189)
- [ ] No string depends on a `confidence: 0` wordlist entry
- [ ] Every string rephrased to dodge a dialect-marked form is listed in the wave notes with the variants it was avoiding
- [ ] Review sheet produced: English source beside Kriolu draft, per key

#### Technical Notes

The linter proves orthography, never register — a string can be perfectly ALUPEC-compliant
and still read stiff or wrong. The review sheet is the actual deliverable of this task; the
lint pass is the floor, not the goal. `HERO.headingLines` is already Kriolu
(`"Bu ta papia."` / `"Nu ta skrebe."`) and should carry over unchanged.

#### Verification

```bash
cd packages/skrebe-web && node -e "const e=require('./messages/en.json'),k=require('./messages/kea.json');const f=(o,p='')=>Object.entries(o).flatMap(([a,b])=>typeof b==='object'&&!Array.isArray(b)?f(b,p+a+'.'):[p+a]);const m=f(e).filter(x=>!f(k).includes(x));console.log('missing:',m.length,m)" && \
  grep -oiE "\bmas\b|\bma\b|[çãõñ]" messages/kea.json | wc -l
```

**Expected:** `missing: 0 []`; grep count `0`.

---

### T-04: Compose locale negotiation into `src/proxy.ts`

**Type**: feature
**Priority**: P0
**Effort**: L
**Status**: COMPLETED
**Dependencies**: [T-01]
**Wave**: B
**Files**: `src/proxy.ts`, `src/__tests__/proxy.test.ts`

#### Description

Insert next-intl's middleware into the existing chain at the one position that preserves all
three current behaviours. **This is the highest-risk task in the wave** — a mistake here
breaks authentication or the `skrebe.app` redirect.

#### Acceptance Criteria

- [ ] Order is: (1) `skrebe.app`/`www.skrebe.app` 301 → (2) `/api` short-circuit → (3) locale negotiation → (4) `isLocalMode()` bypass → (5) `clerkMiddleware()`
- [ ] `skrebe.app/kea/skrebe` → **exactly one** 301 → `papia.studio/kea/skrebe` (prefix preserved)
- [ ] `/api/translate` never passes through next-intl, and still reaches Clerk
- [ ] `/kea/skrebe` resolves when `isLocalMode()` is true
- [ ] A Clerk-protected `/kea/*` route authenticates, and post-sign-in returns to the `/kea`-prefixed path
- [ ] `config.matcher` still excludes `_next` and the static-extension list, and still includes `/(api|trpc)(.*)`
- [ ] One unit test per bullet above

#### Technical Notes

next-intl's documented pattern calls `createMiddleware(...)` **inside** the default export and
returns/alters its response (their example function is even named `proxy`). Their recommended
matcher excludes `api`; this project's cannot, because Clerk needs it — hence the explicit
`/api` short-circuit at stage 2 rather than a matcher change. Stage 3 must precede stage 4:
`isLocalMode()` returns early, so putting locale after it makes `/kea` dead in local dev.

#### Verification

```bash
cd packages/skrebe-web && pnpm vitest run src/__tests__/proxy.test.ts
```

**Expected:** all proxy tests pass, including the single-redirect and local-mode cases.

---

### T-12: Catalog key-parity test

**Type**: test
**Priority**: P1
**Effort**: S
**Status**: COMPLETED
**Dependencies**: [T-02]
**Wave**: B
**Files**: `src/__tests__/messages-parity.test.ts`

#### Description

A test that fails when `kea.json` is missing any key present in `en.json`. Pulled forward
from Spec Wave 4 because a missing key renders a raw dotted key string (`hero.lead`) to a
user in production — and the catalog only grows across Waves 2–4, where the same gap gets
easier to introduce and harder to spot.

Written **before** T-03 fills the Kriolu catalog, so it starts red and T-03 turns it green.

#### Acceptance Criteria

- [ ] Recurses nested catalog objects, comparing full dotted key paths (not just top level)
- [ ] Fails with the **list of missing keys**, not just a count — a bare count is useless when the catalog has hundreds of entries
- [ ] Also fails on keys present in `kea.json` but absent from `en.json` (orphans left by a rename)
- [ ] Asserts array-valued keys (e.g. `hero.headingLines`) match in **length** across locales
- [ ] Red before T-03; green after
- [ ] Runs inside `pnpm test:web`, so CI enforces it (per the all-package gate closed in #177)

#### Technical Notes

Locale-agnostic by construction: iterate `routing.locales` from `src/i18n/routing.ts` rather
than hardcoding `["en","kea"]`, so Spec Waves 2–4 — and any third locale — are covered for
free without editing this test.

#### Verification

```bash
cd packages/skrebe-web && pnpm vitest run src/__tests__/messages-parity.test.ts
```

**Expected:** red before T-03 (listing every missing key); green after.

---

## Wave C (Depends on Wave B)

### T-05: Move the 16 routes under `src/app/[locale]/`

**Type**: refactor
**Priority**: P0
**Effort**: L
**Status**: COMPLETED
**Dependencies**: [T-01, T-04]
**Wave**: C
**Files**: `src/app/[locale]/**` (moved), `src/app/[locale]/layout.tsx` (new), both docs route files

#### Description

Relocate the `(app)` and `(marketing)` groups beneath a `[locale]` segment, add the locale
layout, and repair `generateStaticParams` for the added dimension. `src/app/api/**` does not
move.

#### Acceptance Criteria

- [ ] 10 `(app)` + 6 `(marketing)` routes under `src/app/[locale]/`, groups preserved
- [ ] `src/app/api/**` unmoved
- [ ] All 14 English paths resolve unprefixed with **no redirect** and no 404
- [ ] `src/app/[locale]/layout.tsx` calls `setRequestLocale(locale)` and wraps children in `NextIntlClientProvider`
- [ ] `generateStaticParams` in both docs routes returns locale × quadrant × slug; pre-rendered route count read from **build output**
- [ ] `MarketingHeader` still has no `"use client"` and no `usePathname()`
- [ ] The 2 colocated route tests move with their routes; `pnpm test:web` passes
- [ ] The 8 E2E specs are **unedited** and still pass

#### Technical Notes

Use `git mv` so history follows. Only one relative import exists in the whole route tree
(`(app)/skrebe/page.tsx:2` → `./SkrebeApp`) and its target moves with it, so no import
rewriting is expected — if the typechecker disagrees, stop and find out why rather than
patching. The E2E specs are the canary for FR-003: if any needs editing, `as-needed` is
misconfigured.

#### Verification

```bash
cd packages/skrebe-web && pnpm build:web 2>&1 | grep -E "^[├└│ ]*[○●ƒ]" | head -30 && pnpm test:web
```

**Expected:** route manifest lists both locales for docs routes; tests pass; no E2E edits.

---

### T-06: Rewire marketing components to read from the catalogs

**Type**: refactor
**Priority**: P0
**Effort**: M
**Status**: COMPLETED
**Dependencies**: [T-02, T-05]
**Wave**: C
**Files**: `src/components/marketing/*.tsx`, `src/components/marketing/docs/*.tsx`

#### Description

Point the marketing components at `getTranslations()` / `useTranslations()` instead of direct
content-module imports, and switch internal navigation to the locale-aware `Link`.

#### Acceptance Criteria

- [x] Server components (`MarketingHeader`, `Footer`, `Hero`, `StudioGrid`, `HowItWorks`, …) use `getTranslations()` and remain server components
- [x] Client components (`MobileNavMenu`) use `useTranslations()`
- [x] Internal links use `Link` from `src/i18n/navigation.ts`, so `/kea` navigation keeps its prefix
- [x] **The English `/` renders visually unchanged** — verified by before/after screenshot comparison, not by reading the diff
- [x] `/kea` renders the Kriolu catalog end to end
- [x] No raw `--primary` node introduced

#### Technical Notes

`nav-links.ts` documents why `MarketingHeader` is a server component and uses absolute hrefs
(`/#tools`) — preserve that; next-intl's `Link` works server-side, so nothing needs to become
a client component.

#### Verification

```bash
cd packages/skrebe-web && grep -rn "use client" src/components/marketing/MarketingHeader.tsx | wc -l
```

**Expected:** `0`. Plus screenshot comparison of `/` before/after showing no visual delta.

---

## Wave D (Depends on Wave C)

### T-07: `LocaleSwitcher` component

**Type**: feature
**Priority**: P1
**Effort**: M
**Status**: COMPLETED
**Dependencies**: [T-05]
**Wave**: D
**Files**: `src/components/LocaleSwitcher.tsx`, `MarketingHeader.tsx`, `Sidebar.tsx`

#### Description

A language control mirroring `ThemeToggle`'s shape, mounted in the two places `ThemeToggle`
already lives.

#### Acceptance Criteria

- [x] Switching preserves the current path (`/dictionary` ↔ `/kea/dictionary`)
- [x] Writes the `NEXT_LOCALE` cookie so a later unprefixed visit honours the choice
- [x] Languages labelled in their own language ("English", "Kriolu") — never translated
- [x] Keyboard reachable, `focus-visible:ring-2 focus-visible:ring-ring`
- [x] Accessible name doubles as tooltip (the `ThemeToggle` invariant: one string, so screen reader and pointer user can never disagree)
- [x] Semantic tokens only — **no raw `--primary` node** (must not become a 5th `UX-020` residue)
- [x] Mounted in `MarketingHeader` (~line 46) and `Sidebar` (~line 280)

#### Technical Notes

`ThemeToggle.tsx` is the template: `"use client"`, `cn()` for class merging, a `strokeWidth`
prop because the marketing header wants 1.8 and the app sidebar wants lucide's default 2.
Copy the affordance, **not** the persistence — theme uses `localStorage`, which `proxy.ts`
cannot read.

#### Verification

```bash
cd packages/skrebe-web && pnpm vitest run src/components/__tests__/LocaleSwitcher.test.tsx
```

**Expected:** tests pass, including path preservation and cookie write.

---

### T-08: Docs Kriolu-fallback notice

**Type**: feature
**Priority**: P1
**Effort**: S
**Status**: COMPLETED
**Dependencies**: [T-03, T-05]
**Wave**: D
**Files**: `src/components/marketing/docs/DocsLocaleNotice.tsx`, `[locale]/(marketing)/docs/[quadrant]/[slug]/page.tsx`

#### Description

Tell a Kriolu visitor that a docs article is still English, rather than letting it read as an
abandoned translation.

#### Acceptance Criteria

- [x] Renders on `/kea/docs/{quadrant}/{slug}`, not on `/docs/...`
- [x] Composes `<Callout type="note">` rather than introducing a new visual
- [x] Links to the English URL of the same article
- [x] Notice text is Kriolu and satisfies T-03's constraints
- [x] `docEditUrl` still points at the English GitHub source

#### Technical Notes

`Callout` is a server component and `type="note"` uses `border-l-border-muted` — no
`--primary` token, so the UX-020 constraint is satisfied by construction. Its comment notes
nothing in `content/docs/` uses it today; this becomes its first real consumer.

#### Verification

```bash
cd packages/skrebe-web && grep -n "Callout" src/components/marketing/docs/DocsLocaleNotice.tsx
```

**Expected:** notice composes `Callout`; manual check that `/docs/...` renders without it.

---

### T-09: Locale-aware `<html lang>` and Open Graph locale

**Type**: bug
**Priority**: P1
**Effort**: M
**Status**: COMPLETED
**Dependencies**: [T-05]
**Wave**: D
**Files**: `src/app/layout.tsx`, `src/app/[locale]/layout.tsx`

#### Description

Fix the two root-layout defects that go live the moment `/kea` exists, and settle the
`force-dynamic` ↔ static-rendering question.

#### Acceptance Criteria

- [x] `<html lang="kea">` on Kriolu pages, `lang="en"` on English pages
- [x] `openGraph.locale` no longer hardcoded `"en_US"`; correct per locale
- [x] The `export const dynamic = "force-dynamic"` interaction is **resolved explicitly** — either `setRequestLocale` is wired per segment for static rendering, or the decision to remain dynamic is recorded in ADR-0033 with its reason
- [x] Self-hosted `next/font` (Inter, JetBrains Mono) unchanged; no runtime font request introduced

#### Technical Notes

`<html lang>` is not cosmetic: a screen reader will otherwise pronounce Kriolu with English
rules, which is precisely the audience this wave exists for.

#### Verification

```bash
cd packages/skrebe-web && curl -s localhost:3001/kea | grep -o '<html[^>]*lang="[^"]*"' && \
  curl -s localhost:3001/ | grep -o '<html[^>]*lang="[^"]*"'
```

**Expected:** `lang="kea"` and `lang="en"` respectively.

---

## Wave E (Depends on Wave D)

### T-10: ADR-0033 — locale strategy

**Type**: task
**Priority**: P1
**Effort**: S
**Status**: COMPLETED
**Dependencies**: [T-04, T-09]
**Wave**: E
**Files**: `docs/adr/0033-*.md`, `docs/adr/README.md`

#### Description

Record the locale decision in the repo's one normative home for it (ADR-0032's principle).
Sequenced late deliberately: the `force-dynamic` resolution from T-09 is required content.

#### Acceptance Criteria

- [x] `docs/adr/0033-*.md` follows existing ADR conventions; registered in `docs/adr/README.md`
- [x] Records `as-needed` prefix and why (circulating `papia.studio` links; the `skrebe.app` 301)
- [x] Records **cookie** persistence and explicitly why not `localStorage` (where theme lives) or `db.userPreferences` — `proxy.ts` can read neither
- [x] Records the 5-stage `proxy.ts` order and what each position protects
- [x] Records the partial-translation fallback policy
- [x] Records rejected alternative: `localePrefix: "never"` (cookie-only) — no shareable Kriolu URL, which defeats the WhatsApp/Facebook distribution the wave exists to serve
- [x] Names Spec Waves 2–4 so the boundary is documented, not implied

#### Verification

```bash
cd /Users/jcosta/Projects/papia-studio && ls docs/adr/0033-*.md && grep -c "0033" docs/adr/README.md
```

**Expected:** file exists; README count ≥ 1.

---

### T-11: Regression gates

**Type**: test
**Priority**: P0
**Effort**: M
**Status**: COMPLETED
**Dependencies**: [T-05, T-06, T-07, T-08, T-09]
**Wave**: E
**Files**: repo-wide

#### Description

Prove the routing change broke nothing, with fresh command output rather than assertion.

#### Acceptance Criteria

- [x] `pnpm lint` clean
- [x] `pnpm -r test` passes across all 7 packages (the gate closed in #177)
- [x] `pnpm build:web` succeeds; route manifest inspected for lost pre-rendering
- [x] Built CSP headers confirmed unchanged (expected, but **confirmed**, not assumed)
- [~] Manual pass under both `/` and `/kea`: `/papia` sidecar status ✅, `/editor/{id}` autosave ✅ (typed text survived a reload at `/kea/editor/{id}`), **Clerk sign-in ❌ not exercised** — ADR-0012 local mode bypasses auth, so a real sign-in cannot be driven locally. Carries T-04's untested post-sign-in-redirect criterion with it; both need a deployed preview.
- [x] Screenshot comparison of English `/` before vs after shows no visual delta

#### Verification

```bash
cd /Users/jcosta/Projects/papia-studio && pnpm lint && pnpm -r test && pnpm build:web
```

**Expected:** all three exit 0.

---

## Dependency Diagram

```mermaid
graph LR
    subgraph WaveA[Wave A - No Dependencies]
        T01[T-01: next-intl config]
        T02[T-02: extract en.json]
    end

    subgraph WaveB[Wave B]
        T03[T-03: draft kea.json + lint]
        T04[T-04: proxy.ts composition]
        T12[T-12: key-parity test]
    end

    subgraph WaveC[Wave C]
        T05[T-05: move 16 routes]
        T06[T-06: rewire components]
    end

    subgraph WaveD[Wave D]
        T07[T-07: LocaleSwitcher]
        T08[T-08: docs notice]
        T09[T-09: html lang + OG]
    end

    subgraph WaveE[Wave E]
        T10[T-10: ADR-0033]
        T11[T-11: regression gates]
    end

    T02 --> T03
    T02 --> T12
    T03 -.turns green.-> T12
    T01 --> T04
    T01 --> T05
    T04 --> T05
    T02 --> T06
    T05 --> T06
    T05 --> T07
    T05 --> T08
    T03 --> T08
    T05 --> T09
    T04 --> T10
    T09 --> T10
    T05 --> T11
    T06 --> T11
    T07 --> T11
    T08 --> T11
    T09 --> T11
```

**Legend:**

- Tasks in the same subgraph run in parallel
- Arrows are blocking dependencies
- **Critical path:** T-01 → T-04 → T-05 → T-06 → T-11 (~21h)

---

## Summary

| Wave      | Tasks            | Effort   | Dependencies |
| --------- | ---------------- | -------- | ------------ |
| A         | T-01, T-02       | S, M     | none         |
| B         | T-03, T-04, T-12 | M, L, S  | Wave A       |
| C         | T-05, T-06       | L, M     | Wave B       |
| D         | T-07, T-08, T-09 | M, S, M  | Wave C       |
| E         | T-10, T-11       | S, M     | Wave D       |
| **Total** | **12**           | **~36h** |              |

### Natural stopping points

| After  | You have                                                                                                                   |
| ------ | -------------------------------------------------------------------------------------------------------------------------- |
| Wave B | Plumbing in place + **Kriolu copy drafted and linted, ready for your review** — nothing user-visible yet, fully revertible |
| Wave C | A working Kriolu landing page at `/kea`; switcher and polish still missing                                                 |
| Wave E | Spec Wave 1 complete and shippable                                                                                         |
