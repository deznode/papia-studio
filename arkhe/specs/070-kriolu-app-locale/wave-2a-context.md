# Wave 2a Context — editor writing surface (extraction half)

**Spec:** 070-kriolu-app-locale
**Completed:** 2026-08-24
**Branch:** `feat/070-kriolu-app-locale`
**Tasks:** T-07, T-08, T-09, T-10 complete. T-12 complete **except one AC that cannot be
satisfied yet** (below). T-11 and T-13 not started — both gated on T-05.

**259 strings extracted into 19 namespaces. Zero Kriolu drafted** — that is the wave split
working as designed, and it has a consequence worth reading before merging (see "The one
thing that must not ship").

---

## What shipped

| Task | Outcome                                                                                   |
| ---- | ----------------------------------------------------------------------------------------- |
| T-07 | App chrome: nav, sidebar, user menu, header, home, start chooser, skrebe route + metadata |
| T-08 | Panel system: labels de-duplicated from three copies onto `panels.*`; Issues panel + rows |
| T-09 | Editor page, split view, TM panel, review log, version history, review-event rows         |
| T-10 | Six inline plural ternaries → ICU; the three-axis glossary-import message                 |
| T-12 | 11 test suites migrated to `renderIntl`; 2 new suites (19 tests) for uncovered behaviour  |

New files: `src/i18n/pending-translation.ts`, `src/__tests__/icu-messages.test.ts`,
`src/components/__tests__/ReviewEventRow.test.tsx`.

---

## The one thing that must not ship

**`/kea` app pages currently render raw dotted key paths.** Not a risk — a measured fact:

```
PanelIconStrip under kea →
  aria-labels: ["panels.toggleProofread", "panels.toggle", "panels.toggle", …]
  IntlError: MISSING_MESSAGE: Could not resolve `panels` in messages for locale `kea`.
```

It degrades rather than crashing, but a Kriolu reader sees `panels.toggle` where a word
belongs. This is inherent to the wave ordering, not a defect introduced here: extraction
(T-07…T-10) lands English keys, drafting (T-11) supplies Kriolu, and T-11 is gated on T-05,
which is gated on Joaquim.

`src/i18n/pending-translation.ts` names every affected namespace and **must be empty before
this wave merges** — that is exactly T-11's stated AC ("a value for every 2a key; parity test
green"). The register cannot rot: `messages-parity.test.ts` fails if a listed namespace has
since been translated.

---

## Findings

### 1. The plan had no way to be green between a wave's two halves

Three tests enforce en↔kea parity as a hard gate. Extraction necessarily lands English keys
before Kriolu exists. So the repository could not be green mid-wave, and the only two exits
were both bad: draft Kriolu ahead of the glossary ruling meant to govern it, or switch the
parity gate off while 649 strings land behind it.

The pending register is the third option — exemption from parity **and nothing else**,
enumerable, self-expiring, and documented with the measured cost above. This is new
infrastructure the plan did not anticipate; it is worth a second opinion.

### 2. T-08's acceptance criterion was wrong, in a useful direction

It says "`PANEL_LABELS` … six consumers resolve via a `panels.*` lookup". `PANEL_LABELS` had
exactly **one** importer (`OpenBesideChooser`). The seven panel names were _triplicated_ —
also hardcoded in `PanelIconStrip`'s `PanelItem` consts and `MobileTabBar`'s tab consts.

So the task was a de-duplication, not a lookup swap, and it closes precisely the failure the
plan named: "a wave translating `PanelIconStrip` while leaving `PANEL_LABELS` English ships a
half-translated panel strip."

### 3. `panels.reasons.reviewlog` is dead copy

Found by a test written for something else. `reviewlog` is action-classified so it can be a
chooser _primary_, but it is deliberately excluded from `SECONDARY_ACTION_PANELS` ("always
the focus panel, never the supporting one"), so `companionsOf` never returns it and its
reason can never render. The string has never been visible in the product.

Left in the catalog — deleting shipped copy is a product decision, not a migration side
effect — but pinned by a test, because otherwise Wave 2a asks a native speaker to translate a
string nobody can read. **Keep-or-drop is a call for Joaquim.**

### 4. User-facing English lives outside the audited package

`@papia/skrebe-editor` exports `tmIngestionSkipMessage()`, which returns English sentences
this catalog cannot reach. The extraction audit walked skrebe-web's import graph and stopped
at the package boundary, so none of its copy is in the 649.

Closed at the host for this one case: `skip.reason` is a discriminant, so the editor page maps
it through a total `Record<TMIngestionSkipReason, string>` — which also preserves the
guarantee the upstream `switch` was written for (a new reason is a compile error until it has
a message). **But this is one instance of a class.** Nobody has audited skrebe-editor,
skrebe-web's other lib modules, or `@papia/text-core` for user-facing strings. Worth a scoped
pass before declaring the app surface localised.

### 5. Three Wave-0 tests encoded premises Wave 2a is designed to invalidate

Not regressions — scaffolding whose expiry date arrived. Each was re-pointed at the invariant
that actually survives:

- `APP_NAMESPACES` is empty → the switcher must never resolve `localeSwitcher` from the app
  tree's own namespaces, whatever else lands in them.
- The app tree ships less than `PRE_T01_NAMESPACES` → it ships less than **the whole
  catalog**, which is what `pickNamespaces` exists to prevent and stays true as app copy
  grows. (Marketing's byte-identical guarantee is a separate test and is unaffected.)
- Parity over all namespaces → parity over all namespaces _not mid-flight_.

### 6. One visible English change, deliberately

`ReviewEventRow`'s timestamps now read "2 hours ago" instead of "2h ago".
`Intl.RelativeTimeFormat` does not emit abbreviated units, and T-09's criterion is explicit
that the hand-built suffix table had to go. It is the only rendered-English change in the
wave, and the component had **no tests at all** before this one — which is why both of its
locale bugs survived. It has 9 now.

By contrast, `PanelIconStrip`'s asymmetric `"Toggle Proofread panel"` (every other button
reads "Toggle Glossary") was **preserved**, not normalised: fixing it would have changed six
accessible names inside a diff whose contract is that English is unchanged, hiding a real copy
fix inside a locale migration. It is worth fixing on its own.

---

## Verification

All fresh, after the final change:

```
npx tsc --noEmit                     clean
pnpm lint                            exit 0   18 warnings, 0 errors (18 = pre-existing baseline)
pnpm -r test                         exit 0   7 packages
  skrebe-web   181 files / 1978 tests          (was 179 / 1959 — +2 files, +19 tests)
pnpm build:web                       exit 0   59 static pages (unchanged)
lint-message-catalogs                exit 0   86 strings clean
```

Two caveats recorded rather than smoothed over:

- **An intermediate run exited 1 with every test passing** — three `window is not defined`
  unhandled rejections from a dexie subscription firing after DOM teardown, in
  `Settings/AdvancedSection`. Two clean re-runs, zero rejections. Same flake Wave 0 recorded
  (it named `ProjectPanel`); unrelated to anything this wave touched. Re-run before
  investigating.
- **A repo-wide `eslint --fix` silently modified `useCollectionRegistry.ts`**, which is not in
  this wave. Reverted, and later fixes were scoped to an explicit file list. Worth knowing:
  `--fix` at the package root does not respect your diff.

---

## Confessions — Wave 2a

### T-07: Extract app chrome and route pages

- **Shortcuts**: `common` is a junk-drawer risk. It holds nine genuinely cross-cutting strings
  today, but nothing enforces that bar, and the easiest place to put an awkward string is a
  namespace with no theme.
- **Assumptions**: That brand nouns belong in the catalog as identity keys. Justified by
  precedent (`tools.featured.skrebe.name` is "Skrebe" in both catalogs), but it does mean a
  translator is shown "Skrebe" and "Papia" as translatable rows.
- **Uncertainties**: `Sotavento`/`Barlavento` were left literal because they are simultaneously
  the persisted `variant` identifiers and proper nouns. If Kriolu ever wants different display
  text there, the display and the identifier have to be separated first.
- **Deviations**: T-07 did not ask for `skrebe/page.tsx`'s metadata to move; I moved it,
  because the static export hard-coded `locale: "en_US"` and page metadata overrides the root
  layout's — so the editor's tab title and share card were English on `/kea` regardless.

### T-08: Extract the panel system and migrate `PANEL_LABELS`

- **Shortcuts**: None. The de-duplication made this smaller than specified, not larger.
- **Assumptions**: That `PanelKey` doubling as the catalog key is safe. It ties a persisted
  identifier to a catalog path — fine while they are equal, and a rename would now need both
  changed together. Documented at the declaration.
- **Uncertainties**: The `history` reason key is _omitted_ rather than empty. That is stricter
  than before (asking for it is now an error, not a blank line), which is the intent, but it
  is a behaviour change if some future caller asks for it defensively.
- **Deviations**: The AC's "six consumers" was wrong; see Finding 2.

### T-09: Extract the editor page, split view, and history panels

- **Shortcuts**: The editor page is ~3,700 lines and I inventoried it by pattern-matching
  rather than reading it end to end. Non-JSX copy in a shape my patterns did not anticipate
  could still be there. The audit's per-file count is the check I did not run against it.
- **Assumptions**: That `Intl.RelativeTimeFormat` degrades acceptably for `kea`. ICU almost
  certainly has no Kabuverdianu data, so it will fall back — probably to English-shaped
  output. Better than a hard-coded English suffix table, but not verified, and no test asserts
  Kriolu relative time because there is nothing to assert yet.
- **Uncertainties**: `LANGUAGE.KRIOLU` / `LANGUAGE.ENGLISH` were left alone as BCP-47 `lang`
  attribute values rather than copy. Confident, but they were not in the audit either way.
- **Deviations**: None.

### T-10: Convert Wave 2a interpolations to ICU

- **Shortcuts**: The ICU tests assert English only. That is deliberate and stated in the file,
  but it means the messages are proven well-formed and correct _in the reference locale_ —
  a Kriolu plural category that ICU handles differently would not be caught here.
- **Assumptions**: That `{scope, select, global {…} other {}}` reproducing the old
  `scope === "global" ? " to global glossary" : ""` is faithful. Pinned by test for both
  branches.
- **Uncertainties**: Whether `translationMemory.clearMessage`'s singular branch is reachable
  in practice (clearing a one-entry memory). Written anyway; ICU requires the category.
- **Deviations**: T-10's `Files` lists three files; I also fixed plural ternaries in
  `ReviewLogPanel` and `VersionHistoryPanel`, because the AC says none may survive in _Wave
  2a's files_ and those are T-09's.

### T-12: Migrate Wave 2a tests

- **Shortcuts**: The `renderIntl` migration was mechanical — a regex swap of `render(` across
  11 files. Each suite passes with unchanged assertions, which is the evidence that matters,
  but I did not read all 11 for cases where the provider changes semantics beyond translation.
- **Assumptions**: That adding `t` to 14 dependency arrays is safe. next-intl memoises `t` per
  locale, so it should not re-trigger effects; if it is not stable in some path, those effects
  now re-run more often. No test covers that.
- **Uncertainties**: The "no change to what they assert" claim covers accessible names and text
  content. It does **not** cover layout or text expansion, and T-07's screenshot-comparison AC
  is honestly marked not done.
- **Deviations**: One AC is not deferred but _impossible_ right now — asserting Kriolu output
  when no Kriolu exists. Recorded as blocked rather than checked or quietly dropped.

---

## Next (superseded by T-11 below — kept for the record)

**T-05's 12 rulings are the gate for everything remaining.** They unblock T-11 (draft
`kea.json` for 2a), which empties the pending register, which unblocks T-13's review — and the
same rulings unblock Waves 2b and 2c.

Wave 2b (T-14 → T-16, 204 strings) and 2c (T-17 → T-18, 65 strings) can begin their
_extraction_ halves now, exactly as 2a did, adding namespaces to the pending register as they
go. Whether that is wise depends on how long the register is allowed to grow: every namespace
in it is a piece of `/kea` rendering key paths, and the branch cannot ship until it is empty.
Two more waves of extraction before any drafting would put the entire app surface in that
state at once.

---

## T-11 — drafting (2026-08-31)

**259 English keys drafted into Kriolu across the 19 namespaces. The pending
register is empty.** `/kea` no longer renders key paths anywhere on the app
surface, which was the one thing the extraction half said must not ship.

Every term came from `term-glossary.md` (SETTLED or RULED) or from the shipped,
Joaquim-reviewed `kea.json`. **Nothing was sourced from the ALUPEC wordlist** —
see Finding 8 for why that matters and where it is nevertheless worth checking.

### Verification

All fresh, after the final change:

```
npx tsc --noEmit                     clean
pnpm lint                            exit 0   18 warnings, 0 errors (= pre-existing baseline)
pnpm -r test                         exit 0   7 packages
  skrebe-web   182 files / 1982 tests          (was 181 / 1978 — +1 file, +4 tests)
pnpm build:web                       exit 0
lint-message-catalogs                exit 0   346 strings, 0 errors, 3 advisory
```

The three advisory findings are all `ALUPEC_CALQUE_MAS` on `Mas` — the rule
asking the drafter to confirm the sense. Confirmed: all three are "More"
(`header.moreActions`, `panels.morePanels`, `panels.more`), which is `mas` per
#189's resolved sense. The rule is behaving correctly and should not be
silenced.

**One `pnpm -r test` run reported `Failed` with 1982/1982 tests passing.** This
is the teardown flake Waves 0 and 2a both recorded. Characterised rather than
waved away: four consecutive re-runs of the skrebe-web suite, exit 0 every
time, zero unhandled rejections. Not a regression from this work.

### Findings

#### 7. CLDR gives `kea` only the `other` plural category — and this found a real bug

`new Intl.PluralRules("kea").select(1)` returns **`other`**, not `one`.
Kabuverdianu has CLDR plural data and it is single-category, so **every `one {}`
branch in `kea.json` is unreachable.**

This independently confirms Joaquim's ruling 4 (plural-invariant nouns) from a
direction the ruling did not rely on — but it also means the `other` branch is
what renders at count 1, and one message had branches that genuinely differed.
`translationMemory.clearMessage` carried English's "all # stored translations"
into `other`, so a one-entry memory read **"Es ta apaga tudu 1 traduson"** —
"deletes all 1 translation". Dropped `tudu`; the numeral carries the count, which
is the ruling's own logic. Both branches are now identical, as they are
everywhere else.

**Waves 2b/2c must know this.** The `one` branch is dead in `kea`, so a
divergence between branches is invisible to any test that only checks count 2.
Caught here only because the ICU output was rendered under `kea` and read, which
T-10's suite deliberately does not do (it asserts English).

#### 8. Five drafted words have `confidence: 0` wordlist records, with no glossary or shipped-copy backing

The AC "no string relies on a `confidence: 0` wordlist entry" was checked
mechanically rather than asserted. Eleven drafted words coincide with
confidence-0 records — but coincidence is not reliance, and the distinction
decides whether this is a finding or noise:

- **`abri`, `odja`, `sta`** — in the shipped, reviewed `kea.json` already
  ("Abri menu", "Odja modi ki linter ta trabadja", "Inda ka sta prontu").
- **`importa`** — Trap 5, RULED. **`problema`** — Tier 1 entry 8, RULED, and the
  glossary explicitly says the ruling _supersedes_ the bad record rather than
  inheriting from it. **`verdi`** — "Kabu Verdi", a proper noun.
- **`eru`, `karega`, `dentu`, `fora`, `ultimu`** — **my drafting choices, with
  neither glossary nor shipped-copy provenance.** These are the five to look at.

None was chosen _because_ the wordlist listed it; the wordlist was not consulted,
which is the AC's intent and what `term-glossary.md`'s Method section already
concluded about that source. But five common words now sit in the catalog on my
judgement alone, and that is exactly what the review gate is for.

#### 9. `header.sourceView` is the raw-markdown view, not the English source pane

"Source view" sits beside `splitView.source` ("Source", the English pane) and
reads like the same object. It is not: it is the `</>` IDE-mode toggle
(`Header.tsx:297` renders a `CodeXml` icon; the page comment at
`editor/[id]/page.tsx:466` calls it "Source view (`</>` IDE-mode) state"), and it
is only rendered for **monolingual** documents, where there is no English pane at
all. Drafted as `Vista di kodigu`. Translating it as `Vista di ingles` would have
been fluent, consistent with ruling 11, and wrong.

#### 10. The ALUPEC gate was linting ICU syntax as prose

`{count, plural, one {…} other {…}}` produced a finding on the literal string
`"count"` — `ALUPEC_ORTHO_C_HARD`, "ALUPEC has no hard 'c'". Same for `scope`,
`select`, and `query`. Seventeen of the twenty-four findings on the first run
were ICU grammar, not copy.

That is a growing permanent tail: T-10 converted six messages to ICU and 2b/2c
add more. The gate's own docstring says why that matters — it is the argument
`papia.vocabulary.txt` was created for ("a gate with permanent known noise is a
gate people learn to skip"). But ICU keywords are not "words this project uses",
and putting them in a vocabulary file would be a category error under ADR-0025.

Fixed at the source instead: `stripIcuSyntax()` blanks placeholders, argument
declarations, and category selectors **while keeping branch bodies**, because the
prose inside a plural branch is exactly what the gate exists to check. Proven
non-vacuous the same way T-05's fixture was — injecting `konsertu di coreção`
_inside_ a plural branch still produces `ALUPEC_CHAR_CEDILLA` at error severity
and exits 1. See Deviations.

#### 11. `Ka atxa` trips the negation rule; `Ka ten` is what the reviewed catalog ships

Six empty-state strings drafted as "Ka atxa ningun problema" raised
`ALUPEC_NEGATION_KA_POS` ("`ka` should be followed by a verb or TMA marker") —
the rule does not recognise `atxa` as a verb. Rewritten to `Ka ten ningun …`,
which clears the warning _and_ matches shipped reviewed copy
(`howItWorks.steps.check.noForbiddenChars`: "Ka ten letra proibidu"). The
warning pointed at a weaker phrasing even though its stated reason was wrong.

> **Correction, 2026-09-12.** The determiner in those six strings was drafted
> `ningun` and shipped that way in T-11. Joaquim ruled `ninhun`, and the
> catalog now reads `Ka ten ninhun …`. The drafted spelling was invisible to
> the very rule this section is about: `STRICT_NPI` holds `ningen`, `nada` and
> `ninhun`, so `Ten ningun problema` (no `ka`) linted clean, while
> `Ten ninhun problema` now raises `ALUPEC_NEGATION_NPI` at error severity.
> Note `ningen` (nobody, pronoun) and `ninhun` (no/none, determiner) are
> different words. See `wave-2a-extraction-gap.md`, decision 2.

One genuine **error**-severity finding also landed here:
`translationMemory.emptyBundleTitle` was "Nada di es dokumentu", and
`ALUPEC_NEGATION_NPI` correctly requires `ka` in the same sentence as a bare
`nada`. Now "Ka ten nada di es dokumentu".

### Strings a reviewer should look at first

Ranked by how much of the choice is mine rather than the glossary's:

| String                                                           | Kriolu                           | Why it is on this list                                                                                                                              |
| ---------------------------------------------------------------- | -------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------- |
| `appNav.dashboard` / `dashboardBrand` / `editor.backToDashboard` | `Inisiu`                         | "Dashboard" has no glossary entry. `Painel prinsipal` was rejected because Trap 1 already spends `painel` on two senses and a third would be worse. |
| `common.cancel`                                                  | `Kansela`                        | No precedent. Regular borrowing; `Dexa` was the alternative.                                                                                        |
| `header.saved` / `unsavedChanges`                                | `Gardadu` / `Mudansa ka gardadu` | Bare status chip. Follows ruling 9's logic (adjectival participle, unattached) rather than `ta gardadu`, which Trap 2 bans outright.                |
| `versionHistory.autoSave`                                        | `Garda otomatiku`                | Reads as "automatic save"; `Otomatiku` alone was shorter but drops what it labels.                                                                  |
| `reviewLog.filters.generated`                                    | `Jeradu`                         | Plain `j` on the `koriji`/`sujiri`/`rejeita` pattern. Not attested.                                                                                 |
| `translationMemory.scope`                                        | `Alkansi di memoria`             | "Scope" has no precedent; `Ambitu` was the alternative.                                                                                             |
| `issues.dismiss` / `reviewEvent.dismissedRule`                   | `Ignora` / `Ignoradu`            | Chosen for consistency across the pair; `Diskarta` was the alternative.                                                                             |
| `editor.tmPaused`                                                | `Memoria paradu`                 | Compressed from "TM paused" to fit a chip.                                                                                                          |
| `issues.documentScope`                                           | `Dok`                            | An abbreviation invented here, mirroring English "Doc".                                                                                             |
| `home.clearSearch`, `translationMemory.clearSearch`              | `Limpa djobe`                    | `djobe` is the settled verb "look up"; using it as a noun is my extension.                                                                          |

### Dialect check

No string was rephrased to avoid a dialect-marked form, because none needed it:
every Tier-1 and Tier-2 term was already vetted neutral by Joaquim on
2026-08-27, and the drafting stayed inside that vocabulary. The words carrying
dialect risk are the ten in the table above — flagged for provenance, which is
the same review pass. **This is a claim, not a measurement**; the linter has no
dialect check and I have no way to verify it.

### What is NOT done

- **T-13 (native-speaker review) — the merge gate.** Untouched. This branch does
  not merge on drafted copy.
- **Text expansion is asserted, not seen.** `kea-app-surface.test.tsx` pins the
  five visible mobile-tab labels at or under the longest English label
  (`Dictionary`, 10 chars), and `PanelIconStrip`'s tooltips are absolutely
  positioned so they cannot push layout. **Nobody has looked at `/kea` in a
  browser at 375px.** The AC asks for a check in the layouts with the least
  slack; what shipped is a length budget standing in for that check.
- **`panels.reasons.reviewlog`** — Wave 2a's Finding 3 established this string
  can never render. It has been translated anyway (`Sigi mudansa aseitadu`),
  because deleting shipped copy is still a product decision. Keep-or-drop
  remains a call for Joaquim.

---

## Confessions — T-11

### T-11: Draft `kea.json` for Wave 2a

- **Shortcuts**: The text-expansion AC was satisfied with a character-count
  assertion instead of a rendered check at 375px. It is the right _guard_ — it
  fails if a future edit lengthens a tab label — but it is not the thing the AC
  asked for, and a character budget is a poor proxy for rendered width in a
  proportional font.
- **Assumptions**: That `Inisiu` reads as "Dashboard" to a Kriolu speaker. It is
  derived from Portuguese _início_ and means "start", which is what the route
  is, but "Dashboard" is not "Home" and I chose to translate the function rather
  than the word. That is a product decision I made silently while drafting.
- **Assumptions**: That plural-invariance is safe to apply to _every_ count
  message, not just the "2 proposta" case ruling 4 named. CLDR agrees (Finding 7),
  so the categories are unreachable anyway — but the ruling covered one noun and
  I generalised it to eleven.
- **Uncertainties**: Five words (`eru`, `karega`, `dentu`, `fora`, `ultimu`) have
  no provenance beyond my judgement and carry bad wordlist records. See Finding 8.
- **Uncertainties**: `Ka ta pode disfazedu.` is used verbatim in all four
  destructive dialogs that Wave 2a owns, per ruling 1. The other four in the
  Tier-1 entry-12 table live in Waves 2b/2c, so the "user meets this sentence
  eight times, identically" property is only half-established and cannot be
  verified until 2c lands.
- **Uncertainties**: `Intl.RelativeTimeFormat("kea")` — Wave 2a flagged this as
  unverified and it stays unverified. I checked plural data, not relative-time
  data, and no test asserts Kriolu relative time.
- **Deviations**: Three, all outside T-11's declared `Files: messages/kea.json`.
  1. **`scripts/lint-message-catalogs.mjs`** — added `stripIcuSyntax()`. Finding
     10 has the reasoning. This touches T-03's shipped gate, and it is the
     deviation most worth a second opinion, because a stripper that removed too
     much would silently blind the gate. Mitigated by re-running T-05's
     non-vacuity proof with the violation placed _inside_ a plural branch.
  2. **`messages/papia.vocabulary.txt`** — added `Cmd` and `Ctrl`. These are
     literal key names in shortcut hints, not ICU syntax, so they belong here
     rather than in the stripper — same class as `Code` and `CLI` already listed.
  3. **`src/__tests__/kea-app-surface.test.tsx`** — new. This closes T-12's AC
     that was recorded as _blocked, not deferred_ ("at least one 2a component
     rendered under `kea` asserting Kriolu output"). T-11 removes the blocker by
     construction, and leaving it unwritten would mean nothing proves the 259
     strings are reachable — FR-006 put that AC there precisely so "a wave cannot
     pass with a catalog that is never read". Proven non-vacuous: deleting
     `panels` from `kea.json` fails 3 of its 4 tests with exactly the
     `["panels.toggleProofread", "panels.toggle", …]` output
     `pending-translation.ts` measured.

---

## Next

**T-13 is the merge gate and it is Joaquim's.** Review the `kea.json` diff as one
artifact; the "Strings a reviewer should look at first" table above is ordered to
be read top-down if the whole diff is too much in one sitting. Record the
revision count in this file when it closes — Wave 1's rate was 22 of 85, and 259
strings drafted against a glossary that did not exist then should produce a
different number.

Waves 2b (T-14 → T-16) and 2c (T-17 → T-18) are unblocked and unchanged. Their
extraction halves will repopulate `pending-translation.ts`; Finding 7 is the one
thing they must read before drafting.

---

## Browser verification — `/kea` at 375px and 1440px (2026-08-31)

Run because the text-expansion AC asks for a check in the layouts with the least
slack, and a character budget is not that check. Dev server at `localhost:3001`,
Chromium via `playwright-cli`, a real monolingual document created through the
Kriolu start chooser.

### The AC is met, and now measured rather than inferred

`MobileTabBar` tab widths at 375×812, same document under both locales:

| Tab |           English |            Kriolu |          |
| --- | ----------------: | ----------------: | -------- |
| 1   |  `Proofread` 47px |     `Reviza` 44px | narrower |
| 2   |     `Issues` 44px |   `Problema` 45px | +1px     |
| 3   |   `Glossary` 44px |   `Glosariu` 44px | equal    |
| 4   | `Dictionary` 49px | `Disionariu` 48px | narrower |
| 5   |       `More` 44px |        `Mas` 44px | equal    |
|     |         **228px** |         **225px** |          |

No overflow on any tab (`scrollWidth === clientWidth` throughout), every tab at
or above the 44px tap target. **Kriolu did not expand — it contracted.** No
string needed shortening, which is the outcome the AC hoped for but could not
have established from a length budget.

`BottomSheet` header renders `Disionariu` with room to spare. `PanelIconStrip`
at 1440px resolves all seven labels, including the two long ones
(`Registu di koreson`, `Memoria di traduson`) — its labels are absolutely-
positioned hover tooltips, so they cannot push layout regardless.

### Finding 12 — zero `MISSING_MESSAGE`, in either locale

The strongest available evidence that the pending register is genuinely empty:
the console shows **0** `MISSING_MESSAGE` entries under `kea` across the start
chooser, editor, mobile tab bar, bottom sheet, and docked panel strip. The
failure this wave was not allowed to ship is closed, observed rather than
argued.

### Finding 13 — `ReviewEventRow` floods the console with `IntlError`, in both locales

**New, and not from T-11.** Opening the editor produces ~180–195 console errors:

```
IntlError: ENVIRONMENT_FALLBACK: The `now` parameter wasn't provided to
`relativeTime` and there is no global default configured, therefore the current
time will be used as a fallback.
    at ReviewEventRow (…)
```

Counted under **English** too (183 errors, 2830 log lines), so it is
locale-independent: it comes from T-09's replacement of the hand-built suffix
table with `Intl.RelativeTimeFormat` (Wave 2a Finding 6), not from this
catalog. It is a real defect — next-intl wants either a `now` prop or a
`getMessages`-level default — and it went unseen for a week because Wave 2a's
verification was tests and builds, with nobody opening the app. Worth its own
fix; it is not T-11's to make.

### Finding 14 — the two English islands seen on screen are correctly scoped, not misses

Checked rather than assumed, since either could have been an extraction gap:

- `Proofread ▾` in the editor header → `src/components/proofread/ProofreadToolbar.tsx:68`, which is **T-15's declared `Files: proofread/*`** (Wave 2b).
- "Browser storage — saved to this device" and "Show archived" on the chooser, plus the Dictionary sheet body → `src/components/storage/StorageBar.tsx` and `WordListPanel.tsx`, **T-17's `storage/*`** (2c) and T-15's (2b).

The wave boundary holds exactly where the plan drew it.

### Finding 15 — a pre-existing layout bug, unrelated to locale

The account avatar overlaps the first `MobileTabBar` tab at 375px, partly
obscuring its label. **Present identically under English**, so it is not a
text-expansion consequence and not this spec's to fix — but it is now on record,
because the Kriolu screenshot is the first place anyone would have noticed it and
the natural reading would be to blame the translation.

### Housekeeping

`next dev` generated `packages/skrebe-web/AGENTS.md` and `CLAUDE.md` as a side
effect of this run. They are untracked and **not part of T-11**; their own text
says deleting them only re-creates them. Left in place for a deliberate decision
rather than swept into this change.

---

## T-13 — native-speaker review, session 1 (2026-09-15)

Joaquim ruled on the **23 strings the extraction record had itself flagged** as
weak, unattested, or carrying a meaning the English does not. This is the first
of two sessions; the remaining ~307 Wave 2a strings are swept namespace by
namespace next.

**Outcome: 3 revisions in 23 (13%).** Wave 1's comparable rate was 22 in 85
(26%), so the flagged set came back at half Wave 1's revision rate — worth
reading as a check on the drafting, not as a claim that the unflagged remainder
is safe. It has not been reviewed yet.

| Verdict         | Count | Keys                                                                                                                                                                                                          |
| --------------- | ----- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Keep as drafted | 20    | incl. all four `glossaryPolicy.*`, the `glossaryPanel.override*` trio, `common.charCount`, `issues.copied`, `issues.tooltipAlternatives`, `wordListPanel.tabBrowse`, `header.sotavento` / `header.barlavento` |
| Revised         | 3     | `issues.nextHint`, `skrebe.reopenPermissionDenied`, `wordListPanel.emptyNoneHint` (English side)                                                                                                              |

### The three revisions

1. **`issues.nextHint`: `Proximu` → `Prosimu`.** The one string T-11 recorded as
   wholly invented. Corrected spelling, same word.

2. **`skrebe.reopenPermissionDenied`: the `manualmenti` adverb is dropped.**
   Now ends `— abri pasta.` Ruling on the `-menti` pattern: **`otomatikamenti`
   stands, but the pattern is not to be multiplied by coinage.** No reflexive or
   emphatic form ("yourself") is attested anywhere — `mesmu`, `kabesa` and
   `propi` are absent from both the 3,198-entry wordlist and the catalog — so
   every alternative rendering would have been a fresh coinage. Dropping the
   adverb was the only option that invents nothing; the contrast with automatic
   reopening is already carried by the preceding sentence.

3. **`wordListPanel.emptyNoneHint`: the _English_ changed, not the Kriolu.**
   `"Add words to bypass spell checker"` → `"Words you add are not flagged as
errors"`. The Kriolu rewrite was ruled the better description of what the
   feature does, and the catalog has **no noun for "spell checker"** anywhere, so
   restoring the literal English would have required coining one. Aligning the
   English instead makes the two catalogs agree.
   The assertion in `extraction-gap-slices-5-6.test.tsx:268` moved with it.
   The replacement deliberately avoids an apostrophe: that test compares
   rendered markup, where an escaped entity would silently never match.

### Rulings worth carrying forward

- **`glossaryPolicy.*` is settled: `Meste` / `Debe` / `Ka uza` / `Prifiri`.**
  Wave 2b's `SegmentedPolicy` inherits these four as-is. The mixed form (two
  modals, a negated phrase, a verb) was ruled acceptable because the control is
  a segmented toggle, not prose. `evita` was offered as a single-word
  replacement for `Ka uza` — its confidence-0 gloss-leakage record being a
  defect in the record, not evidence against the word — and declined.
- **`muda`'s polysemy is accepted.** It now carries convert, rename, change,
  override and modified across 18 sites. Context disambiguates; do not split
  the senses in later waves without a new ruling.
- **`kopiadu` stands.** The wordlist's confidence-1.0 gloss of `kopia` as
  **"Cheat"** was ruled a bad record rather than a real sense collision. That
  record is a wordlist cleanup, tracked separately — it is not a copy defect.

### Two couplings the ruling set created, both since resolved

Flagged because approving parts of a coupled set independently is how a dialog
ends up disagreeing with its own button:

- `overrideTitle` went to discuss while `overrideMessage` and `overrideConfirm`
  were approved — and all three contain `Muda`. Accepting the polysemy released
  all three unchanged.
- `Otu opson` shares its wording with `issues.tooltipGetAiAlternatives`
  (`Pidi otu opson di IA`). Keeping it held both.

### Method note — attestation chips are a prompt, not a verdict

The review surfaced each draft's wordlist attestation. That list is a **partial
dictionary, not a lexicon**: `dokumentu`, `pasta`, `otu` and `dia` are all
absent from it yet appear in Wave 1 copy already approved. **Present is strong
evidence; absent is weak evidence.** Sessions 2+ should read the chips the same
way.

Two of T-11's own justifications were also found to be **circular** — `Meste`
was defended as "in shipped copy" and `manualmenti` as patterned on
`otomatikamenti`, but the only other occurrence of each (`startChooser.leadFs`
and `translationMemory.emptyBody`) is itself unreviewed Wave 2a draft. Both
ended up ruled on their own merits.

### Gates after the revisions

```
messages-parity.test.ts            7 passed (7)
lint-message-catalogs              430 strings clean, exit 0
tsc --noEmit                       exit 0
pnpm test (skrebe-web)             189 files, 2081 tests passed
pnpm lint (repo root)              exit 0
```

The three `ALUPEC_CALQUE_MAS` advisories on `header.moreActions`,
`panels.morePanels` and `panels.more` are pre-existing and correct — all three
are "More", which per the #189 resolution is the right sense of `mas`.

### Still open

**T-13 is not closed.** Session 1 covered only the flagged 23. The remaining
~307 Wave 2a strings across 20 namespaces (`common` through `panels`) have not
been reviewed, and Wave 2a does not merge on drafted copy.
