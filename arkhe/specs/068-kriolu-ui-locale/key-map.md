# Catalog Key Map (T-02)

**Spec:** 068-kriolu-ui-locale
**Catalog:** `packages/skrebe-web/messages/en.json`

The namespace T-03 mirrors, and — more importantly — the record of what deliberately did
**not** move into the catalog.

---

## Namespaces

| Namespace          | Source module                               | Notes                                              |
| ------------------ | ------------------------------------------- | -------------------------------------------------- |
| `nav.*`            | `nav-links.ts`                              | labels only; `href` stays                          |
| `hero.*`           | `content.ts` → `HERO`                       | `headingLines` stays a 2-element array             |
| `orthography.*`    | `content.ts` → `ORTHOGRAPHY_CARD`, `_PAIRS` | **only the prose runs** — see exclusions           |
| `verbs.*`          | `content.ts` → `VERBS`                      | keyed by tool, not by index                        |
| `howItWorks.*`     | `content.ts` → `HOW_IT_WORKS`               | steps keyed `paste`/`draft`/`check`, not `01`–`03` |
| `studio.*`         | `content.ts` → `STUDIO`                     |                                                    |
| `tools.*`          | `tools.ts`                                  | `FEATURED_TOOLS` + `SUPPORTING_TOOLS`              |
| `docsBand.*`       | `content.ts` → `DOCS_BAND`                  | article titles keyed by slug stem                  |
| `localeSwitcher.*` | new (T-07)                                  | added now so T-03 drafts it in the same pass       |
| `docsFallback.*`   | new (T-08)                                  | same                                               |

**Keyed by name, never by index.** `verbs.papia` rather than `verbs.0`, `howItWorks.steps.check`
rather than `steps.2`. Reordering a list in the module must not silently re-point translations
at the wrong string — an index-keyed catalog makes that failure invisible.

---

## Deliberately NOT extracted

These are the judgment calls a mechanical extraction would have got wrong.

### 1. Layout constants — `CONTAINER`, `GUTTER`, `MUTED_LINK`

Tailwind class strings, not copy. They stay exported from `content.ts`. (FR-004 AC.)

### 2. Orthography pair spellings — `printed` / `spoken`

`chuva→txuba`, `coração→korason`, `peixe→pexi`, `obrigado→obrigadu`.

These are **the subject matter**, not UI text. They demonstrate Portuguese-shaped spelling
against its ALUPEC form; translating them would destroy the thing being demonstrated. Only
the surrounding gloss prose (`"rain — "`, `" is never ALUPEC"`) is in the catalog.

`content.ts` warns: _"Reviewed for Kriolu correctness — do not edit a pair without a check."_
That warning still applies to the module, and now also to the `orthography.rules.*` prose.

### 3. The demo sentences in `HOW_IT_WORKS`

- Step 01 evidence: `"We eat cachupa after work."`
- Step 02 evidence: `"Nu ta kume katxupa dispos di trabadju."`

This pair demonstrates **English → Kriolu translation**. The source must stay English even on
`/kea`, because that is what a Skrebe user pastes in. Translating it would make the demo show
Kriolu → Kriolu, which is not what the tool does on this path.

### 4. The linter tokens `dispos` / `dipos`

Inside step 03's severity row. They are Kriolu tokens the linter is commenting _on_. Only the
connective prose was extracted (`howItWorks.steps.check.glossaryPrefers`,
`.noForbiddenChars`), so T-06 composes the row from module tokens + catalog prose.

These tokens must name a **real** preference. The sentence and pair here replaced an earlier
`seis` / `sais` demo, which asserted a glossary rule that does not exist — and which the page
then contradicted two sections later by writing "Seis ferramenta" in `studio.sub`. Fixed in
the native-speaker review; see `kriolu-review.md`.

### 5. All `href` values

Including `ISSUES_URL` / `REPO_URL` and the three docs article routes. `content.ts` already
warns these are unverified — renaming an MDX file 404s them silently. Keeping them in one
place preserves that single point of failure rather than duplicating it per locale.

### 6. `npm i -g @papia/text-cli`

`SUPPORTING_TOOLS.papiaCli.action` is `{ kind: "code" }`, not a link. A shell command is not
copy in any language.

---

## ⚠️ Finding for review — not fixed in this task

`docsBand.contribute.heading` is **already Kriolu** in the shipped English page:

> `"Kriolu é nos. Nu skrebe."`

The acute accent on **`é`** is worth a check. Per the project's own ALUPEC notes, `e` is the
copula and the accented `é` is a known Portuguese-interference shape. If that holds, this
string has been live on the landing page since spec 063 — and it will be flagged by the very
linter T-03 runs.

Not changed here: T-02's scope is extraction, and silently altering reviewed Kriolu copy is
exactly what the `content.ts` warning forbids. Raised for the native-speaker review gate, and
a candidate for the `kriolu-code-auditor` skill.

Same applies to `hero.headingLines` (`"Bu ta papia."` / `"Nu ta skrebe."`) — carried across
verbatim into `kea.json` rather than re-drafted.
