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

- [ ] `src/i18n/client-namespaces.ts` declares `MARKETING_NAMESPACES`, `APP_NAMESPACES`, and `SHARED_NAMESPACES`, typed against the catalog's key union so a namespace not in the catalog is a **type error**
- [ ] `(app)/layout.tsx` provides the **union** of `APP_NAMESPACES` and `SHARED_NAMESPACES` — `use-intl`'s provider replaces rather than merges messages (`react.js:44`), so the outer catalog is not inherited
- [ ] Both group layouts become `async` to `await getMessages()`; neither takes a `locale` prop (`NextIntlClientProviderServer` resolves it via `getLocaleCached()`)
- [ ] In `(app)`, the intl provider wraps `SettingsProvider` / `StorageModeProvider` so client components beneath resolve translations
- [ ] `CLIENT_NAMESPACES` is removed from `[locale]/layout.tsx`; that file still validates the segment (`notFound` on unknown), calls `setRequestLocale`, and renders `HtmlLangSync`
- [ ] Marketing client payload is **byte-identical** to before the change
- [ ] `LocaleSwitcher` renders correctly in the **app** header — the specific failure this design risks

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

- [ ] Fails the build on any `error`-severity finding
- [ ] Output names file and key, not just a count
- [ ] Checks forbidden characters (`ç`, `ã`, `õ`, `ñ`) and Portuguese digraphs where `tx`/`dj`/`lh`/`nh` are correct
- [ ] Runs on the existing 85-string catalog first and passes — a gate that fails on arrival tells you nothing about later edits
- [ ] Does not lint `en.json`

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

- [ ] `renderIntl` helper covers app-surface client components, including the global router mock those need
- [ ] `CATALOGS` keeps its `satisfies Record<Locale, …>` constraint
- [ ] Documentation no longer claims marketing scope
- [ ] `next-intl` stays in vitest's `inline` deps (`next` ships no `exports` map)
- [ ] An existing marketing test still passes unchanged

#### Verification

```bash
pnpm -C packages/skrebe-web test:web
```

---

### T-05: Fix the term glossary

**Type**: docs
**Priority**: P0
**Effort**: S
**Status**: DEFERRED
**Dependencies**: none
**Wave**: 0
**Files**: `arkhe/specs/070-kriolu-app-locale/term-glossary.md`

#### Description

Settle the Kriolu rendering of the recurring interface nouns **before** drafting. Blocking
input to every copy wave: without it, one concept acquires three renderings across three
reviews and no single diff reveals the inconsistency.

#### Acceptance Criteria

- [ ] Covers at minimum: paragraph, proposal, glossary, dictionary, panel, draft, document, issue, accept, reject, save, undo
- [ ] Each term carries its Kriolu rendering and a one-line note on why, where a choice was contested
- [ ] Neutral-dialect; where island variants diverge the entry says so
- [ ] Passes the ALUPEC linter with zero `error`-severity findings
- [ ] **Reviewed by Joaquim before Wave 2a drafting starts** — this is the blocking gate, not the file's existence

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

- [ ] Payload recorded for `/` and `/editor/{id}` in both locales, before and after T-01
- [ ] Marketing payload confirmed unchanged
- [ ] Numbers recorded in `wave-0-context.md`
- [ ] Note that `force-dynamic` (ADR-0033) means this payload is uncached per request — the reason the measurement matters

---

## Wave 2a — Editor writing surface (380 strings, 56 files)

### T-07: Extract app chrome and route pages

**Type**: feature
**Priority**: P0
**Effort**: L
**Status**: DEFERRED
**Dependencies**: T-01, T-02
**Wave**: 2a
**Files**: `Header.tsx`, `AppHeader.tsx`, `NavLinks.tsx`, `Sidebar.tsx`, `MobileTabBar.tsx`, `UserMenu.tsx`, `Home.tsx`, `StartChooser.tsx`, `(app)/skrebe/*`

#### Acceptance Criteria

- [ ] Every string these files contribute to `extraction-audit.md` is in `en.json` or listed as excluded with a reason
- [ ] Namespaces keyed by name, never by index
- [ ] Rendered English output visually unchanged (screenshot comparison of `/skrebe`)
- [ ] No module-scope `const` holds a translated string

---

### T-08: Extract the panel system and migrate `PANEL_LABELS`

**Type**: feature
**Priority**: P0
**Effort**: L
**Status**: DEFERRED
**Dependencies**: T-01
**Wave**: 2a
**Files**: `panel-companions.ts`, `PanelDock.tsx`, `SecondaryPanelDock.tsx`, `PanelIconStrip.tsx`, `PanelSplitButton.tsx`, `OpenBesideChooser.tsx`, `IssuesPanel.tsx`, `IssueRow.tsx`, `IssuesBadge.tsx`

#### Description

The label module travels with its consumers — a wave translating `PanelIconStrip` while
leaving `PANEL_LABELS` English ships a half-translated panel strip.

#### Acceptance Criteria

- [ ] `PANEL_LABELS` no longer holds display strings; six consumers resolve via a `panels.*` lookup from `PanelKey`
- [ ] `PanelKey` remains the stable identifier — no persisted value changes
- [ ] `companionsOf`, `canBeSecondary`, `getBadgeSeverity` unchanged
- [ ] Panel titles render translated in the docked panel, the icon strip, the mobile tab bar, and the "Open beside" chooser

---

### T-09: Extract the editor page, split view, and history panels

**Type**: feature
**Priority**: P0
**Effort**: L
**Status**: DEFERRED
**Dependencies**: T-01
**Wave**: 2a
**Files**: `(app)/editor/[id]/page.tsx`, `SplitView.tsx`, `Editor.tsx`, `EditorView.tsx`, `TranslationMemoryPanel.tsx`, `ReviewLogPanel.tsx`, `ReviewEventRow.tsx`, `VersionHistoryPanel.tsx`, `VersionRow.tsx`, `SaveIndicator.tsx`, `ModeConvertMenu.tsx`, `ExportButton.tsx`

#### Acceptance Criteria

- [ ] All strings extracted per the audit
- [ ] `ReviewEventRow`'s relative-time output (`"just now"`, `"m ago"`, `"h ago"`, `"d ago"`) goes through next-intl formatting, not hand-built suffixes
- [ ] The mode chip, conversion menu, and its destructive-direction confirm are translated
- [ ] Autosave and export behaviour unchanged

---

### T-10: Convert Wave 2a interpolations to ICU

**Type**: refactor
**Priority**: P0
**Effort**: M
**Status**: DEFERRED
**Dependencies**: T-07, T-08, T-09
**Wave**: 2a
**Files**: `TranslationMemoryPanel.tsx`, `UserMenu.tsx`, `(app)/editor/[id]/page.tsx`

#### Acceptance Criteria

- [ ] No inline plural ternary on a count survives in Wave 2a's files
- [ ] Placeholders are **named** (`{count}`), never positional
- [ ] `editor/[id]/page.tsx`'s import-result message becomes a single ICU message rather than a base string plus an appended `(N duplicates skipped)` fragment
- [ ] Kriolu plural forms are left for T-11's reviewer, not derived from English

---

### T-11: Draft `kea.json` for Wave 2a

**Type**: content
**Priority**: P0
**Effort**: L
**Status**: DEFERRED
**Dependencies**: T-05, T-07, T-08, T-09, T-10
**Wave**: 2a
**Files**: `messages/kea.json`

#### Acceptance Criteria

- [ ] A value for every 2a key; parity test (T-02) green
- [ ] Zero `error`-severity ALUPEC findings; CI gate (T-03) green
- [ ] Terms match `term-glossary.md` exactly
- [ ] `mas` / `ma` used per their resolved senses (#189: `mas` = "more", `ma` = "but")
- [ ] No string relies on a `confidence: 0` wordlist entry
- [ ] Clitics solid (`djudabu`); `dj` not `j`; `koreson` not `konsertu`
- [ ] Text expansion checked at `PanelIconStrip`, `MobileTabBar` @375px, `BottomSheet` header — strings shortened rather than layouts loosened
- [ ] Dialect-divergent strings rephrased, each listed in `wave-2a-context.md` for review

---

### T-12: Migrate Wave 2a tests

**Type**: test
**Priority**: P0
**Effort**: M
**Status**: DEFERRED
**Dependencies**: T-04, T-07, T-08, T-09
**Wave**: 2a
**Files**: 2a test files among the 40 text-asserting suites

#### Acceptance Criteria

- [ ] All 2a text-asserting tests pass under `en` with **no change to what they assert** — English still comes from `en.json`
- [ ] Where a test asserts a specific string, it asserts the catalog's value so editing `en.json` fails the dependent test
- [ ] At least one 2a component rendered under `kea` asserting Kriolu output
- [ ] `pnpm -r test` passes

#### Verification

```bash
pnpm -C packages/skrebe-web test:web && pnpm -r test
```

---

### T-13: Wave 2a native-speaker review

**Type**: review
**Priority**: P0
**Effort**: M
**Status**: DEFERRED
**Dependencies**: T-11
**Wave**: 2a

#### Description

**Merge gate.** Wave 2a does not merge on drafted copy.

#### Acceptance Criteria

- [ ] Joaquim reviews the 2a `kea.json` diff as one artifact
- [ ] Revisions applied; parity and ALUPEC gates re-run green
- [ ] Revision count and notable corrections recorded in `wave-2a-context.md` (Wave 1's rate was 22 of 85 — the comparable figure is worth tracking)

---

## Wave 2b — Proofread and composers (204 strings, 15 files)

### T-14: Route non-React copy through injection

**Type**: refactor
**Priority**: P0
**Effort**: M
**Status**: DEFERRED
**Dependencies**: T-01
**Wave**: 2b
**Files**: `proofread-overlay.ts`, `rule-labels.ts`, `dictionary-constants.ts`

#### Acceptance Criteria

- [ ] Overlay labels delivered via `ProofreadOverlayBridge` (`:122`), held in `bridgeField` (`:290`); the three `setAttribute` sites (`:357`, `:365`, `:825`) read from it
- [ ] Labels reconfigurable on locale change, not frozen at extension construction
- [ ] `rule-labels.ts` keeps junk rule-ID filtering and title-case consistency
- [ ] `dictionary-constants.ts` split per FR-002 — POS **labels** move, POS **codes** stay
- [ ] A test asserts the overlay renders Kriolu `aria-label`s under a `kea` bridge
- [ ] No added work in the CodeMirror decoration hot path

---

### T-15: Extract the proofread surface and composers

**Type**: feature
**Priority**: P0
**Effort**: L
**Status**: DEFERRED
**Dependencies**: T-14
**Wave**: 2b
**Files**: `proofread/*`, `proofread/mobile/*`, `Dictionary/WordEntryModal.tsx`, `Dictionary/GlossaryEntryModal.tsx`, `GlossaryPanel.tsx`, `WordListPanel.tsx`, `AlternativesPopover.tsx`, `AnnotationTooltip.tsx`, `InlineDiff.tsx`

#### Acceptance Criteria

- [ ] All 2b strings extracted per the audit
- [ ] **FR-002 boundary held**: no lexicon gloss, dictionary entry, or glossary entry reaches a catalog — the highest-risk task in the spec for that failure
- [ ] Shared `ui/` primitives (`ModalHeader`, `ModalFooter`, `ChipInput`, `SegmentedPolicy`, `ScopePillToggle`) translated once, not per-composer
- [ ] `GlossaryPanel` / `WordListPanel` count strings use ICU plurals
- [ ] Both composers behave identically in `Modal` and `BottomSheet` shells

---

### T-16: Draft `kea.json` for Wave 2b + tests + review

**Type**: content
**Priority**: P0
**Effort**: L
**Status**: DEFERRED
**Dependencies**: T-05, T-15
**Wave**: 2b
**Files**: `messages/kea.json`, 2b test files

#### Acceptance Criteria

- [ ] Same copy bar as T-11; terms match `term-glossary.md`
- [ ] Rule-category chips read naturally in Kriolu — these are the strings a Kriolu user reads most often
- [ ] 2b text-asserting tests pass under `en` unchanged; one 2b component asserted under `kea`
- [ ] Parity + ALUPEC gates green
- [ ] **Merge gate:** Joaquim reviews the 2b diff; revisions recorded in `wave-2b-context.md`

---

## Wave 2c — Storage, sidebar, dialogs (65 strings, 15 files)

### T-17: Extract storage, migration, and sidebar copy

**Type**: feature
**Priority**: P1
**Effort**: M
**Status**: DEFERRED
**Dependencies**: T-01
**Wave**: 2c
**Files**: `storage/*`, `sidebar/*`, `ImportScopeDialog.tsx`, `RestoreDialog.tsx`, `fs-adapter.ts`, `db.ts`, `settings/types.ts`

#### Acceptance Criteria

- [ ] `"My words"` translated **at collection creation only**; an existing stored name is never rewritten by a locale change
- [ ] The 20 Dexie index specifications in `db.ts` do not move
- [ ] DOMException names (`NotFoundError`, `SecurityError`, …) stay as identifiers; only the messages shown to a user move
- [ ] `fs-adapter.ts`'s "Bilingual documents are not supported in folder mode." (ADR-0023) is translated as user-facing copy
- [ ] Theme names and model nouns stay untranslated (FR-002)

---

### T-18: Draft `kea.json` for Wave 2c + tests + review

**Type**: content
**Priority**: P1
**Effort**: M
**Status**: DEFERRED
**Dependencies**: T-05, T-17
**Wave**: 2c
**Files**: `messages/kea.json`, 2c test files

#### Acceptance Criteria

- [ ] Same copy bar as T-11
- [ ] Error and migration copy reads as guidance, not as a translated stack trace
- [ ] Parity + ALUPEC gates green
- [ ] **Merge gate:** Joaquim reviews the 2c diff; revisions recorded in `wave-2c-context.md`

---

## Wave V — Verification

### T-19: Locale correctness across app navigation

**Type**: test
**Priority**: P0
**Effort**: M
**Status**: DEFERRED
**Dependencies**: T-13, T-16, T-18
**Wave**: V
**Files**: —

#### Acceptance Criteria

- [ ] `<html lang>` correct across **client-side** navigation in the app surface — verified in a browser, not by `curl`
- [ ] `/kea/skrebe` → open a document → `/kea/editor/{id}` stays prefixed; back returns to `/kea/skrebe`
- [ ] No bare `<a href>` or `next/link` drops the prefix; note that `Link locale="en"` emits `/en/...` and a 307 — the English URL is the unprefixed one
- [ ] `papia://` desktop-shell deep links resolve under `/kea`

---

### T-20: Full regression sweep (FR-009)

**Type**: test
**Priority**: P0
**Effort**: M
**Status**: DEFERRED
**Dependencies**: T-19
**Wave**: V
**Files**: —

#### Acceptance Criteria

- [ ] `pnpm lint` clean at the **repo root** (also runs the docs-frontmatter checker)
- [ ] `pnpm test:web` and `pnpm -r test` pass
- [ ] `pnpm build:web` succeeds; route manifest inspected for unexpected pre-rendering losses
- [ ] Autosave, proofread run, AI draft, TM reuse, glossary add, dictionary import each exercised under **both** `/` and `/kea`
- [ ] `api/translate` and `api/proofread` prompt bytes **unchanged** (ADR-0021)
- [ ] No Dexie schema version change; no bundle/glossary/preset schema change
- [ ] Desktop shell loads a working page at its resolved target URL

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
