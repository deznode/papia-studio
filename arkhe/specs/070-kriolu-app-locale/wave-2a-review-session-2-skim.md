# Wave 2a — T-13 session 2, construction skim

**Spec:** 070-kriolu-app-locale · **Task:** T-13 (last open step) · **Prepared:** 2026-09-17
**Companion to:** `wave-2a-review-session-2.md` (the word sweep, now fully ruled)
**Status:** ✅ **CLOSED 2026-09-17.** All six Part A flags ruled (F1–F6, 10 strings revised) and
Part B approved as a block. Rulings recorded in `term-glossary.md` § _Rulings — 2026-09-17_.
This file is kept as the review record; the tables below show the **pre-ruling** drafts.

These are the **197 strings whose every word is already approved**. None of them needs a
word ruling. The question for each is only: _does the sentence read right, in this place on
screen?_

---

## How to use this

1. **Settle Part A first** — six things I flagged while reading all 197. They touch 12 strings.
2. **Skim Part B.** It is grouped by screen area, then by the component that renders the
   string, with a _Where_ column (button, tooltip, toast, screen-reader label…) so each
   string is read in its context. Anything not called out can be approved as a block.
3. Anything you want changed: name the key.

**Screen-reader labels** (`aria-label`) are never seen, only heard. Short and plain is right
there; they don't need to match visible wording.

**How the 197 were counted.** 321 unreviewed − 122 carrying one of the 75 ruled words − 2
that were rewritten by a ruling and already read in full (`splitView.addSourcePane`,
`translationMemory.scope`) = **197**.

---

## Part A — six things to settle

### F1. ✅ RULED — `Bu ta apaga …` `Es ta apaga…` — `es` can read as "they"

`translationMemory.clearMessage` (confirm dialog body, _Clear all memory?_)

> EN This permanently deletes all # stored translations. This can't be undone.
> KEA `Es ta apaga # traduson gardadu pa senpri. Ka ta pode disfazedu.`

`es` is "this" here, but a sentence opening with `Es ta …` reads first as the 3pl pronoun
("**They** delete …"). The sibling dialogs already use the user as subject —
`Bu ta perde konteudu …` (`editor.removeSourcePaneMessage`).

- **Proposed:** `Bu ta apaga # traduson gardadu pa senpri. Ka ta pode disfazedu.`
- Or keep as drafted.

### F2. ✅ RULED — `ki ta parse ku` "Matches" → `igual`, but memory matches are not exact

Translation Memory shows **fuzzy** matches (the editor gutter marks them high- or
low-fuzzy, `tm-gutter.ts:49`), and the search box matches part of a word. `igual`
promises "the same".

| Key                                    | Where                            | Kriolu                                              |
| -------------------------------------- | -------------------------------- | --------------------------------------------------- |
| `translationMemory.matchesHeading`     | screen-reader label, matches box | `Traduson igual pa es paragrafu`                    |
| `translationMemory.noParagraphMatches` | text when there are no matches   | `Ka ten traduson igual pa es paragrafu na memoria.` |
| `translationMemory.noMatches`          | empty search result              | `Ka ten nada igual pa “{query}”`                    |

- **Proposed (approved words only):** `Traduson ki ta parse ku es paragrafu` ·
  `Ka ten traduson na memoria ki ta parse ku es paragrafu.` ·
  `Ka ten nada ki ten “{query}”`
- Or keep `igual`, if it reads as "matching" and not strictly "identical".

### F3. ✅ RULED — mark the plural `nha` + plural noun — `Nha palavra`, `Nha raskunhu`

The 2026-09-15 ruling made "wordlist" `lista di palavras` (plural `-s`), and bare nouns only
after a numeral. These three have a possessive and no numeral, and are unmarked:

| Key                           | Where                          | English          | Kriolu               |
| ----------------------------- | ------------------------------ | ---------------- | -------------------- |
| `wordListPanel.tabMyWords`    | Dictionary panel tab           | My Words         | `Nha palavra`        |
| `wordListPanel.searchMyWords` | search placeholder on that tab | Search my words… | `Djobe nha palavra…` |
| `home.myDrafts`               | Home section heading           | My Drafts        | `Nha raskunhu`       |

- **Option a:** mark them — `Nha palavras` · `Djobe nha palavras…` · `Nha raskunhus`
- **Option b:** leave unmarked; `nha` already signals the set

### F4. ✅ RULED — `Mostra tudu` / `Apaga testu` `djobe` used as a noun — `Limpa djobe`

`djobe` ("look up") is approved as a verb (`Djobe dokumentu…`). Here it names the search itself:

| Key                               | Where                                  | Kriolu                                            |
| --------------------------------- | -------------------------------------- | ------------------------------------------------- |
| `home.clearSearch`                | link button                            | `Limpa djobe`                                     |
| `translationMemory.clearSearch`   | ✕ button in search box (screen-reader) | `Limpa djobe`                                     |
| `translationMemory.noMatchesHint` | empty-search hint                      | `Tenta otu palavra, ou limpa djobe pa odja tudu.` |

- Keep, if `djobe` works as a noun; or
- **Proposed (say what the button does, with approved words):** `Mostra tudu` · `Apaga testu` ·
  `Tenta otu palavra, ou apagal pa odja tudu.` (`apagal` attaches the clitic like `djuntal`)

### F5. ✅ RULED — `Abri otu painel na ladu` `panels.splitButton` ends on a bare `es`

Header button (tooltip + screen-reader), wide screens only: _Open a panel beside this one._

> KEA `Abri un painel na ladu di es`

Same shape as A5 (`di la`): the final `es` has nothing after it.

- **Proposed (keep it simple):** `Abri otu painel na ladu`
- Or keep as drafted.

### F6. ✅ RULED — `Inda ka ten konteudu…` `Inda sen konteudu…` breaks the `Inda ka ten …` pattern

`home.noContentYet` (grey placeholder on an empty document card). Every other "No … yet"
reads `Inda ka ten …` (`Inda ka ten verson`, `Inda ka ten traduson gardadu`, `Inda ka ten eventu`).

- **Proposed:** `Inda ka ten konteudu…`
- Or keep as drafted.

---

### Checked and not flagged

- `skrebe.alreadyUsingCurrentFolder` — `Ja bu sta ta uza es pasta` has the same shape as its
  sibling `alreadyUsingFolder`, ruled in session 1.
- `panels.reviewlog` `Registu di koreson` and `panels.proofread` `Reviza` — Trap 3, ruled 2026-08-27.
- `common.untitled` `Sen titulu` — the `titulu`/`titlu` question stays open by your
  2026-08-27 call ("just a placeholder"); not raised again.
- Every ICU plural here keeps identical arms — 2026-09-16 blanket ruling.
- `issues.footerCount` `{filtered} di {total} problema` — the English plural switch is
  dropped, so the count stays bare, consistent with the plural ruling.
- Brand, product and file-format names left as-is: `Skrebe`, `Papia`, `ALUPEC`, `Markdown`,
  `Global`, `Badiu`, `Sanpajudu`, `Peace Corps`.

---

## Part B — all 197 strings by screen area

⚑ marks a string that has a Part A item.

## Home and start screen (20)

### `Home.tsx`

| ⚑        | Key                          | Where                    | English                       | Kriolu                         |
| -------- | ---------------------------- | ------------------------ | ----------------------------- | ------------------------------ |
|          | `home.brandTagline`          | tagline under logo       | Kriolu Translation Editor     | `Editor di traduson pa Kriolu` |
| **⚑ F3** | `home.myDrafts`              | section heading          | My Drafts                     | `Nha raskunhu`                 |
|          | `home.searchDocuments`       | search-box placeholder   | Search documents…             | `Djobe dokumentu…`             |
|          | `home.deleteDocument`        | hover tooltip            | Delete document               | `Apaga dokumentu`              |
|          | `home.deleteDocumentTitle`   | confirm dialog — title   | Delete document?              | `Apaga dokumentu?`             |
|          | `home.deleteDocumentMessage` | confirm dialog — body    | This action cannot be undone. | `Ka ta pode disfazedu.`        |
| **⚑ F6** | `home.noContentYet`          | card preview placeholder | No content yet…               | `Inda sen konteudu…`           |
|          | `home.noResultsHint`         | empty-search hint        | Try a different search term   | `Tenta otu palavra`            |
| **⚑ F4** | `home.clearSearch`           | link button              | Clear search                  | `Limpa djobe`                  |
|          | `startChooser.heading`       | card heading             | Start a document              | `Kumesa un dokumentu`          |
|          | `startChooser.openFolder`    | button                   | Open folder…                  | `Abri pasta…`                  |

### `StartChooser.tsx`

| ⚑   | Key                                 | Where                | English                                                                               | Kriolu                                                                                   |
| --- | ----------------------------------- | -------------------- | ------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------- |
|     | `startChooser.monoTitle`            | choice card title    | Kriolu draft                                                                          | `Raskunhu na Kriolu`                                                                     |
|     | `startChooser.monoDescription`      | choice card body     | Write and polish Kriolu directly. One pane, with proofread review. No English source. | `Skrebe i limpa Kriolu diretu. Un painel so, ku Reviza. Sen ingles orijinal.`            |
|     | `startChooser.bilingualTitle`       | choice card title    | English → Kriolu translation                                                          | `Traduson di ingles pa Kriolu`                                                           |
|     | `startChooser.bilingualDescription` | choice card body     | Start from an English source and draft the Kriolu beside it, line by line.            | `Kumesa di un testu na ingles i faze un raskunhu na Kriolu na se ladu, linha pa linha.`  |
|     | `startChooser.fsBilingualDisabled`  | disabled-card reason | Bilingual documents are not supported in folder mode. Switch to browser storage.      | `Dokumentu na dos lingua ka ta funsiona na modu di pasta. Muda pa memoria di navegador.` |

### `SkrebeApp.tsx`

| ⚑   | Key                                | Where       | English                                       | Kriolu                                      |
| --- | ---------------------------------- | ----------- | --------------------------------------------- | ------------------------------------------- |
|     | `skrebe.folderPermissionDenied`    | error toast | Could not open folder. Permission was denied. | `Ka konsigi abri pasta. Bu ka da permison.` |
|     | `skrebe.alreadyUsingCurrentFolder` | toast       | Already using folder: current                 | `Ja bu sta ta uza es pasta`                 |

### `skrebe/page.tsx`

| ⚑   | Key                     | Where              | English                            | Kriolu                                  |
| --- | ----------------------- | ------------------ | ---------------------------------- | --------------------------------------- |
|     | `skrebeMeta.title`      | browser tab title  | Skrebe                             | `Skrebe`                                |
|     | `skrebeMeta.shareTitle` | link-preview title | Skrebe — Kriolu Translation Editor | `Skrebe — Editor di traduson pa Kriolu` |

## App navigation and user menu (14)

### shared across `MobileTabBar.tsx`, `NavLinks.tsx`, `Sidebar.tsx`, `UserMenu.tsx`

| ⚑   | Key                 | Where    | English    | Kriolu       |
| --- | ------------------- | -------- | ---------- | ------------ |
|     | `appNav.skrebe`     | nav link | Skrebe     | `Skrebe`     |
|     | `appNav.papia`      | nav link | Papia      | `Papia`      |
|     | `appNav.dictionary` | nav link | Dictionary | `Disionariu` |
|     | `appNav.docs`       | nav link | Docs       | `Guia`       |
|     | `appNav.dashboard`  | nav link | Dashboard  | `Inisiu`     |

### `MobileTabBar.tsx`

| ⚑   | Key                  | Where                    | English     | Kriolu     |
| --- | -------------------- | ------------------------ | ----------- | ---------- |
|     | `appNav.glossary`    | nav link / mobile tab    | Glossary    | `Glosariu` |
|     | `appNav.marketplace` | mobile 'More' sheet link | Marketplace | `Merkadu`  |

### `Sidebar.tsx`

| ⚑   | Key                     | Where                                  | English                  | Kriolu                  |
| --- | ----------------------- | -------------------------------------- | ------------------------ | ----------------------- |
|     | `appNav.dashboardBrand` | hover tooltip (collapsed sidebar logo) | Dashboard (Papia Studio) | `Inisiu (Papia Studio)` |
|     | `appNav.primary`        | screen-reader label (sidebar nav)      | Primary                  | `Prinsipal`             |

### `UserMenu.tsx`

| ⚑   | Key                    | Where               | English      | Kriolu          |
| --- | ---------------------- | ------------------- | ------------ | --------------- |
|     | `userMenu.menu`        | mobile menu button  | Menu         | `Menu`          |
|     | `userMenu.accountMenu` | screen-reader label | Account menu | `Menu di konta` |
|     | `userMenu.import`      | menu item           | Import       | `Importa`       |
|     | `userMenu.settings`    | menu item           | Settings     | `Konfigurason`  |
|     | `userMenu.signIn`      | menu item           | Sign in      | `Entra`         |

## Editor header (16)

### `Header.tsx`

| ⚑   | Key                           | Where               | English                | Kriolu                 |
| --- | ----------------------------- | ------------------- | ---------------------- | ---------------------- |
|     | `header.saving`               | save-status text    | Saving…                | `Ta garda…`            |
|     | `header.saved`                | save-status text    | Saved                  | `Gardadu`              |
|     | `header.errorRetry`           | save-status button  | Error — Retry          | `Eru — Tenta otu bes`  |
|     | `header.unsavedChanges`       | hover tooltip       | Unsaved changes        | `Mudansa ka gardadu`   |
|     | `header.moreActions`          | screen-reader label | More actions           | `Mas ason`             |
|     | `header.checking`             | button while busy   | Checking…              | `Ta verifika…`         |
|     | `header.checkMyKriolu`        | primary button      | Check my Kriolu        | `Verifika nha Kriolu`  |
|     | `header.convertToBilingual`   | menu item           | Convert to Bilingual   | `Muda pa dos lingua`   |
|     | `header.convertToMonolingual` | menu item           | Convert to Monolingual | `Muda pa un lingua so` |
|     | `header.monolingual`          | mode chip           | Monolingual            | `Na un lingua so`      |
|     | `header.bilingual`            | mode chip           | Bilingual              | `Na dos lingua`        |
|     | `header.exportMarkdown`       | menu item           | Export Markdown        | `Esporta Markdown`     |
|     | `header.saveChanges`          | menu item           | Save Changes           | `Garda mudansa`        |

### `ExportButton.tsx`

| ⚑   | Key             | Where  | English | Kriolu    |
| --- | --------------- | ------ | ------- | --------- |
|     | `header.export` | button | Export  | `Esporta` |

### `ModeConvertMenu.tsx`

| ⚑   | Key                       | Where       | English     | Kriolu            |
| --- | ------------------------- | ----------- | ----------- | ----------------- |
|     | `modeConvert.monolingual` | menu option | Monolingual | `Na un lingua so` |
|     | `modeConvert.bilingual`   | menu option | Bilingual   | `Na dos lingua`   |

## Editor page — toolbar, footer, toasts, dialogs (18)

### `editor/[id]/page.tsx`

| ⚑   | Key                             | Where                   | English                                                     | Kriolu                                                                   |
| --- | ------------------------------- | ----------------------- | ----------------------------------------------------------- | ------------------------------------------------------------------------ |
|     | `editor.backToDashboard`        | not-found page button   | Back to Dashboard                                           | `Volta pa Inisiu`                                                        |
|     | `editor.exportFailed`           | error toast             | Export failed                                               | `Ka konsigi esporta`                                                     |
|     | `editor.titleEmpty`             | error toast             | Title cannot be empty                                       | `Titulu ka pode fika sen nada`                                           |
|     | `editor.importGlossaryFailed`   | error toast             | Failed to import glossary: {message}                        | `Ka konsigi importa glosariu: {message}`                                 |
|     | `editor.importDictionaryFailed` | error toast             | Failed to import dictionary: {message}                      | `Ka konsigi importa disionariu: {message}`                               |
|     | `editor.nothingToProofread`     | info toast              | Nothing to proofread — the document is empty.               | `Ka ten nada pa reviza — dokumentu sta sen nada.`                        |
|     | `editor.cannotLocateParagraph`  | info toast              | Unable to locate the paragraph for this annotation.         | `Ka konsigi atxa paragrafu di es nota.`                                  |
|     | `editor.markdown`               | footer badge            | Markdown                                                    | `Markdown`                                                               |
|     | `editor.alupec`                 | footer badge            | ALUPEC                                                      | `ALUPEC`                                                                 |
|     | `editor.createSnapshot`         | hover tooltip           | Create snapshot                                             | `Garda un verson`                                                        |
|     | `editor.addGlossaryEntry`       | hover tooltip           | Add glossary entry                                          | `Djunta entrada na glosariu`                                             |
|     | `editor.addWord`                | hover tooltip           | Add word                                                    | `Djunta palavra`                                                         |
|     | `editor.removeSourcePaneTitle`  | confirm dialog — title  | Remove the English source pane?                             | `Tira painel di ingles?`                                                 |
|     | `editor.removeTargetPaneTitle`  | confirm dialog — title  | Remove the Kriolu translation pane?                         | `Tira painel di Kriolu?`                                                 |
|     | `editor.removePaneConfirm`      | confirm dialog — button | Remove pane                                                 | `Tira painel`                                                            |
|     | `editor.convertToMonoTitle`     | confirm dialog — title  | Convert to Monolingual?                                     | `Muda pa un lingua so?`                                                  |
|     | `editor.convertToMonoConfirm`   | confirm dialog — button | Convert to Monolingual                                      | `Muda pa un lingua so`                                                   |
|     | `editor.kriolWordCount`         | footer count            | {count, plural, one {# Kriolu Word} other {# Kriolu Words}} | `{count, plural, one {# palavra na Kriolu} other {# palavra na Kriolu}}` |

## Split view and AI Draft (20)

### `SplitView.tsx`

| ⚑   | Key                             | Where                                | English                                           | Kriolu                                          |
| --- | ------------------------------- | ------------------------------------ | ------------------------------------------------- | ----------------------------------------------- |
|     | `splitView.source`              | pane header label                    | Source                                            | `Ingles`                                        |
|     | `splitView.kriolu`              | pane header label                    | Kriolu                                            | `Kriolu`                                        |
|     | `splitView.sourceContent`       | pane header label                    | Source Content                                    | `Konteudu na ingles`                            |
|     | `splitView.kriolueTranslation`  | pane header label                    | Kriolu Translation                                | `Traduson na Kriolu`                            |
|     | `splitView.readOnly`            | pane header badge                    | READ ONLY                                         | `SO PA LE`                                      |
|     | `splitView.removeSourcePane`    | screen-reader label                  | Remove English source pane                        | `Tira painel di ingles`                         |
|     | `splitView.removeTargetPane`    | screen-reader label                  | Remove Kriolu translation pane                    | `Tira painel di Kriolu`                         |
|     | `splitView.addTargetPane`       | hover tooltip on '+ Adisiona Kriolu' | Add a Kriolu translation pane                     | `Djunta un painel di Kriolu`                    |
|     | `splitView.resizePanes`         | screen-reader label                  | Resize source and target panes                    | `Muda tamanhu di painel di ingles ku di Kriolu` |
|     | `splitView.startWritingKriolu`  | empty-pane placeholder               | Start writing in Kriolu…                          | `Kumesa ta skrebe na Kriolu…`                   |
|     | `splitView.startWritingEnglish` | empty-pane placeholder               | Start writing in English…                         | `Kumesa ta skrebe na ingles…`                   |
|     | `splitView.pasteSourceHeading`  | empty-pane heading                   | Paste or type your English source text            | `Kola ou skrebe bu testu na ingles`             |
|     | `splitView.pasteSourceHint`     | empty-pane hint                      | This pane holds the original text for translation | `Es painel ten testu orijinal pa traduzi`       |

### `EditorView.tsx`

| ⚑   | Key                            | Where                          | English                                                                                               | Kriolu                                                                                       |
| --- | ------------------------------ | ------------------------------ | ----------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------- |
|     | `editorView.aiDraft`           | toolbar button (screen-reader) | AI Draft                                                                                              | `Raskunhu di IA`                                                                             |
|     | `editorView.translating`       | button while busy              | Translating…                                                                                          | `Ta traduzi…`                                                                                |
|     | `editorView.aiDraftTooltip`    | hover tooltip                  | Generate Kriolu draft from source                                                                     | `Faze un raskunhu na Kriolu di ingles`                                                       |
|     | `editorView.translationFailed` | error toast                    | Translation failed                                                                                    | `Ka konsigi traduzi`                                                                         |
|     | `editorView.tmTranslatedMixed` | success toast                  | Translated: {tm} from memory, {llm} from AI                                                           | `Traduzidu: {tm} di memoria, {llm} di IA`                                                    |
|     | `editorView.tmTranslatedOnly`  | success toast                  | {count, plural, one {Translated: # sentence from memory} other {Translated: # sentences from memory}} | `{count, plural, one {Traduzidu: # frazi di memoria} other {Traduzidu: # frazi di memoria}}` |
|     | `editorView.makeDraft`         | empty-state action             | Make a draft                                                                                          | `Faze un raskunhu`                                                                           |

## Panel system — icon strip, dock, mobile tabs, Open-beside chooser (21)

### shared across `GlossaryPanel.tsx`, `IssuesPanel.tsx`, `MobileTabBar.tsx`, `PanelIconStrip.tsx`, `ReviewLogPanel.tsx`, `TranslationMemoryPanel.tsx` …

| ⚑   | Key                | Where                                 | English                | Kriolu                 |
| --- | ------------------ | ------------------------------------- | ---------------------- | ---------------------- |
|     | `panels.issues`    | panel name (strip, tab, header)       | Issues                 | `Problema`             |
|     | `panels.proofread` | panel name                            | Proofread              | `Reviza`               |
|     | `panels.history`   | panel name                            | History                | `Istoriku`             |
|     | `panels.glossary`  | panel name                            | Glossary               | `Glosariu`             |
|     | `panels.wordlist`  | panel name                            | Dictionary             | `Disionariu`           |
|     | `panels.reviewlog` | panel name                            | Review Log             | `Registu di koreson`   |
|     | `panels.tm`        | panel name                            | Translation Memory     | `Memoria di traduson`  |
|     | `panels.collapse`  | icon button (tooltip + screen-reader) | Collapse {panel} panel | `Fitxa painel {panel}` |

### `PanelIconStrip.tsx`

| ⚑   | Key                      | Where                            | English                | Kriolu                        |
| --- | ------------------------ | -------------------------------- | ---------------------- | ----------------------------- |
|     | `panels.toggle`          | screen-reader label (strip icon) | Toggle {panel}         | `Abri ou fitxa {panel}`       |
|     | `panels.toggleProofread` | screen-reader label (strip icon) | Toggle Proofread panel | `Abri ou fitxa painel Reviza` |

### `OpenBesideChooser.tsx`

| ⚑   | Key                        | Where                                 | English                | Kriolu                         |
| --- | -------------------------- | ------------------------------------- | ---------------------- | ------------------------------ |
|     | `panels.close`             | icon button (tooltip + screen-reader) | Close                  | `Fitxa`                        |
|     | `panels.chooser.title`     | panel header                          | OPEN BESIDE            | `ABRI NA LADU`                 |
|     | `panels.reasons.proofread` | chooser option description            | Apply spelling fixes   | `Aplika koreson di ortografia` |
|     | `panels.reasons.reviewlog` | chooser option description            | Track accepted changes | `Sigi mudansa aseitadu`        |
|     | `panels.reasons.wordlist`  | chooser option description            | Look up the right word | `Djobe palavra sertu`          |

### `ReviewLogPanel.tsx`

| ⚑   | Key                 | Where                | English | Kriolu          |
| --- | ------------------- | -------------------- | ------- | --------------- |
|     | `panels.toggleHint` | footer shortcut hint | toggle  | `abri ou fitxa` |

### `PanelDock.tsx`

| ⚑   | Key             | Where               | English      | Kriolu                   |
| --- | --------------- | ------------------- | ------------ | ------------------------ |
|     | `panels.resize` | screen-reader label | Resize panel | `Muda tamanhu di painel` |

### `PanelSplitButton.tsx`

| ⚑        | Key                  | Where                                   | English                      | Kriolu                         |
| -------- | -------------------- | --------------------------------------- | ---------------------------- | ------------------------------ |
| **⚑ F5** | `panels.splitButton` | header button (tooltip + screen-reader) | Open a panel beside this one | `Abri un painel na ladu di es` |

### `MobileTabBar.tsx`

| ⚑   | Key                 | Where               | English     | Kriolu                |
| --- | ------------------- | ------------------- | ----------- | --------------------- |
|     | `panels.morePanels` | screen-reader label | More panels | `Mas painel`          |
|     | `panels.more`       | mobile tab label    | More        | `Mas`                 |
|     | `panels.toolPanels` | screen-reader label | Tool panels | `Painel di feramenta` |

## Issues panel and editor lint tooltip (16)

### `IssuesPanel.tsx`

| ⚑   | Key                    | Where        | English                                                           | Kriolu                           |
| --- | ---------------------- | ------------ | ----------------------------------------------------------------- | -------------------------------- |
|     | `issues.filters.all`   | filter chip  | All                                                               | `Tudu`                           |
|     | `issues.filters.error` | filter chip  | Errors                                                            | `Eru`                            |
|     | `issues.footerCount`   | panel footer | {filtered} of {total} {total, plural, one {issue} other {issues}} | `{filtered} di {total} problema` |

### `IssueRow.tsx`

| ⚑   | Key                         | Where                              | English                  | Kriolu                 |
| --- | --------------------------- | ---------------------------------- | ------------------------ | ---------------------- |
|     | `issues.addToDictionary`    | screen-reader label                | Add to dictionary        | `Djunta na disionariu` |
|     | `issues.proofreadParagraph` | screen-reader label                | Proofread this paragraph | `Reviza es paragrafu`  |
|     | `issues.suggestions`        | popover heading                    | Suggestions              | `Sujeston`             |
|     | `issues.copy`               | popover button                     | Copy                     | `Kopia`                |
|     | `issues.apply`              | popover / tooltip button           | Apply                    | `Aplika`               |
|     | `issues.documentScope`      | row badge (whole-document finding) | Doc                      | `Dok`                  |
|     | `issues.lineNumber`         | row badge (line)                   | L{line}                  | `L{line}`              |

### `useLintTooltipLabels.ts`

| ⚑   | Key                        | Where                      | English     | Kriolu           |
| --- | -------------------------- | -------------------------- | ----------- | ---------------- |
|     | `issues.tooltipSuggestion` | editor lint tooltip        | Suggestion: | `Sujeston:`      |
|     | `issues.tooltipApplyFix`   | editor lint tooltip button | Apply fix   | `Aplika koreson` |
|     | `issues.sources.tm`        | suggestion source tag      | Memory      | `Memoria`        |
|     | `issues.sources.alupec`    | suggestion source tag      | ALUPEC      | `ALUPEC`         |
|     | `issues.sources.glossary`  | suggestion source tag      | Glossary    | `Glosariu`       |
|     | `issues.sources.ai`        | suggestion source tag      | AI          | `IA`             |

## Review Log panel (7)

### `ReviewLogPanel.tsx`

| ⚑   | Key                          | Where       | English  | Kriolu      |
| --- | ---------------------------- | ----------- | -------- | ----------- |
|     | `reviewLog.filters.accepted` | filter chip | Accepted | `Aseitadu`  |
|     | `reviewLog.filters.rejected` | filter chip | Rejected | `Rejeitadu` |

### `ReviewEventRow.tsx`

| ⚑   | Key                              | Where                    | English             | Kriolu              |
| --- | -------------------------------- | ------------------------ | ------------------- | ------------------- |
|     | `reviewEvent.types.accepted`     | event-type tag           | Accepted            | `Aseitadu`          |
|     | `reviewEvent.types.rejected`     | event-type tag           | Rejected            | `Rejeitadu`         |
|     | `reviewEvent.correctionAccepted` | event description        | Correction accepted | `Koreson aseitadu`  |
|     | `reviewEvent.correctionRejected` | event description        | Correction rejected | `Koreson rejeitadu` |
|     | `reviewEvent.generatedVia`       | event description suffix | via {model}         | `ku {model}`        |

## Version History panel (9)

### `VersionHistoryPanel.tsx`

| ⚑   | Key                              | Where                                 | English                                             | Kriolu                                             |
| --- | -------------------------------- | ------------------------------------- | --------------------------------------------------- | -------------------------------------------------- |
|     | `versionHistory.createSnapshot`  | icon button (tooltip + screen-reader) | Create snapshot                                     | `Garda un verson`                                  |
|     | `versionHistory.versionCount`    | panel footer                          | {count, plural, one {# version} other {# versions}} | `{count, plural, one {# verson} other {# verson}}` |
|     | `versionHistory.targetDiffLabel` | diff label                            | Target (Kriolu)                                     | `Kriolu`                                           |
|     | `versionHistory.sourceDiffLabel` | diff label                            | Source (English)                                    | `Ingles`                                           |
|     | `versionHistory.empty`           | empty-state title                     | No versions yet                                     | `Inda ka ten verson`                               |
|     | `versionHistory.delete`          | hover tooltip                         | Delete version                                      | `Apaga verson`                                     |
|     | `versionHistory.deleteTitle`     | confirm dialog — title                | Delete Version?                                     | `Apaga verson?`                                    |
|     | `versionHistory.emptyHint`       | empty-state hint                      | Press <kbd>⌘S</kbd> to save a version               | `<kbd>⌘S</kbd> pa garda un verson`                 |

### `VersionRow.tsx`

| ⚑   | Key                      | Where         | English              | Kriolu               |
| --- | ------------------------ | ------------- | -------------------- | -------------------- |
|     | `versionHistory.restore` | hover tooltip | Restore this version | `Volta pa es verson` |

## Translation Memory panel (23)

### `TranslationMemoryPanel.tsx`

| ⚑        | Key                                     | Where                                 | English                                                                                                                                                                           | Kriolu                                                                                                                                                           |
| -------- | --------------------------------------- | ------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------- |
|          | `translationMemory.collapse`            | icon button (tooltip + screen-reader) | Collapse Translation Memory panel                                                                                                                                                 | `Fitxa painel di memoria di traduson`                                                                                                                            |
|          | `translationMemory.entryCount`          | list count                            | {count, plural, one {# entry} other {# entries}}                                                                                                                                  | `{count, plural, one {# entrada} other {# entrada}}`                                                                                                             |
|          | `translationMemory.allMemory`           | list heading                          | All memory                                                                                                                                                                        | `Tudu memoria`                                                                                                                                                   |
|          | `translationMemory.clearAll`            | button                                | Clear all                                                                                                                                                                         | `Limpa tudu`                                                                                                                                                     |
|          | `translationMemory.scopeGlobal`         | scope switch option                   | Global                                                                                                                                                                            | `Global`                                                                                                                                                         |
|          | `translationMemory.scopeBundle`         | scope switch option                   | This document                                                                                                                                                                     | `Es dokumentu`                                                                                                                                                   |
|          | `translationMemory.originThisDocument`  | entry origin label                    | This document                                                                                                                                                                     | `Es dokumentu`                                                                                                                                                   |
|          | `translationMemory.originOtherDocument` | entry origin label                    | Other document                                                                                                                                                                    | `Otu dokumentu`                                                                                                                                                  |
| **⚑ F2** | `translationMemory.matchesHeading`      | screen-reader label (matches box)     | Matches for this paragraph                                                                                                                                                        | `Traduson igual pa es paragrafu`                                                                                                                                 |
| **⚑ F2** | `translationMemory.noParagraphMatches`  | empty-matches text                    | No memory matches for this paragraph.                                                                                                                                             | `Ka ten traduson igual pa es paragrafu na memoria.`                                                                                                              |
|          | `translationMemory.deleteEntry`         | screen-reader label                   | Delete this entry                                                                                                                                                                 | `Apaga es entrada`                                                                                                                                               |
|          | `translationMemory.search`              | search-box placeholder                | Search source or target…                                                                                                                                                          | `Djobe na ingles ou Kriolu…`                                                                                                                                     |
|          | `translationMemory.searchLabel`         | screen-reader label                   | Search translation memory                                                                                                                                                         | `Djobe na memoria di traduson`                                                                                                                                   |
| **⚑ F4** | `translationMemory.clearSearch`         | screen-reader label                   | Clear search                                                                                                                                                                      | `Limpa djobe`                                                                                                                                                    |
|          | `translationMemory.replaceTitle`        | confirm dialog — title                | Replace this paragraph?                                                                                                                                                           | `Troka es paragrafu?`                                                                                                                                            |
|          | `translationMemory.replaceConfirm`      | confirm dialog — button               | Replace                                                                                                                                                                           | `Troka`                                                                                                                                                          |
|          | `translationMemory.clearTitle`          | confirm dialog — title                | Clear all memory?                                                                                                                                                                 | `Limpa tudu memoria?`                                                                                                                                            |
| **⚑ F1** | `translationMemory.clearMessage`        | confirm dialog — body                 | {count, plural, one {This permanently deletes the # stored translation. This can’t be undone.} other {This permanently deletes all # stored translations. This can’t be undone.}} | `{count, plural, one {Es ta apaga # traduson gardadu pa senpri. Ka ta pode disfazedu.} other {Es ta apaga # traduson gardadu pa senpri. Ka ta pode disfazedu.}}` |
|          | `translationMemory.emptyTitle`          | empty-state title                     | No translations stored yet                                                                                                                                                        | `Inda ka ten traduson gardadu`                                                                                                                                   |
|          | `translationMemory.emptyBundleTitle`    | empty-state title                     | Nothing from this document                                                                                                                                                        | `Ka ten nada di es dokumentu`                                                                                                                                    |
|          | `translationMemory.showGlobal`          | empty-state button                    | Show global memory                                                                                                                                                                | `Mostra memoria global`                                                                                                                                          |
| **⚑ F2** | `translationMemory.noMatches`           | empty-search title                    | No matches for “{query}”                                                                                                                                                          | `Ka ten nada igual pa “{query}”`                                                                                                                                 |
| **⚑ F4** | `translationMemory.noMatchesHint`       | empty-search hint                     | Try a different word, or clear the search to see everything.                                                                                                                      | `Tenta otu palavra, ou limpa djobe pa odja tudu.`                                                                                                                |

## Glossary panel (7)

### `GlossaryPanel.tsx`

| ⚑   | Key                          | Where                                 | English                                          | Kriolu                                               |
| --- | ---------------------------- | ------------------------------------- | ------------------------------------------------ | ---------------------------------------------------- |
|     | `glossaryPanel.addEntry`     | icon button (tooltip + screen-reader) | Add glossary entry                               | `Djunta entrada na glosariu`                         |
|     | `glossaryPanel.emptyTitle`   | empty-state title                     | No glossary entries                              | `Ka ten entrada na glosariu`                         |
|     | `glossaryPanel.entryCount`   | panel footer                          | {count, plural, one {# entry} other {# entries}} | `{count, plural, one {# entrada} other {# entrada}}` |
|     | `glossaryPanel.importTitle`  | hover tooltip                         | Import glossary                                  | `Importa glosariu`                                   |
|     | `glossaryPanel.exportTitle`  | hover tooltip                         | Export glossary                                  | `Esporta glosariu`                                   |
|     | `glossaryPanel.originGlobal` | entry badge                           | Global                                           | `Global`                                             |
|     | `glossaryPanel.deleteEntry`  | hover tooltip                         | Delete entry                                     | `Apaga entrada`                                      |

## Dictionary panel (15)

### `WordListPanel.tsx`

| ⚑        | Key                                | Where                                 | English                                          | Kriolu                                               |
| -------- | ---------------------------------- | ------------------------------------- | ------------------------------------------------ | ---------------------------------------------------- |
|          | `wordListPanel.addWord`            | icon button (tooltip + screen-reader) | Add word (Cmd+K)                                 | `Djunta palavra (Cmd+K)`                             |
| **⚑ F3** | `wordListPanel.tabMyWords`         | tab                                   | My Words                                         | `Nha palavra`                                        |
| **⚑ F3** | `wordListPanel.searchMyWords`      | search-box placeholder (My Words tab) | Search my words…                                 | `Djobe nha palavra…`                                 |
|          | `wordListPanel.searchDictionary`   | search-box placeholder (Browse tab)   | Search dictionary…                               | `Djobe disionariu…`                                  |
|          | `wordListPanel.emptyNoMatchHint`   | empty-search hint                     | Try a different search term                      | `Tenta otu palavra`                                  |
|          | `wordListPanel.browseEmpty`        | empty-state title                     | No dictionary entries                            | `Ka ten entrada na disionariu`                       |
|          | `wordListPanel.browseEmptyHint`    | empty-state hint                      | Type to search the Peace Corps dictionary        | `Skrebe pa djobe na disionariu di Peace Corps`       |
|          | `wordListPanel.footerFiltered`     | panel footer                          | {filtered} of {total}                            | `{filtered} di {total}`                              |
|          | `wordListPanel.wordCount`          | panel footer                          | {count, plural, one {# word} other {# words}}    | `{count, plural, one {# palavra} other {# palavra}}` |
|          | `wordListPanel.entryCount`         | panel footer                          | {count, plural, one {# entry} other {# entries}} | `{count, plural, one {# entrada} other {# entrada}}` |
|          | `wordListPanel.importTitle`        | hover tooltip                         | Import dictionary                                | `Importa disionariu`                                 |
|          | `wordListPanel.exportTitle`        | hover tooltip                         | Export dictionary                                | `Esporta disionariu`                                 |
|          | `wordListPanel.deleteWord`         | hover tooltip                         | Delete word                                      | `Apaga palavra`                                      |
|          | `wordListPanel.dialects.badiu`     | dialect badge                         | Badiu                                            | `Badiu`                                              |
|          | `wordListPanel.dialects.sanpajudu` | dialect badge                         | Sanpajudu                                        | `Sanpajudu`                                          |

## Shared strings (`common`) — reused across screens (11)

### shared across `GlossaryPanel.tsx`, `Header.tsx`, `Home.tsx`, `MobileTabBar.tsx`, `NavLinks.tsx`, `Sidebar.tsx` …

| ⚑   | Key                       | Where                             | English           | Kriolu                 |
| --- | ------------------------- | --------------------------------- | ----------------- | ---------------------- |
|     | `common.untitledDocument` | default title (header, home card) | Untitled Document | `Dokumentu sen titulu` |
|     | `common.untitled`         | default title (short)             | Untitled          | `Sen titulu`           |
|     | `common.importing`        | button while busy                 | Importing…        | `Ta importa…`          |
|     | `common.monolingual`      | mode chip                         | Monolingual       | `Na un lingua so`      |
|     | `common.bilingual`        | mode chip                         | Bilingual         | `Na dos lingua`        |
|     | `common.import`           | text button                       | Import            | `Importa`              |

### `Home.tsx`

| ⚑   | Key                      | Where  | English             | Kriolu                 |
| --- | ------------------------ | ------ | ------------------- | ---------------------- |
|     | `common.importPapiaJson` | button | Import .papia.json… | `Importa .papia.json…` |
|     | `common.delete`          | button | Delete              | `Apaga`                |

### `VersionHistoryPanel.tsx`

| ⚑   | Key             | Where         | English | Kriolu    |
| --- | --------------- | ------------- | ------- | --------- |
|     | `common.cancel` | dialog button | Cancel  | `Kansela` |

### `Sidebar.tsx`

| ⚑   | Key               | Where                     | English  | Kriolu         |
| --- | ----------------- | ------------------------- | -------- | -------------- |
|     | `common.settings` | hover tooltip / menu item | Settings | `Konfigurason` |

### `GlossaryPanel.tsx`

| ⚑   | Key             | Where       | English | Kriolu    |
| --- | --------------- | ----------- | ------- | --------- |
|     | `common.export` | text button | Export  | `Esporta` |

---

## How this was built

The set is `review-sweep.py`'s unreviewed strings minus those containing any Part C word from
`wave-2a-review-session-2.md`. The component comes from finding which files call
`useTranslations("<namespace>")` and contain the key literally (dynamic keys such as
``t(`reasons.${key}`)`` were matched on their first segment). The _Where_ column was read
from the rendering line and checked by hand.
