# Wave 2b Context — proofread surface and composers

**Spec:** 070-kriolu-app-locale
**Date:** 2026-09-18
**Branch:** `feat/070-wave-2b` (off `main` at `be2961c`)
**Tasks:** T-14 and T-15 complete. T-16 drafting is complete; **its native-speaker review (the merge gate) is open.**

**182 strings: 178 in six new namespaces, 4 added to existing ones. All drafted into Kriolu in
the same change, so the pending register stays empty** and `/kea` never renders key paths.
Wave 2a's extraction-then-drafting gap is not repeated here.

---

## What shipped

| Task | Outcome                                                                                                                                                                                                                             |
| ---- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| T-14 | `rule-labels.ts` holds chip _keys_, not words; `dictionary-constants.ts` holds codes only; the proofread overlay's four DOM strings travel on `ProofreadOverlayBridge.labels` and relabel on-screen widgets when a new bridge lands |
| T-15 | Proofread toolbar, run CTA, popover, card, rail, mobile sheet; both composers; the five `ui/` primitives + `ConfirmDialog` + `InlineDiff`; `AlternativesPopover`; the glossary hover tooltip, glossary autocomplete, TM gutter      |
| T-16 | `kea.json` for all 182; FR-006 test under `kea`; ALUPEC gate at 0 errors and still exactly 3 advisories                                                                                                                             |

New files: `hooks/useChipLabeler.ts`, `hooks/useDictionaryLabels.ts`,
`hooks/useEditorExtensionLabels.ts`, `lib/editor/extension-labels.ts`,
`__tests__/kea-proofread-surface.test.tsx`.

---

## Key map (FR-001)

| Namespace          | Keys | Source modules                                                                                                                                                                |
| ------------------ | ---: | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `proofread`        |   64 | `proofread/*`, `proofread/mobile/ProposalSheet`, `lib/proofread/rule-labels` (`chips`), `lib/editor/proofread-overlay` (`overlay`)                                            |
| `glossaryEntry`    |   30 | `Dictionary/GlossaryEntryModal`                                                                                                                                               |
| `wordEntry`        |   29 | `Dictionary/WordEntryModal`                                                                                                                                                   |
| `dictionaryLabels` |   34 | `lib/dictionary-constants` (via `useDictionaryLabels`)                                                                                                                        |
| `alternatives`     |   13 | `AlternativesPopover`                                                                                                                                                         |
| `ui`               |    8 | `ui/ModalHeader`, `ui/ChipInput`, `ui/ConfirmDialog`, `InlineDiff`, both composers (`saveFailed`, `choose`)                                                                   |
| existing           |    4 | `glossaryPolicy.groupLabel` (SegmentedPolicy), `glossaryPanel.missingInTarget` (glossary tooltip), `translationMemory.gutterPartial` (TM gutter), `editorView.draftUnchanged` |

Shared primitives reuse keys rather than redefining them: `ModalFooter` and `ConfirmDialog`
read `common.cancel`; `SegmentedPolicy` reads the four `glossaryPolicy.*` words 2a settled;
the glossary tooltip reuses them too; the autocomplete section reuses `panels.glossary`.

### Exclusions — why 182 and not the audit's 204

| Left out                                                                  | Reason                                                                                                                                                                                  |
| ------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Linter rule titles — `IssueRow.formatRuleId`, tooltip `formatRuleName`    | **Ruled 2026-09-18: stay identifiers.** They head an `annotation.message` that is `@papia/text-core` English for this whole spec; a Kriolu title over an English message is a mixed row |
| `proofreadService.ts` error strings (`Proofread failed`, cap/rate errors) | Not user-facing: `useProofread` normalizes them into `state.errors`, which nothing renders                                                                                              |
| `AnnotationTooltip` React component                                       | Dead, left per 2a ruling 4 (its live DOM path was extracted in 2a)                                                                                                                      |
| Uncurated proofread rule IDs (`ALUPEC_NEW_RULE` → "New rule")             | Derived from the ID itself, so an identifier — same ruling as the linter titles                                                                                                         |
| `ui/PolicyChip` `MUST`/`SHOULD`/…                                         | Only reachable from `/dictionary` and `/glossary` routes, which are deferred                                                                                                            |
| `ui/SearchInput` placeholder, `ui/SettingsSelectSheet` Cancel             | No importer / Settings surface (068 Wave 3, deferred)                                                                                                                                   |
| `Dictionary/mobile/MobileFiltersSheet` local `POS_OPTIONS`                | `/dictionary` route only, and does not import the shared constant                                                                                                                       |
| Collection names (`My words` in the word-composer eyebrow)                | User data (FR-002); the default name is T-17's, translated at creation only                                                                                                             |
| Dialect tags in the glossary eyebrow (`santiago`)                         | Lexicon data, rendered as-is; only the untagged fallback (`commonDialect`) is copy                                                                                                      |

---

## Findings

### 1. Four Wave 2a leaks, closed here because 2b's surfaces render them

- **`ConfirmDialog`'s Cancel button was hard-coded English in every dialog in the app**,
  including the 2a ones (delete version, clear memory, remove pane). Its `"Confirm"` default
  too. The dialogs passed Kriolu titles and confirm labels, so a grep for `t(` on each caller
  read as extracted — the class 2a's gap file calls "shared primitive defaults".
- `EditorView`'s `"AI draft matches the current translation — no changes."` toast.
- `tm-gutter.ts`'s `(partial)` tooltip suffix.
- `glossary-decorations.ts`'s `Missing in target` plus a policy badge that printed
  `entry.policy.toUpperCase()` — the raw identifier (`AVOID`) rather than the settled word.

### 2. Two defects that were not copy

- **`GlossaryEntryModal`'s duplicate-warning link was a bare `<a href="/glossary?…">`**, so
  it dropped the `/kea` prefix (FR-008). Now next-intl's `Link`. The existing href test still
  passes under `en`, where the unprefixed URL is correct.
- **`SegmentedPolicy` rendered the policy identifier and dressed it with CSS `capitalize`.**
  Swapping in the catalog word would have rendered the settled `Ka uza` as `Ka Uza`. The
  class is gone; English pixels are identical. Visible in `w2b-3-glossary-composer.png`.

### 3. The ICU apostrophe is a live trap in this catalog

`From '{headword}' · {dialect}` cannot be written with single quotes: in ICU `'{` opens a
quoted literal and the output is the placeholder text itself. The message uses `''`. A
render test pins it in both locales. Any future message quoting a placeholder needs the same.

### 4. The chip module needed `translation`, which it never had

Bilingual AI Draft proposals carry text-core's `translation` category (spec 058). The chip
code had no entry for it and title-cased it as a fallback — so on `/kea` every AI Draft card
would have carried an English `Translation` chip. Now a curated key.

### 5. The ALUPEC gate's advisory count is pinned at 3 — and held

`test-lint-message-catalogs.mjs` asserts **exactly 3** advisories. The first draft added
three: two correct `mas` ("more") and a lone `C` in the "Hard c" chip. Rather than move the
pin, the two `mas` strings were rephrased (`Ka falta ninhun proposta.` now pairs with
`Falta # proposta.`; `Informason pa editor…` just drops the word), and the letter became an
ICU placeholder (`{letter} duru`) — the same shape the `letter` chip already had. `Esc`,
`esc` and `OCR` joined `papia.vocabulary.txt` as key names / an acronym, the `Cmd`/`Ctrl`
class. Also caught: the Kriolu POS abbreviation for conjunction is `konj`, not `conj`.

### 6. `/dictionary` now carries some Kriolu

`dictionary-constants.ts` is identifiers-only, so every consumer of its labels — including
`/dictionary`-route components (`EntryDetail`, `BulkPane`, `WorkbenchToolbar`,
`DictionarySidebar`, `DictionaryListRow`) — reads `dictionaryLabels`. On `/kea/dictionary`
the POS, flag and dialect labels are Kriolu while the section headers around them
(`Flags`, `Part of speech`) stay English until that route's wave. The alternative — keeping
English label records alive for the deferred route — would have left FR-002's split
half-done and duplicated every label. `WordEntryModal` opens from `/dictionary` too, so the
route was going to be mixed regardless.

---

## Browser verification — `/kea`, Chromium, 1440px and 375px

Real document created through the Kriolu start chooser; screenshots in `.playwright-cli/w2b-*.png`.

| Surface                 | Result                                                                                                  |
| ----------------------- | ------------------------------------------------------------------------------------------------------- |
| `Reviza ▾` toolbar menu | All Kriolu; trigger `scrollWidth === clientWidth` (no overflow)                                         |
| Docked proofread rail   | Kriolu header, empty state, kbd footer (`j k ANDA · y ASEITA · n IGNORA · Esc FITXA`)                   |
| ✦ gutter button         | `aria-label="Limpa es paragrafu (Reviza)"` — the bridge path, observed live                             |
| Glossary composer       | All Kriolu, including the policy segments                                                               |
| Word composer           | All Kriolu; `t.rich` notice renders its `<strong>`                                                      |
| `BottomSheet` at 375px  | `Reviza (0)` · `Aseita tudu` · `Rejeita tudu` fit in one row; no element overflows                      |
| Console                 | **0** `MISSING_MESSAGE` / `IntlError` (2a's `ENVIRONMENT_FALLBACK` excluded — pre-existing, Finding 13) |

**Not seen:** proposal cards with chips. A proofread run needs a live model call; chips and
cards are covered under `kea` by `kea-proofread-surface.test.tsx` instead.

---

## Verification

All fresh, after the final change:

```
npx tsc --noEmit                     clean
pnpm lint (repo root)                exit 0   18 warnings, 0 errors (= baseline)
  lint-message-catalogs              612 strings clean, 3 advisories (unchanged)
  test-lint-message-catalogs         pass
pnpm -r test                         exit 0   7 packages
  skrebe-web   191 files / 2118 tests          (was 189 / 2081)
pnpm build:web                       exit 0   59 static pages (unchanged)
```

Non-vacuity: replacing the Kriolu chips with English and one value with its key path in
`kea.json` fails 2 of the 7 `kea-proofread-surface` tests (restored from a copy afterwards,
not via `git stash`).

FR-009 prompt invariance: no file under `llm-core`, `lib/prompts`, or `app/api` changed.

---

## Confessions — Wave 2b

### T-14: Route non-React copy through injection

- **Shortcuts**: The glossary tooltip, glossary autocomplete and TM gutter use a module-level
  `extensionLabels` object written by a hook — 2a's `suggestionBridge` pattern — rather than a
  CodeMirror `StateField` like the overlay. The spec mandated the bridge only for the overlay.
- **Assumptions**: That `useLayoutEffect` ordering holds: `useEditorExtensionLabels` runs in
  the page, and the TM gutter is dispatched from `Editor`'s passive `useEffect`. Every layout
  effect in a commit runs before any passive one, so the page's write lands first. A
  render-phase write was tried first and rejected by `react-hooks` (`This value cannot be
modified`). Nothing tests the ordering; if `Editor` ever dispatches from a layout effect,
  the first TM tooltips would show key paths.
- **Uncertainties**: The overlay's unwired defaults are now key paths (was going to be
  English), matching `suggestionBridge.labels`. Visible if the page ever fails to wire the
  bridge — which is the point — but a real user could see one for a frame if a future change
  let a proposal render before the bridge dispatch.
- **Deviations**: `dictionary-constants` consumers on the deferred `/dictionary` route were
  converted (Finding 6). `FLAG_VALUES` narrowed to exclude the internal
  `migrated-from-userwords` flag so `dictLabels.flag()` cannot be asked for a label that
  does not exist.

### T-15: Extract the proofread surface and composers

- **Shortcuts**: 22 test files migrated `render(` → `renderIntl(` by regex. Every suite
  passes with unchanged assertions except `SegmentedPolicy`, whose DOM text changed from
  `must` to `Must` (Finding 2) — its expectations now read the catalog.
- **Assumptions**: That `useChipLabeler` / `useDictionaryLabels` being new `t`-derived deps in
  the editor page's two proposal effects cannot loop. `t` is stable per locale; the effects
  re-dispatch only on locale change.
- **Uncertainties**: The editor page is still ~3,700 lines and was changed only at the chip
  and overlay sites; the literal scan found no other 2b copy in it, but 2a's confession about
  pattern-matching that file applies here too.
- **Deviations**: The four 2a leaks in Finding 1, `extracted-literals.test.ts` extended with
  14 source-level guards, and the `Link` fix. `InlineDiff`'s "No changes" lives in `ui`, not
  a component namespace, because both the proofread card and version history render it.

### T-16: Draft `kea.json` for Wave 2b

- **Shortcuts**: Rule-category chips were checked for fit in a render test, not in the
  browser — no proofread run was possible without a model call.
- **Assumptions**: That the `dictionaryLabels.posAbbr` abbreviations can stay the English
  ones (`n`, `v`, `adj`, …) apart from `konj`. They are grammar shorthand, and `n` also fits
  `Nomi`. A Kriolu grammarian may disagree.
- **Uncertainties**: Every coinage below. `ingles`/`Kriolu` named wherever the string allowed
  it (term glossary ruling 11).
- **Deviations**: Three `papia.vocabulary.txt` entries (`Esc`, `esc`, `OCR`).

---

## Strings a reviewer should look at first

Ranked by how much of the choice is mine rather than the glossary's. Everything not listed
is a settled/ruled term in a construction the 2026-09-17 skim already approved.

| Key                                                                                           | Kriolu                                      | Where the user sees it / why it is here                                                                                                                    |
| --------------------------------------------------------------------------------------------- | ------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `proofread.toolbar.register`, `chips.register`                                                | `Nivel di lingua`                           | Proofread menu "Register" select (neutral/formal/informal) **and** a proposal chip. `Registu` would collide with `Registu di koreson` (Review Log, Trap 3) |
| `glossaryEntry.*` "policy" (`Regra`, `Regra nobu`, `Kria regra`), `glossaryPolicy.groupLabel` | `Regra`                                     | Glossary composer title/eyebrow/field label. No term exists for "policy"; `regra` = rule                                                                   |
| `dictionaryLabels.flag.needs-review`, `flagFilter.review`, `wordEntry.reviewNotice`           | `Pa konfirma`                               | Dictionary flag chip, sidebar filter, and the word-composer notice. Not `Pa reviza` — Trap 3 keeps `Reviza` for the AI proofread                           |
| `wordEntry.fields.english`, `reasons.wrong-gloss`                                             | `Sinifikadu na ingles` / `Sinifikadu eradu` | Word composer "English gloss" field and a suggest-fix reason. `sinifikadu` unattested                                                                      |
| `wordEntry.fields.pos`, `reasons.wrong-pos`                                                   | `Klasi di palavra`                          | "Part of speech" label and reason                                                                                                                          |
| `dictionaryLabels.pos.*` / `posPlural.*`                                                      | `Nomi`… / `Nomis`, `Verbus`…                | Word composer select; `/dictionary` sidebar nav. Plural **marked** on bare category labels — no numeral, so the plural ruling does not reach them          |
| `proofread.toolbar.selection`                                                                 | `Seleson`                                   | Menu item "Selection" (its hint says "the paragraph with your cursor"). Transparent borrowing                                                              |
| `proofread.toolbar.skipStyle`, `chips.style`, `runCta.body`                                   | `Salta mudansa di stilu` / `Stilu`          | `stilu` vs `estilu` — the initial-vowel question Trap 5 says is lexical                                                                                    |
| `proofread.chips.*` (`Kalki`, `Asentu`, `Digrafu`, `Palavra funsional`, `{letter} duru`)      | —                                           | Proposal chips — "the strings a Kriolu user reads most often" (T-16 AC)                                                                                    |
| `proofread.overlay.looksGood`                                                                 | `Sta bon.`                                  | Pill in the gutter after a paragraph comes back clean                                                                                                      |
| `proofread.overlay.quickPolish`                                                               | `Limpa es paragrafu (Reviza)`               | ✦ button's accessible name. "Quick" dropped; `limpa` follows the approved `Paragrafu limpadu`                                                              |
| `proofread.rail.kbdMove`, `alternatives.footHint`                                             | `anda`                                      | Keyboard hint "j k move". `muda` already carries five senses                                                                                               |
| `glossaryEntry.fields.disfavoredForm` / `preferredForm`                                       | `Forma pa muda` / `Forma prifiridu`         | `prefer`-policy fields. `muda` polysemy accepted in session 1 (2026-09-15)                                                                                 |
| `glossaryEntry.scope.label`                                                                   | `Undi ta aplika`                            | Accessible name of the All documents / This document only toggle                                                                                           |
| `glossaryEntry.savesToGlobal*`                                                                | `…editor ku linter ta uzal logu…`           | Info banner. `uzal` = clitic attached (`djuntal` precedent); `logu` unattested                                                                             |
| `alternatives.kinds.canonical`                                                                | `kanoniku`                                  | Pill on the canonical-spelling row of the alternatives popover                                                                                             |
| `wordEntry.fields.*Placeholder`                                                               | `ex.: kumida`                               | `ex.:` as the "e.g." abbreviation                                                                                                                          |

### Dialect check

No string needed rephrasing to avoid a dialect-marked form. One was avoided while drafting:
"hover" was `Mete kursor riba di…` (reusing the approved `Mete kursor`) rather than
`Pui kursor…`, whose verb I am not confident is island-neutral. **This is a claim, not a measurement** — the linter has no dialect
check.

---

## T-16 — native-speaker review, session 1 (2026-09-18)

Joaquim ruled on the 17 rows of "Strings a reviewer should look at first".
**3 revised, 14 kept** — rulings in `term-glossary.md` § Rulings 2026-09-18.

| Key                            | Was        | Now               |
| ------------------------------ | ---------- | ----------------- |
| `proofread.toolbar.selection`  | `Seleson`  | `Es paragrafu`    |
| `proofread.overlay.looksGood`  | `Sta bon.` | `Ka ten mudansa.` |
| `alternatives.kinds.canonical` | `kanoniku` | `disionariu`      |

Gates after the revisions: catalog gate 612 strings clean, 3 advisories; contract test
pass; 246 affected tests pass.

Session 1's 17 rows covered 69 keys, not 17. The other 113 went to session 2 below.

## T-16 — native-speaker review, session 2 (2026-09-21) — GATE CLOSED

Joaquim ruled on all 113 remaining keys from `wave-2b-review-session-2.md`.
**5 revised, 108 kept** — rulings in `term-glossary.md` § Rulings 2026-09-21.

| Key                                                                    | Was                                       | Now                             |
| ---------------------------------------------------------------------- | ----------------------------------------- | ------------------------------- |
| `editorView.draftUnchanged`                                            | `traduson di agora`                       | `traduson di gosi`              |
| `proofread.allSet`                                                     | `Tudu prontu — bu Kriolu ta parse limpu.` | `Tudu prontu.`                  |
| `proofread.rejectConfirm.message`                                      | `ki inda sta abertu` · `pasa Reviza`      | `ki inda falta` · `faze Reviza` |
| `proofread.popover.hoverHint`                                          | `Mete kursor riba`                        | `Pasa mouse riba`               |
| `wordEntry.fields.example` · `glossaryEntry.fields.contextPlaceholder` | `ezemplu`                                 | `izemplu`                       |

**Dispositions.** Part A: A1 and A3 revised, A2 and A4/A5 kept. Part B: 2 of 15 new words
displaced (`abertu` → `falta`, `limpu` → dropped), 1 swapped (`agora` → `gosi`), 1 respelled
(`ezemplu` → `izemplu`), the other 11 kept. Part C: I raised 5 construction flags on the 93
skim strings (C1–C5), all kept. A reverse-collapse check (many English → one Kriolu) that the
sweep script did not run found 9 hits catalog-wide, all benign.

Three of the five revisions **reduce** the new-word count — twice by removing a word rather
than choosing one.

Gates after the revisions: catalog gate **612 strings clean, 3 `Mas` advisories** (unchanged,
pre-existing, correct comparative); the 5 locale gates pass (96 tests); `pnpm -C
packages/skrebe-web test` **2118 passed, 191 files**. `mouse`, `gosi`, `izemplu` and `falta`
all lint clean.

⚠️ **One option in this session was wrong and was corrected mid-review.** `ki inda ka
resolvedu` was offered as "matching the rail's own resolved vocabulary"; `resolvedu` is in fact
nowhere in `kea.json`, and the form itself should be `rezolvidu` under the `-idu`/s→z rules.
Joaquim picked it on that false basis, and re-ruled to `falta` once corrected. See the ⚠️ in
`term-glossary.md` § Rulings 2026-09-21.

## What is NOT done

- ~~**T-16's merge gate, remainder**~~ — **closed 2026-09-21** in session 2 above: all 113
  remaining keys ruled, 5 revised. Wave 2b's copy is now fully reviewed (2a closed 2026-09-17).
- **Proposal chips not seen in a browser** (needs a live proofread run).
- **Wave 2c** (T-17, T-18) and **Wave V** (T-19, T-20) untouched.

## Wave Review Result

**Stage 1, spec compliance: PASS.** Verified independently: en/kea key sets identical for all
six new namespaces and the 4 added keys; English values byte-identical to the removed
literals; `alternatives.kinds`/`dialects` exactly cover text-core's closed unions; no bare
`<a href>` left in 2b files; all six namespaces in `APP_NAMESPACES`. Re-ran tsc, the catalog
gate (3 advisories) and `pnpm build:web` (59 routes).

**Stage 2, code quality: ISSUES (2 Minor, 0 Critical/Important). Both fixed.**

| #   | Finding                                                                                                                                                    | Fix                                                                                                                                                                                                              |
| --- | ---------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 1   | The duplicate-banner href test ran only under `en`, where prefixed and unprefixed URLs coincide — it could not tell the `Link` fix from the bare `<a>` bug | New `GlossaryEntryModal` test under `kea` asserts `/kea/glossary?selectedId=g-1`                                                                                                                                 |
| 2   | Nothing exercised `useEditorExtensionLabels` or the layout-before-passive ordering (confessed)                                                             | `hooks/__tests__/useEditorExtensionLabels.test.tsx` mounts the real hook over a child that reads the bridge in `useEffect`, as `Editor` does. **Proven non-vacuous:** switching the hook to `useEffect` fails it |

The reviewer confirmed the confessed ordering claim against React's commit model, and that
`t` from next-intl is memoized per locale, so the new effect deps cannot loop. It also noted
a locale switch remounts the `[locale]` subtree, so the overlay's on-screen relabel path is
defensive rather than exercised by the switcher today.
