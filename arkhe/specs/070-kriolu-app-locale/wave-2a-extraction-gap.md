# Wave 2a extraction gap

**Spec:** 070-kriolu-app-locale
**Date:** 2026-09-12
**Branch:** `feat/070-kriolu-app-locale`
**Status:** open — blocks T-13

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

4. **The two dead components.** `SaveIndicator.tsx` (3 untranslated strings)
   and `ExportButton.tsx` (already translated) are imported nowhere;
   `Header.tsx:50` defines its own `SaveIndicatorCompact` instead. Wire them
   up or delete them. **Open.**
5. **Dates, times and numbers in Chrome.** Measured in real browsers, not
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

**Deliberately split out: the shared source-label map.** `SOURCE_LABELS`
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
