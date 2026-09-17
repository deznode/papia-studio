# Kriolu (kea) App Surface Locale Specification

**ID:** 070-kriolu-app-locale
**Created:** 2026-08-23
**Status:** Draft
**Predecessor:** [068-kriolu-ui-locale](../068-kriolu-ui-locale/) (Wave 1 — marketing surface)
**ADR:** [ADR-0033](../../../docs/adr/0033-kriolu-ui-locale-strategy.md)

---

## Overview

Spec 068 gave `skrebe-web` a working `kea` locale and translated the marketing surface.
The result is a Kriolu landing page that opens into an English application. This spec
closes that gap for the **editor vertical** — the surface a Kriolu speaker actually works
in: app chrome, `/skrebe`, `/editor/{id}`, the split view, the panel system, the proofread
surface, and the dictionary/glossary composers reachable from them.

**Why now:** the launch announcement targets Kriolu-speaking diaspora groups. Spec 068's
own premise — "sending that audience to an English-only interface undercuts the premise of
the product" — applies with more force one click in than it does on the landing page. A
Kriolu marketing page that hands the reader an English editor is a worse outcome than an
English site, because it promises something the product then withdraws.

**Relationship to 068's deferred waves.** 068 named its Wave 2 as "app chrome" — four files,
`Header.tsx` / `MobileTabBar.tsx` / `NavLinks.tsx` / `AppHeader.tsx`. The extraction audit
(below) shows that boundary does not hold: chrome alone is 44 of 649 strings, and a user who
switches to Kriolu would get a translated header above an entirely English editor. This spec
therefore **absorbs and widens 068 Wave 2**, and **folds in 068 Wave 4** (catalog gates),
which cannot reasonably be deferred past a 649-string catalog. 068 Wave 3 (`components/Settings/`,
17 files) stays deferred — it is not reachable from the editor entry points.

### Evidence base

Scope was measured, not estimated. See [`extraction-audit.md`](extraction-audit.md) for the
per-file inventory. Method: walk the import graph from the four editor entry points
(`(app)/skrebe/page.tsx`, `(app)/skrebe/SkrebeApp.tsx`, `(app)/editor/[id]/page.tsx`,
`(app)/layout.tsx`), then extract JSX text, copy-bearing JSX attributes, and non-JSX string
literals, filtering CSS values, Dexie index specifications, DOMException names, keyboard key
names, and brand nouns.

| Measure                                           | Value                  |
| ------------------------------------------------- | ---------------------- |
| Files reachable from the editor entry points      | 166                    |
| Files carrying user-facing copy                   | 86                     |
| **User-facing strings**                           | **649**                |
| — inside JSX (text + copy attributes)             | 352                    |
| — outside JSX (config objects, labels, errors)    | 297                    |
| Template literals interpolating into English text | 183                    |
| — of those, plural-sensitive                      | 12                     |
| Test files touching a copy-bearing component      | 104 of 181             |
| — of those, asserting on user-facing text         | 40                     |
| For comparison: spec 068 Wave 1 catalog           | 85 strings, 22 revised |

Two facts from that table drive the design below. **First, 44% of the copy is outside JSX** —
in `rule-labels.ts`, `dictionary-constants.ts`, `panel-companions.ts`, and
`proofread-overlay.ts`. A JSX-only sweep would leave the Issues panel showing English rule
categories on a Kriolu page while every surrounding element translated, which reads as a bug
rather than as an untranslated boundary. **Second, this is 7.6× Wave 1's copy volume**, and
Wave 1 revised 22 of 85 strings in native-speaker review. A single 649-string review is not a
reviewable artifact, which is why delivery is split into three waves whose boundaries follow
the module dependency graph rather than directory names.

---

## Requirements

### FR-001: English catalog extracted for the editor vertical

**Description:** Lift the 649 measured strings into `messages/en.json` under namespaces that
mirror the surface a reader sees, extending the 12 namespaces spec 068 established rather than
replacing them.

**Acceptance Criteria:**

- [ ] Every string in `extraction-audit.md` is either present in `messages/en.json` or listed in the wave's key map with the reason it was excluded — no string is silently dropped
- [ ] New namespaces are added alongside 068's existing 12 (`a11y`, `nav`, `footer`, `hero`, `orthography`, `verbs`, `howItWorks`, `studio`, `tools`, `docsBand`, `localeSwitcher`, `docsFallback`); none of the existing 12 is renamed or restructured
- [ ] **Keyed by name, never by index** — per 068's `key-map.md` rule. `panels.issues`, not `panels.0`; `rules.calque`, not `rules.3`. Reordering a source array must not silently re-point a translation
- [ ] A `key-map.md` per wave records namespace → source module, and the exclusions
- [ ] Rendered English output is **visually unchanged** — verified by screenshot comparison of `/skrebe` and `/editor/{id}` before and after, not by inspection
- [ ] `pnpm build:web` succeeds

### FR-002: The data/UI boundary is preserved

**Description:** The editor vertical renders three things that look alike to a string
extractor and are not alike: interface copy, Kriolu lexicon data, and the user's own
documents. Only the first is translatable. This requirement exists because a sweeping
extraction across `Dictionary/`, `GlossaryPanel`, and `WordListPanel` is exactly the shape of
change that could pull lexicon glosses into a UI catalog, where a translation pass would then
corrupt them.

**Acceptance Criteria:**

- [ ] No wordlist gloss, dictionary entry, glossary entry, or `.papia.json` bundle content appears in any catalog
- [ ] No value read from `db.collectionEntries`, `db.collections`, `db.bundles`, or `db.userPreferences` appears in any catalog
- [ ] `src/lib/dictionary-constants.ts` is split explicitly: part-of-speech **labels** ("Noun", "Verb") are UI and move to the catalog; any code, tag, or persisted value stays a stable English identifier and does **not** move
- [ ] Brand and model nouns stay untranslated and stay out of the catalogs — "Google Gemini", "Claude Opus 4.8", "DezNode Professional" (11 such strings identified in the audit)
- [ ] Dexie index specifications in `src/lib/storage/db.ts` (20 strings, e.g. `"id, [sourceId+originalWord], sourceId, createdAt"`) do not move; the one genuine copy string in that file, the default collection name `"My words"`, is handled per FR-003's persisted-value rule
- [ ] A test asserts that no catalog value is used as a Dexie key, table name, or index specification

### FR-003: Copy that lives outside React reaches the catalog by injection

**Description:** 297 of the 649 strings sit in plain modules and imperative DOM code that
cannot call `useTranslations`. Each needs a defined route from the catalog to the screen.

**Acceptance Criteria:**

- [ ] **`src/lib/editor/proofread-overlay.ts`** — the CodeMirror overlay sets copy imperatively (`accept.setAttribute("aria-label", "Accept this change")` at `:357`, `:365`, `:825`). Labels are delivered through the existing `ProofreadOverlayBridge` (`:122`), which is already held in a `StateField` (`bridgeField`, `:290`) and injected from React — **no new plumbing, and reconfigurable on locale change** rather than baked in at extension construction
- [ ] **`src/lib/editor/panel-companions.ts`** — `PANEL_LABELS: Record<PanelKey, string>` (`:48`) has six React consumers (`PanelIconStrip`, `MobileTabBar`, `IssuesPanel`, `OpenBesideChooser`, `ProposalCard`, `editor/[id]/page.tsx`). The module stops owning display strings; consumers resolve the label from the key via a `panels.*` namespace lookup. `PanelKey` stays the stable identifier
- [ ] **`src/lib/proofread/rule-labels.ts`** — chip labels resolve through the catalog while the module keeps its two documented guards intact: junk rule-ID filtering, and title-casing consistency between `categories[]` and `ruleIds[]`
- [ ] **Persisted defaults** — `"My words"` (`db.ts`) is written into IndexedDB at collection-creation time. It is translated **at creation** only; an existing collection's stored name is never rewritten by a locale change, and switching locale does not rename a user's collections
- [ ] No module-scope `const` holds a translated string — such a constant is evaluated once per process and would freeze the first-seen locale for all subsequent requests
- [ ] A test asserts the overlay renders Kriolu `aria-label`s under a `kea` bridge

### FR-004: Interpolated and plural-sensitive strings become ICU messages

**Description:** 183 template literals interpolate values into English text, and 12 of those
inline English plural rules — `` `${n} entr${n === 1 ? "y" : "ies"}` ``
(`TranslationMemoryPanel.tsx`), `` `${words.length} word${words.length !== 1 ? "s" : ""}` ``
(`WordListPanel.tsx`), and similar in `GlossaryPanel`, `UserMenu`, and
`editor/[id]/page.tsx`. Ported literally, these produce English suffixes glued to Kriolu
stems.

**Acceptance Criteria:**

- [ ] All 12 plural-sensitive strings become ICU `plural` messages; none retains an inline ternary on a count
- [x] Kriolu plural forms are chosen by the native-speaker reviewer, not derived from English — Kriolu plural marking is not English's, and each of the 12 is a copy decision recorded in the wave's review notes _(closed 2026-09-16 by one blanket ruling covering all 14 plurals then in the catalog — `term-glossary.md` § Rulings 2026-09-16)_
- [ ] Interpolated values keep named placeholders (`{count}`, `{name}`), never positional ones — a translator reordering a sentence must not be able to swap two values silently
- [ ] Strings assembled by concatenating fragments across statements are rewritten as one message with placeholders; specifically `editor/[id]/page.tsx`'s import-result message, currently built from a base string plus `` ` (${skipped} duplicate${skipped !== 1 ? "s" : ""} skipped)` ``, becomes a single ICU message
- [ ] Date, time, and relative-time output (`ReviewEventRow.tsx`'s `"just now"` / `"m ago"` / `"h ago"` / `"d ago"`, 20 strings) goes through next-intl's formatting rather than hand-built suffixes

### FR-005: Kriolu catalog authored, neutral-dialect, linter-validated, natively reviewed

**Description:** Author `messages/kea.json` for each wave under the same quality bar spec 068
FR-005 set, with two additions the volume makes necessary.

**Acceptance Criteria:**

- [ ] `messages/kea.json` has a value for every key in `messages/en.json` — enforced by FR-007's parity test, not by inspection
- [ ] Copy passes `@papia/text-core`'s ALUPEC linter with **zero `error`-severity** findings
- [ ] No forbidden characters (`ç`, `ã`, `õ`, `ñ`); no Portuguese digraphs where `tx`, `dj`, `lh`, `nh` are correct
- [ ] `mas` and `ma` may now be used per their resolved senses (#189 closed 2026-08-19: both are homographs — `mas` = "more", `ma` = "but"). 068's blanket prohibition is lifted; the constraint is now that each use matches the resolved sense
- [ ] No string relies on a wordlist entry with `confidence: 0`
- [ ] Dialect-marked forms avoided; where island variants diverge, the string is rephrased rather than picking a side, and each rephrasing is listed for review
- [ ] Conventions already ruled on are followed: clitics written solid (`djudabu`, no hyphen); `dj` not `j`; `ta` + participle is not a passive; `koreson` not `konsertu`
- [ ] **Terminology consistency across 649 strings** — a term glossary is fixed _before_ drafting (the Kriolu for "paragraph", "proposal", "glossary", "dictionary", "panel", "draft", "accept", "reject"), so the same concept does not acquire three renderings across three waves
- [ ] **Text expansion does not break chrome** — Kriolu strings are checked in the layouts with the least slack: `PanelIconStrip` labels, `ProofreadToolbar`, `MobileTabBar` at 375px, and the `BottomSheet` header. Where a translation cannot fit, the string is shortened rather than the layout loosened
- [ ] Each wave is reviewed by Joaquim as a single diff. **Review is a merge gate per wave** — a wave does not merge on drafted copy

### FR-006: Test suite made locale-aware

**Description:** 104 of 181 test files touch a copy-bearing component; 40 assert on
user-facing text through `getByText`, `getByRole({ name })`, `getByLabelText`, and
`toHaveTextContent`. Those assertions break the moment their component reads from a catalog.

**Acceptance Criteria:**

- [ ] `src/test/intl.tsx` is generalized past its current marketing scope — its `CATALOGS` map and `IntlHarness` already satisfy the shape; its documentation and helpers cover app-surface components, including those needing the global router mock
- [ ] All 40 text-asserting tests pass under the default `en` locale with **no change to what they assert** — an English assertion that still reads "Issues" is the correct outcome, since `en.json` is the source of that word
- [ ] Tests do not hardcode a catalog value they could import; where a test asserts a specific string, it asserts the English catalog's value so that editing `en.json` fails the test that depends on it (068's stated rationale for using real catalogs over fixtures)
- [ ] At least one test per wave renders a representative component under `kea` and asserts Kriolu output, so a wave cannot pass with a catalog that is never read
- [ ] `next-intl` stays in vitest's `inline` deps (`next` ships no `exports` map)
- [ ] `pnpm test:web` passes; `pnpm -r test` (all 7 packages) passes

### FR-007: Catalog gates in CI

**Description:** Spec 068 deferred these to its Wave 4 — but only half of them actually
deferred. `src/__tests__/messages-parity.test.ts` **already exists and passes** (6 tests),
and is stronger than this spec first assumed. The remaining gap is the linter gate.

**Acceptance Criteria:**

- [x] **Already satisfied** — `src/__tests__/messages-parity.test.ts` asserts key parity across `routing.locales`, names the missing keys rather than counting them, catches orphans from renames, and asserts array lengths. It additionally checks the data-id↔catalog-key contract for template-literal keys. No new test required; later waves must keep it green
- [ ] The ALUPEC linter runs over `messages/kea.json` **in CI**, failing on `error`-severity findings, so orthography cannot regress through a later copy edit
- [ ] A missing key is a **build or test failure, not a silent English fallback** — an untranslated string that quietly renders in English is indistinguishable at a glance from a translated one, which is precisely how a half-Kriolu surface survives review
- [ ] The gates run against all locales by iterating `routing.locales`, so adding a third locale does not require editing the gate
- [ ] Gate failures name the file and key, not just a count

### FR-008: `<html lang>` and locale correctness hold on app routes

**Description:** The app surface navigates client-side far more than the marketing surface
does, which exercises a defect already known and already worked around.

**Acceptance Criteria:**

- [ ] `HtmlLangSync` (or its successor) keeps `<html lang>` correct across client-side navigation within the app surface — the root layout sits above `[locale]` and never re-renders, so the server render is not proof
- [ ] Verification is done in a browser, not by `curl` — `curl` only ever proves the server render
- [ ] Locale survives the editor's own navigations: `/kea/skrebe` → open a document → `/kea/editor/{id}` stays prefixed, and the back navigation returns to `/kea/skrebe`
- [ ] `next-intl`'s `Link` is used for in-app navigation; no bare `<a href>` or `next/link` drops the prefix. Note 068's recorded trap: under `as-needed`, `Link locale="en"` emits `/en/...` and a 307 — the English URL is the unprefixed one
- [ ] Deep links into the app under `/kea` (`papia://` desktop-shell targets, ADR-0027) still resolve

### FR-009: No regressions

**Acceptance Criteria:**

- [ ] `pnpm lint` clean — the **repo root** gate, which also runs the docs-frontmatter checker, not just per-package lint
- [ ] `pnpm test:web` and `pnpm -r test` pass
- [ ] `pnpm build:web` succeeds; the route manifest is inspected for unexpected losses of pre-rendering
- [ ] Editor autosave, proofread run, AI draft, TM reuse, glossary add, and dictionary import each exercised under **both** `/` and `/kea`
- [ ] No change to `.papia.json` bundle schema, Dexie schema version, or any glossary/preset schema — this feature touches presentation only
- [ ] `api/translate` and `api/proofread` prompt bytes are **unchanged** — the ADR-0021 prompt-cache invariance contract is independent of UI locale, and no catalog value may reach a prompt
- [ ] Desktop shell (ADR-0027) still loads a working page at its resolved target URL

---

## Visual Direction

**Route:** Skipped — no new UI elements. This wave changes the source of existing strings,
not the composition of any screen.

The one visual risk is **text expansion**, covered as an acceptance criterion in FR-005
rather than as a design exploration: Kriolu renderings are frequently longer than their
English equivalents, and the editor vertical contains the tightest chrome in the product
(`PanelIconStrip`, `ProofreadToolbar`, `MobileTabBar` at 375px, `BottomSheet` headers at the
50/90 snap points). The resolution rule is fixed in advance — shorten the string, do not
loosen the layout — so that a copy decision cannot silently become a design change.

Constraints inherited from `docs/skrebe/10-product/design-system.md` are unchanged; no new
node may introduce a raw `--primary` (spec 065 `UX-020` left four residues and this must not
add a fifth).

---

## Constraints

### Performance

- No catalog is fetched at runtime; catalogs stay bundled or server-loaded
- No module-scope translation evaluation (FR-003) — beyond correctness, it defeats per-request locale resolution
- Client-bundle growth from the app-surface catalog is measured and reported; the editor route is already the heaviest in the app
- No added render work in the CodeMirror hot path — overlay labels resolve once per bridge configuration, not per decoration

### Security

- No catalog value reaches an LLM prompt (FR-009). Prompt content is governed by ADR-0021's byte-invariance contract, and UI locale is not an input to it
- The auth boundary is unchanged; this spec touches no route protection

### Compatibility

- Every existing English URL keeps working, unprefixed and un-redirected
- `src/app/api/**` stays outside `[locale]`
- Stable identifiers stay English: `PanelKey`, rule IDs, POS codes, Dexie table and index names, and every persisted value. Only display strings move
- A user's existing documents, collections, and glossary entries are untouched by a locale change

### Dependencies

- No new package — `next-intl` is already installed and configured (068 FR-001)
- `@papia/text-core` ALUPEC linter — used by FR-007's CI gate
- Native-speaker review by Joaquim is a **merge gate per wave** (FR-005)
- #189 is closed, so its vocabulary restriction is lifted (FR-005)

---

## Delivery waves

Wave boundaries follow the **module dependency graph**, not directory names. A wave that
translated `PanelIconStrip` while leaving `PANEL_LABELS` English would ship a half-translated
panel strip, so each label module travels with its consumers.

| Wave   | Surface                                                                                                                                       | Strings |  Files |
| ------ | --------------------------------------------------------------------------------------------------------------------------------------------- | ------: | -----: |
| **2a** | Editor writing surface — chrome, `/skrebe`, `/editor/{id}`, `SplitView`, panel system, TM, review log, version history, `panel-companions.ts` |     380 |     56 |
| **2b** | Proofread surface + dictionary/glossary composers, with `rule-labels.ts`, `dictionary-constants.ts`, `proofread-overlay.ts`                   |     204 |     15 |
| **2c** | Storage, migration, sidebar, import/restore dialogs, settings-adjacent labels                                                                 |      65 |     15 |
|        | **Total**                                                                                                                                     | **649** | **86** |

Each wave is independently shippable and produces one reviewable `kea.json` diff. Wave 2a is
the wave that changes the product's character; 2b and 2c remove the remaining English
islands.

---

## Deferred

Named so the boundary is explicit rather than implied:

| Scope                                                                                            | Reason                                                                                                                                                                  |
| ------------------------------------------------------------------------------------------------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `src/components/Settings/` — 17 files (068 Wave 3)                                               | Not reachable from the editor entry points; a self-contained surface with its own review                                                                                |
| `/dictionary` and `/glossary` **routes** (as opposed to the composers reachable from the editor) | Reachable only via top-level nav; large enough to warrant their own wave                                                                                                |
| `/papia` ASR route                                                                               | Carries a "Coming soon" chip; translating an undeployed surface has no reader                                                                                           |
| `/marketplace`, `/privacy`                                                                       | Out of the editor vertical                                                                                                                                              |
| The 10 MDX docs articles (7,650 words)                                                           | Out of scope indefinitely this cycle, per 068; the `docsFallback` notice already covers them                                                                            |
| Locale-aware ALUPEC linter **messages** (`@papia/text-core`)                                     | The findings a Kriolu user reads come from the linter package, not from `skrebe-web`. Real, and larger than this spec — it changes a published package's public surface |

That last row is the honest edge of this spec: after all three waves, a Kriolu user working
in a fully Kriolu editor will still read linter findings in English, because those strings
live in `@papia/text-core` and are shared with the CLI and the VS Code extension. Closing it
means deciding whether that package carries catalogs at all — which is an ADR, not a wave.
