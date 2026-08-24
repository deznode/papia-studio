# Wave 0 Context — gates and plumbing

**Spec:** 070-kriolu-app-locale
**Completed:** 2026-08-23
**Branch:** `feat/070-kriolu-app-locale`
**Tasks:** T-01, T-02 (pre-existing), T-03, T-04, T-06 — 5 of 5. T-05 (term glossary) not
started; it needs a native speaker and is the critical path into Wave 2a.

**Strings moved: zero.** That was the design: gates authored after 649 strings land get
authored to pass whatever arrived. Both catalogs are byte-unchanged.

---

## What shipped

| Task | Outcome                                                                          |
| ---- | -------------------------------------------------------------------------------- |
| T-01 | Client provider relocated from `[locale]/layout.tsx` to both route-group layouts |
| T-02 | **No work needed — already existed.** See correction below                       |
| T-03 | `scripts/lint-message-catalogs.mjs`, wired into root `pnpm lint`                 |
| T-04 | `src/test/intl.tsx` docs generalized past marketing scope                        |
| T-06 | Payload measured before and after                                                |

New files: `src/i18n/client-namespaces.ts`, `scripts/lint-message-catalogs.mjs`,
`messages/papia.vocabulary.txt`, and three test suites.

---

## Correction: T-02 was already built

`src/__tests__/messages-parity.test.ts` exists and passes (6 tests). `spec.md` FR-007 and
`reuse-matrix.md` both originally claimed no such test existed — the extraction audit that
scoped this spec looked for catalog _strings_, not catalog _gates_, and missed it. Both
documents are corrected; the classification moved CREATE → REUSE (now 7 REUSE / 7 ENHANCE /
2 CREATE).

The existing test is stronger than T-02 specified: it names missing keys rather than counting
them, catches orphans left by a rename, asserts array lengths so `hero.headingLines` cannot
silently collapse to one line, and separately checks the data-id↔catalog-key contract for keys
addressed through template literals — a class of breakage neither the compiler nor a plain
parity check can reach.

**Lesson for later waves:** the audit is a reliable inventory of _copy_, and not evidence
about _infrastructure_. T-04 turned out the same way — the global `next/navigation` mock it
called for already lives in `src/test/setup-dom.ts`, leaving only a documentation fix.

---

## Three traps found by reading installed source

None of these are visible from documentation, and each would have failed at runtime.

**1. `use-intl`'s provider replaces messages; it does not merge them.**

```js
messages: messages === undefined ? prevContext?.messages : messages;
// use-intl@4.13.7 dist/esm/development/react.js:44
```

A group provider passing only its own namespaces silently discards the parent's. Since
`LocaleSwitcher` renders in `AppHeader` **and** `Sidebar` — inside the `(app)` tree, whose
`APP_NAMESPACES` is empty in Wave 0 — the switcher would have thrown on the header of every
app page. Hence `APP_CLIENT_NAMESPACES` / `MARKETING_CLIENT_NAMESPACES` are unions with
`SHARED_NAMESPACES`. Verified by deliberately dropping the union: 3 tests fail with the real
`MISSING_MESSAGE` error.

**2. `useLocale()` throws without a provider above it.**

`HtmlLangSync` renders in `[locale]/layout.tsx`, above both groups. Once the provider moved
down, it had no context, and `useLocale()` resolves through `useIntlContext()`, which throws
`'No intl context found'` rather than degrading. It now takes `locale` as a **prop** — the
honest fix, since it never needed the catalog, only the locale, and its parent has already
validated one out of `params`. Its first test renders it with no provider at all, mirroring
production.

**3. Key order, not just key set, decides byte-identity.**

The union was first written `[...MARKETING, ...SHARED]`, which yields `["nav",
"localeSwitcher"]` where the old allowlist was `["localeSwitcher", "nav"]`. Same keys,
different serialization — equivalent, not identical. Shared-first ordering costs nothing and
makes T-01's byte-identical requirement literally true; the test compares bytes, not sizes.

---

## T-06 — payload measurements

Serialized bytes crossing the RSC boundary, per request (`force-dynamic`, ADR-0033, means
uncached):

| Locale | Route          | Before | After | Delta     |
| ------ | -------------- | -----: | ----: | --------- |
| en     | `/`            |  202 B | 202 B | identical |
| en     | `/editor/{id}` |  202 B |  69 B | −133 B    |
| kea    | `/`            |  214 B | 214 B | identical |
| kea    | `/editor/{id}` |  214 B |  67 B | −147 B    |

Today's saving is trivial and not the point. The point is the slope: as waves 2a–2c add
~40 KB of app namespaces, marketing stays at 202 B instead of growing with it. Re-measure at
the end of each copy wave against this table.

---

## T-03 — the catalog gate

`node scripts/lint-message-catalogs.mjs`, run from root `pnpm lint`, so CI's existing Lint
job picks it up with **no workflow edit**. Lints translated catalogs only; the default locale
is skipped by construction rather than by name. Reads `locales` / `defaultLocale` from
`src/i18n/routing.ts` rather than globbing `messages/`.

- Current state: **86 strings, clean, zero advisory findings**
- Proven non-vacuous: injecting `"Proteçãu di dadus"` produces
  `error … [ALUPEC_CHAR_CEDILLA] — "Proteçãu"` and exit 1

**`messages/papia.vocabulary.txt` (new).** The first run produced 10 warnings, all
`ALUPEC_ORTHO_C_HARD` on three proper nouns: `ALUPEC`, `CLI`, `Code` (from "VS Code"). The
linter is right that ALUPEC has no hard `c`; it is wrong that "ALUPEC" should be spelled
"ALUPEK". ADR-0025 designates `papia.vocabulary.txt` for exactly this, and the linter's
`userWords` option consumes it. A gate with permanent known noise is one people learn to skip,
so it is now at zero.

**Watch in later waves:** every new proper noun in Kriolu UI copy may need an entry here.
Add the _name_, and only the name — this file is descriptive vocabulary, never normative
policy (that is `papia.glossary.json`).

---

## Verification

All fresh output, not carried forward:

```
pnpm -C packages/skrebe-web exec tsc --noEmit    clean
pnpm lint                                        exit 0  (incl. new lint:catalogs)
pnpm -r test                                     exit 0
  skrebe-web        178 files / 1951 tests       (was 176 / 1938 — +2 files, +13 tests)
  text-core, llm-core, vscode-papia, skrebe-editor, harness, text-cli   all pass
pnpm build:web                                   exit 0, 59 static pages
node scripts/lint-message-catalogs.mjs           exit 0, 86 strings clean
```

One caveat worth recording: an early `pnpm test` run showed an unhandled rejection in
`ProjectPanel.test.tsx` (`window is not defined` in a teardown-time `setState`). It did not
reproduce — 3 clean runs before the change and 3 after — so it is the known happy-dom
teardown flake, not a regression. Re-running before investigating is the right first move if
it reappears.

---

## Confessions

- **The `LocaleSwitcher` app-header AC is verified by test, not in a browser.** The test
  renders the real component through the real provider with exactly what `(app)/layout.tsx`
  supplies, and fails correctly when the union is dropped. Nobody has loaded `/kea/skrebe` in
  a browser since the provider moved. FR-008 / T-19 covers that; it is not covered now.
- **`APP_NAMESPACES` is empty, so the app provider is currently doing nothing visible.** The
  `(app)` tree renders no catalog strings yet. Wave 2a is the first time that code path
  carries real weight, and the first genuine test of the union in production.
- **The gate lints strings in isolation, one leaf at a time.** A rule needing sentence or
  document context sees a fragment. Adequate for orthography — which is what the failing
  severities are — but it is not the same check `/editor` runs over a document.
- **T-03's script parses `routing.ts` with a regex** rather than importing it, because the
  script is plain `.mjs` and `routing.ts` is TypeScript with an `@/` alias. It fails loudly
  (exit 2) if the shape changes, but it is a regex against source, and reformatting that
  declaration would break it.

---

## Next

**T-05, the term glossary, is the whole critical path.** It is the smallest task in Wave 0
and blocks all three copy waves: without it the Kriolu for _paragraph_, _proposal_, _panel_,
and _draft_ gets settled independently in three separate reviews, and no single diff reveals
the divergence.

Wave 2a (380 strings, 56 files) is otherwise ready to start — T-01 unblocks T-07/T-08/T-09,
and T-02/T-04 are done.
