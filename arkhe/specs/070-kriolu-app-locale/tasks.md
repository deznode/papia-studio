# Kriolu App Surface Locale Tasks

**Spec:** 070-kriolu-app-locale
**Total Tasks:** 20 (T-02 pre-existing → 19 to build)
**Estimated Effort:** ~60h
**Branch:** `feat/070-kriolu-app-locale`

> **Wave naming.** These wave names are the **same** ones used in `spec.md` and `plan.md`
> (0, 2a, 2b, 2c, V) — deliberately, so this file cannot repeat spec 068's terminology
> collision between "spec waves" and "task waves". Tasks inside one wave may run in parallel
> unless a `Dependencies` field says otherwise.

---

## Wave 0 — Gates and plumbing before any copy moves

Zero strings move in this wave. That is the point: gates authored after 649 strings have
landed get authored to pass whatever state the catalog is in.

### T-01: Relocate the client provider to the route groups

**Type**: refactor
**Priority**: P0
**Effort**: M
**Status**: COMPLETED
**Dependencies**: none
**Wave**: 0
**Files**: `src/i18n/client-namespaces.ts`, `src/app/[locale]/layout.tsx`, `src/app/[locale]/(app)/layout.tsx`, `src/app/[locale]/(marketing)/layout.tsx`

#### Description

Move `NextIntlClientProvider` from `[locale]/layout.tsx` down into the two route-group
layouts, so each surface ships only the namespaces it renders. `[locale]/layout.tsx` keeps
locale validation, `setRequestLocale`, and `HtmlLangSync`.

#### Acceptance Criteria

- [x] `src/i18n/client-namespaces.ts` declares `MARKETING_NAMESPACES`, `APP_NAMESPACES`, and `SHARED_NAMESPACES`, typed against the catalog's key union so a namespace not in the catalog is a **type error** _(verified 2026-09-27: each list is `as const satisfies readonly Namespace[]`, with `Namespace = keyof typeof EnMessages`)_
- [x] `(app)/layout.tsx` provides the **union** of `APP_NAMESPACES` and `SHARED_NAMESPACES` — `use-intl`'s provider replaces rather than merges messages (`react.js:44`), so the outer catalog is not inherited _(verified 2026-09-27: passes `APP_CLIENT_NAMESPACES`, the union with `SHARED_NAMESPACES`)_
- [x] Both group layouts become `async` to `await getMessages()`; neither takes a `locale` prop (`NextIntlClientProviderServer` resolves it via `getLocaleCached()`) _(verified 2026-09-27: both `async`, both `await getMessages()`, neither passes `locale`)_
- [x] In `(app)`, the intl provider wraps `SettingsProvider` / `StorageModeProvider` so client components beneath resolve translations _(verified 2026-09-27: `NextIntlClientProvider` is the outermost element around `SettingsProvider` → `StorageModeProvider`)_
- [x] `CLIENT_NAMESPACES` is removed from `[locale]/layout.tsx`; that file still validates the segment (`notFound` on unknown), calls `setRequestLocale`, and renders `HtmlLangSync` _(verified 2026-09-27: `[locale]/layout.tsx` keeps only `isLocale`→`notFound`, `setRequestLocale`, `HtmlLangSync`)_
- [x] Marketing client payload is **byte-identical** to before the change _(verified 2026-09-27: `wave-0-context.md` T-06 table: `/` identical in both locales (202 B / 214 B); key order made shared-first so bytes match)_
- [x] `LocaleSwitcher` renders correctly in the **app** header — the specific failure this design risks _(verified 2026-09-27: by test in Wave 0 (fails with `MISSING_MESSAGE` when the union is dropped), then in a browser under T-19 and in the T-20 desktop-shell check)_

#### Verification

```bash
pnpm -C packages/skrebe-web test:web && pnpm build:web
```

---

### T-02: Catalog parity test

**Type**: test
**Priority**: P0
**Effort**: S
**Status**: COMPLETED (pre-existing — no work required)
**Dependencies**: none
**Wave**: 0
**Files**: `src/__tests__/messages-parity.test.ts`

#### Description

**This task was already done before spec 070 was written.** The audit that scoped this spec
missed it, and both `spec.md` FR-007 and `reuse-matrix.md` initially claimed no such test
existed. Corrected 2026-08-23.

The existing test is stronger than what this task specified: it names the missing keys rather
than counting them, iterates `routing.locales`, compares full dotted leaf paths, catches
orphans left behind by a rename on the reference side, and asserts array lengths so
`hero.headingLines` cannot silently collapse to one line. A second half checks the
data-id↔catalog-key contract for keys addressed through template literals — a class of
breakage neither the compiler nor a pure parity check can reach.

#### Acceptance Criteria

- [x] Fails when a key exists in `en.json` but not `kea.json`, and vice versa
- [x] Failure message names the missing keys, not just a count
- [x] Iterates `routing.locales` — adding a third locale requires no gate edit
- [x] Compares full dotted key paths
- [x] Passes against the current catalogs — verified, 6/6 green

#### Verification

```bash
pnpm -C packages/skrebe-web exec vitest run src/__tests__/messages-parity.test.ts
# 6 passed (6) — confirmed 2026-08-23
```

**Downstream:** every copy wave must keep this green; T-11/T-16/T-18 already require it.

---

### T-03: CI ALUPEC gate over `kea.json`

**Type**: ci
**Priority**: P0
**Effort**: S
**Status**: COMPLETED
**Dependencies**: none
**Wave**: 0
**Files**: `.github/workflows/*`, `scripts/`

#### Description

Run `@papia/text-core`'s ALUPEC linter over `messages/kea.json` in CI so orthography cannot
regress through a later copy edit. Closes the other half of 068's Wave 4.

#### Acceptance Criteria

- [x] Fails the build on any `error`-severity finding _(verified 2026-09-27: injecting `Proteçãu` into `kea.json` → exit 1; wired into root `pnpm lint` (`lint:catalogs`), so CI's Lint job runs it)_
- [x] Output names file and key, not just a count _(verified 2026-09-27: `packages/skrebe-web/messages/kea.json → common.untitledDocument  [ALUPEC_CHAR_CEDILLA]`)_
- [x] Checks forbidden characters (`ç`, `ã`, `õ`, `ñ`) and Portuguese digraphs where `tx`/`dj`/`lh`/`nh` are correct _(verified 2026-09-27: runs the full text-core ALUPEC rule set. Note: `ç` is `error`, but `ã` reported as `warning` — checked, yet not build-failing on its own)_
- [x] Runs on the existing 85-string catalog first and passes — a gate that fails on arrival tells you nothing about later edits _(verified 2026-09-27: `wave-0-context.md`: 86 strings clean at arrival; today 664 strings clean)_
- [x] Does not lint `en.json` _(verified 2026-09-27: skips `defaultLocale` read from `routing.ts` (`translated = locales.filter(l => l !== defaultLocale)`))_

#### Verification

```bash
pnpm -C packages/skrebe-web lint:catalog   # or the script name chosen in T-03
```

---

### T-04: Generalize the intl test harness

**Type**: test
**Priority**: P0
**Effort**: S
**Status**: COMPLETED
**Dependencies**: none
**Wave**: 0
**Files**: `src/test/intl.tsx`

#### Description

`CATALOGS` and `IntlHarness` already have the right shape; their documentation scopes them to
marketing components. Generalize the docs and add what app-surface components need.

#### Acceptance Criteria

- [x] `renderIntl` helper covers app-surface client components, including the global router mock those need _(verified 2026-09-27: `renderIntl` in `src/test/intl.tsx`; the global `next/navigation` mock lives in `src/test/setup-dom.ts`)_
- [x] `CATALOGS` keeps its `satisfies Record<Locale, …>` constraint _(verified 2026-09-27: `src/test/intl.tsx:40`)_
- [x] Documentation no longer claims marketing scope _(verified 2026-09-27: no marketing-only wording left in `src/test/intl.tsx`)_
- [x] `next-intl` stays in vitest's `inline` deps (`next` ships no `exports` map) _(verified 2026-09-27: `vitest.config.ts` `inline: ["next-intl"]`)_
- [x] An existing marketing test still passes unchanged _(verified 2026-09-27: full skrebe-web suite green in CI on `edd4a15`)_

#### Verification

```bash
pnpm -C packages/skrebe-web test:web
```

---

### T-05: Fix the term glossary

**Type**: docs
**Priority**: P0
**Effort**: S
**Status**: COMPLETED (2026-08-27 — Joaquim ruled on all 12; T-11/T-16/T-18 unblocked)
**Dependencies**: none
**Wave**: 0
**Files**: `arkhe/specs/070-kriolu-app-locale/term-glossary.md`

#### Description

Settle the Kriolu rendering of the recurring interface nouns **before** drafting. Blocking
input to every copy wave: without it, one concept acquires three renderings across three
reviews and no single diff reveals the inconsistency.

#### Acceptance Criteria

- [x] Covers at minimum: paragraph, proposal, glossary, dictionary, panel, draft, document, issue, accept, reject, save, undo — all 12 present as Tier 1, plus 23 Tier 2 terms selected by file-frequency (>=4 of 86 files)
- [x] Each term carries its Kriolu rendering and a one-line note on why, where a choice was contested — SETTLED entries quote the shipped `kea.json` string; RULING entries carry the recommendation, its reasoning, and the alternatives rejected
- [x] Neutral-dialect; where island variants diverge the entry says so — badiu-marked forms (`ngeta`, `rajeta`, `rikiza`, `nkrenka`) named and rejected as dialect-marked; Badiu/Sanpajudu dialect names kept as proper nouns
- [x] Passes the ALUPEC linter with zero `error`-severity findings — `papia lint` over 45 extracted forms, exit 0; proven non-vacuous by injected-violation run (exit 1)
- [x] **Reviewed by Joaquim before Wave 2a drafting starts** — closed 2026-08-27. All 12 rulings recorded in the glossary's "Rulings — Joaquim, 2026-08-27" section, each with its rejected alternatives

#### Rulings that change downstream tasks

Two went **against** the file's recommendation and are not merely bookkeeping:

- **`Ka ta pode disfazedu.`** for "This cannot be undone." This is `ta` + participle — the
  construction Joaquim's own 068 review banned. Raised as a contradiction, kept anyway. Trap 2
  in the glossary is now narrowed to a boundary (suppressed-agent passive banned; impersonal
  modal about reversibility licensed **for this one phrase**). **T-11/T-16/T-18 drafters and
  T-13's reviewer must read Trap 2 before drafting** — a second `-du` passive is still a defect.
- **`painel` for both _panel_ and _pane_.** The collision is accepted. This cancels the debt on
  the shipped landing string (it is now correct as written) and moves the burden onto the
  split-view strings, which must be told apart by verb and object rather than by noun.

Also binding on T-10's existing ICU work: **`proposta` is plural-invariant** — the `one` and
`other` categories take the same noun form. `propostas` in the `other` branch is a defect.

One item was **not** ruled: `untitled` → Joaquim: "it is just a placeholder." `Sen titulu`
adopted as a default, marked DEFAULT not RULED, changeable without re-opening the glossary.

---

### T-06: Baseline and re-measure the client payload

**Type**: chore
**Priority**: P1
**Effort**: S
**Status**: COMPLETED
**Dependencies**: T-01
**Wave**: 0
**Files**: —

#### Description

Record the serialized message payload for a marketing route and an editor route, before and
after T-01, so the provider split's effect is a measurement rather than a claim. Carries
forward as the yardstick when 649 strings land.

#### Acceptance Criteria

- [x] Payload recorded for `/` and `/editor/{id}` in both locales, before and after T-01 _(verified 2026-09-27: `wave-0-context.md` T-06 table, en + kea, before/after)_
- [x] Marketing payload confirmed unchanged _(verified 2026-09-27: `/` identical in both locales)_
- [x] Numbers recorded in `wave-0-context.md` _(verified 2026-09-27: section "T-06 — payload measurements")_
- [x] Note that `force-dynamic` (ADR-0033) means this payload is uncached per request — the reason the measurement matters _(verified 2026-09-27: recorded in that section's intro and in `(marketing)/layout.tsx`'s doc comment)_

---

## Wave 2a — Editor writing surface (380 strings, 56 files)

### T-07: Extract app chrome and route pages

**Type**: feature
**Priority**: P0
**Effort**: L
**Status**: COMPLETED (2026-08-24)
**Dependencies**: T-01, T-02
**Wave**: 2a
**Files**: `Header.tsx`, `AppHeader.tsx`, `NavLinks.tsx`, `Sidebar.tsx`, `MobileTabBar.tsx`, `UserMenu.tsx`, `Home.tsx`, `StartChooser.tsx`, `(app)/skrebe/*`

#### Acceptance Criteria

- [x] Every string these files contribute to `extraction-audit.md` is in `en.json` or listed as excluded with a reason. **Excluded, with reasons:** `Sotavento` / `Barlavento` (dialect proper nouns, and simultaneously the persisted `variant` identifiers — FR-002); `Skrebe` / `Papia` (brand nouns, though they appear in the catalog as identity keys, following `tools.featured.skrebe.name`'s existing precedent); `⌘⇧P`-style shortcuts (key combinations); `99+` (numeric convention)
- [x] Namespaces keyed by name, never by index — new namespaces: `common`, `appNav`, `sidebar`, `userMenu`, `header`, `home`, `startChooser`, `skrebe`, `skrebeMeta`
- [ ] **NOT DONE — Rendered English output visually unchanged (screenshot comparison of `/skrebe`).** No screenshot comparison was run. The equivalent evidence that _does_ exist: every pre-existing test assertion passes verbatim under `renderIntl` (Header 15, PanelIconStrip 12, StartChooser 17, and the rest), including asymmetric strings like `"Toggle Proofread panel"`. That proves accessible names and text content, not layout or text expansion
- [x] No module-scope `const` holds a translated string — three were found and removed: `NAV_ITEMS` (label→`labelKey`), `FS_BILINGUAL_DISABLED_REASON`, `DEFAULT_FS_UNSUPPORTED_REASON`. `startCopyForMode` became `startCopyKeyForMode`, returning a key so its "both surfaces read the same sentence" invariant survives
- [x] `skrebe/page.tsx`'s static `metadata` became `generateMetadata` — it had hard-coded `locale: "en_US"`, wrong under `/kea`. Its namespace is deliberately absent from `APP_NAMESPACES`: server-only, so it never crosses the RSC boundary

---

### T-08: Extract the panel system and migrate `PANEL_LABELS`

**Type**: feature
**Priority**: P0
**Effort**: L
**Status**: COMPLETED (2026-08-24)
**Dependencies**: T-01
**Wave**: 2a
**Files**: `panel-companions.ts`, `PanelDock.tsx`, `SecondaryPanelDock.tsx`, `PanelIconStrip.tsx`, `PanelSplitButton.tsx`, `OpenBesideChooser.tsx`, `IssuesPanel.tsx`, `IssueRow.tsx`, `IssuesBadge.tsx`

#### Description

The label module travels with its consumers — a wave translating `PanelIconStrip` while
leaving `PANEL_LABELS` English ships a half-translated panel strip.

#### Acceptance Criteria

- [x] `PANEL_LABELS` no longer holds display strings — deleted, replaced by `PANEL_KEYS` (order only). ⚠️ **The AC's "six consumers" was wrong:** `PANEL_LABELS` had exactly **one** importer (`OpenBesideChooser`). The seven labels were _triplicated_ — also hardcoded in `PanelIconStrip`'s `PanelItem` consts and `MobileTabBar`'s tab consts. All three now resolve `panels.<PanelKey>`, so the migration was a de-duplication, not a lookup swap
- [x] `PanelKey` remains the stable identifier — no persisted value changes; `PanelKey` doubles as the catalog key
- [x] `companionsOf`, `canBeSecondary`, `getBadgeSeverity` unchanged — asserted by the retained tests in `panel-companions.test.ts`
- [x] Panel titles render translated in the docked panel, the icon strip, the mobile tab bar, and the "Open beside" chooser — plus `IssuesPanel` / `IssueRow`, which are in this task's file list and carried 16 further strings under a new `issues` namespace
- [x] `COMPANION_REASONS` migrated to `panels.reasons.*`; `history` key **omitted** rather than blank, making "solo panels are never offered" structural
- [x] English output unchanged — all pre-existing assertions (incl. `"Toggle Proofread panel"`) pass verbatim under `renderIntl`

---

### T-09: Extract the editor page, split view, and history panels

**Type**: feature
**Priority**: P0
**Effort**: L
**Status**: COMPLETED (2026-08-24)
**Dependencies**: T-01
**Wave**: 2a
**Files**: `(app)/editor/[id]/page.tsx`, `SplitView.tsx`, `Editor.tsx`, `EditorView.tsx`, `TranslationMemoryPanel.tsx`, `ReviewLogPanel.tsx`, `ReviewEventRow.tsx`, `VersionHistoryPanel.tsx`, `VersionRow.tsx`, `SaveIndicator.tsx`, `ModeConvertMenu.tsx`, `ExportButton.tsx`

#### Acceptance Criteria

- [x] All strings extracted per the audit. `Editor.tsx` and `SaveIndicator.tsx` turned out to carry **no copy at all** — both are in the task's file list, neither needed a change
- [x] `ReviewEventRow`'s relative-time output goes through next-intl formatting — the `TIME_UNITS` suffix table and `formatRelativeTime` are deleted in favour of `useFormatter().relativeTime()`. ⚠️ **Output shape changed** from `"2h ago"` to `"2 hours ago"`: `Intl.RelativeTimeFormat` does not emit abbreviated units. This is the point of the criterion, but it is a visible English change and the only one in this wave
- [x] The mode chip, conversion menu, and its destructive-direction confirm are translated
- [x] Autosave and export behaviour unchanged
- [x] `ReviewEventRow` gained its **first tests** (9). It had none, which is why both of its locale bugs — a module-scope `TYPE_LABELS` record and the English-only suffix table — survived this long
- [x] Cross-package leak closed at the host: `tmIngestionSkipMessage()` from `@papia/skrebe-editor` returns English this catalog cannot reach. The host now maps `skip.reason` through a total `Record<TMIngestionSkipReason, string>`, preserving the upstream exhaustiveness guarantee

---

### T-10: Convert Wave 2a interpolations to ICU

**Type**: refactor
**Priority**: P0
**Effort**: M
**Status**: COMPLETED (2026-08-24)
**Dependencies**: T-07, T-08, T-09
**Wave**: 2a
**Files**: `TranslationMemoryPanel.tsx`, `UserMenu.tsx`, `(app)/editor/[id]/page.tsx`

#### Acceptance Criteria

- [x] No inline plural ternary on a count survives in Wave 2a's files — six removed: `pluralEntries` (TM), the event/version footer counts, the three separately-written `preset update(s)` badges, and the two in the glossary-import message. Verified by grep over the wave's files
- [x] Placeholders are **named** (`{count}`, `{item}`, `{query}`, `{message}`, `{path}`, `{word}`, `{model}`, `{rule}`, `{name}`), never positional
- [x] `editor/[id]/page.tsx`'s import-result message is now a single ICU message across **three** axes — `count` (plural), `scope` (select), `skipped` (plural with `=0`). It was four concatenated pieces with two inline ternaries; every branch of the old English output is pinned in `src/__tests__/icu-messages.test.ts`
- [x] Kriolu plural forms are left for T-11's reviewer — `kea.json` is untouched, and the ICU test asserts English only, saying so explicitly
- [x] `appNav.updatesBadge` also stopped splicing a translated noun into an English frame (`${count} ${item.label} updates`, built across two files)

---

### T-11: Draft `kea.json` for Wave 2a

**Type**: content
**Priority**: P0
**Effort**: L
**Status**: COMPLETED (2026-08-31) — review (T-13) still open
**Dependencies**: T-05 ✅, T-07 ✅, T-08 ✅, T-09 ✅, T-10 ✅
**Wave**: 2a
**Files**: `messages/kea.json` — plus three files outside this metadata, each recorded as a deviation in `wave-2a-context.md`: `src/i18n/pending-translation.ts` (emptied — the AC's own definition of done), `scripts/lint-message-catalogs.mjs` (`stripIcuSyntax`, Finding 10), `messages/papia.vocabulary.txt` (`Cmd`/`Ctrl`), and one new file `src/__tests__/kea-app-surface.test.tsx` (closes T-12's blocked AC)

#### Acceptance Criteria

- [x] A value for every 2a key; parity test (T-02) green — 346/346 keys, `messages-parity.test.ts` 7 passed; `PENDING_TRANSLATION_NAMESPACES` emptied (`src/i18n/pending-translation.ts:63`)
- [x] Zero `error`-severity ALUPEC findings; CI gate (T-03) green — `lint-message-catalogs` exit 0, 346 strings, 3 advisory. One error was found and fixed: `ALUPEC_NEGATION_NPI` on a bare `nada` (`translationMemory.emptyBundleTitle`)
- [x] Terms match `term-glossary.md` exactly — all twelve Tier 1 and all Tier 2 rows; `Ka ta pode disfazedu.` verbatim in the four destructive dialogs Wave 2a owns
- [x] `mas` / `ma` used per their resolved senses — `mas` = "more" (3 uses, all flagged by `ALUPEC_CALQUE_MAS` and each confirmed); `ma` = "but" (4 uses)
- [x] No string relies on a `confidence: 0` wordlist entry — checked mechanically, not asserted. Eleven words coincide with confidence-0 records; six have glossary or shipped-copy provenance, and **five (`eru`, `karega`, `dentu`, `fora`, `ultimu`) rest on my judgement alone** and are listed for review. See wave context Finding 8
- [x] Clitics solid; `dj` not `j`; `koreson` not `konsertu` — `koreson` used throughout; `konsertu` absent; plain `j` only on the ruled `koriji`/`sujiri`/`rejeita` pattern (plus `jeradu`)
- [x] Text expansion checked at `PanelIconStrip`, `MobileTabBar` @375px, `BottomSheet` header — **verified in a browser 2026-08-31**, not inferred. Measured tab widths at 375px, Kriolu vs English: `Reviza` 44/`Proofread` 47 · `Problema` 45/`Issues` 44 · `Glosariu` 44/`Glossary` 44 · `Disionariu` 48/`Dictionary` 49 · `Mas` 44/`More` 44. **Kriolu is narrower or equal on every tab** (225px vs 228px total); zero overflow, all ≥44px tap targets, so no string needed shortening. `BottomSheet` header renders `Disionariu` clean; `PanelIconStrip` resolves all seven labels at 1440px. Also pinned by `kea-app-surface.test.tsx` so a future edit that lengthens a label fails
- [ ] **NOT DONE — no string was rephrased for dialect**, because none was judged to need it: drafting stayed inside the vocabulary Joaquim vetted as neutral on 2026-08-27. This is a claim, not a measurement — the linter has no dialect check. The ten lowest-provenance strings are tabled in `wave-2a-context.md` for the same review pass

---

### T-12: Migrate Wave 2a tests

**Type**: test
**Priority**: P0
**Effort**: M
**Status**: COMPLETED (2026-08-24); final AC closed 2026-08-31 by T-11
**Dependencies**: T-04, T-07, T-08, T-09
**Wave**: 2a
**Files**: 2a test files among the 40 text-asserting suites

#### Acceptance Criteria

- [x] All 2a text-asserting tests pass under `en` with no change to what they assert — 11 suites migrated from bare `render()` to `renderIntl()`, assertions untouched (incl. the asymmetric `"Toggle Proofread panel"`)
- [x] Where a test asserts a specific string, it asserts the catalog's value — `panel-companions.test.ts` and `StartChooser.test.ts` now resolve through `en.json`, keeping the project's stated intent (`src/test/intl.tsx`) that editing copy should fail the dependent test
- [x] **CLOSED by T-11 (2026-08-31)** — `src/__tests__/kea-app-surface.test.tsx` renders `PanelIconStrip` and `MobileTabBar` under `kea` and asserts Kriolu, that no label is a raw key path, and that the labels are not English. Proven non-vacuous: deleting `panels` from `kea.json` fails 3 of its 4 tests with exactly the output recorded below. Original blocker text kept for the record: **At least one 2a component rendered under `kea` asserting Kriolu output.** There is no Kriolu output to assert: `kea.json` has none of the 19 new namespaces, because drafting is T-11 and T-11 is gated on T-05. Measured instead of assumed — rendering `PanelIconStrip` under `kea` today yields `["panels.toggleProofread", "panels.toggle", …]` and a `MISSING_MESSAGE` per key. **This AC is not deferrable work; it is a dependency the wave ordering makes impossible to satisfy now.** See `src/i18n/pending-translation.ts`
- [x] `pnpm -r test` passes — 7 packages; skrebe-web 181 files / 1978 tests (was 179 / 1959)
- [x] Two new suites cover behaviour that previously had none: `ReviewEventRow.test.tsx` (9) and `icu-messages.test.ts` (10)

#### Verification

```bash
pnpm -C packages/skrebe-web test:web && pnpm -r test
```

---

### T-13: Wave 2a native-speaker review

**Type**: review
**Priority**: P0
**Effort**: M
<!-- unblocked 2026-08-27 by T-05; gated on T-11 producing a draft to review -->

**Status**: COMPLETED (2026-09-17) — sessions 1 and 2 both closed; **merge gate — note #213 already merged 2026-09-16, so the session-2 revisions ship after the fact**
**Dependencies**: T-11 ✅
**Wave**: 2a

> **2026-09-13 — the extraction gap that surfaced after T-11 is closed.**
> `wave-2a-extraction-gap.md` records slices 1–7, verified in Chromium under
> `/kea`, 0 console errors, both review stages closed. Read its
> "Drafts … that want a ruling" table before the diff. Two rows bind other
> work: `glossaryPolicy.*` (`Meste` / `Debe` / `Ka uza` / `Prifiri`, which
> Wave 2b's `SegmentedPolicy` inherits) and `purmeru` vs the shipped `primeru` (ruled 2026-09-13: `primeru`, applied).

#### Description

**Merge gate.** Wave 2a does not merge on drafted copy.

#### Acceptance Criteria

- [x] **Session 1 (2026-09-15) — the 23 flagged strings.** Reviewed as one artifact; 3 revisions in 23 (13%), against Wave 1's 22 in 85 (26%)
- [x] Revisions applied; parity (7/7), ALUPEC lint (430 clean, exit 0), `tsc` (0), `pnpm test` (2081) and repo `pnpm lint` (0) all re-run green
- [x] Revision count and notable corrections recorded in `wave-2a-context.md` § _T-13 — native-speaker review, session 1_
- [x] **Session 2 (closed 2026-09-17) — the remaining 321 strings** across 21 namespaces (measured; the estimate was ~307/20). Reduced by `review-sweep.py` to 5 cross-check findings + 75 new word types (197 strings use only already-approved words).
  - [x] A1 `nha Kriolu` everywhere · A2 blanket plural ruling · A3 (closed by A2) · A4 `Expandi barra lateral` — ruled 2026-09-16
  - [x] `automatiku` / `automatikamenti` (`au-`) — ruled 2026-09-16
  - [x] A5 — trailing `di la` dropped (2026-09-16)
  - [x] Group 1: 15 words ending in `-adu`/`-idu` — all stay (2026-09-16)
  - [x] Group 2: 17 common words — all stay (2026-09-16)
  - [x] Groups 3–4: remaining 36 word types — approved; 3 strings revised (`scope`, `proposalStale`, `externallyModified`) (2026-09-17)
  - [x] Skim the 197 strings that use only approved words, checking sentence construction — packet `wave-2a-review-session-2-skim.md`; 6 flags raised (F1–F6), all ruled 2026-09-17, **10 strings revised**
  - [x] Session-2 revisions applied and re-verified: ALUPEC gate (430 strings clean, 3 known `Mas` advisories), `pnpm -C packages/skrebe-web test` (2081 passed, 189 files)

---

## Wave 2b — Proofread and composers (204 strings, 15 files)

### T-14: Route non-React copy through injection

**Type**: refactor
**Priority**: P0
**Effort**: M
**Status**: COMPLETED (2026-09-18)
**Dependencies**: T-01
**Wave**: 2b
**Files**: `proofread-overlay.ts`, `rule-labels.ts`, `dictionary-constants.ts`

#### Acceptance Criteria

- [x] Overlay labels delivered via `ProofreadOverlayBridge` (`:122`), held in `bridgeField` (`:290`); the three `setAttribute` sites (`:357`, `:365`, `:825`) read from it
- [x] Labels reconfigurable on locale change, not frozen at extension construction
- [x] `rule-labels.ts` keeps junk rule-ID filtering and title-case consistency
- [x] `dictionary-constants.ts` split per FR-002 — POS **labels** move, POS **codes** stay
- [x] A test asserts the overlay renders Kriolu `aria-label`s under a `kea` bridge
- [x] No added work in the CodeMirror decoration hot path

---

### T-15: Extract the proofread surface and composers

**Type**: feature
**Priority**: P0
**Effort**: L
**Status**: COMPLETED (2026-09-18)
**Dependencies**: T-14
**Wave**: 2b
**Files**: `proofread/*`, `proofread/mobile/*`, `Dictionary/WordEntryModal.tsx`, `Dictionary/GlossaryEntryModal.tsx`, `GlossaryPanel.tsx`, `WordListPanel.tsx`, `AlternativesPopover.tsx`, `AnnotationTooltip.tsx`, `InlineDiff.tsx`

> **Moved into Wave 2a, 2026-09-13 (ruling):** `GlossaryPanel.tsx`, `WordListPanel.tsx` and the
> CodeMirror tooltip labels in `AnnotationTooltip.tsx` (`createTooltipDOM`) are extracted and drafted.
> What is left for this task in those files: `POS_LABELS` (T-14's `dictionary-constants.ts` split),
> `formatRuleName`, and the dead `AnnotationTooltip` React component, which was left as-is by ruling. The new
> `glossaryPolicy` namespace exists for `SegmentedPolicy` to reuse, not to redefine.

#### Acceptance Criteria

- [x] All 2b strings extracted per the audit
- [x] **FR-002 boundary held**: no lexicon gloss, dictionary entry, or glossary entry reaches a catalog — the highest-risk task in the spec for that failure
- [x] Shared `ui/` primitives (`ModalHeader`, `ModalFooter`, `ChipInput`, `SegmentedPolicy`, `ScopePillToggle`) translated once, not per-composer
- [x] `GlossaryPanel` / `WordListPanel` count strings use ICU plurals
- [x] Both composers behave identically in `Modal` and `BottomSheet` shells

---

### T-16: Draft `kea.json` for Wave 2b + tests + review

**Type**: content
**Priority**: P0
**Effort**: L
**Status**: COMPLETED (2026-09-21) — merge gate closed; sessions 1 + 2 ruled all 182 keys
**Dependencies**: T-05, T-15
**Wave**: 2b
**Files**: `messages/kea.json`, 2b test files

#### Acceptance Criteria

- [x] Same copy bar as T-11; terms match `term-glossary.md`
- [x] Rule-category chips read naturally in Kriolu — these are the strings a Kriolu user reads most often
- [x] 2b text-asserting tests pass under `en` unchanged; one 2b component asserted under `kea`
- [x] Parity + ALUPEC gates green
- [x] **Merge gate:** Joaquim reviews the 2b diff; revisions recorded in `wave-2b-context.md` — **closed 2026-09-21**, session 2 ruled the remaining 113 keys (5 revised, 108 kept)

---

## Wave 2c — Storage, sidebar, dialogs (65 strings, 15 files)

### T-17: Extract storage, migration, and sidebar copy

**Type**: feature
**Priority**: P1
**Effort**: M
**Status**: COMPLETED (2026-09-22). AC4 closed as not applicable 2026-09-26, see `wave-2c-context.md` finding 2
**Dependencies**: T-01
**Wave**: 2c
**Files**: `storage/*`, `sidebar/*`, `ImportScopeDialog.tsx`, `RestoreDialog.tsx`, `fs-adapter.ts`, `db.ts`, `settings/types.ts`

#### Acceptance Criteria

- [x] `"My words"` translated **at collection creation only**; an existing stored name is never rewritten by a locale change — pattern held; `SkrebeApp.tsx:101` passes `tCommon("untitledDocument")` at creation
- [x] The 20 Dexie index specifications in `db.ts` do not move — `db.ts` untouched
- [x] DOMException names (`NotFoundError`, `SecurityError`, …) stay as identifiers; only the messages shown to a user move — `adapter.ts` error-class `name` fields untouched
- [x] **Closed as not applicable (2026-09-26).** `fs-adapter.ts`'s "Bilingual documents are not supported in folder mode." (ADR-0023) is **not** user-facing, so there is nothing to translate: `StartChooser` disables the card and shows the already-translated `fsBilingualDisabled`, and `SkrebeApp` calls `create()` with no try/catch. See `wave-2c-context.md` finding 2
- [x] Theme names and model nouns stay untranslated (FR-002) — `Classic` / `DezNode Professional` / `Atlantic` left in `settings/types.ts`

---

### T-18: Draft `kea.json` for Wave 2c + tests + review

**Type**: content
**Priority**: P1
**Effort**: M
**Status**: COMPLETED (2026-09-25) — review closed, 11 keys + 1 Wave 2a key revised
**Dependencies**: T-05, T-17
**Wave**: 2c
**Files**: `messages/kea.json`, 2c test files

#### Acceptance Criteria

- [x] Same copy bar as T-11; terms match `term-glossary.md`
- [x] Error and migration copy reads as guidance, not as a translated stack trace
- [x] Parity + ALUPEC gates green — 659 strings clean, 3 pinned advisories; parity exact at 658 keys
- [x] **Merge gate:** Joaquim reviews the 2c diff; revisions recorded in `wave-2c-context.md` — closed 2026-09-25, 11 of 47 revised (see "Review — Joaquim, 2026-09-25")

---

## Wave V — Verification

### T-19: Locale correctness across app navigation

**Type**: test
**Priority**: P0
**Effort**: M
**Status**: COMPLETED (2026-09-25). 3 defects found and fixed, plus a 4th from code review, see below
**Dependencies**: T-13, T-16, T-18
**Wave**: V
**Files**: 11 router call sites, `StorageBar.tsx`, `src/__tests__/locale-aware-navigation.test.ts`; review follow-up: `EntryDetail.tsx`, `useDictionaryEntries.ts`, `active-file.ts`

#### Acceptance Criteria

- [x] `<html lang>` correct across **client-side** navigation in the app surface. Verified in Chromium against a production build: `kea` on every step of skrebe → new doc → back → reopen → dictionary → skrebe, and `en` ↔ `kea` through the switcher
- [x] `/kea/skrebe` → open a document → `/kea/editor/{id}` stays prefixed; back returns to `/kea/skrebe`. Verified **with the `NEXT_LOCALE` cookie deleted**, and zero requests to unprefixed app paths
- [x] No bare `<a href>` or `next/link` drops the prefix. **Defect 1 (fixed):** 11 files took `useRouter`/`redirect` from `next/navigation`, so `router.push("/editor/…")` dropped `/kea`. Measured before the fix: the RSC fetch failed, the router fell back to a full page load, and the proxy 307'd back to `/kea` only because the cookie was set. All 11 now use `@/i18n/navigation`, and `locale-aware-navigation.test.ts` guards it (proven by reintroducing one import). Code review follow-up: `useDictionaryEntries.ts`, the one allow-listed exception, moved to `@/i18n/navigation` too, and the guard now also covers `permanentRedirect`, `next/navigation`'s prefixed `usePathname`, `next/link`, namespace/re-export/dynamic imports and bare `<a href="/…">`. It caught one bare anchor the manual pass missed: `EntryDetail`'s "Open in glossary" link, now the locale-aware `Link`
- [x] `papia://` desktop-shell deep links resolve under `/kea`. `routeDeepLink` does a full `loadURL`, so `papia://editor/x` reaches `/kea/editor/x` via the cookie redirect (307, curl), and `papia://kea/editor/x` serves 200 with `lang="kea"`. desktop-shell tests 51/51. The Electron app itself was not launched

**Also found and fixed:**

- **Defect 2:** `DictionaryWorkbench` compared the prefixed pathname to `"/dictionary/new"`, so the add-word modal could never open from its URL under `/kea`. It now uses next-intl's `usePathname`.
- **Defect 3:** T-17 missed five `StorageBar` strings (`— saved to this device`, `— files on disk`, `(folder)`, and Reopen with its tooltip). They rendered English under `/kea` and were found in the browser. Kriolu approved by Joaquim 2026-09-25, and `kea-storage-surface.test.tsx` now pins them.
- **Defect 4 (code review):** `getActiveFile()` parsed the URL with `parseSkrebeEditorUrl`, which only accepts `/editor/…`. Once the router kept `/kea`, every Kriolu FS-mode URL failed the parse, so `?file=` was ignored and a nested file opened as "Document not found" (or as a root-level namesake). `active-file.ts` now strips the locale segment first; `active-file.test.ts` pins the `/kea` cases.

**Open question (not a regression):** a new document's default title is _stored_ in the creator's locale, so the English sidebar lists `Dokumentu sen titulu` next to `Untitled Document`.

---

### T-20: Full regression sweep (FR-009)

**Type**: test
**Priority**: P0
**Effort**: M
**Status**: COMPLETED (2026-09-26)
**Dependencies**: T-19
**Wave**: V
**Files**: —

#### Acceptance Criteria

- [x] `pnpm lint` clean at the **repo root** (also runs the docs-frontmatter checker). It caught a 4th catalog advisory the package gate missed, fixed at the source (`atxa` curator record, `20e05ba`)
- [x] `pnpm test:web` and `pnpm -r test` pass: 7 packages, skrebe-web 193 files / 2127 tests. ⚠️ Pre-existing flake: `SettingsDesktop.test.tsx` intermittently raises an unhandled `window is not defined` (IDB load resolves after teardown). It reproduced with this branch's change reverted, so it is not caused by 070
- [x] `pnpm build:web` succeeds; route manifest inspected. Every `[locale]` route is `ƒ`, as ADR-0033's `force-dynamic` requires, so there were no pre-rendering losses
- [x] Autosave, proofread run, AI draft, TM reuse, glossary add, dictionary import each exercised under **both** `/` and `/kea`. Autosave (type → reload → persisted), proofread (`/api/proofread` 200) and AI draft (`/api/translate` 200) passed on 2026-09-25 on a `PAPIA_LOCAL_MODE=1` dev server, checked by HTTP status, not by the content of the drafts or proposals. (A production `next start` returns 500 on both APIs locally, because rate limiting needs Upstash credentials. That is environmental.) The remaining three passed on 2026-09-26, each checked in the UI and by reading IndexedDB back, in fresh Playwright contexts: **TM reuse**: a seeded `translationMemory` row, then "Make a draft" / "Faze un raskunhu" filled the target from memory. The toast read "Traduzidu: 1 frazi di memoria" under `/kea`, a `.cm-tm-exact` gutter marker appeared, and **no** `/api/translate` call was made. **Glossary add**: `/glossary` → New policy → "Kria regra di glosariu" modal → "Kria regra". The count went 0→1, `?selectedId=` stayed under `/kea`, and a `globalGlossary` row was written with `policy: must`. **Dictionary import**: a one-row CSV went through the preview and "Import 1 word". One `collections` row and one `collectionEntries` row were written (`kaza`, `needs-review`). ⚠️ Not a 070 regression: right after the import, the auto-selected new collection lists "0 of 0" until it is clicked again or the page is reloaded. This happens in both locales. `handleImportLanded` and `ImportCollectionDialog` are unchanged on this branch, so this is most likely pre-existing. It was not reproduced on `main`.
- [x] `api/translate` and `api/proofread` prompt bytes **unchanged** (ADR-0021). `@papia/llm-core` has no diff against `main`, and no changed file builds rule hints
- [x] No Dexie schema version change; no bundle/glossary/preset schema change. The only storage-adjacent file touched is `BundleList.tsx` (UI)
- [x] Desktop shell loads a working page at its resolved target URL. Verified 2026-09-26 with `electron-vite dev --remoteDebuggingPort` over CDP. It resolved `http://localhost:3001/` (`lang=en`); in the shell, navigating to `/kea` gave `lang=kea` with the Kriolu landing, and `/kea/papia` rendered with the `electronAPI` preload bridge present. The managed sidecar started and its `/api/health` probe returned 200, so no status banner appeared. `/papia`'s copy is English, as expected: it is deferred in spec.md

#### Verification

```bash
pnpm lint && pnpm -r test && pnpm build:web
```

---

## Dependency graph

```mermaid
graph LR
  subgraph W0[Wave 0 - gates and plumbing]
    T01[T-01: provider relocation]
    T02[T-02: parity test]
    T03[T-03: CI ALUPEC gate]
    T04[T-04: test harness]
    T05[T-05: term glossary]
    T06[T-06: payload baseline]
  end
  subgraph W2A[Wave 2a - editor surface]
    T07[T-07: chrome + routes]
    T08[T-08: panels + PANEL_LABELS]
    T09[T-09: editor + history]
    T10[T-10: ICU]
    T11[T-11: kea 2a]
    T12[T-12: tests 2a]
    T13[T-13: review 2a]
  end
  subgraph W2B[Wave 2b - proofread + composers]
    T14[T-14: injection]
    T15[T-15: extract 2b]
    T16[T-16: kea 2b + review]
  end
  subgraph W2C[Wave 2c - storage + sidebar]
    T17[T-17: extract 2c]
    T18[T-18: kea 2c + review]
  end
  subgraph WV[Wave V - verification]
    T19[T-19: locale nav]
    T20[T-20: regression]
  end
  T01 --> T06
  T01 --> T07
  T01 --> T08
  T01 --> T09
  T01 --> T14
  T01 --> T17
  T02 --> T07
  T04 --> T12
  T05 --> T11
  T05 --> T16
  T05 --> T18
  T07 --> T10
  T08 --> T10
  T09 --> T10
  T10 --> T11
  T07 --> T12
  T08 --> T12
  T09 --> T12
  T11 --> T13
  T14 --> T15
  T15 --> T16
  T17 --> T18
  T13 --> T19
  T16 --> T19
  T18 --> T19
  T19 --> T20
```

---

## Summary

| Wave | Tasks     | Strings | Effort | Gate                          |
| ---- | --------- | ------: | ------ | ----------------------------- |
| 0    | T-01…T-06 |       0 | ~9h    | Term glossary reviewed        |
| 2a   | T-07…T-13 |     380 | ~30h   | Native-speaker review (merge) |
| 2b   | T-14…T-16 |     204 | ~13h   | Native-speaker review (merge) |
| 2c   | T-17…T-18 |      65 | ~5h    | Native-speaker review (merge) |
| V    | T-19…T-20 |       — | ~3h    | FR-009 regression sweep       |

**Critical path:** T-05 (term glossary) → T-11 → T-13 → T-19 → T-20. T-05 needs a native
speaker and blocks all three copy waves, so it is the first thing to unblock even though it
is the smallest task in Wave 0.

**Testing posture:** no separate testing wave. FR-006 makes test migration a first-class
requirement, so test tasks live inside the wave whose components they cover (T-12, and the
test criteria folded into T-16 and T-18). A trailing testing wave would let 649 strings land
against stale assertions and then repair them in bulk.
