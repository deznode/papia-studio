# Wave 0 Context — gates and plumbing

**Spec:** 070-kriolu-app-locale
**Completed:** 2026-08-23
**Branch:** `feat/070-kriolu-app-locale`
**Tasks:** T-01, T-02 (pre-existing), T-03, T-04, T-06 — 5 of 5.
**T-05 drafted 2026-08-24, RULED 2026-08-27** (see "T-05 — the term glossary" below).
Joaquim ruled on all 12 open questions; the glossary's "Rulings — Joaquim, 2026-08-27"
section is the record. **Wave 0 is closed, 6 of 6.**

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

## T-05 — the term glossary

**Drafted 2026-08-24 →** `term-glossary.md`. Status `AWAITING_REVIEW`. Four of its five
acceptance criteria are met; the fifth (Joaquim's review) is the blocking gate and is open,
with **12 rulings requested**.

Covers the 12 required terms as Tier 1 plus 23 Tier 2 terms, the latter chosen by counting how
many of the 86 copy-bearing files each English term appears in (threshold: ≥4). Frequency, not
intuition, decided the scope.

**8 of the 12 required terms were already settled by shipped `kea.json`** and are quoted
verbatim rather than re-invented: `paragrafu`, `glosariu`, `disionariu`, `painel`, `raskunhu`,
`dokumentu`, `aseita`, `garda`. Only _proposal_, _issue_, _reject_ and _undo_ had no
precedent. That ratio is the useful result: the 068 landing review did most of this work
already, and the risk was re-deciding it inconsistently rather than deciding it at all.

### Three findings that change the work

**1. There is no Undo command in this UI.** T-05 lists "undo" as a required term, so the
obvious move is a verb entry. But a search turns up no Undo button, menu item, or shortcut
anywhere. Every occurrence is the participle inside a destructive-confirm warning — "This
cannot be undone." — across **8 dialogs** (`Home.tsx:398`, `editor/[id]/page.tsx:3718`,
`TranslationMemoryPanel.tsx:269`, `RestoreDialog.tsx:50`, `VersionHistoryPanel.tsx:242`,
`TranslationMemorySection.tsx:170`, `BulkPane.tsx:130`, `DictionaryWorkbench.tsx:855`). So
the ruling needed is a **fixed phrase, not a verb** — and it is the sentence standing between
a user and eight irreversible actions. It is now ruling #1 on the list.

**2. `panel` and `pane` are different objects, and shipped copy already conflates them.**
"Collapse panel" (a dockable rail surface) and "Remove pane" (half of the split view) are
different actions. The reviewed 068 string "Kriolu ta entra na **painel** di direita"
describes a _pane_. Proposed: `painel` = panel, `ladu` = pane — but reassigning it the other
way is equally defensible, so it is flagged rather than silently decided.

**3. The project wordlist is the wrong source for interface terms, and actively misleads.**
`alupec-wordlist.json` is 3,198 entries of everyday speech. Queried for these terms it returns
`disroka`/`popa` for _save_ (save as in **rescue**), `dimiti` for _accept_ (actually
**dismiss**), `ekran`/`vidrasa` for _panel_ (**screen**, **windowpane**), and nothing at all
for _paragraph_ or _document_. This is recorded in the glossary's Method section specifically
so nobody "improves" the file later by wiring the wordlist in.

### Verification

```
papia lint <45 extracted Kriolu forms>          exit 0, ✓ 0 problems
papia lint <same fixture + injected violation>  exit 1, 1 error 2 warnings   (non-vacuous)
pnpm lint                                        exit 0  (18 pre-existing warnings, 0 errors)
pnpm -r test                                     exit 0  (7 packages, 3718 tests)
```

Proving the linter non-vacuous mattered more than the clean run: the injected line was
`konsertu di coreção`, and **the linter said nothing about `konsertu`** — the exact word
Joaquim ruled wrong. All three findings came from the Portuguese `coreção` beside it. The
gate proves orthography and nothing else, which is why T-05's real gate is human.

### Correction to this file's own test numbers

The Verification section above records skrebe-web at **178 files / 1951 tests**. The
committed tree at `b60f991` actually produces **179 / 1954** — that run was captured before
the last of the commit's 3 new test files landed. Not a regression: working tree clean, no
untracked test files, all green.

---

## Confessions — T-05

### T-05: Fix the term glossary

- **Shortcuts**: The Tier 2 term list was cut at a frequency threshold of ≥4 files. That is a
  defensible line but an arbitrary one; a term appearing in 3 files can still diverge across
  waves. Terms below the line are unsettled and will be decided ad hoc during drafting.
- **Assumptions**: That `kea.json` precedent is binding. Every SETTLED entry rests on it being
  both reviewed and still wanted — the glossary says explicitly that precedent is evidence,
  not a lock, and invites reversal. Also assumed the extraction audit's 86-file inventory is
  complete; the frequency analysis inherits any file it missed.
- **Uncertainties**: I am not a native speaker, so every RULING recommendation is reasoning
  from morphology and precedent, not from knowing the language. The weakest is _issue_
  (`problema`), where the wordlist evidence is a `confidence: 0.0` record typed as an
  adjective and every attested alternative means _trouble_ rather than _finding_. Plural
  forms are unresolved throughout, and T-10 routes counted nouns through ICU — `proposta` is
  the one that will bite first.
- **Deviations**: T-05's AC frames "undo" as a term to translate; I ruled it is not a term in
  this UI at all and wrote a phrase entry instead. That is a deliberate deviation from the
  task text, made because following it literally would have produced a correct translation of
  a button that does not exist while leaving 8 destructive dialogs unspecified. Also, the
  status field uses `AWAITING_REVIEW`, which is not one of the skill's three status values
  (SELECTED/DEFERRED/COMPLETED) — none of them can express "authored but gated on a human",
  and marking it COMPLETED would have been false.

---

## Next

> **Updated 2026-08-27.** T-05's rulings landed; the section below is kept as the state Wave
> 2a was planned from. Wave 0 is now closed 6/6, and T-11 / T-16 / T-18 are unblocked.
>
> Three rulings bind downstream drafting and are worth reading before T-11:
>
> 1. **`Ka ta pode disfazedu.`** for "cannot be undone" — kept despite being the `ta`+participle
>    construction the 068 review banned. Trap 2 in the glossary is now narrowed to a boundary
>    (suppressed-agent passive banned; impersonal modal about reversibility licensed for this
>    one fixed phrase). A second `-du` passive anywhere is still a defect.
> 2. **`painel` for both _panel_ and _pane_** — the collision was accepted. The shipped landing
>    string is correct as written; the split-view strings must disambiguate by verb and object.
> 3. **`proposta` is plural-invariant** — binds T-10's shipped ICU blocks. `propostas` in an
>    `other` branch is a defect.

**T-05 was drafted but Wave 0 was not yet closed.** The 12 rulings in the glossary were the
gate. Until they landed, T-11 / T-16 / T-18 (the three `kea.json` drafting tasks) were blocked
by construction.

**Wave 2a's extraction half is unblocked and can start now.** T-07, T-08, T-09, T-10 and T-12
depend on T-01 (done) and T-02/T-04 (done) — not on T-05. Only T-11 (draft `kea.json`) and
T-13 (native review) wait on the glossary. Running extraction first is strictly better than
idling: it is mechanical, it is the larger half of the wave (380 strings, 56 files), and it
surfaces any string the audit missed while the term list is still open to additions.
