# Kriolu Copy Review Sheet (T-03)

**Catalog:** `packages/skrebe-web/messages/kea.json`
**Lint:** 0 errors, 10 warnings across 85 strings (81 at T-03, +4 added in Waves C–D — see the end of this sheet) — every warning is the hard-`c` rule firing
on a proper noun (`ALUPEC`, `VS Code`, `CLI`). Control run on `en.json`: 53 findings incl. 4 errors.
**Constraints honoured:** no `mas`, no `ma`, no `ç ã õ ñ`.

> **Read this as a draft, not a proposal.** The linter proves orthography only. Register,
> idiom, and naturalness are exactly what it cannot check, and they are where my confidence
> is lowest. Strings are marked ⚠️ where I am least sure.

---

## Hero

| Key                 | English                                                                                                                                                                                                  | Kriolu                                                                                                                                                                                                                                    |                                                                                    |
| ------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------- |
| `hero.eyebrow`      | Kabuverdianu · ALUPEC                                                                                                                                                                                    | _unchanged_                                                                                                                                                                                                                               |                                                                                    |
| `hero.headingLines` | Bu ta papia. / Nu ta skrebe.                                                                                                                                                                             | _carried verbatim_                                                                                                                                                                                                                        | already Kriolu                                                                     |
| `hero.lead`         | Kriolu written the way it sounds — in ALUPEC, the orthography made for the language. Papia Studio is a small set of free tools that get it right for you — speech, writing, and a wordlist we all share. | Kriolu skrebedu di manera ki el ta soa — na ALUPEC, ortografia ki fazedu pa nos lingua. Papia Studio e un grupu pikinoti di ferramenta di grasa ki ta djuda-u skrebe dretu — voz, skrita, ku un lista di palavra ki tudu nos ta partilha. | ⚠️ longest string; `skrebedu`/`fazedu` passives and `di grasa` are the weak points |
| `hero.primaryCta`   | Open Skrebe                                                                                                                                                                                              | Abri Skrebe                                                                                                                                                                                                                               |                                                                                    |
| `hero.secondaryCta` | See how the linter works →                                                                                                                                                                               | Odja modi ki linter ta trabadja →                                                                                                                                                                                                         |                                                                                    |
| `hero.reassurance`  | No account. No API key. Your text stays in your browser.                                                                                                                                                 | Sen konta. Sen txavi API. Bu testu ta fika na bu navigador.                                                                                                                                                                               | `txavi` (chave→txavi)                                                              |

## Orthography card

| Key                       | English                                 | Kriolu                                             |     |
| ------------------------- | --------------------------------------- | -------------------------------------------------- | --- |
| `orthography.headerLeft`  | as printed → as spoken                  | modi ki ta skrebedu → modi ki ta papiadu           |     |
| `orthography.headerRight` | 4 rules                                 | 4 regra                                            |     |
| `orthography.footerNote`  | Skrebe underlines all four as you type. | Skrebe ta marka tudu kuatru enkuantu bu ta skrebe. |     |
| `orthography.footerLink`  | The ALUPEC rules →                      | Regra di ALUPEC →                                  |     |

The four rule glosses wrap fixed mono tokens that stay in `content.ts`:

| Renders as                                    |                                    |
| --------------------------------------------- | ---------------------------------- |
| txuba — **ch** nunka ta entra na ALUPEC       |                                    |
| korason — ka ten **ç**, ka ten **ã**          |                                    |
| pexi — letra **x** ta da son **sh** na Kriolu | ⚠️                                 |
| obrigadu — na fin **u**, i ka **o**           | uses `i` (clause "and"), never `e` |

## Verbs strip

| Key                        | English                                                                | Kriolu                                                                  |                       |
| -------------------------- | ---------------------------------------------------------------------- | ----------------------------------------------------------------------- | --------------------- |
| `verbs.papia.verb`         | Talk                                                                   | Papia                                                                   |                       |
| `verbs.papia.line`         | Record Kriolu speech and get text back. In development.                | Grava bu voz na Kriolu i risibi testu. Inda ka sta prontu.              |                       |
| `verbs.skrebe.verb`        | Write                                                                  | Skrebe                                                                  |                       |
| `verbs.skrebe.line`        | Draft from English, then polish the Kriolu with a linter at your side. | Faze un raskunhu di ingles, dipos limpa Kriolu ku un linter na bu ladu. |                       |
| `verbs.dictionary.eyebrow` | DICTIONARY                                                             | DISIONARIU                                                              |                       |
| `verbs.dictionary.verb`    | Look up                                                                | Djobe                                                                   | ⚠️ `djobe` vs `buska` |
| `verbs.dictionary.line`    | One shared wordlist behind every tool in the studio.                   | Un so lista di palavra tras di tudu ferramenta na studiu.               |                       |

## How it works

| Key                             | English                                                                                            | Kriolu                                                                                                                          |                                                                                       |
| ------------------------------- | -------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------- |
| `howItWorks.heading`            | Three steps, one paragraph at a time                                                               | Tres pasu, un paragrafu di kada bes                                                                                             |                                                                                       |
| `howItWorks.sub`                | AI drafts, you approve. Nothing is published, saved to a server, or corrected behind your back.    | IA ta faze raskunhu, bu ta aprova. Nada ka ta publikadu, nada ka ta gardadu na servidor, nada ka ta koridjidu tras di bu kosta. | ⚠️ `IA` vs leaving `AI`; `tras di bu kosta` is a literal calque of "behind your back" |
| `.steps.paste.title`            | Paste your English                                                                                 | Kola bu ingles                                                                                                                  |                                                                                       |
| `.steps.paste.body`             | Or start in Kriolu — monolingual documents are first-class, not a stripped-down mode.              | O kumesa na Kriolu — dokumentu na un lingua so e normal, ka e un modu limitadu.                                                 |                                                                                       |
| `.steps.draft.title`            | Make a draft                                                                                       | Faze un raskunhu                                                                                                                |                                                                                       |
| `.steps.draft.body`             | One keystroke. The Kriolu streams into the right pane in ALUPEC, usually in under five seconds.    | Un tekla so. Kriolu ta entra na painel di direita na ALUPEC, kuazi senpri na menus di sinku sugundu.                            | ⚠️ `menus di` for "under/less than"                                                   |
| `.steps.check.title`            | Check my Kriolu                                                                                    | Verifika Kriolu                                                                                                                 | **rephrased** — see below                                                             |
| `.steps.check.body`             | Forbidden characters, Portuguese-interfered spellings and glossary conflicts, grouped by severity. | Letra proibidu, skrita ku influensia purtuges i konflitu di glosariu, grupadu pa gravidadi.                                     |                                                                                       |
| `.steps.check.glossaryPrefers`  | · glossary prefers                                                                                 | · glosariu ta prifiri                                                                                                           |                                                                                       |
| `.steps.check.noForbiddenChars` | No forbidden characters                                                                            | Ka ten letra proibidu                                                                                                           |                                                                                       |

## Studio & tools

| Key                                        | English                                                                                                                                            | Kriolu                                                                                                                                                                    |                                    |
| ------------------------------------------ | -------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------- |
| `studio.heading`                           | The studio                                                                                                                                         | Studiu                                                                                                                                                                    |                                    |
| `studio.sub`                               | Six tools. Two do the work, four support them.                                                                                                     | Seis ferramenta. Dos ta faze trabadju, kuatru ta djuda.                                                                                                                   |                                    |
| `tools.flagship`                           | FLAGSHIP                                                                                                                                           | PRINSIPAL                                                                                                                                                                 |                                    |
| `tools.featured.skrebe.description`        | A markdown editor that drafts Kriolu from your English, then proofreads the ALUPEC with you — inline linting, quick fixes, and a shared word list. | Un editor markdown ki ta faze raskunhu na Kriolu di bu ingles, dipos ta riviza ALUPEC djuntu ku bo — linter na linha, konsertu rapidu, ku un lista di palavra partilhadu. | ⚠️ `konsertu` also means "concert" |
| `tools.featured.skrebe.action`             | Start writing                                                                                                                                      | Kumesa skrebe                                                                                                                                                             |                                    |
| `tools.featured.papiaAsr.description`      | Speak Kriolu and get text back. Still in development — not yet something you can open in a browser.                                                | Papia na Kriolu i risibi testu. Inda ta dizenvolvidu — inda ka e algu ki bu pode abri na navigador.                                                                       |                                    |
| `tools.featured.papiaAsr.comingSoon`       | Coming soon                                                                                                                                        | Ta ben logu                                                                                                                                                               |                                    |
| `tools.audiences.Translators`              | Translators                                                                                                                                        | Tradutor                                                                                                                                                                  |                                    |
| `tools.supporting.dictionary.action`       | Browse →                                                                                                                                           | Djobe →                                                                                                                                                                   |                                    |
| `tools.supporting.marketplace.name`        | Marketplace                                                                                                                                        | Merkadu                                                                                                                                                                   |                                    |
| `tools.supporting.marketplace.description` | Community glossary packs that merge into your drafts.                                                                                              | Paketi di glosariu di komunidadi ki ta djunta na bu raskunhu.                                                                                                             |                                    |
| `tools.supporting.vscodePapia.name`        | VS Code extension                                                                                                                                  | VS Code                                                                                                                                                                   | **rephrased** — see below          |
| `tools.supporting.papiaCli.description`    | Lint and validate orthography from the terminal.                                                                                                   | Faze linter i valida ortografia di terminal.                                                                                                                              |                                    |

## Docs band

| Key                        | English                                                                                                             | Kriolu                                                                                                                                             |                                |
| -------------------------- | ------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------ |
| `docsBand.heading`         | Learn it by doing                                                                                                   | Aprende ta faze                                                                                                                                    |                                |
| `docsBand.lead`            | The docs are short and task-shaped: a tutorial to follow, recipes to look up, and the reasoning behind the choices. | Guia e kurtu i pratiku: un tutorial pa sigi, reseita pa djobe, ku razon di kada skolha.                                                            |                                |
| `.articles.trySkrebe`      | Try Skrebe in 60 seconds                                                                                            | Prova Skrebe na 60 sugundu                                                                                                                         |                                |
| `.articles.translateFirst` | Translate your first document end-to-end                                                                            | Traduzi un dokumentu kompletu                                                                                                                      | **rephrased** — see below      |
| `.articles.setupByok`      | Set up your own API key (BYOK)                                                                                      | Konfigura bu propi txavi API (BYOK)                                                                                                                |                                |
| `.contribute.eyebrow`      | HELP US IMPROVE                                                                                                     | DJUDA-NU MEDJORA                                                                                                                                   |                                |
| `.contribute.heading`      | Kriolu é nos. Nu skrebe.                                                                                            | _carried verbatim_                                                                                                                                 | ⚠️ see finding below           |
| `.contribute.body`         | Every accepted fix goes back into the shared wordlist…                                                              | Kada konsertu aseitadu ta volta pa lista di palavra partilhadu. Sudjiri un skrita, djunta un palavra, o manda-nu un gravason — palavra pa palavra. |                                |
| `.contribute.primaryCta`   | Suggest a fix                                                                                                       | Sudjiri un konsertu                                                                                                                                | `sudjiri`, not `sujiri` (j→dj) |

## New strings (for T-07 / T-08, drafted now)

| Key                          | English                                                           | Kriolu                                                 |
| ---------------------------- | ----------------------------------------------------------------- | ------------------------------------------------------ |
| `localeSwitcher.label`       | Language                                                          | Lingua                                                 |
| `localeSwitcher.en` / `.kea` | English / Kriolu                                                  | _each language names itself — never translated_        |
| `docsFallback.title`         | Not in Kriolu yet                                                 | Inda ka sta na Kriolu                                  |
| `docsFallback.body`          | This article has not been translated yet. It is shown in English. | Es artigu inda ka traduzidu. El ta mostradu na ingles. |
| `docsFallback.link`          | Read it in English                                                | Le-l na ingles                                         |

---

## Rephrased to avoid a dialect-marked form

Per FR-005, where island variants diverge the string was reworded rather than picking a side:

| Key                                 | Avoided                             | Why                                                                      | Written instead                                                                                                                     |
| ----------------------------------- | ----------------------------------- | ------------------------------------------------------------------------ | ----------------------------------------------------------------------------------------------------------------------------------- |
| `howItWorks.steps.check.title`      | `nha` (my)                          | `nha` is Santiago-marked; the alternatives are not island-neutral either | Dropped the possessive: **"Verifika Kriolu"**. Loses the warmth of "my Kriolu" — flagging in case you'd rather take the dialect hit |
| `docsBand.articles.translateFirst`  | `purmeru` / `primeru` (first)       | the two forms split by island                                            | Dropped "first": **"Traduzi un dokumentu kompletu"**                                                                                |
| `tools.supporting.vscodePapia.name` | `stenson` / `ekstenson` (extension) | no confident ALUPEC form; would have been a coinage                      | Named the product only: **"VS Code"**, with the word "extension" absent. The description still says what it is                      |
| `docsBand.articles.translateFirst`  | `di kabu a rabu`                    | idiom is PT-derived and not clearly current in Kriolu                    | **"kompletu"**                                                                                                                      |

---

## ⚠️ Finding: `é` in existing shipped copy

`docsBand.contribute.heading` — **"Kriolu é nos. Nu skrebe."** — is already Kriolu on the live
English landing page, and I carried it over verbatim rather than re-drafting reviewed copy.

The acute accent on **`é`** is worth your check: per the project's own notes, `e` is the copula
and accented `é` is a known Portuguese-interference shape. The ALUPEC linter did **not** flag it
(it has no rule for acute accents on `e`), so if this is wrong, it is wrong in a way the tooling
currently cannot catch — on the landing page, since spec 063.

Not changed here: `content.ts` warns that this copy was reviewed for Kriolu correctness and
should not be edited without a check. This is that check being requested. Candidate for the
`kriolu-code-auditor` skill.

---

---

## Added after T-03 — strings written during Waves C and D

These four were **not** in the T-03 draft you reviewed. They were written while rewiring
components that turned out to carry copy the catalog did not yet cover, so they have had the
linter but not your eyes. Same lint result (0 errors); same caveat (register unchecked).

| Key                  | English              | Kriolu                      |                                                             |
| -------------------- | -------------------- | --------------------------- | ----------------------------------------------------------- |
| `a11y.skipToContent` | Skip to main content | Salta pa konteudu prinsipal | screen-reader / keyboard only; never seen by a pointer user |
| `footer.privacy`     | Privacy              | Privasidadi                 | ⚠️ an adaptation I chose, not one I verified against usage  |
| `nav.openMenu`       | Open menu            | Abri menu                   | phone disclosure; `aria-label` **and** tooltip              |
| `nav.closeMenu`      | Close menu           | Fitxa menu                  | `fitxa` ← _fechar_, using the `tx` digraph                  |

`footer.privacy` is the one I would look at first: it is a bare noun with no sentence around it
to disambiguate, and it labels a legal page.

## Added after T-03 — mobile nav drawer

One more key, added when the phone disclosure became a side drawer. A drawer is a dialog and
needs an accessible name of its own, separate from the `openMenu`/`closeMenu` strings on its
trigger.

| Key             | English | Kriolu |                                                      |
| --------------- | ------- | ------ | ---------------------------------------------------- |
| `nav.menuLabel` | Menu    | Menu   | drawer `aria-label`; announced, never seen on screen |

I chose to **reuse the existing word rather than invent one.** "Navigation" would have wanted
something like _navegason_, which is an adaptation I have no usage evidence for — and this
string is a bare noun with no surrounding sentence to disambiguate it, the same trap flagged
above for `footer.privacy`. `menu` is already carried by `nav.openMenu` / `nav.closeMenu`, so
this adds no new vocabulary. If _navegason_ (or another form) is right here, it is a one-word
change in both catalogs.

Also note `localeSwitcher.en` / `localeSwitcher.kea` are **deliberately identical in both
catalogs** ("English" / "Kriolu") — a language names itself in its own language, so these must
not be translated.

## What I could not verify

- **Register.** Whether this reads as natural Kriolu or as translated-from-English Kriolu. The
  `hero.lead` and `howItWorks.sub` are the longest and least certain.
- **`tras di bu kosta`** for "behind your back" — a literal calque; may not carry the idiom.
- **Verb aspect.** I used bare `ta` habituals throughout; whether some of these want a different
  marker is a judgment I can't make from the wordlist alone.
