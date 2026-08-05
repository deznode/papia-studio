# Task Breakdown — 065 Skrebe Launch Gate

**Spec:** `arkhe/specs/065-skrebe-launch-gate/`
**Created:** 2026-08-04
**Total:** 12 tasks · 3 waves

All paths are relative to `packages/skrebe-web/` unless stated otherwise.

---

## Dependency Diagram

```mermaid
graph LR
  subgraph W1[Wave 1 — Contrast]
    T01[T-01: Retune tokens]
    T02[T-02: Contrast test]
  end
  subgraph W2[Wave 2 — Dictionary visibility]
    T03[T-03: visibility.ts]
    T04[T-04: Hook filter + facets]
    T05[T-05: Pinned reveal]
    T06[T-06: WordListPanel]
    T07[T-07: Hidden-count notice]
    T08[T-08: Hook tests]
  end
  subgraph W3[Wave 3 — Copy, findings, lang]
    T09[T-09: Mode copy + FS hero]
    T10[T-10: IssueRow readability]
    T11[T-11: lang tagging]
    T12[T-12: Full verification]
  end
  T01 --> T02
  T03 --> T04 --> T05
  T03 --> T06
  T04 --> T07
  T05 --> T08
  T07 --> T08
  T02 --> T12
  T08 --> T12
  T09 --> T12
  T10 --> T12
  T11 --> T12
```

---

## Wave 1 — Contrast tokens

### T-01 · Retune the foreground tokens

**Status:** COMPLETED · **File:** `src/app/globals.css`

- `:24` `:root --foreground-faint` `oklch(0.6 0 0)` → `oklch(0.545 0 0)`
- `:87` `.dark --foreground-muted` `oklch(0.708 0 0)` → `oklch(0.79 0 0)`
- `:88` `.dark --foreground-faint` `oklch(0.556 0 0)` → `oklch(0.68 0 0)`
- Delete `--foreground-muted` from `.dark[data-brand="deznode"]` `:153`,
  `[…"kabuverdianu"]` `:209`, `[…"atlantic"]` `:265` so they inherit the corrected `.dark`
  values. Leave a comment saying why, or the next person re-adds them.

**Exit:** every value matches the plan's table; no other token touched.

### T-02 · Contrast test

**Status:** COMPLETED · **File:** `src/app/__tests__/contrast-tokens.test.ts` _(new)_
**Depends on:** T-01

Parse `globals.css` for `--foreground-{faint,muted}` and `--background{,-secondary,-tertiary}`
in `:root`, `.dark`, and the three `.dark[data-brand=…]` blocks, resolving inheritance where a
block omits a token. Compute `Y = L³`, assert every foreground/surface pair ≥ 4.5:1.

Guard the model itself: assert `oklch(0.6)` on white computes to ≈3.95:1, the value the review
measured in-browser. Without that anchor the test proves only that the code agrees with itself.

**Exit:** test passes; reverting T-01 makes it fail.

---

## Wave 2 — Dictionary visibility

### T-03 · Extract the visibility predicate

**Status:** COMPLETED · **File:** `src/lib/dictionary/visibility.ts` _(new)_

```ts
isUnverifiedEntry(entry: DictEntry, correction?: WordCorrection): boolean
```

Docstring must carry the bundled-only invariant and name why:
`UserCollectionProvider.toEntry` synthesizes `confidence: 0` from user flags, and every import
path lands rows flagged `needs-review`. Also list the existing inline copies of the predicate
(`useDictionaryEntries` `:378`/`:428`/`:456`, `DictionaryList` `:323`, `EntryDetail` `:274`,
`mobile/MobileList` `:252`, `mobile/MobileDetail` `:70`) as known duplication left alone here.

**Exit:** unit test covers `confidence: 0` → true, `reviewedAt` set → false, `confidence`
absent/non-zero → false.

### T-04 · Baseline exclusion + facet split

**Status:** COMPLETED · **File:** `src/hooks/useDictionaryEntries.ts` · **Depends on:** T-03

- Insert the exclusion at the head of `filteredEntries` (`:341`), suspended when
  `!bundledIds.has(activeProvider)` or `isAnyFlagOn(flagFilter)`
- Derive `visibleBase` and compute `facets.letters` + `facets.posCounts` from it (`:410-439`)
- **Do not touch** `facets.flagCounts` or `progress` (`:443-465`) — leaving them on raw
  `allEntries` is what keeps the toolbar honest
- Expose `hiddenCount` on the hook result for T-07

**Exit:** `totalCount` narrows, `progress`/`flagCounts` unchanged, letter rail narrows.

### T-05 · Pinned reveal

**Status:** COMPLETED · **File:** `src/hooks/useDictionaryEntries.ts` · **Depends on:** T-04

Add `pinnedUid` state set in the URL-init effect (`:476-522`) from whichever of `?selectedId=`
or `?word=` resolved — **after** `provider.lookup()` normalizes to `match.uid`, not from the
raw param. Add `entry.uid === pinnedUid` to the exclusion's suspension conditions.

**Exit:** a deep link to a hidden entry lands on it with its review dot; an unresolvable uid is
a no-op.

### T-06 · Filter the editor's Dictionary panel

**Status:** COMPLETED · **File:** `src/components/WordListPanel.tsx` · **Depends on:** T-03

Apply `isUnverifiedEntry` to both branches of the `browseEntries` memo (`:86-92`) — the
`registry.search()` path and the `provider.listEntries()` path.

**Exit:** the panel shows no `confidence: 0` entry; the footer count (`:242`) matches.

### T-07 · Hidden-count notice

**Status:** COMPLETED · **Files:** `Dictionary/DictionaryList.tsx`, `Dictionary/DictionaryWorkbench.tsx`
**Depends on:** T-04

Render `{n} need review · hidden  [Show]` in the count row (`:268-290`) only when the hide is
active and `n > 0`. **Show** flips `flagFilter.review`. Thread `hiddenCount` + `onShowHidden`
through `DictionaryWorkbench.tsx:878-889`. Keep it inside the existing `aria-live="polite"`
container. Mobile needs no change — `MobileList.tsx:215-219` already renders a count.

**Exit:** notice appears on Peace Corps default browse, disappears once "Needs review" is on
and on user collections.

**Amended 2026-08-05 (verification pass).** "Inside the existing `aria-live` container" was
not achievable as written — that row is a `justify-between` flex line, so a third child lays
out horizontally and breaks it. The notice now has its own always-mounted `aria-live="polite"`
wrapper instead (`DictionaryList.tsx:315`). Always-mounted matters: a live region inserted at
the same moment as its content is not reliably announced.

### T-08 · Hook tests

**Status:** COMPLETED · **Files:** `src/hooks/__tests__/useDictionaryEntries*.test.tsx`
**Depends on:** T-05, T-07

Extend the existing scaffolding (provider/livequery/`next-navigation` mocks, `settle()` helper
modelling Dexie's fresh-array-per-emit semantics). Cover:

- hidden by default on a bundled provider
- revealed with `flagFilter.review` on
- **not** hidden on a user collection, even with `confidence: 0`
- reappears once the correction has `reviewedAt`
- `progress` and `facets.flagCounts` unchanged while `totalCount` narrows
- `facets.letters` narrows to the visible set
- deep link pins, via both `?selectedId=` and `?word=`

**Exit:** `pnpm test:web` green.

---

## Wave 3 — Copy, findings, language

### T-09 · Truthful mode copy + FS hero lock

**Status:** COMPLETED · **Files:** `Home.tsx`, `StartChooser.tsx`

- `Home.tsx:230-231` — branch the copy on `storageMode` (already in scope at `:81`). IDB names
  conversion and its cost (bilingual→mono drops `bundle.source`); FS states Kriolu-only per
  ADR-0023.
- `Home.tsx:239` — pass `disabled={storageMode === "fs"}` +
  `disabledReason={FS_BILINGUAL_DISABLED_REASON}` to the hero's bilingual `ChoiceCard`, matching
  `StartChooser.tsx:235`. This is a live bug: the hero currently offers a draft
  `FsAdapter.create()` rejects.
- `StartChooser.tsx:6-9` — correct the stale "effectively irreversible" docstring.

**Exit:** copy matches what the mode chip offers in each storage mode; hero and modal agree.

### T-10 · Readable findings

**Status:** COMPLETED · **File:** `components/IssueRow.tsx`

- `title` on the message (`:114`) and rule-id (`:117`) nodes
- Make expansion unconditional — `hasExpansion` (`:79-80`) currently gates the chevron on
  candidates existing — and render the untruncated message at the top of the expanded panel
  (`:236`)

**Exit:** a long finding is fully readable by hover and by click, with and without candidates.

### T-11 · Language tagging

**Status:** COMPLETED · **Files:** `Editor.tsx`, `SplitView.tsx`, `app/(app)/editor/[id]/page.tsx`,
`Dictionary/DictionaryListRow.tsx`, `Dictionary/EntryDetail.tsx`, `Dictionary/mobile/*`,
`Glossary/GlossaryDetail.tsx`, `Glossary/GlossaryListRow.tsx`

- `Editor.tsx` — add `lang?: string`, applied to the existing `containerRef` div; CodeMirror's
  contenteditable is a descendant and inherits
- `SplitView.tsx` — `lang="en"` on source, `lang="kea"` on target
- Monolingual mount site — `lang="kea"` (the single pane is Kriolu)
- Dictionary headwords (`DictionaryListRow.tsx:129`, `EntryDetail.tsx:338`, mobile equivalents)
- Glossary targets (`GlossaryDetail.tsx:131`, `GlossaryListRow.tsx:101`)
- `app/layout.tsx:58` `<html lang="en">` unchanged

**Exit:** accessibility tree reports `kea` on Kriolu surfaces, `en` on the bilingual source pane
and the document root.

### T-12 · Full verification

**Status:** COMPLETED · **Depends on:** T-02, T-08, T-09, T-10, T-11

```bash
pnpm build:core && pnpm test:web && pnpm lint
```

Then drive `localhost:3001` and walk the five manual scenarios in `plan.md` — including
`/dictionary` in both themes at 1440, since the findings were produced by a live browser pass
and the visual check is part of the gate.

**Exit:** all gates green with fresh command output; manual scenarios confirmed.
