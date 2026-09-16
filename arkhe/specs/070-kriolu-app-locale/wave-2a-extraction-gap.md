# Wave 2a extraction gap

**Spec:** 070-kriolu-app-locale
**Date:** 2026-09-12
**Branch:** `feat/070-kriolu-app-locale`
**Status:** slices 1–7 landed (2026-09-13) — the 2a sweep is closed except one
borderline and the items that belong to other waves; see "Still open"

## What this is

T-11 drafted Kriolu for every key in the catalog and emptied
`src/i18n/pending-translation.ts`, which `wave-2a-context.md` named as the
condition for merging. A code review then found English still rendering under
`/kea`. This file is the systematic sweep that followed, across the full T-07,
T-08 and T-09 file set.

**58 findings across 16 files.** Every one is a string that never became a
key. Neither `messages-parity.test.ts` (both catalogs are 345 keys, zero
asymmetry), nor `lint:catalogs`, nor `kea-app-surface.test.tsx` can see any of
them — the gates all check keys that exist, and these do not.

The register being empty is therefore not evidence the wave is done. It never
could have been: it tracks drafting, and this is an extraction gap.

## Why a per-file pass missed them

Five shapes account for nearly all 58. They are worth fixing as classes rather
than as a line list, because a second per-file pass would miss the same ones.

1. **Same element, half-translated.** An existing key is passed to `title` or
   `aria-label` while the visible label stays hard-coded. A screen reader gets
   Kriolu, a sighted reader gets English, on the same button. Any grep for
   `t(` on the component reads as extracted. Seen at `SplitView.tsx` 330/333
   and 354/357, `EditorView.tsx` 361/392, `StartChooser.tsx` 346/351.
2. **Key exists, one render path wired.** Desktop and mobile render the same
   action from different code. `Header.tsx:810` hard-codes "Check my Kriolu"
   while `header.checkMyKriolu` is wired only into the mobile overflow menu at
   :277; the same button's `isChecking` state at :793 _is_ translated. Also
   `panels.tm` (desktop dock vs the mobile sheet at `page.tsx:3622`).
3. **Shared primitive defaults.** `PanelCloseButton`'s default
   `label = "Collapse panel"` (`ui/PanelHeader.tsx:87`) reaches the user as
   both `title` and `aria-label` on 5 of 7 call sites. `PanelKbdHint` prints
   its `action` prop verbatim on 3 of 3. One affordance, four treatments.
4. **Module-scope constants.** `SOURCE_LABELS` (`lib/suggestion-source.ts`),
   `TIME_UNITS` (`VersionRow.tsx`), `RULE_ID_TO_LABEL` and `CATEGORY_TO_LABEL`
   (`lib/proofread/rule-labels.ts`), `DEFAULT_COLLECTION_NAME`
   (`lib/storage/db.ts`). This is the hazard `panel-companions.ts` documents
   and solved for `PANEL_LABELS`; these were left behind in that refactor.
5. **Cross-file string flow.** `SkrebeApp.tsx:260` authors a tooltip that
   renders in `Home.tsx:272` and `StartChooser.tsx:293`.

## Findings by slice

### T-07 — app chrome and route pages (10 firm, 4 borderline)

| File               | Line | String                             | Surface                                      |
| ------------------ | ---- | ---------------------------------- | -------------------------------------------- |
| `Header.tsx`       | 810  | `Check my Kriolu`                  | desktop button face; key exists, mobile-only |
| `UserMenu.tsx`     | 88   | `Unlimited`                        | quota badge, every route                     |
| `UserMenu.tsx`     | 95   | `today` / `this hour`              | quota period const                           |
| `UserMenu.tsx`     | 99   | `{used}/{limit} {period}`          | assembled in JSX; needs one ICU message      |
| `Home.tsx`         | 207  | `toLocaleDateString(undefined, …)` | draft-card date, browser locale              |
| `Home.tsx`         | 215  | `chars`                            | draft-card pill; needs ICU plural            |
| `StartChooser.tsx` | 351  | `New`                              | button face, Kriolu `aria-label`             |
| `SkrebeApp.tsx`    | 232  | reopen-permission toast            | sibling open-path toast _is_ extracted       |
| `SkrebeApp.tsx`    | 253  | `Loading…`                         | `editor.loading` exists in another namespace |
| `SkrebeApp.tsx`    | 260  | `Already using folder: …`          | renders in two other files                   |

Borderline, needs a ruling: `Sotavento` / `Barlavento` at `Header.tsx`
397/406/767/773 are island-group proper nouns, identical in Kriolu. The
precedent in `nav-items.ts:13-16` routes brand nouns through self-resolving
keys for lookup uniformity. Adjacent: `BrandChip.tsx:30` `aria-label="Papia
Studio — home"` renders on every app route.

### T-08 — panel system (16)

`IssueRow.tsx` carries 10: `Suggestions` (263), `Copy` (295), `Apply` (307),
`Get AI suggestions` (323), `Loading suggestions…` (346), the copy toast
(288), the severity `aria-label` (113), `formatRuleId` output (83→130/132),
and `annotation.message` (124/126/259). `IssuesPanel.tsx` carries 3: the bare
close button (165), the `${n} of ${m} issues` footer (248), and the `next`
hint (250). The two shared primitives are `ui/PanelHeader.tsx:87` and
`ui/PanelFooter.tsx:30-44`. `lib/suggestion-source.ts:4-9` is the tenth file.

`annotation.message` is out of reach here: those strings are authored in
`@papia/text-core` (`qc/glossary.ts`, `qc/preservation.ts`) and shared with
the CLI and the VS Code extension. The spec already names this as its honest
edge. It is the largest volume of English left in the Issues panel.

### T-09 — editor, split view, history (32)

| File                      | Findings | Worst                                                                                      |
| ------------------------- | -------- | ------------------------------------------------------------------------------------------ |
| `editor/[id]/page.tsx`    | 8        | status bar 3404-3430: `Modified`, `chars`, `Kriolu Words`, `approved`, browser-locale time |
| `EditorView.tsx`          | 5        | AI-draft toasts 291/292, `Translating…` 387, `AI Draft` 392, empty-state CTA 428/433       |
| `VersionHistoryPanel.tsx` | 4        | `Delete Version?` 234, `toLocaleString` 222, `Press ⌘S…` 141, bare close button 102        |
| `SplitView.tsx`           | 3        | visible `Add English source` / `Add Kriolu translation`                                    |
| `VersionRow.tsx`          | 3        | `TIME_UNITS` 18-20, `just now` 29, `toLocaleDateString` 37                                 |
| `SaveIndicator.tsx`       | 3        | `Saving…` / `Saved` / `Save failed`                                                        |
| `ReviewLogPanel.tsx`      | 2        | bare close button 98, `toggle` hint 171                                                    |

`ReviewEventRow.tsx:137-140` already replaced exactly this relative-time table
with `useFormatter().relativeTime`, and its comment records that as T-09 work.
The same fix was written, documented, and not applied to `VersionRow`.

Two AC claims in `tasks.md:288` are wrong: `SaveIndicator.tsx` carries three
strings, not "no copy at all", and "all strings extracted per the audit" does
not hold for four files. `SaveIndicator.tsx` and `ExportButton.tsx` have no
importer anywhere in the package — dead code, to wire or delete.

## Orphan and partially wired keys

- **`panels.collapse` has zero callers.** It exists in both catalogs, in
  Kriolu, takes a `{panel}` argument, and is the key that would fix the
  `PanelCloseButton` default. T-13 was asked to review a string no user can
  see.
- `PanelCloseButton.label`: catalog-resolved on 2 of 7 sites, English default
  on 5, a hard-coded literal on 1 (`ProposalRail.tsx:222`).
- `PanelKbdHint.action`: catalog-resolved on 0 of 3.

## Decisions needed before T-13

1. ~~**The 3sg object form.**~~ **RULED 2026-09-12, Joaquim: attach the
   clitic.** Applied. `bu ta perde el` → `bu ta perdel`, and both remove-pane
   dialogs now read `Bu pode djuntal otu bes dipos`. This follows the
   2026-08-11 rule that object clitics attach with no hyphen (`djudabu`). Two
   other uses were deliberately left alone because they are different
   environments: `Modi ki el ta funsiona` (subject) and `djuntu ku el` (after
   a preposition).
2. ~~**`ningun` vs `ninhun`.**~~ **RULED 2026-09-12, Joaquim: `ninhun`.**
   Applied to all six strings (`editor.noIssuesFound`, `issues.emptyClean`,
   `issues.emptyFiltered.{all,error,warning,info}`). The spelling now matches
   the linter's `STRICT_NPI` inventory, cspell-kea and the extraction data, so
   a future string that drops its `ka` is caught rather than passing silently.
   Note for anyone re-opening this: `ningen` (nobody, a pronoun) and `ninhun`
   (no/none, the determiner) are different words; the 18 `ningen` hits in the
   data attest the pronoun and are not evidence for this slot.
3. ~~**Island-group nouns.**~~ **RULED 2026-09-12, Joaquim: split the wire
   value from the label.** Applied. The audit's framing was wrong: these were
   never only labels. `src/types.ts:3` declares
   `type Variant = "Sotavento" | "Barlavento"`, and those exact literals are
   the dialect parameter posted to `/api/translate` and `/api/suggest`,
   restored from `meta.dialect_preference`, and compared against component
   state. Only the four visible labels in `Header.tsx` (two mobile, two
   desktop) now resolve through `header.sotavento` / `header.barlavento`.
   Every `onVariantChange(…)` argument and `variant === …` comparison is
   untouched. The keys resolve to themselves in both catalogs, per the
   `nav-items.ts` precedent for brand nouns.

4. ~~**The two dead components.**~~ **RULED 2026-09-13, Joaquim: leave as-is.**
   `SaveIndicator.tsx` (3 untranslated strings) and `ExportButton.tsx`
   (already translated) are imported nowhere; `Header.tsx:50` defines its own
   `SaveIndicatorCompact` instead. Neither is wired, deleted, nor extracted.
   Slice 7 found a third member of the class: the `AnnotationTooltip` React
   component (same file as `createTooltipDOM`) has no JSX caller and keeps
   `Apply fix` / `Add to dictionary` as English literals. Left alone under the
   same ruling.
5. ~~**Dates, times and numbers in Chrome.**~~ **RULED 2026-09-13, Joaquim:
   fall back to `["kea", "pt-CV"]`.** Applied in slice 6 — see below. Measured in real browsers, not
   assumed. Chromium 146 (ICU 77) and installed Chrome 152 (ICU 78) both
   return `[]` from `supportedLocalesOf(["kea"])` for `DateTimeFormat` and
   `RelativeTimeFormat`, and resolve `kea` to **`en-US`** — not Portuguese.
   A Kriolu reader on Chrome sees `2 minutes ago`, `Sep 12, 2026`, `1,234.5`
   where Kriolu is `a ten 2 minutu`, `12 Set 2026`, `1 234,5`.

   WebKit 26 and Firefox 146 support `kea` fully and match the Node baseline
   byte for byte, which is exactly why the test suite never surfaced this.
   Firefox ships the _same_ ICU 77 as Chromium 146 and has the locale, so this
   is Chromium's trimmed CLDR set, not an ICU vintage a Chrome update grows
   out of. Chrome and Chromium-derived browsers are most of the audience.

   Scope is `Intl`-formatted values only. Catalog strings are unaffected.

   Three ways out:
   - Pass `["kea", "pt-CV"]` rather than `"kea"` wherever a formatter is
     built. Measured: Chrome then renders `12/09/2026` and `há 2 minutos`;
     Firefox and WebKit still resolve to `kea`. Cape Verdean Portuguese is a
     much less wrong fallback than American English, and it is cheap. It is
     still not Kriolu.
   - Author the relative-time and date strings as catalog messages and stop
     relying on browser CLDR for them. Guarantees Kriolu everywhere, and costs
     one ICU message per unit.
   - Accept English on Chrome, and say so in the spec rather than leaving it
     implied.

## Extraction landed

### Slices 5–7, and the two dictionary panels (2026-09-13)

**Scope ruling, same day:** `GlossaryPanel` and `WordListPanel` are finished
in 2a, even though `tasks.md` lists both under T-15 (Wave 2b). They render in
the 2a editor dock and mobile sheet today, beside headers slice 1 already
translated.

Every site below had a failing test first. Renderable components are covered
by `components/__tests__/extraction-gap-slices-5-6.test.tsx`,
`useLintTooltipLabels.test.tsx`, the tooltip and IssueRow suites, and
`i18n/__tests__/format.test.ts`. `Home`, `SkrebeApp`, `EditorView` and the
editor page cannot be rendered cheaply, so `extracted-literals.test.ts` guards
them at the source level — and now also requires a caller for 18 more keys.

#### Slice 5 — app chrome (9)

| Site                       | Was                                | Now                                                 |
| -------------------------- | ---------------------------------- | --------------------------------------------------- |
| `UserMenu` `QuotaBadge`    | `Unlimited`                        | `userMenu.quotaUnlimited`                           |
| `UserMenu` `QuotaBadge`    | `{used}/{limit} {period}` + const  | one ICU message, `period` a `select` (`day`/`hour`) |
| `StartChooserTrigger`      | `New` beside a Kriolu aria-label   | `startChooser.newButton`                            |
| `Home` draft card          | `toLocaleDateString(undefined)`    | `useLocaleFormat().dateTime`                        |
| `Home` draft card          | `{n} chars`                        | `common.charCount` (ICU plural)                     |
| `SkrebeApp` reopen toast   | English template                   | `skrebe.reopenPermissionDenied`                     |
| `SkrebeApp` loading screen | `Loading…`                         | `common.loading`                                    |
| `SkrebeApp` folder tooltip | `` `Already using folder: ${…}` `` | `skrebe.alreadyUsingFolder` / `…CurrentFolder`      |

The tooltip case had an English fallback _inside_ the interpolation
(`directoryName ?? "current"`), so it became two messages, not one.

#### Slice 6 — editor surface, dates and times

- **Status bar** (`editor/[id]/page.tsx`): `Modified {time}`, `{n} chars`,
  `{n} Kriolu Words`, `{a}/{t} approved` → `editor.modifiedAt`,
  `common.charCount`, `editor.kriolWordCount`, `editor.approvedCount`. The
  time is now formatted from the UI locale, not the browser's
  (`toLocaleTimeString([])`).
- **`EditorView`**: both TM toasts (`tmTranslatedMixed`, and
  `tmTranslatedOnly` as an ICU plural), and the empty-target CTA
  (`makeDraft` / `makeDraftDescription`).
- **`VersionRow`**: the `TIME_UNITS` suffix table, `just now`, and the
  `toLocaleDateString()` tail are deleted. This is the fix `ReviewEventRow`
  documented and never got applied here.
- **`VersionHistoryPanel`**: the delete dialog's `toLocaleString()`.
- **`GlossaryPanel`**: the preset-origin tooltip date.

**Decision 5, applied.** All of the above go through one new pair:
`src/i18n/format.ts` (`INTL_LOCALES`, `formatRelativeTime`, `formatDateTime`)
and the `useLocaleFormat` hook. Formatters are built from `["kea", "pt-CV"]`.
Node cannot impersonate Chromium's missing `kea` data, so the fallback is
proven with `["zz", "pt-CV"]`, which resolves to `há 2 minutos`.

**Finding 13 closed as a side effect.** `ReviewEventRow` now uses the same
hook, so `useFormatter().relativeTime(date)` with no `now` is gone, and with
it the ~180 `ENVIRONMENT_FALLBACK` console errors. A test spies on
`console.error` to pin that.

#### The two dictionary panels

`GlossaryPanel`: header add button, empty state, footer count (ICU plural),
import/export titles and faces, the preset-override dialog, the `(any)`
placeholder, policy chips, the `Global` chip, the preset tooltip, and the row
edit/delete titles. `WordListPanel`: add button, both tabs, both search
placeholders, all four empty states, the browse hint, all three footer shapes
(filtered, word plural, entry plural), import/export, row edit/delete,
`Edited`, and the dialect badge.

Two module-scope records lost their `label` field (`POLICY_STYLES`,
`DIALECT_STYLES`); both now hold colours only. New namespaces:
`glossaryPanel`, `wordListPanel`, and `glossaryPolicy`. The last is separate
on purpose, because Wave 2b's `SegmentedPolicy` composer renders the same four
policies. `Badiu` / `Sanpajudu` resolve to themselves, following the
`header.sotavento` precedent. `Import` / `Export` / `Importing…` resolve from
`common`, shared by both panels.

**Left for 2b:** `POS_LABELS` in both panels' rows. That record lives in
`dictionary-constants.ts`, which FR-002 splits in T-14.

#### Slice 7 — the lint hover tooltip

`createTooltipDOM` builds vanilla DOM inside a CodeMirror `hoverTooltip`, and
it printed seven English literals plus `SOURCE_LABELS`: `Suggestion:`,
`Apply fix`, `Add to dictionary`, `Alternatives`, `Get AI alternatives`,
`Loading suggestions…` (twice) and `Apply`.

The route follows the existing `suggestionBridge` pattern, which the tooltip
already reads candidates from, rather than adding a StateField:

- `createTooltipDOM(annotation, labels, onApplyFix?)` takes a **required**
  `TooltipLabels`. An unwired caller is a compile error, as with
  `PanelCloseButton.label`.
- `suggestionBridge.labels` defaults to **catalog key paths**, which is what
  next-intl renders for a missing message. It is visibly wrong, never
  silently English.
- `useLintTooltipLabels()` (called from the editor page beside
  `useSuggestions`) resolves `issues.*` and writes the bridge whenever `t`
  changes identity, i.e. on locale change. It is deliberately not folded into
  `useSuggestions`, which has 9 `renderHook` cases and no intl provider.
- `SOURCE_LABELS` is deleted. `IssueRow` resolves `issues.sources.<source>`
  directly, and `suggestion-source.ts` keeps only the badge colours.

Three existing Kriolu keys are reused (`addToDictionary`,
`loadingSuggestions`, `apply`). Four keys and the `sources` group are new.

### Drafts from slices 5–7 that want a ruling

> **All rows below were ruled by Joaquim on 2026-09-15** in T-13 session 1,
> together with the rest of the flagged set. Only `issues.nextHint`
> (`Proximu` → `Prosimu`), `skrebe.reopenPermissionDenied` (the `manualmenti`
> adverb dropped) and `wordListPanel.emptyNoneHint` (the **English** side
> realigned) changed; everything else stands as drafted. `glossaryPolicy.*` is
> settled for Wave 2b. See `wave-2a-context.md` § _T-13 — native-speaker
> review, session 1_ for the reasoning and the gate output. The table below is
> kept as the record of what was asked.

None of these came from the term glossary or shipped copy. **Bold** rows bind
another wave or contradict existing copy.

| Key                                                                                       | Kriolu                                      | Why it is weak                                                                                                                                                                                      |
| ----------------------------------------------------------------------------------------- | ------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **`glossaryPolicy.*`**                                                                    | `Meste` / `Debe` / `Ka uza` / `Prifiri`     | **Binds 2b `SegmentedPolicy`.** `prifiri` is attested (conf 1.0) and `meste` is in shipped copy. `debe` is unattested. `evita` was rejected because it is a confidence-0 record with gloss leakage  |
| ~~`glossaryPanel.addFirst`, `wordListPanel.addFirst`, `editorView.makeDraftDescription`~~ | `primeru`                                   | **RULED 2026-09-13, Joaquim: `primeru`.** All four `purmeru` sites changed, including the shipped `editor.placeCursorFirst`; `translationMemory.emptyHint` was already right                        |
| `userMenu.quotaUnlimited`                                                                 | `Sen limiti`                                | `limiti` unattested                                                                                                                                                                                 |
| `userMenu.quotaUsage`                                                                     | `oji` / `es ora li`                         | Neither is in the wordlist                                                                                                                                                                          |
| `skrebe.reopenPermissionDenied`                                                           | `…abri pasta manualmenti.`                  | `manualmenti` patterned on shipped `otomatikamenti`, not attested                                                                                                                                   |
| `skrebe.alreadyUsingFolder`                                                               | `Ja bu sta ta uza pasta: {name}`            | Construction mine                                                                                                                                                                                   |
| `editor.modifiedAt`                                                                       | `Mudadu {time}`                             | Adjectival participle, no `ta` — outside Trap 2 by construction, still worth a look                                                                                                                 |
| `common.charCount`                                                                        | `# letra`                                   | From `titleNoUsableChars` ("letra"); "letter" is not quite "character"                                                                                                                              |
| `wordListPanel.tabBrowse`                                                                 | `Djobe`                                     | A verb as a tab label; `Disionariu` would duplicate the panel title                                                                                                                                 |
| `wordListPanel.emptyNoneHint`                                                             | `Palavra ki bu djunta ka ta parse komo eru` | ~~**Meaning changed**~~ — **resolved 2026-09-15:** the Kriolu stands; the _English_ was realigned to "Words you add are not flagged as errors" because the catalog has no noun for "spell checker". |
| `wordListPanel.dialects.common`                                                           | `Komun`                                     | Unattested                                                                                                                                                                                          |
| `glossaryPanel.anySource`                                                                 | `(kualker)`                                 | Unattested                                                                                                                                                                                          |
| `glossaryPanel.override*`                                                                 | `Muda entrada di paketi?` / `Muda`          | `muda` = change; Kriolu "override" has no precedent                                                                                                                                                 |
| `glossaryPanel.presetTooltip`                                                             | `…instaladu {date}`                         | Unattested participle                                                                                                                                                                               |
| `issues.tooltipAlternatives`                                                              | `Otu opson`                                 | Composed from `otu` + `opson` (shipped)                                                                                                                                                             |

Checked mechanically: the confidence-0 records these drafts touch are `abri`,
`eru`, `importa`, `karega`, `ninhun` and `sta`. Each already appears in
shipped or ruled copy, so none is newly introduced here.

### English output that changed

These are the only visible English changes, each a correction rather than a
restyle:

- Sub-minute relative times read `now`: `VersionRow`'s `just now`, and
  `ReviewEventRow`'s `30 seconds ago`. Version rows use full words
  (`5 minutes ago`, not `5m ago`) and keep counting past 30 days instead of
  switching to a date.
- Singular counts are now grammatical: `1 char`, `1 Kriolu Word`, `1 word`,
  `1 entry`, `Translated: 1 sentence from memory`.
- Dates and times format from the UI locale, not the browser's. The delete
  dialog reads `Sep 12, 2026, 3:04 PM` rather than `9/12/2026, 3:04:00 PM`.

## Still open

> **Closed 2026-09-15 (T-13 session 1).** `nextHint` was revised to `Prosimu`.
> `copied` keeps its shorter form by ruling: the dropped English tail is not
> needed in a copy toast, and the wordlist's "Cheat" gloss for `kopia` was
> ruled a defective record rather than a sense collision (tracked separately as
> wordlist cleanup). **The `SOURCE_LABELS` paragraph below is stale** — slice 7
> closed it: the map is deleted from both consumers, `AnnotationTooltip` reads
> `labels.sources[...]` from the injected bridge, and `extracted-literals.test.ts`
> guards both files. Nothing in this section is open.

| Item                                                                   | Where it goes                                                                                                                       |
| ---------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------- |
| `BrandChip.tsx:30` `aria-label="Papia Studio — home"`, every app route | **Borderline, unresolved in 2a.** Brand noun plus "home"                                                                            |
| `IssueRow` `formatRuleId`, tooltip `formatRuleName`                    | Wave 2b, T-14 (`rule-labels.ts`)                                                                                                    |
| `POS_LABELS` in both dictionary panels                                 | Wave 2b, T-14 (`dictionary-constants.ts`)                                                                                           |
| `ProposalRail.tsx:222` close label                                     | Wave 2b, T-15                                                                                                                       |
| `annotation.message`                                                   | `@papia/text-core`, the spec's stated edge — an ADR, not a wave                                                                     |
| Numbers inside ICU messages (`#`, `{n, number}`)                       | Not covered by decision 5: next-intl builds those from bare `kea`, so Chrome groups ≥1,000 as en-US. Counts in 2a rarely reach that |
| `SaveIndicator`, `ExportButton`, `AnnotationTooltip` component         | Dead code, left per ruling 4                                                                                                        |

A literal scan of every slice 5–7 file after landing found no further English
outside comments and the dead component — **with one miss the Stage 1
reviewer caught**: `WordListPanel.tsx` still prints `"PC"` as the Peace Corps
source badge. It is a brand abbreviation, the same class as `Peace Corps` in
the vocabulary file, and is kept deliberately rather than keyed.

A Chromium 152 session under `/kea` surfaced three more English strings, all
outside Wave 2a's file set: `Find translation…` (`sidebar/BundleList.tsx`, 2c),
`Switch to dark mode` (`ThemeToggle.tsx`, settings-adjacent and named by no
wave), and the proofread rail's `j k move · y accept · n ignore · Esc close`
footer plus `Close proofread rail (Esc)` (`ProposalRail.tsx`, 2b). The sweep's count of **8** for the
editor page named only five sites. All five are fixed; the other three were
never identified, and the scan did not surface them.

## Wave review — slices 5–7

**Stage 1, spec compliance: PASS.** The reviewer independently verified
en/kea parity (429/429), all four rulings, that the removed records
(`SOURCE_LABELS`, `TIME_UNITS`, `formatInstalledAt`, `dialectTagToStyle`) have
zero remaining references, and that FR-002, FR-003 and FR-004 hold. Its one
note, the uncounted `"PC"` badge, is recorded under "Still open".

**Stage 2, code quality: ISSUES (1 Critical, 4 Minor). All fixed, each with a
failing test first.**

| #   | Severity | Finding                                                                                                                                                                                                                                                                                                                                  | Fix                                                                                                                        |
| --- | -------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------- |
| 1   | Critical | `Intl.DateTimeFormat#format` throws `RangeError` on an invalid date, and `formatRelativeTime`'s `UNITS.find(...)!` throws a `TypeError` on NaN. The `toLocale*String` calls these replaced returned "Invalid Date". A malformed timestamp in an imported bundle would have crashed Home, the status bar, and the version and review rows | `format.ts` returns `"Invalid Date"` from both functions. `GlossaryPanel`'s local try/catch is now redundant and removed   |
| 2   | Minor    | The post-fetch re-render in `appendCandidatesSection` reused the labels captured at open, so a locale switch mid-fetch rendered new candidates in the old language                                                                                                                                                                       | Re-reads `suggestionBridge.labels`                                                                                         |
| 3   | Minor    | `useLintTooltipLabels.test.tsx` depended on declaration order (confessed)                                                                                                                                                                                                                                                                | Snapshots the bridge's defaults at load and restores them `afterEach`                                                      |
| 4   | Minor    | The date-format cache key was property-order sensitive                                                                                                                                                                                                                                                                                   | Options keys are sorted before keying                                                                                      |
| 5   | Minor    | The `MUST_HAVE_CALLERS` grep matched any `("key"` substring                                                                                                                                                                                                                                                                              | Now requires a translator call (`t(`, `tX(`, `t.rich(`). All 27 keys still pass, so none had been relying on a loose match |

The reviewer also cleared two suspects: the `lint-decorations` ↔
`AnnotationTooltip` cycle predates this wave, and the new import is
type-only; an out-of-union `dialect` value crashes the same way it did before
the diff.

### Browser check — Chromium 152, `/kea`, 1440px (2026-09-13)

Decision 5 confirmed where it matters. In the page, `Intl.RelativeTimeFormat`
built from the bare `"kea"` tag resolves to **`en-US`** and prints
`2 minutes ago`, while `["kea", "pt-CV"]` resolves to `pt-CV` and prints
`há 2 minutos`.

What the page rendered:

- **Start chooser:** `Nobu`, beside its Kriolu accessible name.
- **Bilingual editor status bar:** `MUDADU 10:31 · 17 LETRA · 0 PALAVRA NA KRIOLU`.
- **Empty-target CTA:** `Faze un raskunhu` plus its description.
- **History panel:** `Garda otomatiku · agora · 1 verson`.
- **Delete dialog:** `13/09/2026, 10:31`, formatted by the pt-CV fallback
  where bare `kea` would give `Sep 13, 2026, 10:31 AM`.
- **Glossary and Dictionary panels:** entirely Kriolu, every `title` and
  `aria-label` included.
- **Console:** 0 errors, the ~180 `ENVIRONMENT_FALLBACK` errors of Finding 13
  included.

**Test scenario, same session.** This run was driven as a single Playwright
script, with 0 console errors throughout. It covered the surfaces the first
pass could not reach:

| Surface                  | Rendered under `/kea`                                                                                          | Result                 |
| ------------------------ | -------------------------------------------------------------------------------------------------------------- | ---------------------- |
| Lint hover tooltip       | `Sujeston: tx · Aplika koreson · Djunta na disionariu · OTU OPSON · ALUPEC tx · Aplika · Pidi otu opson di IA` | PASS, no English label |
| Expanded Issues row      | `1 di 1 problema · Proximu`                                                                                    | PASS                   |
| Populated glossary row   | `chuva · Debe · Global · txuba`, `1 entrada`, row titles `Edita entrada` / `Apaga entrada`                     | PASS                   |
| Home draft card          | `13/09/2026 · 44 LETRA`: a pt-CV date and a Kriolu count                                                       | PASS                   |
| Populated dictionary row | Not reached                                                                                                    | —                      |

Two English strings appeared in the tooltip and the Issues row, and both sit
past this wave's edge: the rule name (`DIGRAPH: TX`, from `formatRuleName` /
`formatRuleId`, Wave 2b T-14) and the rule message (`Use 'tx' instead of 'ch'…`,
from `@papia/text-core`). The Word composer modal's own English (`Add a word`,
`Add word`) is 2b, as is `StorageBar` on Home (2c).

**The dictionary row was not reached.** In `WordEntryModal`, neither `fill`
nor typed keystrokes left a value in the controlled inputs, and submission is
also gated on `destinationIsKnown`, which a fresh browser profile may not
satisfy. Neither blocker involves locale. The row is covered by the
`WordListPanel` render test (dialect badge, row actions, count), not by a
browser.

**Second verification round, requested at the completion gate.** It ran as
three scripted Chromium passes, with 0 console errors in each.

- **Dictionary row: PASS.** A word was seeded straight into IndexedDB
  (`skrebe` → `collectionEntries`, bypassing the modal) and the page reloaded.
  The row rendered `kumida · Komun · food`, the footer `1 palavra`, and the row
  titles `Edita palavra` / `Apaga palavra`.
- **Locale switch, live: PASS, in both directions.** The test used the in-app
  language menu with a monolingual document open:
  - Kriolu → English: `<html lang="en">`. The tooltip changed to
    `Suggestion: · Apply fix · Add to dictionary · Alternatives · Get AI alternatives`
    and History to `Auto-save · now · 1 version`.
  - English → Kriolu: the tooltip changed back to
    `Sujeston: · Aplika koreson · Djunta na disionariu · Otu opson · Pidi otu opson di IA`.
  - `useLintTooltipLabels` follows the locale, and so does `useLocaleFormat`
    (`agora` / `now`).
- **Split-header clipping: settled — layout, not copy.** With a panel docked at
  1440px, the target-pane header clips in **both** locales: `Traduson na Kriolu`
  (150px) and `Kriolu Translation` (148px). The source headers fit in both
  (`Konteudu na ingles` 149px, `Source Content` 122px). No Kriolu string needs
  shortening; the fix, if wanted, is the pane header layout. That is not T-11's
  or T-13's to make.
- **Mobile 375×812: PASS.** Home, the editor and both bottom sheets have zero
  horizontal overflow. All five tabs are unclipped (`Reviza` 44px, `Problema`
  45px, `Glosariu` 44px, `Disionariu` 48px, `Mas` 44px), matching T-11's
  measurement. Both sheets render fully in Kriolu with no clipped text: the
  Glossary empty state, and the Dictionary row with `1 palavra` and
  `Importa | Esporta`.

**Still not verified in a browser:** the TM toasts (they need AI access), the
approved count (it needs an approved segment), and the quota badge (it needs
quota or a BYOK key). Each is covered by its render or source test only. The
`WordEntryModal` inputs did not accept automated input in round one, but that
is unrelated to locale.

**Observed, not this wave's:** with a panel docked at 1440px, the two
split-view pane headers clip (`KONTEUDU NA IN…`, `TRADUS…`); undocked, they fit
in full. The strings are T-11 copy, and the target header is 18 characters in
both English and Kriolu, so the cause is probably the squeezed pane width rather
than text expansion. An English comparison with a panel docked was not
completed: the Playwright session lost its IndexedDB twice. Worth a look during
T-13's layout pass.

## Confessions — slices 5–7

- **Shortcuts:** No browser session this pass. The Chrome fallback is proven
  with a `zz` stand-in, not in Chromium, and the status bar, TM toasts and
  empty CTA are verified by source guards only, because none of them renders
  in vitest. Of everything here, a `/kea` editor opened in Chrome is the check
  most worth running before T-13.
- **Assumptions:** `useNow()` without an interval means relative times do not
  tick while a panel stays open. That matches the old behaviour, but nobody
  asked for it. The bridge's module-level `labels` assumes one locale per
  tab, which holds in the browser. It would not be safe in a server context,
  and nothing server-side imports it.
- **Uncertainties:** Every row in the drafts table above. `glossaryPolicy` is
  the one most likely to cost rework, because 2b inherits it.
- **Deviations:**
  1. `GlossaryPanel` and `WordListPanel` moved from T-15 into 2a, by ruling.
  2. `lint-decorations.ts`, `AnnotationTooltip.tsx` and `suggestion-source.ts`
     are in no 2a task's file list.
  3. `src/i18n/format.ts` and `useLocaleFormat` are infrastructure `plan.md`
     never anticipated. The decision-5 ruling required them, and
     `IntlProvider` exposes no `formatters` prop to inject the fallback at the
     provider instead — verified in `use-intl@4.13.7` `react.js:10-19`.
  4. `papia.vocabulary.txt` gained `Peace` and `Corps` (a proper noun, like
     `Cmd`/`Ctrl`) to hold the gate at its 3-advisory baseline.
  5. The first catalog write re-serialised both files through
     `JSON.stringify`, which expanded Prettier-collapsed arrays and un-escaped
     `’`. It was caught in the diff, reverted, and redone by text
     insertion. Pre-existing lines now change only by a trailing comma.

### Slice 1 — the shared close affordance (7 fixes)

`PanelCloseButton`'s `label` is now **required**. It used to default to the
English literal "Collapse panel", which `PanelIconButton` puts on both `title`
and `aria-label`, so five of seven call sites shipped an English tooltip and
accessible name to every locale. A required prop makes an unwired call site a
compile error rather than a rendering defect.

All five bare sites now resolve `panels.collapse` — the key that was drafted in
Kriolu for exactly this and had **zero callers** until now:

| Panel                 | Label                                     |
| --------------------- | ----------------------------------------- |
| `IssuesPanel`         | `panels.collapse` with `panels.issues`    |
| `ReviewLogPanel`      | `panels.collapse` with `panels.reviewlog` |
| `VersionHistoryPanel` | `panels.collapse` with `panels.history`   |
| `WordListPanel`       | `panels.collapse` with `panels.wordlist`  |
| `GlossaryPanel`       | `panels.collapse` with `panels.glossary`  |

`WordListPanel` and `GlossaryPanel` had no translator at all. Wiring them also
closed their hardcoded header titles (`title="Dictionary"` / `title="Glossary"`),
which the sweep had not recorded — both panel names already existed in Kriolu.

Covered by `src/components/__tests__/panel-close-labels.test.tsx`, written
first and failing on all seven cases. Expected strings are computed with
next-intl's own resolver rather than by substituting `{panel}` by hand, so a
later ICU edit to the message cannot fail the test on correct copy.

**Left deliberately:** `ProposalRail.tsx:222` hard-codes
`label="Close proofread rail (Esc)"`. It is the same defect but sits in the
proofread surface, which is Wave 2b, so it stays out of this wave's diff.

Rendering those two panels under `kea` also surfaced English the sweep missed:
empty states, `Add First Word` / `Add First Entry`, `Import|Export`, and the
`0 words` / `0 entries` counts. Folded into the remaining extraction.

### Slice 4 — history and review-log chrome (4 fixes)

| Site                                      | Was                                     | Now                          |
| ----------------------------------------- | --------------------------------------- | ---------------------------- |
| `ReviewLogPanel.tsx:173` footer           | `action="toggle"`                       | `panels.toggleHint`          |
| `VersionHistoryPanel.tsx:171` footer      | `action="toggle"`                       | `panels.toggleHint`          |
| `VersionHistoryPanel.tsx:238` dialog      | `Delete Version?`                       | `versionHistory.deleteTitle` |
| `VersionHistoryPanel.tsx:141` empty state | `Press <kbd>⌘S</kbd> to save a version` | `versionHistory.emptyHint`   |

The empty state is the first **rich** message in this wave: its text wraps a
`<kbd>` element, so it resolves through `t.rich` with the tag supplied at the
call site and the glyph moved into the catalog with the sentence. The catalog
gate is unaffected — the ALUPEC linter's skip-mask already hides `<tag>`
regions, so the markup is not linted as prose.

`toggleHint` lives in `panels` rather than in either panel's own namespace,
because both footers print the same verb and both files already import that
translator.

**Drafts.** `deleteTitle` is `Apaga verson?`, taken directly from the shipped
`versionHistory.delete` ("Apaga verson"); the body it sits above,
`deleteConfirm`, was already translated. `toggleHint` is `abri ou fitxa`, the
verb pair already used by `panels.toggle` ("Abri ou fitxa {panel}").

**The English "Press" is deliberately dropped in Kriolu.** `emptyHint` renders
as `<kbd>⌘S</kbd> pa garda un verson`. No press-verb is attested anywhere in
this project: the catalog has no keyboard-instruction string at all, and the
wordlist offers only `kalka` ("Depress") and `premi` ("Prize", a noun), neither
of which is the sense wanted. Rather than invent one, the key glyph carries the
instruction. The rest is attested — `garda` and `verson` both come from
`createSnapshot` ("Garda un verson"). Worth a ruling if T-13 wants the verb
back.

**Guarded, not rendered.** The delete heading is reachable only by opening a
dialog from a populated version list, so it went into
`__tests__/extracted-literals.test.ts` rather than a render test. That file now
also asserts callers for five more keys.

**A typecheck trap, recorded because it nearly shipped green.** The first
version of the empty-state assertion cast the whole catalog to
`Record<string, Record<string, string>>` to index into it. `tsc` rejected the
cast — correctly, because `hero.headingLines` is a `string[]`, so the shape
does not overlap. The JSON import is already precisely typed and needs no cast.
Note also that reading `$?` after piping a command into `tail` reports the exit
code of `tail`; the compiler's real failure showed up as an `ELIFECYCLE` line,
not as a non-zero status.

### Slice 3 — the expanded finding body (9 fixes)

`IssueRow` already resolved eight keys, so nothing about it looked
unextracted. The expanded body was the gap: an eyebrow, both action buttons,
the AI affordance, the loading state, the copy toast and the severity
accessible name, all English literals sitting beside translated siblings.

The severity name was the worst of them. It spliced a raw enum into an English
frame, so a Kriolu screen-reader user heard "warning severity". It is now an
ICU select over the three nouns the filter labels already use, which are
reviewed copy.

`IssuesPanel` contributed two: the footer built as `${n} of ${m} issues`, now
a two-argument ICU message, and a keyboard hint that printed its English
`action` prop verbatim.

Nine keys were added to the `issues` namespace. Every draft is grounded in copy
already in the catalog rather than invented:

| Key                  | Kriolu                                     | Grounded in                                                |
| -------------------- | ------------------------------------------ | ---------------------------------------------------------- |
| `suggestions`        | `Sujeston`                                 | `reviewEvent.dismissedSuggestion`                          |
| `copy`               | `Kopia`                                    | `reviewEvent.copySegmentId`                                |
| `apply`              | `Aplika`                                   | `panels.reasons.proofread`                                 |
| `getAiSuggestions`   | `Pidi sujeston di IA`                      | `sujiri` SETTLED; `IA` ruled                               |
| `loadingSuggestions` | `Ta karega sujeston…`                      | `editor.loading`                                           |
| `severityLabel`      | select over `Eru` / `Avizu` / `Informason` | `issues.filters.*`                                         |
| `footerCount`        | `{filtered} di {total} problema`           | `problema` RULED, treated plural-invariant like `proposta` |

**Two drafts are weak and want a ruling.** `nextHint` is `Proximu`, which has
no attestation anywhere in the project and no catalog precedent — it is the
only string here I invented. And `copied` renders as `“{text}” kopiadu`,
dropping the English tail "— paste where needed" rather than inventing a
rendering for _paste_; the English and Kriolu therefore carry different
information, which is a copy decision, not an oversight.

**Deliberately split out: the shared source-label map.** ~~_Superseded — slice 7 closed this; kept for the reasoning._~~ `SOURCE_LABELS`
(`lib/suggestion-source.ts`) renders "Memory" and "Glossary" as badges, and has
two consumers. One is `IssueRow`. The other is `AnnotationTooltip`, which sets
`badge.textContent` imperatively and is called from `lint-decorations.ts` —
a CodeMirror extension, not a component, so no hook can reach it. Fixing it
properly means threading resolved labels from a React boundary into the editor
extension across at least three files. That is the same per-process locale
freeze hazard `panel-companions.ts` documents and solved for `PANEL_LABELS`,
it is larger than the rest of this slice, and it lands in the layer that cannot
be rendered cheaply in tests. It gets its own piece.

**A trap worth recording.** The first version of the test helper clicked the
first button in the tree to expand the row. That is the row wrapper, which
carries `role="button"` for navigation — so the body never opened, and every
"does not contain English" assertion passed vacuously while its paired
"contains Kriolu" assertion failed. Five of six cases failed for that reason
and not because the wiring was wrong. Click the chevron by its accessible name,
as the sibling readability suite does. A negative assertion over a subtree that
never rendered proves nothing, which is the same shape as the gates this whole
file is about.

### Slice 2 — split render paths and half-translated elements (6 fixes)

Three sites needed no new copy at all, only wiring to a key that already
existed in Kriolu:

| Site                                      | Was                         | Now                    |
| ----------------------------------------- | --------------------------- | ---------------------- |
| `Header.tsx:810` desktop check button     | `Check my Kriolu`           | `header.checkMyKriolu` |
| `EditorView.tsx:392` AI-draft button face | `AI Draft`                  | `editorView.aiDraft`   |
| `page.tsx:3622` mobile memory sheet title | `` `Translation Memory…` `` | `panels.tm`            |

The header case is the sharpest illustration of the class: the mobile overflow
menu already resolved `header.checkMyKriolu`, and within the same desktop
button the in-flight state already resolved `header.checking`. One state was
translated and the other was not. The AI-draft button passed `editorView.aiDraft`
to its `aria-label` while its visible text stayed English, so a screen reader
got Kriolu and a sighted reader got English from one element.

Three keys were genuinely new. The split-view keys already in the catalog are
tooltip-length sentences ("Add an English source pane to translate from") and
cannot serve as button faces, so short forms were drafted:

| Key                        | English                | Kriolu (draft for T-13) |
| -------------------------- | ---------------------- | ----------------------- |
| `splitView.addSourceLabel` | Add English source     | `Adisiona ingles`       |
| `splitView.addTargetLabel` | Add Kriolu translation | `Adisiona Kriolu`       |
| `editorView.translating`   | Translating…           | `Ta traduzi…`           |

`translating` mirrors the shipped `header.checking` ("Ta verifika…") — same TMA
marker, same ellipsis.

**RULED 2026-09-12, Joaquim: `adisiona`, not `djunta`, on the two button
faces.** They were first drafted `Djunta ingles` / `Djunta Kriolu`, taken from
their own tooltips. Scope was set deliberately narrow: **only the two faces
change.**

The evidence behind that scope. `djunta` appears in 14 catalog strings, and 2
of them are **reviewed Wave 1 copy** that passed the 2026-08-11 review, both
using it in a merge/contribute sense — `…paketi… ki ta djunta na bu raskunhu`
and `djunta un palavra`. The wordlist glosses `djunta` as _Accumulate_ at
confidence 1.0, which fits that sense and fits "add a UI pane" less well. The
term glossary never ruled on _add_, so there was no prior decision to follow.
`Adisiona` lints clean.

**Known inconsistency, accepted.** Each button face now reads `Adisiona` while
its own `title` tooltip still reads `Djunta un painel di…`, on the same
element. Ten further `djunta` strings are likewise unchanged, including the
participle `djuntadu` and the two `djuntal` clitic forms ruled on the same day.
If T-13 later wants the verb unified, the 12 unreviewed strings are the
candidates and the 2 reviewed ones should stay.

`adisiona` is **not** in `cspell-kea`. That affects user documents in the VS
Code extension, not this catalog — the ALUPEC gate passes it either way.

**Verification.** `Header` is renderable, so it got a failing-test-first cycle
(`__tests__/header-check-button.test.tsx`); the desktop assertion failed while
the in-flight one passed, which proves the desktop/mobile split rather than a
vacuous test. `EditorView` and `SplitView` both mount the CodeMirror-backed
`Editor` and the editor route is a page, so none can be rendered cheaply.
Those are guarded at source level by `__tests__/extracted-literals.test.ts`,
which also asserts the opposite failure: every key added here has a caller.
That check exists because `panels.collapse` shipped drafted, translated and
with zero callers, and parity cannot see an orphan.

## Gate changes already made

`scripts/lint-message-catalogs.mjs` now strips ICU by walking the real grammar
(`scripts/lib/icu.mjs`), replacing four regex passes that blanked one-word
branch bodies, erased the word before a typed argument, and glued plural
branches into one sentence. Contract tests in
`scripts/test-lint-message-catalogs.mjs`, wired into `pnpm lint`. The catalog
verdict is unchanged: 3 advisories, exit 0. The catalog has since grown to
351 strings as extraction adds keys; the advisory count is the invariant,
not the total.
