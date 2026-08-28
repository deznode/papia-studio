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

## Next

**T-05's 12 rulings are the gate for everything remaining.** They unblock T-11 (draft
`kea.json` for 2a), which empties the pending register, which unblocks T-13's review — and the
same rulings unblock Waves 2b and 2c.

Wave 2b (T-14 → T-16, 204 strings) and 2c (T-17 → T-18, 65 strings) can begin their
_extraction_ halves now, exactly as 2a did, adding namespaces to the pending register as they
go. Whether that is wise depends on how long the register is allowed to grow: every namespace
in it is a piece of `/kea` rendering key paths, and the branch cannot ship until it is empty.
Two more waves of extraction before any drafting would put the entire app surface in that
state at once.
