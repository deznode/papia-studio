# Kriolu Copy Review Sheet (T-03)

> ## ✅ Reviewed 2026-08-11 — merge gate closed
>
> Joaquim (native speaker) reviewed the full catalog over two passes. **31 strings changed.**
> The tables below are the **pre-review draft** and no longer match what ships — read
> [Review outcome](#review-outcome-2026-08-11) at the end of this sheet for the
> corrections and the reasoning. Do not cite the draft tables as current copy.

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

---

# Review outcome (2026-08-11)

Reviewed end to end with Joaquim over two passes. Every ⚠️ above was resolved, plus grammar
defects the draft did not flag. **31 strings changed** across `kea.json`, `en.json`, and
`content.ts`.

## Pass 1 — rulings, general rules rather than one-off edits

| Ruling                                                                                    | Applied to                                                      |
| ----------------------------------------------------------------------------------------- | --------------------------------------------------------------- |
| Object clitics take **no hyphen**; the 2sg object is **`bu`**, not `u`                    | `djuda-u`→`djudabu`, `djuda-nu`→`djudanu`, `manda-nu`→`mandanu` |
| `Le-l na ingles` → **`Le na ingles`** — clitic dropped, not merged                        | `docsFallback.link`                                             |
| **`midjora`**, not `medjora`                                                              | `docsBand.contribute.eyebrow`                                   |
| **`koriji`** — plain `j`. The `j`→`dj` rule was over-applied                              | `koridjidu`→`korijidu`, and `sudjiri`→**`sujiri`**              |
| **`konsertu` is not the word for "fix."** Use **`koreson`**                               | 3 sites                                                         |
| **`ta` + past participle is not a Kriolu passive.** Rewrite as active                     | 6 sites                                                         |
| **`seis` is correct for "six."** The linter demo was asserting a rule that does not exist | `content.ts` demo pair                                          |

`djuda`, `djobe`, `djunta`, `djuntu`, `trabadju`, `fidju` keep `dj` — real Kriolu forms,
not the `j`→`dj` rule firing.

## Answers to the draft's open questions

| Draft asked                          | Answer                                                                                                  |
| ------------------------------------ | ------------------------------------------------------------------------------------------------------- |
| `djobe` vs `buska` for "look up"     | **`djobe`** stands                                                                                      |
| `menus di` for "under/less than"     | stands                                                                                                  |
| `IA` vs leaving `AI`                 | **`IA`** stands                                                                                         |
| `di grasa` for "free"                | stands                                                                                                  |
| `konsertu` "also means concert"      | worse than flagged — it is simply not the word. → `koreson`                                             |
| `tras di bu kosta` calque            | replaced with **`sen bu sabe`**                                                                         |
| `é` in `docsBand.contribute.heading` | **confirmed wrong.** → `e`                                                                              |
| `nha` dropped from "Check my Kriolu" | possessive restored as **`bu`** — `Verifika bu Kriolu`, matching the second person used everywhere else |

## Changes not covered by a ruling above

Found reading the catalog; each is a grammar or consistency defect, not a preference.

| Key                                            | Fix                                                                       | Why                                                                                                                                     |
| ---------------------------------------------- | ------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------- |
| `nav.howItWorks`                               | `Modi ki e ta funsiona` → `Modi ki **el** ta funsiona`                    | `e` is the copula; the 3sg subject pronoun is `el`. The catalog already wrote `ki el ta soa` correctly — this was the odd one out       |
| `hero.lead`                                    | `ortografia **ki** fazedu` → `ortografia fazedu`                          | `ki` opened a relative clause with no verb in it                                                                                        |
| `hero.lead`                                    | `di **manera** ki` → `di **modi** ki`                                     | `modi` is used in `nav` and the orthography header; `manera` was the outlier                                                            |
| `hero.lead`                                    | `tudu **nos** ta partilha` → `tudu **nu** ta partilha`                    | subject position takes the clitic `nu`, not tonic `nos`                                                                                 |
| `hero.reassurance`, `tools.featured.papia-asr` | `navigador` → `navegador`                                                 | from `navega`; `navigador` was an English-shaped spelling                                                                               |
| `howItWorks.steps.check.body`                  | `purtuges **i** konflitu…` → `purtuges, konflitu… — **tudu** grupadu`     | a three-NP list took clause-level `i`. Dropped the conjunction rather than stack a second `ku` beside the one already inside the phrase |
| `tools.featured.skrebe.action`                 | `Kumesa skrebe` → `Kumesa **ta** skrebe`                                  | `kumesa` takes `ta` before its complement verb                                                                                          |
| `tools.featured.skrebe.secondaryAction`        | `Volta di 60 sugundu` → `**Un** volta di 60 sugundu`                      | bare `Volta` read as "return of 60 seconds"                                                                                             |
| `tools.supporting.papia-cli`                   | `**Faze** linter … **di** terminal` → `**Pasa** linter … **na** terminal` | "do linter" is not idiomatic                                                                                                            |
| `docsBand.articles.setupByok`                  | `bu **propi** txavi` → `bu txavi`                                         | `propi` was redundant with `bu`                                                                                                         |
| `orthography.rules.coracao`                    | `ka ten ç, ka ten ã` → `ka ten ç **nen** ã`                               |                                                                                                                                         |
| `orthography.rules.peixe`                      | `letra x **ta da son** sh` → `letra x **ten son di** sh`                  | resolves the draft's ⚠️                                                                                                                 |
| `orthography.rules.obrigado`                   | `na fin u, **i ka** o` → `na fin u, **nunka** o`                          | parallels the `chuva` rule's `nunka`; `i ka o` read awkwardly                                                                           |

## Two defects that predate this spec

Both were in shipped English-page copy since spec 063 and became visible only because
the copy is now Kriolu:

1. **`Kriolu é nos. Nu skrebe.`** ships in **`en.json` too**, and in
   `docs/skrebe/10-product/branding.md`. All three fixed. The ALUPEC linter has **no rule
   for an acute accent on the copula `e`**, which is why it survived T-03's lint run —
   worth a `kriolu-code-auditor` follow-up.
2. **The linter demo asserted a rule that does not exist.** It claimed the glossary prefers
   `sais` over `seis` for "six". `seis` is correct — and the page then broke its own claimed
   rule two sections later by writing "Seis ferramenta" in `studio.sub`. Replaced with a
   genuine Kriolu→Kriolu pair, `dispos` → `dipos`, over a new sentence
   ("Nu ta kume katxupa dispos di trabadju."). `dipos` is the form the rest of the catalog
   already uses, so the page now obeys its own demo.

## Pass 2 — vocabulary

A second read of the rendered page. These are word choices, not grammar; each was wrong in a
way the linter passes silently.

| From         | To                                                        | Sites |
| ------------ | --------------------------------------------------------- | ----- |
| `ferramenta` | **`feramenta`** — single `r`                              | 5     |
| `risibi`     | **`resebe`**                                              | 2     |
| `riviza`     | **`reviza`**                                              | 1     |
| `txavi`      | **`txabi`**, and "API key" takes `di`: **`txabi di API`** | 2     |
| `skolha`     | **`eskolha`**                                             | 1     |
| `skrita`     | **`skrebedu`**                                            | 1     |
| `o` ("or")   | **`ou`**                                                  | 1     |

**`txabi` is the only v→b flip.** Asked explicitly about `voz`, `prova`, `grava`/`gravason`,
and `volta`: **none of them change.** `reviza` keeps its `v` in the same breath as `txavi`
losing one, so this is lexical — never apply v→b as a rule.

Rewrites from the same pass:

| Key                           | From                         | To                                 | Why                                                                                        |
| ----------------------------- | ---------------------------- | ---------------------------------- | ------------------------------------------------------------------------------------------ |
| `howItWorks.steps.paste.body` | `O kumesa na Kriolu`         | `Bu pode tanbe kumesa na Kriolu`   | the bare imperative opening did not sound right; naming the subject makes it an invitation |
| `orthography.footerNote`      | `tudu kuatru`                | `tudu kuatru **regra**`            | see below                                                                                  |
| `hero.lead`                   | `— voz, skrita, ku un lista` | `— **papia, skrebe**, ku un lista` | the noun list wanted the two acts, which are also the studio's own verb names              |
| `docsBand.contribute.body`    | `Sujiri un skrita`           | `Sujiri un **koreson**`            | `skrita`→`palavra` would have collided with the very next clause, `djunta un palavra`      |

`raskunhu` was questioned and **kept** — attested at confidence 1.0 and already consistent
across all four sites.

### `kuatru` had no visible antecedent

"Skrebe ta marka tudu kuatru enkuantu bu ta skrebe." raised the question _which four?_

`OrthographyCard.tsx:44-54` renders the four pairs as absolutely-positioned panes at
`opacity-0` with staggered `animationDelay` — **only one pair is on screen at a time.** The
sole thing naming a count is the 11px mono `4 regra` in the card's top-right corner. The
English ("underlines all four as you type") has the identical weakness, so this is inherited,
not introduced by translation. Fixed by naming the noun: `tudu kuatru regra`.

## Follow-ups, not done here

- `src/eval/proofread/pairs.json` uses `djuda-nu` / `djuda-m`. Correcting them shifts the
  spec-067 proofread baseline, which is deliberately red at 5/12. Needs its own issue.
- `docs/skrebe/article.md:31` uses hyphenated `djuda-bu`. Pre-existing, outside this branch.
- Left alone, low stakes: `tools.audiences.Translators` = `Tradutor` (singular for a plural
  English chip); `nav.howItWorks` says `funsiona` where `hero.secondaryCta` says `trabadja`
  for the same idea.
