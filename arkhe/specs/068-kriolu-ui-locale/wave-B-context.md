# Wave B Context — 068-kriolu-ui-locale

**Branch:** `feat/068-kriolu-ui-locale`
**Waves completed:** A (T-01, T-02), B (T-03, T-04, T-12), and **T-05 pulled forward from C**
**Remaining:** T-06 (Wave C), D (T-07, T-08, T-09), E (T-10, T-11) — all `DEFERRED`
**Task status:** 6 COMPLETED, 6 DEFERRED

---

## ✅ Serving state — resolved by pulling T-05 forward

Wave B initially left **every page route 404ing**: T-04 activated locale negotiation, which
rewrites `/skrebe` → `/en/skrebe`, while T-05 (the route move creating `src/app/[locale]/`)
was still deferred — so the rewrite target did not exist.

**That was a planning error in the wave boundary, not a code defect.** T-04 and T-05 are not
separable; middleware and route tree must land together. T-05 was pulled forward out of Wave C
to close it. Verified against a running dev server:

| Path          | Before T-05 | After T-05                           |
| ------------- | ----------- | ------------------------------------ |
| `/`           | 404         | **200**                              |
| `/skrebe`     | 404         | **200**                              |
| `/dictionary` | 404         | **200**                              |
| `/docs`       | 404         | **200**                              |
| `/kea`        | 404         | **200**                              |
| `/kea/skrebe` | 404         | **200**                              |
| `/xx/skrebe`  | —           | **404** ✅ (invalid locale rejected) |
| `/api/health` | 200         | **200**                              |

English paths serve **unprefixed with no redirect**, which is FR-003's core guarantee.

**Lesson for the remaining waves:** a wave boundary is only a valid stopping point if the app
serves at it. T-06/T-09 have the same coupling risk — `/kea` currently renders English text
(components still read `content.ts`) and `<html lang>` is still `en`. Both are cosmetic, not
breaking, so Wave C/D boundaries are safe.

---

## Quality gates (fresh evidence)

| #   | Gate                | Result  | Evidence                                                                                    |
| --- | ------------------- | ------- | ------------------------------------------------------------------------------------------- |
| 1   | Task completion     | PASS    | tasks.md: 5 COMPLETED, 7 DEFERRED, 0 SELECTED                                               |
| 2   | File evidence       | PASS    | `git diff --stat`: 4 files, +307/−15; untracked: `messages/`, `src/i18n/`, `src/__tests__/` |
| 3   | Tests green         | PASS    | `pnpm test:web` → **174 files, 1888 tests passed**                                          |
| 4   | No placeholders     | PASS    | grep TODO/FIXME/XXX/NotImplemented over changed files → **0**                               |
| 5   | Acceptance criteria | PARTIAL | see below                                                                                   |
| 6   | Confessions         | PASS    | this file                                                                                   |

Additional: `pnpm lint` → 0 errors, 18 warnings, **none** in new files (pre-existing
`react-hooks/refs`). `pnpm build:web` succeeds.

### Criterion not met

- **T-04:** "A Clerk-protected `/kea/*` route authenticates, and post-sign-in returns to the
  `/kea`-prefixed path." Unit tests cover the composition (`clerkHandler` returns the i18n
  response), but the real post-sign-in redirect cannot be exercised while every page 404s.
  **Carry into Wave C** and verify after T-05.

---

## Confessions — Wave B

### T-01: next-intl config

- **Shortcuts**: None.
- **Assumptions**: `createNextIntlPlugin("./src/i18n/request.ts")` finds the config at a
  non-default path. Build succeeds, but nothing has actually _rendered_ through it yet, so the
  request config is unproven end-to-end.
- **Uncertainties**: `OG_LOCALE.kea = "kea_CV"` — plausible BCP-47/OG form, unverified against
  what crawlers accept.
- **Deviations**: Added `HTML_LANG` / `OG_LOCALE` maps to `routing.ts`, which plan.md assigned
  to T-09. Cheaper to define beside the locale list than to invent later.

### T-02: en.json extraction

- **Shortcuts**: Components are **not** rewired — the catalog is additive and nothing imports
  it yet. That was the plan (T-06 rewires), but it means the English page still renders from
  `content.ts`, so the "visually unchanged" AC in FR-004 is **not yet testable**.
- **Assumptions**: The key namespace won't need restructuring once components consume it.
  Nested-object shape mirrors the modules; if a component wants a flat list, keys shift.
- **Uncertainties**: `tools.audiences.*` is keyed by the English literal (`Translators`) because
  the module's `Audience` union uses those strings as values. Slightly awkward.
- **Deviations**: Added `localeSwitcher.*` and `docsFallback.*` (T-07/T-08 strings) early, so
  T-03 could draft all Kriolu in one pass rather than reopening the catalog twice.

### T-03: kea.json draft

- **Shortcuts**: None on process — the lint gate was run properly after the harness bug below.
- **Assumptions**: **That my Kriolu is good.** This is the real uncertainty in the wave. The
  linter proves orthography only; register and idiom are unverified and some strings are
  probably stiff. See `kriolu-review.md` for the ⚠️-marked ones.
- **Uncertainties**: `tras di bu kosta` (calque of "behind your back"); `menus di` for
  "under/less than"; `konsertu` (fix) colliding with "concert"; whether `IA` or `AI` is right.
- **Deviations**: Rephrased 4 strings to dodge dialect-marked forms rather than choosing a
  variant — per FR-005, but it cost meaning in one case (`Check my Kriolu` → `Verifika Kriolu`,
  losing the possessive).

### T-04: proxy.ts composition

- **Shortcuts**: None.
- **Assumptions**: Returning `undefined` from Clerk's handler for API paths makes Clerk proceed
  with default behaviour. Asserted in tests **against a mock**, not against real Clerk.
- **Uncertainties**: Whether next-intl's response headers survive Clerk's merge in production
  exactly as the mock implies. Only a real request proves it — blocked until T-05.
- **Deviations**: plan.md described 5 stages with locale as its own stage. Implementation folds
  locale _inside_ Clerk's handler (the Clerk-documented pattern) rather than calling it as a
  separate stage, because a standalone call would compute a response Clerk then discards,
  silently dropping the locale rewrite. The **observable ordering is unchanged**; the internal
  shape differs from plan.md. Worth recording in ADR-0033.

### T-12: key-parity test

- **Shortcuts**: None. Genuine RED (missing `kea.json`) → GREEN after T-03.
- **Assumptions**: Arrays are leaves. A locale needing a different array _length_ (not just
  content) would fail — intended for `hero.headingLines`, possibly wrong for a future key.
- **Uncertainties**: None significant.
- **Deviations**: None.

---

## ⚠️ Near-miss worth remembering

The first ALUPEC lint run reported **0 findings across 81 strings** and I nearly recorded that
as a clean pass. A control run on deliberately invalid text (`chuva coração`) also returned 0 —
which is impossible, and exposed the real cause:

> **`createLinter()` returns a linter with an EMPTY rule set.** It only registers the two
> `strictSpec` rules when that policy flag is set. Callers must
> `createLinter().registerAll(ALL_ALUPEC_RULES)` — 26 rules.

Any script that lints via `createLinter()` alone silently validates nothing. Worth checking
whether other callers in the repo have the same bug.

After the fix: `kea.json` → 0 errors, 10 warnings (all hard-`c` on `ALUPEC`/`VS Code`/`CLI`).
Control `en.json` → 53 findings incl. 4 errors.

---

### T-05: route move (pulled forward)

- **Shortcuts**: None.
- **Assumptions**: None material — git recorded all 16 moves as renames (`R`), only the 2 docs
  files as `RM`, confirming the move was clean.
- **Uncertainties**: The **8 E2E specs were not executed**. They navigate by English path, and
  those paths were verified to return 200 unprefixed with no redirect — strong evidence, but
  not the same as a green E2E run. Worth running before merge.
- **Deviations**: Two, both worth carrying into ADR-0033.
  1. `<html lang>` stays in the **root** layout rather than moving into `[locale]/layout.tsx`.
     Next requires the root layout to own `<html>`, so the locale must be read there via
     `getLocale()` rather than from params. plan.md implied the locale layout would own it.
  2. `generateStaticParams` was corrected to the locale × quadrant × slug product as planned —
     **but it currently changes nothing observable.** `export const dynamic = "force-dynamic"`
     in the root layout makes every route dynamic (`ƒ` in build output, before and after), so
     there is no pre-rendering to lose. The FR-003 criterion about pre-rendered route counts
     rested on a false premise. T-09 must decide whether `force-dynamic` stays; only then does
     `generateStaticParams` matter.

---

## Files

**Created:** `src/i18n/{routing,navigation,request}.ts`, `messages/{en,kea}.json`,
`src/__tests__/{messages-parity,proxy}.test.ts`
**Modified:** `next.config.ts` (+4), `src/proxy.ts`, `package.json`, `pnpm-lock.yaml`
**Untouched:** all 16 route files, all marketing components, `content.ts`/`tools.ts`/`nav-links.ts`

---

## Resume

```
/core:develop @arkhe/specs/068-kriolu-ui-locale/
```

**Wave C first task is T-05** — it must run before anything else, because it restores a
serving app. Do not reorder.
