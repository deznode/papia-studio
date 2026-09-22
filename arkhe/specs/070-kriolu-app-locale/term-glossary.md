# Term glossary — Kriolu renderings for the Skrebe app surface

**Spec:** 070-kriolu-app-locale · **Task:** T-05 · **Status:** **RULED** by Joaquim 2026-08-27 — drafting may start
**Unblocks:** T-11 (Wave 2a `kea.json`), T-16 (Wave 2b), T-18 (Wave 2c)

> **Binding.** Every form below marked SETTLED or RULED is the form Waves 2a, 2b and 2c draft
> against. A drafter who wants a different word changes this file first, so the change is
> visible in one diff rather than distributed across three reviews.

---

## What this file is for

649 strings are about to be drafted into Kriolu across three waves and three separate
reviews. Without a fixed term list, _paragraph_ acquires one rendering in Wave 2a, another
in Wave 2b, and a third in Wave 2c — and because each wave is reviewed as its own diff, **no
single diff ever shows the divergence.** That failure is invisible at review time and
expensive afterwards.

So the terms are settled here, once, before drafting starts.

**This file is not normative policy.** It does not go in `papia.glossary.json`; it is a
spec artifact governing how _Skrebe's own interface_ is written. It says nothing about how a
user's documents should be translated.

---

## Method, and one thing that did not work

Three sources fed this list, in descending order of authority:

1. **Shipped `kea.json`** (spec 068, 86 strings, reviewed by Joaquim 2026-08-11). Where a
   term already appears in reviewed copy, it is settled and quoted here verbatim. This is the
   strongest evidence available and it covers 8 of the 12 required terms.
2. **Recorded rulings** — the general rules Joaquim stated during that review (clitics, `j`
   vs `dj`, the passive prohibition, v→b being lexical, and a list of words that lint clean
   but are simply wrong).
3. **The empirical string inventory** — every copy-bearing string in the 86 files, counted by
   how many files it appears in. That count, not intuition, decided which terms beyond the
   required 12 earn an entry.

**What did not work: the project's own wordlist.** `alupec-wordlist.json` is 3,198 entries of
everyday speech and carries essentially no interface vocabulary. Querying it for these terms
returns actively misleading results:

| Term      | What the wordlist returns      | Why it is wrong                               |
| --------- | ------------------------------ | --------------------------------------------- |
| Save      | `disroka`, `popa`              | "Save" as in _rescue_ — not storing a file    |
| Accept    | `dimiti`                       | Actually _dismiss / resign_                   |
| Reject    | `ngeta`, `rajeta`, `rikiza`    | Attested, but rural badiu register            |
| Problem   | `nkrenka`, `kastigu`, `xatisa` | "Problem" as in _trouble_, not a lint finding |
| Panel     | `ekran`, `vidrasa`, `reidi`    | Screen / windowpane / mosquito screen         |
| Paragraph | _no entry_                     | —                                             |
| Document  | _no entry_                     | —                                             |

**Do not wire the wordlist into this decision later.** It is the right source for the words a
translator looks up and the wrong source for the words a toolbar uses. Recording this so the
mistake is made once.

---

## How to read an entry

- **SETTLED** — already in reviewed, shipped copy. Quoted with its source string. Use as-is.
- **RULED** — no precedent existed; Joaquim ruled on 2026-08-27. Binding, with the rejected
  alternatives kept so the choice is auditable rather than merely recorded.
- **RULING NEEDED** — none remain. All twelve are closed.

Every proposed form has been checked against the ALUPEC linter (see Verification, below).
A clean lint says the orthography is legal and says **nothing** about whether the word is
right — which is exactly why this file needs a human.

---

## Tier 1 — the twelve required terms

### 1. paragraph → `paragrafu` · SETTLED

> `howItWorks.heading`: "Tres pasu, **un paragrafu** di kada bes"

The proofread surface is paragraph-addressed throughout ("Matches for this paragraph",
"Place the cursor inside a paragraph first.", "Source and target have different paragraph
count"), so this term carries more weight than its frequency suggests.

### 2. proposal → `proposta` · RULED 2026-08-27

The reviewable unit produced by a proofread run — "Accept all proposals", "All proposals
resolved.", "2 proposals", "Proposal accepted".

**Recommended: `proposta`.** The obvious alternative, `sujeston` (from `sujiri`, which
Joaquim kept), is **already spoken for**: `kea.json` uses "Sujiri un koreson" for _Suggest a
fix_, which is the dictionary-suggestion flow. Proofread proposals and dictionary suggestions
are different objects living in different panels; collapsing them onto one Kriolu noun would
lose a distinction the English UI makes.

**Ruled: `proposta`, plural invariant.** "2 proposals" → **`2 proposta`**. The numeral carries
the count, so the noun is not marked.

⚠️ **This binds T-10's ICU `plural` blocks.** The `one` and `other` categories take the _same_
noun form. A drafter who writes `propostas` in the `other` branch — because that is what a
plural branch looks like in English and Portuguese — is reproducing Portuguese. The branch
still exists (ICU requires the category); only the noun stays unchanged.

### 3. glossary → `glosariu` · SETTLED

> `howItWorks.steps.check.body`: "konflitu di **glosariu**"
> `glossaryPrefers`: " · **glosariu** ta prifiri "

### 4. dictionary → `disionariu` · SETTLED

> `tools.supporting.dictionary.name`: "**Disionariu**" · `verbs.dictionary.eyebrow`: "**DISIONARIU**"

### 5. panel → `painel` · SETTLED, but see the trap below

> `howItWorks.steps.draft.body`: "Kriolu ta entra na **painel** di direita"

The seven dockable right-rail surfaces: Issues, Proofread, History, Glossary, Dictionary,
Review Log, Translation Memory (`PANEL_LABELS`, `panel-companions.ts:48`).

**Trap 1 ruled: `painel` covers _pane_ as well.** The shipped landing string above describes a
split-view _pane_, and under this ruling it is correct as written — no tightening pass is owed.
The cost of the merge is stated in Trap 1; read it before drafting the split-view strings.

### 6. draft → `raskunhu` (noun) / `faze un raskunhu` (verb) · SETTLED

> `verbs.skrebe.line`: "**Faze un raskunhu** di ingles" · `howItWorks.steps.draft.title`: "**Faze un raskunhu**"

Explicitly kept by Joaquim after being questioned. "AI Draft" (the button) → **`Raskunhu di
IA`**; `IA` was also explicitly kept.

### 7. document → `dokumentu` · SETTLED

> `howItWorks.steps.paste.body`: "**dokumentu** na un lingua so e normal"
> `docsBand.articles.translateFirst`: "Traduzi un **dokumentu** kompletu"

### 8. issue → `Problema` · RULED 2026-08-27

One linter or glossary finding. "No issues found.", "3 of 40 issues", "Dismiss issue", and
the panel label "Issues" with a severity-coloured count badge.

**Ruled: `problema`**, panel label **`Problema`** — transparent, and short enough to sit
beside an icon in the strip.

**No accent.** `prubléma` was on the table and was not taken; the acute does not belong here.
The wordlist's `problema` record is `confidence: 0.0` and mistyped `adj` — a bad record, and
this ruling supersedes it rather than inheriting from it.

**Rejected:** `Kuza pa koriji` ("things to fix"), which matches the panel's own stated purpose
(`COMPANION_REASONS.issues` is literally "See what to fix") but is too long for a strip label.
`nkrenka` / `kastigu` / `xatisa` all mean _trouble_ rather than _finding_ and do not fit a lint
result.

### 9. accept → `aseita` · SETTLED (verb), participle needs a check

> `docsBand.contribute.body`: "Kada koreson **aseitadu** ta volta pa lista di palavra partilhadu"

The adjectival participle `aseitadu` is already shipped and reviewed, so "Correction
accepted" → **`Koreson aseitadu`** follows directly.

**Ruled: the bare status chips are `Aseitadu` / `Rejeitadu`.** The shipped adjectival
participle extends to the unattached chip in `ReviewEventRow`, where there is no noun to agree
with.

**Rejected:** `Aseitu` / `Rejeitu` (shorter, but breaks with the shipped form), `Bu aseita` /
`Bu rejeita` (active with a named subject, too long for a chip), and `Sin` / `Nau` (loses which
action was taken). `seta` — Accept, verb, wordlist confidence 1.0 — was considered and not
taken: `aseita` has shipped copy behind it and pairs with `rejeita` in entry 10.

### 10. reject → `rejeita` · RULED 2026-08-27

**Ruled: `rejeita`**, chiefly because it pairs morphologically with `aseita`, and these
two words sit next to each other as buttons: `[Aseita tudu]` / `[Rejeita tudu]`. A pair drawn
from different roots reads as two unrelated actions rather than one choice.

Plain `j`, not `dj` — same pattern as `koriji` and `sujiri`.

**Rejected:** `ngeta` / `rajeta` / `rikiza` are attested at confidence 1.0 but marked _badiu_,
and this catalog is neutral-dialect. `nega` and `rekuza` are _refuse_ and _deny_ — closer to
declining a request than to discarding a suggestion. `dexa` ("leave / let go") is discard-shaped
and dialect-neutral but loses the `aseita`/`rejeita` symmetry, which is the whole point.

### 11. save → `garda` · SETTLED

> `howItWorks.sub`: "nu ka ta **garda** nada na servidor"

Explicitly not `disroka` or `popa`, which are save-as-_rescue_ (see Method).

⚠️ **"All changes saved" is a passive and needs care — see Trap 2.**

### 12. undo → **there is no Undo command in this UI** · RULED 2026-08-27

This is the most important finding in the file, and it changes what the entry should be.

I searched for an Undo affordance and found none — no button, no menu item, no shortcut
label. Every occurrence of "undo" in the app is the **participle inside a destructive-confirm
warning**:

| String                                                                      | Where                              |
| --------------------------------------------------------------------------- | ---------------------------------- |
| "This action cannot be undone."                                             | `Home.tsx:398`                     |
| "Source pane content will be permanently deleted. This cannot be undone."   | `editor/[id]/page.tsx:3718`        |
| "This permanently deletes all N stored translations. This can't be undone." | `TranslationMemoryPanel.tsx:269`   |
| "…always undo this action."                                                 | `RestoreDialog.tsx:50`             |
| "…undone."                                                                  | `VersionHistoryPanel.tsx:242`      |
| "Delete all stored translations. This cannot be undone."                    | `TranslationMemorySection.tsx:170` |
| "Removes corrections + community words. Cannot be undone."                  | `BulkPane.tsx:130`                 |
| "Corrections in other collections are unaffected. This can't be undone."    | `DictionaryWorkbench.tsx:855`      |

So what needs ruling is **a fixed phrase, not a verb** — and it is the phrase standing
between a user and eight irreversible actions, which makes it the highest-consequence
sentence in the whole catalog.

**Ruled: `Ka ta pode disfazedu.`**

This is the fixed phrase for all eight destructive dialogs listed above. Use it **verbatim**;
do not paraphrase it per dialog. A user meets this sentence eight times in the product, and
eight variants of it would read as eight different warnings.

⚠️ **This ruling narrows Trap 2, deliberately.** `disfazedu` is `ta` + participle — the shape
the 2026-08-11 review rejected in `ta publikadu` / `ta skrebedu` / `ta mostradu`. The
contradiction was put to Joaquim explicitly on 2026-08-27 and the form was kept. The
distinction that survives is:

- **Banned** — the verbal passive with a _suppressed human agent_, where an active sentence
  naming the subject was available. "Changes are saved", "your work is published". Somebody
  saves; somebody publishes; say who.
- **Licensed here** — an _impersonal modal statement about an action's reversibility_. There is
  no agent to name, because nobody undoes it. That is why this one phrase reads differently
  from the constructions the rule was written against.

**Drafters: this is a licensed exception for one fixed phrase, not a general permission.**
Trap 2 stands everywhere else — `ta gardadu`, `ta rejeitadu`, `ta rezolvidu`, `ta mostradu`
remain wrong. If you find yourself reaching for a second `-du` passive, you are outside the
exception.

**Rejected:** `Ka ten volta.` ("there is no going back", active and idiomatic) and
`Bu ka ta pode disfaze es.` (active with named subject, matching the reviewed
"Nu ka ta publika nada" pattern). Both were offered; neither was taken.

If a real Undo command is ever added, the verb would be **`disfaze`** — but nothing in this
catalog needs it today.

---

## Tier 2 — recurring terms

Not required by T-05, but each of these appears in **four or more** of the 86 copy-bearing
files. Left unsettled, they diverge exactly the way the required twelve would.

| English            | Kriolu                | Status  | Evidence / note                                                                                                                                                          |
| ------------------ | --------------------- | ------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| fix, correction    | `koreson`             | SETTLED | Joaquim's ruling: `konsertu` → `koreson`. "koreson rapidu", "Sujiri un koreson"                                                                                          |
| word               | `palavra`             | SETTLED | `kea.json`, 4 occurrences                                                                                                                                                |
| word list          | `lista di palavra`    | SETTLED | `kea.json`, 4 occurrences                                                                                                                                                |
| open / close       | `abri` / `fitxa`      | SETTLED | "Abri menu", "Fitxa menu", "Abri Skrebe"                                                                                                                                 |
| translate          | `traduzi`             | SETTLED | "Traduzi un dokumentu kompletu"                                                                                                                                          |
| translated         | `traduzidu`           | SETTLED | `docsFallback.body`: "inda ka sta traduzidu"                                                                                                                             |
| monolingual        | `na un lingua so`     | SETTLED | `kea.json` already says "dokumentu **na un lingua so** e normal"                                                                                                         |
| bilingual          | `na dos lingua`       | RULED   | Counterpart to the settled monolingual phrase. **`lingua` unmarked** — not `linguas`. `bilingi` rejected: breaks symmetry with the settled wording                       |
| suggest            | `sujiri`              | SETTLED | Kept by Joaquim; plain `j`                                                                                                                                               |
| proofread          | `Reviza`              | RULED   | See Trap 3 — paired with `Registu di koreson` for Review Log                                                                                                             |
| translation (noun) | `traduson`            | RULED   | Regular `-ção` → `-son`, consistent with `koreson` / `gravason`                                                                                                          |
| source / target    | `ingles` / `Kriolu`   | RULED   | **Name the languages wherever the string allows it.** Fall back to `orijinal` / `traduson` only where the string must stay language-agnostic                             |
| change (noun)      | `mudansa`             | RULED   | `muda` is attested conf 1.0 as the verb; the noun is not attested                                                                                                        |
| delete             | `apaga`               | RULED   | Grounded in `apagador` (eraser). `disprega` / `distampa` are physical removal                                                                                            |
| version            | `verson`              | RULED   | No precedent                                                                                                                                                             |
| history            | `istoriku`            | RULED   | No precedent. Panel label "History"                                                                                                                                      |
| translation memory | `memoria di traduson` | RULED   | No precedent. Panel label, and "All memory"                                                                                                                              |
| entry              | `entrada`             | RULED   | "Add glossary entry", "Delete this entry"                                                                                                                                |
| collection         | `koleson`             | RULED   | Near-homograph with `koreson` **accepted** — see Trap 4                                                                                                                  |
| settings           | `konfigurason`        | RULED   | Verb `konfigura` already shipped: "Konfigura bu txabi di API"                                                                                                            |
| folder             | `pasta`               | RULED   | No precedent                                                                                                                                                             |
| import / export    | `importa` / `esporta` | RULED   | Both **keep** the initial vowel, following the `eskolha` precedent — see Trap 5                                                                                          |
| untitled           | `Sen titulu`          | DEFAULT | ⚠️ **Not ruled.** Joaquim: "it is just a placeholder." `Sen titulu` adopted by default; syncopation (`Sen titlu`) left open. Safe to change without re-opening this file |

All fourteen RULED rows were decided by Joaquim on 2026-08-27 in one sitting, alongside the
Tier 1 twelve — which is the point of the file: one reviewer, one pass, one set of terms for
all three waves.

**Dialect names stay as proper nouns**, unchanged: Badiu (Sotavento), Sanpajudu (Barlavento).

---

## Standing traps

Five places where a reasonable choice quietly breaks something. **All five were ruled on
2026-08-27.** Each keeps its original analysis, because the ruling is only auditable next to
the cost it accepted.

### Trap 1 — `panel` and `pane` · RULED: one word, `painel`, for both

The UI distinguishes them sharply:

- **panel** — a dockable right-rail surface. "Collapse panel", "Toggle Proofread panel".
- **pane** — one half of the split view. "Add a Kriolu translation pane", "Remove the English
  source pane?", "Remove pane".

"Remove pane" and "Collapse panel" are different actions on different objects. If both become
`painel`, the two become indistinguishable.

Worse: **the reviewed landing string already uses `painel` for what the app calls a _pane_** —
"Kriolu ta entra na painel di direita" describes the split view's right half, not a dockable
panel.

**Ruled: `painel` for both.** The collision is accepted, not overlooked — it was put with its
cost and taken anyway.

Two consequences drafters must know:

1. **The shipped landing string is correct as written.** "Kriolu ta entra na painel di direita"
   needs no tightening pass. That debt is cancelled.
2. **`Remove pane` and `Collapse panel` are no longer distinguishable by their noun.** Where
   both objects appear in the same view, disambiguate with the _verb and the object's own
   name_ rather than by inventing a second noun — "Tira painel di ingles" (remove the English
   pane) against "Fitxa painel" (collapse the panel). Do not reach for `ladu` or `banda` in one
   string to fix a local ambiguity; that reintroduces the split this ruling closed, in one
   place only, which is worse than the collision.

**Rejected:** `ladu` for pane (already in reviewed copy compatibly — "un linter na bu **ladu**"),
`banda` for pane, and reassigning `painel` to _pane_ with a new word for the seven dockable
panels.

### Trap 2 — the passive participle keeps reappearing, and it is banned — with one licensed exception

Joaquim's rule: **`ta` + past participle is not a Kriolu passive.** `ta publikadu`, `ta
skrebedu`, `ta mostradu` are all wrong; rewrite active and name the subject.

The app surface is full of exactly this construction:

- "All changes saved" · "How often changes are saved automatically"
- "Correction accepted" · "Correction rejected" · "Proposal accepted"
- "All proposals resolved." · "Applied fix"
- every "cannot be undone" in Trap-12's table

An **adjectival** participle attached to a noun is fine — "Kada koreson **aseitadu**" is
shipped and reviewed. What is banned is the `ta` + participle **verbal** passive. Drafters in
Waves 2a–2c must not mechanically extend the shipped `aseitadu` pattern into `ta gardadu`,
`ta rejeitadu`, `ta rezolvidu`.

⚠️ **One exception, ruled 2026-08-27: `Ka ta pode disfazedu.`** — the fixed "cannot be undone"
phrase (Tier 1 entry 12). Joaquim was shown that it is the banned construction and kept it. The
line the ruling draws:

|              |                                                                                                                                                                                     |
| ------------ | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **Banned**   | Verbal passive with a _suppressed human agent_, where an active sentence naming the subject was available — "changes are saved", "your work is published". Somebody saves; say who. |
| **Licensed** | The one fixed phrase `Ka ta pode disfazedu.`, an _impersonal modal statement about reversibility_. No agent exists to name, because nobody undoes it.                               |

**This does not generalise.** `ta gardadu`, `ta rejeitadu`, `ta rezolvidu`, `ta mostradu`
remain wrong. A second `-du` passive appearing anywhere in Waves 2a–2c is outside the
exception, and reviewers should treat it as a finding.

**This is not checkable by the linter.** Every wrong form above lints clean — and so does the
licensed one, which is exactly why the boundary has to be written down rather than enforced.

### Trap 3 — `proofread` and `review` · RULED: `Reviza` / `Registu di koreson`

- **Proofread** — the AI spelling/grammar pass. A command, a panel, and a set of proposals.
- **Review** — the human accept/reject audit trail. "Review Log", "Needs review", `ReviewEventRow`.

`reviza` is the natural word for both, and they appear as two separate icons in the same
panel strip. They cannot share a label.

**Ruled:** Proofread → **`Reviza`**; Review Log → **`Registu di koreson`** ("record of
corrections"), which is also literally what the panel lists. The two strip icons now carry
labels that share no word.

**Rejected:** `Istoriku di desizon` for Review Log (accurate, but collides with `istoriku` =
history, which is its own panel), flipping Proofread to an agent noun `Korijidor`, and
disambiguating Proofread as `Reviza ALUPEC` with a bare `Registu`.

### Trap 4 — `koleson` and `koreson` differ by one letter · RULED: collision accepted

"Collection" (`koleson`) and "correction" (`koreson`) both appear in the Dictionary workbench,
sometimes in the same sentence: "Corrections in other collections are unaffected."

**Ruled: `koleson` stands.** The regular `-ção` → `-son` derivation is kept, consistent with
`koreson` and `gravason`; readers disambiguate from context. `grupu`, `lista` and `konjuntu`
were offered as distinct alternatives and declined.

**What this asks of drafters.** The near-homograph is now a known hazard, not a defect. In the
handful of strings where both nouns land together, prefer restructuring the sentence over
stacking them — name the collection rather than saying "other collections" where the string
allows it. `DictionaryWorkbench.tsx:855` ("Corrections in other collections are unaffected.
This can't be undone.") is the specific string to write carefully; it is also one of the eight
carrying the Tier 1 entry-12 phrase.

### Trap 5 — import/export initial vowels · RULED: `importa` / `esporta`

Kriolu drops the initial vowel in some Portuguese borrowings and keeps it in others, and this
is lexical: `skrebe` (escrever) drops it, but `eskolha` — Joaquim's explicit correction of
`skolha` — keeps it. The cells were left blank rather than guessed, because nothing derives the
answer. Both verbs appear across six files ("Import dictionary", "Import glossary", "Export
Markdown", "Export failed").

**Ruled: `importa` / `esporta`** — both **keep** the initial vowel, following the `eskolha`
precedent rather than the `skrebe` one.

**Rejected:** `sporta` (dropping it on the export side only), `inporta` (writing the nasal as
spoken), and sidestepping the borrowings with native `traze` / `manda`.

---

## Rulings — Joaquim, 2026-08-27

All twelve requested rulings are closed. This table is the authority; the entries above carry
the reasoning.

| #   | Question                                                              | Ruling                                                                               |
| --- | --------------------------------------------------------------------- | ------------------------------------------------------------------------------------ |
| 1   | "This cannot be undone." — fixed phrase for eight destructive dialogs | **`Ka ta pode disfazedu.`** — verbatim, every dialog. Narrows Trap 2; see entry 12   |
| 2   | Trap 1 — `painel` = panel or pane?                                    | **`painel` for both.** Collision accepted; landing string is correct as shipped      |
| 3   | issue                                                                 | **`problema`**, panel label **`Problema`**. No accent                                |
| 4   | proposal + plural                                                     | **`proposta`**, plural **invariant** — "2 proposta"                                  |
| 5   | reject                                                                | **`rejeita`** — pairs with `aseita`                                                  |
| 6   | Trap 3 — Proofread vs Review Log                                      | **`Reviza`** / **`Registu di koreson`**                                              |
| 7   | Trap 4 — does `koleson` move?                                         | **No.** `koleson` stands beside `koreson`                                            |
| 8   | Trap 5 — import / export                                              | **`importa` / `esporta`** — both keep the initial vowel                              |
| 9   | Bare "Accepted" / "Rejected" chips                                    | **`Aseitadu` / `Rejeitadu`**                                                         |
| 10  | bilingual                                                             | **`na dos lingua`** — `lingua` unmarked                                              |
| 11  | Remaining Tier 2 RULING rows                                          | **All accepted as proposed**, plus source/target → name the languages where possible |
| 12  | Revisit anything SETTLED?                                             | **No — all eight Tier 1 SETTLED terms stand**                                        |

### The two rulings that went against the recommendation

Recorded because a file that only preserves the recommendations it got is not a record of a
review.

**Ruling 1 (`Ka ta pode disfazedu.`)** was raised as contradicting Joaquim's own 2026-08-11
prohibition on `ta` + participle, offered three active alternatives, and kept anyway. Trap 2
was narrowed to describe the boundary that survives — suppressed-agent passive banned,
impersonal modal about reversibility licensed for this one phrase — rather than left to
contradict the catalog it governs.

**Ruling 2 (`painel` for both)** accepts a collision the file recommended against. It cancels
the tightening debt on the shipped landing string, and moves the burden to the split-view
strings, where "remove pane" and "collapse panel" must be told apart by verb and object rather
than by noun. Trap 1 says how.

### The one item not ruled

**`untitled`.** Joaquim: _"it is just a placeholder."_ Read as: not worth a ruling, rather than
`Sen titulu` being correct. It is adopted as the default so drafting is not blocked, marked
DEFAULT rather than RULED in the Tier 2 table, and may be changed later without re-opening
this file. The syncopation question (`Sen titulu` vs `Sen titlu`) stays open.

---

## Rulings — Joaquim, 2026-09-16 (T-13 session 2)

### Method: keep it simple — prefer the transparent borrowing

When a UI verb needs a Kriolu form, **prefer the plain borrowing a reader recognises at once**
(`Expandi`, `Fitxa`) over a rarer attested word chosen for precision (`Alarga` / `Diminui`
were offered for the sidebar and not taken). Same pattern as the ruled `Prifiri`. Absence
from the wordlist is not a reason to avoid such a borrowing.

### expand (sidebar) → `Expandi` · RULED

`sidebar.expand` and `header.openSidebar` are different controls — the first widens a
collapsed desktop rail, the second reveals the mobile drawer — and now read differently:

| Key                                     | Kriolu                            |
| --------------------------------------- | --------------------------------- |
| `sidebar.expand` / `expandShortcut`     | `Expandi barra lateral`           |
| `sidebar.collapse` / `collapseShortcut` | `Fitxa barra lateral` (unchanged) |
| `header.openSidebar`                    | `Abri barra lateral` (unchanged)  |

### "my Kriolu" → `nha Kriolu`, everywhere · RULED

`Check my Kriolu` is `Verifika nha Kriolu` at both sites. This **changed shipped, reviewed
Wave 1 copy** (`howItWorks.steps.check.title` was `Verifika bu Kriolu`) to match the app
header, rather than the other way round.

### Plurals: the counted noun is not marked · RULED (blanket)

Kriolu does not mark plural on a noun counted by a numeral. All 14 ICU plural messages keep
**identical `one` and `other` arms** (`# entrada`, `# palavra`, `# verson`, …), and so does
any new one. This is the recorded decision the spec's plural acceptance criterion asks for.
It also covers `issues.suggestions` / `issues.tooltipSuggestion`, both `Sujeston`.

### Folded in from earlier notes

- **`primeru`**, not `purmeru` — ruled 2026-09-13.
- The `-menti` pattern is **not** to be extended by coinage — ruled in session 1
  (2026-09-15), which is why `manualmenti` was dropped.

### automatic → `automatiku` / `automatikamenti` · RULED

Spelled with **`au-`**, not `o-`. Replaced `otomatiku` (`versionHistory.autoSave`:
`Garda automatiku`) and `otomatikamenti` (`translationMemory.emptyBody`). Session 1 let
`otomatikamenti` stand as a form; this ruling corrects its spelling. `automatikamenti` stays
the only `-menti` adverb in the catalog.

### `-adu` / `-idu` status words · RULED (family)

All 15 stay as drafted: `aprovadu`, `editadu`, `jeradu`, `kriadu`, `diskonhesidu`,
`ignoradu`, `importadu`, `rezultadu`, `aplikadu`, `atxadu`, `djuntadu`, `duplikadu`,
`saltadu`, `limpadu`, `paradu`. They are allowed as **status labels and as words describing a
noun** (`Segmentu aprovadu`, `Eru diskonhesidu`). This does not change Trap 2: `ta` + `-adu`
is still banned.

### Group 2 vocabulary · RULED (approved as drafted)

`verifikason` (check), `informason` (info), `navegason` (navigation), `atualizason` (update),
`aprovason` (approval), `fitxeru` (file), `komputador` (desktop / computer), `eventu` (event),
`ninhun` (no / none), `karega` (load), `nobu` (new), `barra lateral` (sidebar), `perde`
(lose, used for "will be deleted"), `mete` (insert), `segmentu` (segment), `eskolhe`
(pick / select).

`ninhun` and `karega` are unreliable entries in the word list. This ruling approves them
regardless.

### Stranded "from" → drop it · RULED

`splitView.addSourcePane` ("Add an English source pane to translate from") is
`Djunta un painel di ingles pa traduzi`. The trailing `di la` was dropped rather than
replaced. This follows _keep it simple_: when a trailing preposition only restates what the
sentence already says, leave it out.

### Group 3 borrowings · RULED (approved as drafted)

`tema`, `dialetu`, `uzuariu`, `ativu`, `disponivel`, `diskarega` (download), `klika`,
`kursor`, `edita`, `filtru`, `detalhi`, `nomi`, `termu`, `vista di kodigu` (source view),
`avizu` (warning), `kualidadi`, `ignora` (dismiss).

### "Add" on the split-view pill → `Adisiona` stays · RULED

`splitView.addSourceLabel` / `addTargetLabel` (the `+` pill) stay `Adisiona ingles` /
`Adisiona Kriolu`, even though the pill's tooltip (`addSourcePane` / `addTargetPane`) says
`Djunta un painel…`. The label and tooltip verbs differing is intentional, not drift.

### Group 4 common words · RULED

Approved as drafted: `kre`, `kes`, `te`, `antis`, `sai`, `fora`, `pidi`, `manten`, `serbi`,
`topu`, `ultimu`, `bedju`, `kuze`, `konsulta`, `perdel`, `djuntal`, `diferenti`, `atualiza`.
Four sites were questioned; one kept, three changed:

| Key                         | Was                             | Now                                                              |
| --------------------------- | ------------------------------- | ---------------------------------------------------------------- |
| `userMenu.signOut`          | `Sai`                           | `Sai` (kept — pairs with `Entra`)                                |
| `translationMemory.scope`   | `Alkansi di memoria`            | `Uza memoria di` (drops the uncommon `alkansi`)                  |
| `editor.proposalStale`      | `…pasa otu bes pa atualiza.`    | `…faze otu bes pa atualiza.`                                     |
| `editor.externallyModified` | `Algen muda {path} di fora — …` | `{path} muda fora di Skrebe — …` (no invented actor, no passive) |

With these, all 75 Part C word types in `wave-2a-review-session-2.md` are ruled.

---

## Rulings — Joaquim, 2026-09-17 (T-13 session 2, construction skim)

The 197 strings whose vocabulary was already approved were read for construction
(`wave-2a-review-session-2-skim.md`). Six flags were raised; all six ruled, 10 strings revised.

### `Es ta …` as a sentence opener → use the user as subject · RULED

`Es` opening a clause reads first as the 3pl pronoun "they". `translationMemory.clearMessage`
became `Bu ta apaga # traduson gardadu pa senpri.`, matching the sibling dialogs' `Bu ta
perde …`. **General rule:** a dialog body says what _the user_ does, not what "this" does.

### "Match" (translation memory) → `ki ta parse ku`, not `igual` · RULED

Memory matches are fuzzy, so `igual` ("the same") over-promises:

| Key                                    | Now                                                       |
| -------------------------------------- | --------------------------------------------------------- |
| `translationMemory.matchesHeading`     | `Traduson ki ta parse ku es paragrafu`                    |
| `translationMemory.noParagraphMatches` | `Ka ten traduson na memoria ki ta parse ku es paragrafu.` |
| `translationMemory.noMatches`          | `Ka ten nada ki ten “{query}”`                            |

### `nha` + plural noun → mark the plural · RULED

`nha` does not license a bare noun; only a preceding numeral does (2026-09-16 plural ruling).
`wordListPanel.tabMyWords` → **`Nha palavras`**, `searchMyWords` → `Djobe nha palavras…`,
`home.myDrafts` → **`Nha raskunhus`**. Consistent with `lista di palavras` (2026-09-15).

### `djobe` is a verb, not a noun · RULED

`Limpa djobe` for "Clear search" used the verb as a noun. Replaced by saying what the control
does: `home.clearSearch` → **`Mostra tudu`**, `translationMemory.clearSearch` → **`Apaga
testu`**, and `noMatchesHint` → `Tenta otu palavra, ou apagal pa odja tudu.` (clitic attached,
per `djuntal`).

### Stranded demonstrative → drop it · RULED

`panels.splitButton` was `Abri un painel na ladu di es`, ending on a bare `es`. Now
**`Abri otu painel na ladu`**. Same ruling as A5's `di la`: cut a trailing function word that
only restates the sentence.

### "No … yet" → one pattern, `Inda ka ten …` · RULED

`home.noContentYet` `Inda sen konteudu…` → **`Inda ka ten konteudu…`**, matching
`Inda ka ten verson` / `… traduson gardadu` / `… eventu`.

---

## Rulings — Joaquim, 2026-09-18 (Wave 2b, T-16 session 1)

The 17 drafting choices `wave-2b-context.md` ranked for review first. **3 revised, 14 kept.**

### Kept as drafted

| English                    | Kriolu                                                                     | Note                                                                                       |
| -------------------------- | -------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------ |
| register (formal/informal) | `Nivel di lingua`                                                          | Not `Registu` — that is the Review Log (`Registu di koreson`, Trap 3). Menu label and chip |
| glossary policy            | `Regra`                                                                    | `Kria regra`, `Regra nobu`, and the composer's policy field                                |
| needs review (dictionary)  | `Pa konfirma`                                                              | The human check. Not `Pa reviza`: `Reviza` is the AI proofread (Trap 3)                    |
| English gloss              | `Sinifikadu na ingles`; wrong gloss → `Sinifikadu eradu`                   |                                                                                            |
| part of speech             | `Klasi di palavra`; `Nomi`, `Verbu`, `Adjetivu`, …                         | Bare category labels with no numeral **mark** the plural: `Nomis`, `Verbus`, …             |
| style                      | `stilu`                                                                    | Drops the initial vowel (the `skrebe` pattern, not `eskolha`)                              |
| proofread chips            | `Kalki`, `Asentu`, `Letra {x}`, `{x} duru`, `Digrafu`, `Palavra funsional` | All kept                                                                                   |
| ✦ button                   | `Limpa es paragrafu (Reviza)`                                              | "Quick" dropped                                                                            |
| move (keyboard hint)       | `anda`                                                                     | Not another sense on `muda`                                                                |
| glossary scope, banner     | `Undi ta aplika`; `…ta uzal logu…`                                         |                                                                                            |
| `prefer` fields            | `Forma pa muda` / `Forma prifiridu` / `primeru ta ganha`                   |                                                                                            |
| e.g., POS abbreviations    | `ex.:`; English set except `konj`                                          |                                                                                            |

### Revised

| Key                            | Was        | Now               | Why                                                                                                  |
| ------------------------------ | ---------- | ----------------- | ---------------------------------------------------------------------------------------------------- |
| `proofread.toolbar.selection`  | `Seleson`  | `Es paragrafu`    | Name what the option does (its hint: the paragraph under the cursor). Matches `Reviza es paragrafu`  |
| `proofread.overlay.looksGood`  | `Sta bon.` | `Ka ten mudansa.` | Literal — the pill means ✦ found nothing to change; matches `ui.noChanges`                           |
| `alternatives.kinds.canonical` | `kanoniku` | `disionariu`      | The row is the dictionary headword a variant maps to; say where it comes from. Reuses a settled term |

**Note on the method.** `Es paragrafu` and `disionariu` both replace a transparent borrowing
with a word that names the thing's _function_ or _source_. That is not a reversal of "keep it
simple": both replacements are simpler words. Where a borrowing only mirrors an English UI
abstraction ("selection", "canonical"), prefer the plain description.

---

## Rulings — Joaquim, 2026-09-21 (Wave 2b, T-16 session 2)

The other 113 keys, packet `wave-2b-review-session-2.md` (5 construction flags, 15 new word
types, 93 to skim). **5 strings revised, 108 kept.** This closes T-16's merge gate.

### New words kept as drafted (Part B)

| Word                      | Meaning         | Sites | Note                                                                                                                 |
| ------------------------- | --------------- | ----: | -------------------------------------------------------------------------------------------------------------------- |
| `opsional`                | optional        |     5 | The `(opsional)` parenthetical is now the settled field-label convention                                             |
| `kontestu`                | context         |     1 | Kept over `Nota` — the word composer already has its own `Nota (opsional)`                                           |
| `uzu`                     | usage           |     1 | Noun of `uza` (wordlist conf 1.0) — the strongest evidence any Part B word has                                       |
| `sinonimu`                | synonym         |     2 | Kept over `Otu palavra`, which would collide with the popover title `Otu opson`                                      |
| `varianti`                | variant         |     1 | Matches the `dialect_variants` shape the dictionary data actually stores                                             |
| `neutru`                  | neutral         |     1 | Default register row                                                                                                 |
| `formal` / `informal`     | formal/informal |     2 | Spelled identically to English, on purpose                                                                           |
| `parsial`                 | partial         |     1 | TM gutter suffix, beside a `[95-99%]` band                                                                           |
| `motivu` **and** `pamodi` | reason / why    |     2 | **Both kept** on one control: heading `Pamodi?`, aria-label uses `motivu`                                            |
| `ex.:`                    | e.g.            |     3 | Held from session 1 even though `ezemplu` → `izemplu` — a conventional abbreviation in its own right, not a clipping |

### Revised

| Key                                                                    | Was                                                 | Now                                            | Why                                                                                                                                                                  |
| ---------------------------------------------------------------------- | --------------------------------------------------- | ---------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `editorView.draftUnchanged`                                            | `traduson di agora`                                 | `traduson di gosi`                             | The badiu word for "now" over the Portuguese-shaped `agora`, whose only wordlist record is the `confidence: 0` junk one (`[GLOSS LEAKAGE] Mirror`)                   |
| `proofread.allSet`                                                     | `Tudu prontu — bu Kriolu ta parse limpu.`           | `Tudu prontu.`                                 | Dropped the tail. `Tudu prontu` was already ruled (`popover.allSet`), so this introduces **no** new word — retires both `limpu` and the unflagged `parse`            |
| `proofread.rejectConfirm.message`                                      | `…ki inda sta abertu. Bu pode pasa Reviza otu bes…` | `…ki inda falta. Bu pode faze Reviza otu bes…` | Two fixes in one string: `falta` is attested 1.0 and already ruled in `rail.remaining`; `faze otu bes` is the ruled "re-run" (A1)                                    |
| `proofread.popover.hoverHint`                                          | `Mete kursor riba di un mudansa`                    | `Pasa mouse riba di un mudansa`                | `Mete kursor` is the ruled phrase for the **text** caret (`editor.placeCursorFirst`); these ✓/✕ appear on **mouse** hover. One phrase must not name two devices (A3) |
| `wordEntry.fields.example` · `glossaryEntry.fields.contextPlaceholder` | `ezemplu`                                           | `izemplu`                                      | `i-` opening, closer to the pronounced unstressed vowel                                                                                                              |

### Words that did **not** enter the catalog

`abertu`, `limpu`, `parse`, `agora` — each displaced by a revision above rather than ruled out
on its own merits. Also `resolvedu` / `rezolvidu`: offered during the session and withdrawn.

⚠️ **A bad option was offered and corrected mid-session.** `ki inda ka resolvedu` was presented
as "matching the rail's own resolved vocabulary." It does not — `resolvedu` appears **nowhere**
in `kea.json`, because `rail.allResolved` deliberately avoids the word (`Ka falta ninhun
proposta.`). It was also mis-formed: ALUPEC participles are `-adu`/`-idu` with intervocalic
s→z, so it would be `rezolvidu`, and neither spelling nor the base `rezolvi` is attested. It was
picked on the strength of the false claim, then re-ruled to `falta` once corrected. **Lesson:
"reuses existing vocabulary" is a checkable claim — grep the catalog before asserting it.**

### Part A dispositions (construction flags)

| Flag    | String                            | Ruling                                                                              |
| ------- | --------------------------------- | ----------------------------------------------------------------------------------- |
| A1      | `proofread.rejectConfirm.message` | **Revised** — see table above                                                       |
| A2      | `(opsional si e Ka uza)`          | **Kept.** Null-subject copula (`E bon.`) is ordinary Kriolu                         |
| A3      | `proofread.popover.hoverHint`     | **Revised** — see table above                                                       |
| A4 / A5 | `wordEntry.eyebrow.editing`       | **Kept** as `Ta edita`, matching the ruled `Ta edita regra` in the sibling composer |

### Part C skim (93 strings) — 5 flags raised, all kept

A reverse-collapse check the sweep script did not run (**many English → one Kriolu**) found 9
hits across the whole catalog, all benign: casing variants (`Garda mudansa`, `Dokumentu nobu`,
`Eru di OCR`, `Pa konfirma`) or the same activity on two surfaces (`Ta reviza…` for both
"Proofreading…" and "Running…"). Nothing to rule.

| Flag | String                             | Ruling                                                                                                                                                            |
| ---- | ---------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| C1   | `proofread.rail.ariaLabel`         | **Kept** `Proposta pa reviza`, though `pa` reads "to be proofread" where these come **from** Reviza. Screen-reader-only; lowercase `reviza` reads as the activity |
| C2   | `proofread.card.editRevision`      | **Kept** `mudansa` for "revision". A revision and a change are one object here; Kriolu need not split them                                                        |
| C3   | `wordEntry.fields.notePlaceholder` | **Kept** the dropped "Optional" — the field label carries `(opsional)`                                                                                            |
| C4   | `proofread.popover.title`          | **Kept** the dropped "Proofread" — the popover is visibly a Reviza popover                                                                                        |
| C5   | `proofread.toolbar.runOptions`     | **Kept** `Opson` for "Run options" — the menu is already inside Reviza ▾                                                                                          |

**Note on the method.** Session 1 replaced borrowings that only mirrored an English UI
abstraction. Session 2 went further in the same direction and twice removed a word rather than
choose one: `proofread.allSet` collapsed to an already-ruled phrase, and `abertu` gave way to
the attested `falta`. Three of the five revisions **reduce** the catalog's new-word count. The
two that add (`gosi`, `mouse`) each replace a word that was wrong rather than merely unattested.

⚠️ `gosi` is **absent from the wordlist**, as were `agora`'s valid senses, `atual`, `parse` and
all 15 Part B words. Attestation gave no signal anywhere in this session — the wordlist is a
partial dictionary and absence is weak evidence. Every ruling here is a speaker judgment.

---

## Verification

The ALUPEC linter was run over every proposed Kriolu form in this file (extracted to a
Kriolu-only fixture, since linting the document whole would flag its English):

<!-- verification:begin -->

Re-run 2026-08-27, after the twelve rulings landed, over **50 ruled forms** — every SETTLED and
RULED entry in this file plus the two disambiguated split-view strings Trap 1 now requires:

```
$ pnpm exec papia lint <50 ruled Kriolu forms>
✓ 0 problems                                                          exit 0
```

**Proven non-vacuous.** A clean run on a file this short is worth nothing unless the checker is
demonstrably reading it, so the same fixture was re-run with `konsertu di coreção` appended:

```
$ pnpm exec papia lint <fixture + injected violation>
  51:17  error    ALUPEC_CHAR_CEDILLA   Use 's' instead of 'ç' in ALUPEC
  51:18  warning  ALUPEC_CHAR_TILDE_A   Consider using 'an' instead of 'ã'
  51:13  warning  ALUPEC_ORTHO_C_HARD   ALUPEC has no hard 'c' — use 'k'
✖ 1 error(s), 2 warning(s)                                            exit 1
```

Zero `error`-severity findings on the real fixture. **T-05 orthography criterion met.**

⚠️ **`disfazedu` lints clean.** The highest-consequence ruling in this file — the one that
required narrowing Trap 2 because it reproduces a construction Joaquim himself banned — passes
the linter without comment. So does every form the ruling rejected. The gate saw nothing.

The 2026-08-23 run made the same point from the other side: its injected line contained
**`konsertu`**, the exact word Joaquim ruled wrong and replaced with `koreson`, and the linter
said nothing about it — all three findings came from the Portuguese `coreção` beside it.

Both runs demonstrate the same thing. **A word can be perfectly legal ALUPEC and still be the
wrong word**, and no amount of green in this block substitutes for the review gate above it.

<!-- verification:end -->

**What a clean lint does and does not prove.** It proves the orthography is legal ALUPEC — no
`ç`/`ã`/`õ`/`ñ`, no hard `c`, correct digraphs, correct word-final vowels. It proves nothing
about register, grammar, idiom, or whether a word means what I think it means. Every single
word Joaquim corrected during the 068 review (`konsertu`, `medjora`, `navigador`,
`ferramenta`, `risibi`) **passed the linter with zero errors.** That is the entire reason this
file had a review gate rather than a lint gate — and why the gate is now closed by a human
ruling, not by the green run above.

---

## Provenance

| Source                                              | Used for                                            |
| --------------------------------------------------- | --------------------------------------------------- |
| `packages/skrebe-web/messages/kea.json`             | All SETTLED entries, quoted verbatim                |
| Joaquim's 2026-08-11 review rulings                 | Passive prohibition, `j`/`dj`, v→b, corrected words |
| `extraction-audit.md` + string inventory (86 files) | Which Tier 2 terms earn an entry (≥4 files)         |
| `packages/text-core/.../alupec-wordlist.json`       | Checked and largely rejected — see Method           |
| `src/lib/editor/panel-companions.ts:48`             | The canonical seven panel labels                    |
