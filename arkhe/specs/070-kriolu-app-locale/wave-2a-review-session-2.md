# Wave 2a — T-13 native-speaker review, session 2 packet

**Spec:** 070-kriolu-app-locale · **Task:** T-13 (merge gate) · **Prepared:** 2026-09-15

Session 1 ruled the 23 strings the extraction record had itself flagged. This packet covers
**everything else in Wave 2a**.

---

## What session 2 actually has to cover

`tasks.md` estimated "~307 strings across 20 namespaces". Measured against the catalogs:

|                        |                               |
| ---------------------- | ----------------------------- |
| Wave 2a strings total  | **344**                       |
| Ruled in session 1     | 23                            |
| **Left for session 2** | **321, across 21 namespaces** |

(429 catalog strings − 85 Wave 1 landing strings = 344. Wave 1 was reviewed under spec 068.)

---

## The method: rule on words, not strings

Reading 321 strings one at a time repeats work, because the same vocabulary recurs —
`traduson` alone appears at 21 sites. Every unreviewed string was tokenised (ICU-aware, so
plural-arm text is read and `{placeholders}` are not) and each word checked against four
sources of prior authority:

1. the 3,198-entry ALUPEC wordlist (confidence > 0),
2. Wave 1 copy, already reviewed under spec 068,
3. the 23 strings ruled in session 1,
4. `term-glossary.md`, this spec's own ruling record.

The result splits the work cleanly:

|                                        | Strings | What it needs                         |
| -------------------------------------- | ------- | ------------------------------------- |
| Vocabulary entirely already-authorised | **197** | skim for construction only            |
| Carries at least one novel word        | **124** | reduce to the **75 word types** below |

⚠️ **Attestation is a prompt, not a verdict.** Per session 1's method note, the wordlist is a
partial dictionary: `dokumentu`, `pasta`, `otu` and `dia` are absent from it yet appear in
approved Wave 1 copy. **Present is strong evidence; absent is weak evidence.** Nothing below
is claimed to be wrong — these are the places a ruling has not yet been recorded.

---

## Part A — five things to settle before the word sweep

These were found by cross-checks that a namespace-by-namespace read would not have run.

### A1. `Check my Kriolu` is translated two ways — `nha` vs `bu`

> ✅ **RULED 2026-09-16: `nha` everywhere.** The shipped Wave 1 string changed to `Verifika nha Kriolu`.

The only English string in the catalog whose two occurrences get different Kriolu:

| Key                            | English         | Kriolu                    |
| ------------------------------ | --------------- | ------------------------- |
| `howItWorks.steps.check.title` | Check my Kriolu | `Verifika **bu** Kriolu`  |
| `header.checkMyKriolu`         | Check my Kriolu | `Verifika **nha** Kriolu` |

The landing-page one is **already approved** (Wave 1, spec 068) and reads "your Kriolu" —
the page addressing the reader. The header one is the unreviewed Wave 2a draft and reads
"my Kriolu" — literal, and arguably right for a button the user presses on their own text.

Both may be correct for their surface. **This needs a ruling either way**, because right now
the divergence is accidental rather than decided.

### A2. All 14 ICU plurals are unmarked — and that decision is unrecorded

> ✅ **RULED 2026-09-16: one blanket ruling** — the counted noun is not marked; all 14 arms stay identical. Recorded in `term-glossary.md`; spec AC checked.

`spec.md` has an open acceptance criterion: _"Kriolu plural forms are chosen by the
native-speaker reviewer, not derived from English … each of the 12 is a copy decision
recorded in the wave's review notes."_

There are **14**, not 12, and **every one has byte-identical `one` and `other` arms**:

| Key                              | Both arms                                                         |
| -------------------------------- | ----------------------------------------------------------------- |
| `common.presetUpdates`           | `# atualizason di paketi disponivel`                              |
| `common.charCount`               | `# letra`                                                         |
| `appNav.updatesBadge`            | `# atualizason di {item}`                                         |
| `editorView.tmTranslatedOnly`    | `Traduzidu: # frazi di memoria`                                   |
| `reviewLog.eventCount`           | `# eventu`                                                        |
| `versionHistory.versionCount`    | `# verson`                                                        |
| `translationMemory.entryCount`   | `# entrada`                                                       |
| `translationMemory.clearMessage` | `Es ta apaga # traduson gardadu pa senpri. Ka ta pode disfazedu.` |
| `editor.importedGlossary`        | `# entrada di glosariu importadu`                                 |
| `editor.importedWords`           | `# palavra importadu`                                             |
| `editor.kriolWordCount`          | `# palavra na Kriolu`                                             |
| `glossaryPanel.entryCount`       | `# entrada`                                                       |
| `wordListPanel.wordCount`        | `# palavra`                                                       |
| `wordListPanel.entryCount`       | `# entrada`                                                       |

Uniform non-marking after a numeral is a defensible blanket rule, and is very likely what was
intended. But it is currently **one silent blanket decision, not 14 recorded ones**, which is
exactly what the AC was written to prevent. A single explicit ruling ("Kriolu does not mark
plural on the counted noun; all 14 arms stay identical") closes the AC honestly.

### A3. `Suggestions` and `Suggestion:` are the same Kriolu word

> ✅ **Closed by A2.** Both stay `Sujeston`.

| Key                        | English     | Kriolu      |
| -------------------------- | ----------- | ----------- |
| `issues.suggestions`       | Suggestions | `Sujeston`  |
| `issues.tooltipSuggestion` | Suggestion: | `Sujeston:` |

Consistent with A2 if plurals go unmarked. Listed so the two are ruled together rather than
one at a time.

### A4. `Expand Sidebar` and `Open sidebar` collapse to one string

> ✅ **RULED 2026-09-16: `Expandi barra lateral`** for the desktop expand pair; `Fitxa` and the mobile `Abri` unchanged. Method ruling: _keep it simple_ — prefer the transparent borrowing.

`sidebar.expand` and `header.openSidebar` are different English but both render
`Abri barra lateral`. Not a translation defect — possibly an **English-side** redundancy worth
a look, the same way `wordListPanel.emptyNoneHint` was resolved in session 1 by changing the
English.

Same shape, lower stakes: `tools.flagship` (FLAGSHIP) and `appNav.primary` (Primary) both
render `Prinsipal`.

### A5. `splitView.addSourcePane` ends on a stranded `di la`

> ✅ **RULED 2026-09-16: drop the ending** → `Djunta un painel di ingles pa traduzi`.

> EN `Add an English source pane to translate from`
> KEA `Djunta un painel di ingles pa traduzi di la`

`la` is unattested and is the only stranded-preposition construction in Wave 2a. Flagging the
construction, not the word.

---

## Part B — checks that came back clean

Recorded so session 3 does not re-run them.

- **No untranslated English leaked into `kea.json`.** Every English-looking token is either a
  brand (`Chrome`, `Edge`, `Peace Corps`), a key name (`Cmd`, `Ctrl`), a file extension
  (`.papia.json`), or an ICU `select` keyword (`warning` in `issues.severityLabel`, which is
  the selector, not copy).
- **ALUPEC gate: 430 strings clean, exit 0.** The three `ALUPEC_CALQUE_MAS` advisories on
  `header.moreActions`, `panels.morePanels` and `panels.more` are pre-existing and correct —
  all three are "More", the comparative sense, per the #189 resolution.
- **`disfazedu` at 4 unreviewed sites is not a Trap 2 violation.** It is the licensed
  exception ruled 2026-08-27 (`term-glossary.md` §Trap 2); the fixed phrase
  `Ka ta pode disfazedu.` is used verbatim at all of them, as that ruling requires.
- **Clitic attachment follows the ruling.** `djuntal`, `perdel` attach without a hyphen,
  matching `djudabu`.
- **`Memoria paradu` / `Gardadu` are bare status chips**, the unattached adjectival participle
  ruled acceptable in session 1's ruling 9 — not the banned `ta` + participle passive.

---

## Part C — the 75 novel word types

Every word below appears in Wave 2a copy and is **not** in the wordlist above confidence 0,
**not** in reviewed Wave 1 or session-1 copy, and **not** in `term-glossary.md`. Ruling these
75 closes the 124 strings that carry them.

Format: **word** (sites) — one example site.

> **Two of the 75 already carry a ruling made outside this sweep** — they appear here only
> because the ruling lives in a wave-context note rather than in `term-glossary.md`:
> **`primeru`** (5 sites) was ruled 2026-09-13 in the `purmeru` → `primeru` decision, and
> **`otomatikamenti`** (1 site) was ruled in session 1 (and re-spelled `automatikamenti` on 2026-09-16) — _it stands, but the `-menti` pattern
> is not to be multiplied by coinage_, which is why `manualmenti` was dropped. Both should be
> **folded into `term-glossary.md`** so the next sweep finds them.

### Family — Past participle `-adu` / `-idu` (15 words, 36 sites)

> ✅ **RULED 2026-09-16: all 15 stay** (status labels and describing words; Trap 2 unchanged).

| Word              | Sites | Example                            | English there                                                |
| ----------------- | ----- | ---------------------------------- | ------------------------------------------------------------ |
| `aprovadu` ✅     | 8     | `editor.approvedCount`             | {approved}/{total} approved                                  |
| `editadu` ✅      | 5     | `reviewEvent.segmentEdited`        | Segment edited                                               |
| `jeradu` ✅       | 4     | `reviewEvent.translationGenerated` | Translation generated                                        |
| `kriadu` ✅       | 4     | `reviewEvent.documentCreated`      | Document created                                             |
| `diskonhesidu` ✅ | 2     | `editor.unknownError`              | Unknown error                                                |
| `ignoradu` ✅     | 2     | `reviewEvent.dismissedRule`        | Dismissed: {rule}                                            |
| `importadu` ✅    | 2     | `editor.importedGlossary`          | {count, plural, one {Imported # glossary entry} other {Impor |
| `rezultadu` ✅    | 2     | `home.noResults`                   | No results for “{query}”                                     |
| `aplikadu` ✅     | 1     | `reviewEvent.appliedFix`           | Applied fix                                                  |
| `atxadu` ✅       | 1     | `editor.documentNotFound`          | Document not found                                           |
| `djuntadu` ✅     | 1     | `editor.wordAdded`                 | “{word}” added to dictionary                                 |
| `duplikadu` ✅    | 1     | `editor.importedGlossary`          | {count, plural, one {Imported # glossary entry} other {Impor |
| `limpadu` ✅      | 1     | `editor.paragraphPolished`         | Paragraph polished                                           |
| `paradu` ✅       | 1     | `editor.tmPaused`                  | TM paused                                                    |
| `saltadu` ✅      | 1     | `editor.importedGlossary`          | {count, plural, one {Imported # glossary entry} other {Impor |

### Family — Nominalisation `-son` (5 words, 13 sites)

A single ruling on the pattern's productivity may cover the whole family.

| Word             | Sites | Example                     | English there                                                |
| ---------------- | ----- | --------------------------- | ------------------------------------------------------------ |
| `verifikason` ✅ | 4     | `header.runChecks`          | Run ALUPEC + glossary checks                                 |
| `informason` ✅  | 3     | `issues.emptyFiltered.info` | No info found                                                |
| `navegason` ✅   | 3     | `appNav.mainNavigation`     | Main navigation                                              |
| `atualizason` ✅ | 2     | `appNav.updatesBadge`       | {count, plural, one {# {item} update} other {# {item} update |
| `aprovason` ✅   | 1     | `editor.tmPausedTooltip`    | Source and target have different paragraph counts — TM will  |

### Family — Agent / ordinal `-eru`, `-dor` (3 words, 8 sites)

A single ruling on the pattern's productivity may cover the whole family.

| Word            | Sites | Example                      | English there                                                |
| --------------- | ----- | ---------------------------- | ------------------------------------------------------------ |
| `primeru` ✅    | 5     | `editor.placeCursorFirst`    | Place the cursor inside a paragraph first.                   |
| `fitxeru` ✅    | 2     | `editor.fileExists`          | A file named “{name}” already exists                         |
| `komputador` ✅ | 1     | `startChooser.fsUnsupported` | Folder access isn’t supported in this browser. Try Chrome or |

### Family — Adverb `-menti` (1 words, 1 sites)

A single ruling on the pattern's productivity may cover the whole family.

| Word                                        | Sites | Example                       | English there                                                |
| ------------------------------------------- | ----- | ----------------------------- | ------------------------------------------------------------ |
| ~~`otomatikamenti`~~ → `automatikamenti` ✅ | 1     | `translationMemory.emptyBody` | Memory fills automatically as you approve segments. Each app |

### Residue — 51 words in no family

| Word                                                               | Sites | Example key                         | English                                       | Kriolu                                        |
| ------------------------------------------------------------------ | ----- | ----------------------------------- | --------------------------------------------- | --------------------------------------------- |
| `eventu` ✅                                                        | 8     | `reviewLog.emptyAll`                | No events yet                                 | Inda ka ten eventu                            |
| `ninhun` ✅                                                        | 7     | `editor.noIssuesFound`              | No issues found.                              | Ka ten ninhun problema.                       |
| `barra` ✅                                                         | 5     | `header.openSidebar`                | Open sidebar                                  | Abri barra lateral                            |
| `karega` ✅                                                        | 5     | `common.loading`                    | Loading…                                      | Ta karega…                                    |
| `lateral` ✅                                                       | 5     | `header.openSidebar`                | Open sidebar                                  | Abri barra lateral                            |
| `mete` ✅                                                          | 5     | `editor.placeCursorFirst`           | Place the cursor inside a paragraph first.    | Mete kursor dentu di un paragrafu primeru.    |
| `nobu` ✅                                                          | 5     | `appNav.newDocument`                | New Document                                  | Dokumentu nobu                                |
| `perde` ✅                                                         | 5     | `editor.convertToMonoMessage`       | Source pane content will be permanently delet | Bu ta perde konteudu di painel di ingles pa s |
| `segmentu` ✅                                                      | 5     | `reviewEvent.copySegmentId`         | Copy segment ID                               | Kopia ID di segmentu                          |
| `eskolhe` ✅                                                       | 4     | `issues.emptyFilteredHint`          | Try selecting a different filter              | Tenta eskolhe otu filtru                      |
| `avizu`                                                            | 3     | `issues.emptyFiltered.warning`      | No warnings found                             | Ka ten ninhun avizu                           |
| `kualidadi`                                                        | 3     | `issues.emptyCleanHint`             | Your Kriolu text passes all quality checks    | Bu testu na Kriolu ta pasa tudu verifikason d |
| `nomi`                                                             | 3     | `editor.fileExists`                 | A file named “{name}” already exists          | Ja ten un fitxeru ku nomi “{name}”            |
| `adisiona`                                                         | 2     | `splitView.addSourceLabel`          | Add English source                            | Adisiona ingles                               |
| `atualiza`                                                         | 2     | `editor.externallyModified`         | {path} was modified externally — refresh to l | Algen muda {path} di fora — atualiza pa kareg |
| `detalhi`                                                          | 2     | `issues.collapseFinding`            | Collapse finding                              | Fitxa detalhi                                 |
| `diferenti`                                                        | 2     | `editor.tmPausedTooltip`            | Source and target have different paragraph co | Ingles ku Kriolu ten kuantidadi diferenti di  |
| `djuntal`                                                          | 2     | `editor.removeSourcePaneMessage`    | The English source content will be deleted fr | Bu ta perde konteudu na ingles di es dokument |
| `edita`                                                            | 2     | `glossaryPanel.editEntry`           | Edit entry                                    | Edita entrada                                 |
| `filtru`                                                           | 2     | `issues.emptyFilteredHint`          | Try selecting a different filter              | Tenta eskolhe otu filtru                      |
| `kes`                                                              | 2     | `editor.tmPausedTooltip`            | Source and target have different paragraph co | Ingles ku Kriolu ten kuantidadi diferenti di  |
| `kodigu`                                                           | 2     | `header.sourceView`                 | Source view                                   | Vista di kodigu                               |
| `kre`                                                              | 2     | `startChooser.leadFs`               | Pick how you want to begin. In a folder, draf | Eskolhe modi ki bu kre kumesa. Na un pasta, r |
| `manten`                                                           | 2     | `glossaryPanel.emptyBody`           | Add terms to ensure consistent translation    | Djunta termu pa manten traduson igual         |
| `pidi`                                                             | 2     | `issues.getAiSuggestions`           | Get AI suggestions                            | Pidi sujeston di IA                           |
| `sai`                                                              | 2     | `translationMemory.emptyBundleBody` | No memory originated from this document yet.  | Inda ka ten memoria ki sai di es dokumentu. M |
| `termu`                                                            | 2     | `glossaryPanel.emptyBody`           | Add terms to ensure consistent translation    | Djunta termu pa manten traduson igual         |
| `vista`                                                            | 2     | `header.sourceView`                 | Source view                                   | Vista di kodigu                               |
| `alkansi`                                                          | 1     | `translationMemory.scope`           | Memory scope                                  | Alkansi di memoria                            |
| `antis`                                                            | 1     | `panels.reasons.tm`                 | Reuse a past translation                      | Uza un traduson di antis otu bes              |
| `ativu`                                                            | 1     | `sidebar.activeDocument`            | Active document                               | Dokumentu ativu                               |
| `bedju`                                                            | 1     | `editor.proposalStale`              | Proposal stale — re-run to refresh.           | Proposta ja bedju — pasa otu bes pa atualiza. |
| `dialetu`                                                          | 1     | `header.dialect`                    | Dialect                                       | Dialetu                                       |
| `diskarega`                                                        | 1     | `header.downloadAsMarkdown`         | Download as Markdown                          | Diskarega komo Markdown                       |
| `disponivel`                                                       | 1     | `common.presetUpdates`              | {count, plural, one {# preset update availabl | {count, plural, one {# atualizason di paketi  |
| `fora`                                                             | 1     | `editor.externallyModified`         | {path} was modified externally — refresh to l | Algen muda {path} di fora — atualiza pa kareg |
| `ignora`                                                           | 1     | `issues.dismiss`                    | Dismiss issue                                 | Ignora problema                               |
| `klika`                                                            | 1     | `header.clickToConvert`             | Click to convert                              | Klika pa muda                                 |
| `konsulta`                                                         | 1     | `panels.chooser.intro`              | Pair <name>{panel}</name> with a reference pa | Djunta <name>{panel}</name> ku un painel di k |
| `kursor`                                                           | 1     | `editor.placeCursorFirst`           | Place the cursor inside a paragraph first.    | Mete kursor dentu di un paragrafu primeru.    |
| `kuze`                                                             | 1     | `panels.reasons.issues`             | See what to fix                               | Odja kuze pa koriji                           |
| ~~`la`~~ (removed by A5)                                           | 1     | `splitView.addSourcePane`           | Add an English source pane to translate from  | Djunta un painel di ingles pa traduzi di la   |
| ~~`otomatiku`~~ → `automatiku` ✅                                  | 1     | `versionHistory.autoSave`           | Auto-save                                     | Garda otomatiku                               |
| `perdel`                                                           | 1     | `translationMemory.replaceMessage`  | The target paragraph already has text. Insert | Paragrafu na Kriolu ja ten testu. Si bu mete  |
| `serbi`                                                            | 1     | `editor.titleNoUsableChars`         | Title contains no usable characters           | Titulu ka ten letra ki ta serbi               |
| `te`                                                               | 1     | `editor.tmPausedTooltip`            | Source and target have different paragraph co | Ingles ku Kriolu ten kuantidadi diferenti di  |
| `tema`                                                             | 1     | `userMenu.theme`                    | Theme                                         | Tema                                          |
| `topu`                                                             | 1     | `startChooser.leadIdb`              | Pick how you want to begin. You can convert b | Eskolhe modi ki bu kre kumesa. Dipos bu pode  |
| `ultimu`                                                           | 1     | `editor.externallyModified`         | {path} was modified externally — refresh to l | Algen muda {path} di fora — atualiza pa kareg |
| `uzuariu`                                                          | 1     | `userMenu.userFallback`             | User                                          | Uzuariu                                       |
| `verdi` — part of the place name _Kabu Verdi_, not a separate word | 1     | `skrebeMeta.description`            | A translation editor for Cape Verdean Kriolu  | Un editor di traduson pa Kriolu di Kabu Verdi |

---

## How to regenerate this

`review-sweep.py` in this directory rebuilds the surface from the catalogs, so Waves 2b and 2c
(T-16, T-18) get the same treatment without re-deriving it:

```bash
python3 arkhe/specs/070-kriolu-app-locale/review-sweep.py            # every namespace
python3 arkhe/specs/070-kriolu-app-locale/review-sweep.py editor issues   # selected ones
```

It is ICU-aware: plural-arm literals are tokenised, `{placeholders}` are not. That distinction
is not cosmetic — a flat `{...}` strip silently drops the Kriolu inside every plural arm, and
those arms are copy a reviewer must see.
