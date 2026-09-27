# Wave 2c Context — storage, migration, sidebar and dialogs

**Spec:** 070-kriolu-app-locale · **Tasks:** T-17 + T-18 · **Date:** 2026-09-22
**Branch:** `feat/070-wave-2b`

## Shape of the wave

Extraction (T-17) and drafting (T-18) landed **in one change**, the Wave 2b shape, ruled by
Joaquim on 2026-09-22. The `pending-translation` register documents the opposite intent
("Waves 2b and 2c will repopulate it between their extraction and drafting halves"), and the
reason it gives is that drafting is blocked on T-05, the term glossary. **T-05 is closed** —
three ruling sessions deep — so the block the register exists to absorb no longer applies. The
register therefore stayed empty, and `/kea` never renders raw key paths on this branch.

## What shipped

**47 new keys across 5 new namespaces + 3 extended ones.** 659 catalog strings, up from 612.

| Namespace            | Keys | Surface                                                 |
| -------------------- | ---: | ------------------------------------------------------- |
| `migration`          |   21 | `storage/MigrationPrompt.tsx` — all four phase bodies   |
| `sidebar` (extended) |   11 | `BundleList`, `FileTree`, `ProjectPanel`                |
| `importScope`        |    5 | `ImportScopeDialog`                                     |
| `storage`            |    4 | `StorageBar`                                            |
| `restoreDialog`      |    3 | `RestoreDialog`                                         |
| `theme`              |    2 | `ThemeToggle` — **shared**, renders in both route trees |
| `appNav` (extended)  |    1 | `BrandChip` aria-label                                  |

Both orphan strings the gap doc left unassigned (`ThemeToggle.tsx:29`,
`BrandChip.tsx:30`) are closed here, per Joaquim's 2026-09-22 ruling.

## Findings

### 1. The marketing payload invariant had to be superseded, by exactly two strings

`client-namespaces.test.ts` asserted the marketing payload was **byte-identical to pre-T-01**:
"the refactor must not change a single byte of what the marketing surface ships."

`ThemeToggle` renders in `marketing/MarketingHeader.tsx` _and_ the app shell. Its label was a
hardcoded English literal, so the marketing tree never carried it. Translating it means
marketing must now ship `theme`, because `IntlProvider` replaces rather than merges. **No
namespace placement avoids this** — the growth is inherent to translating a both-trees
component, not a placement mistake.

The test now pins the expected marketing set _exactly_ (`localeSwitcher`, `theme`, `nav`)
rather than relaxing to a subset check, and separately asserts every pre-T-01 namespace still
ships unchanged. Same move Wave 2a made for the app-tree comparison below it.

### 2. T-17's fs-adapter acceptance criterion rests on a premise the code does not support

> `fs-adapter.ts`'s "Bilingual documents are not supported in folder mode." (ADR-0023) is
> translated as user-facing copy

It is **not** user-facing. Traced end to end:

- `StartChooser.tsx:79-82` disables the bilingual card in FS mode and shows
  `t("fsBilingualDisabled")` — that is the user-facing copy, and it is **already translated**
  (Wave 2a): `Dokumentu na dos lingua ka ta funsiona na modu di pasta. Muda pa memoria di
navegador.`
- `SkrebeApp.tsx:103-110` calls `adapter.create(input)` with **no `try`/`catch`**.

So the `fs-adapter` throw is an unreachable-by-design invariant backstop. Translating it would
produce a string no user can reach, and would leave a dead catalog key. **Left in English, and
the AC is not met as written.** Closing it properly means deciding whether `create()` failures
should surface as a toast at all — a behaviour change, not a copy change.

### 3. The same applies to the rest of `lib/storage/*`, so none of it moved

`MigrationPrompt.tsx:91,104` and `FileTree.tsx:57` do render `err.message` straight to the
user, so storage errors _can_ reach a screen. But the messages that arrive there are
overwhelmingly browser-generated `DOMException` text, which is English regardless of what we
do. Routing our own thrown strings through the catalog needs a stable error **code** on each
throw plus a code→message map at every display site — a real refactor of the storage layer,
and T-17's AC does not ask for one.

Speculative keys for `crossDirectoryRename`, `emptySlug`, `exportNoTarget`, `glossaryNotArray`
and `tmxParseError` were drafted and then **removed** rather than left dead.

### 4. `settings/types.ts` contributes nothing, because its only consumer is deferred

T-17 lists `settings/types.ts` in its file set. Its `AUTOSAVE_OPTIONS` labels ("Fast (500ms)"
… "Disabled") have exactly one consumer: `components/Settings/EditorSection.tsx`, inside the
**deferred** Settings surface. Translating them means editing a component this spec explicitly
defers, so they stayed. A `common.disabled` key was added and then removed once the consumer
was traced.

### 5. Three strings were invisible to the extractor — two shapes, both now known

The sizing script (`size-deferred-surfaces.py`) missed:

- `FileTree.tsx:120` `Couldn&apos;t load project files:` — **HTML entity** inside JSX text.
- `RestoreDialog` body and `StorageBar` fallback notice — **multi-line JSX text nodes**; the
  extractor's `JSX_TEXT` pattern is line-bounded.
- `ProjectPanel.tsx:140` `<span>TM</span>` — below the 2-character prose threshold.
- (`AUTOSAVE_OPTIONS`' four other labels were hidden by the paren filter — `Fast (500ms)`.)

All were found by targeted sweeps afterwards. **A per-file pass does not find these; a shape
pass does** — the same lesson `wave-2a-extraction-gap.md` recorded.

### 6. `RestoreDialog` was formatting dates with the bare locale

It called `new Date(...).toLocaleString()`, which passes the bare `kea` tag to `Intl` and
resolves to en-US in Chromium. Switched to `useLocaleFormat`, the established helper.

### 7. `BundleList`'s "Untitled" fallback is load-bearing for search

`BundleList.tsx:23` used the fallback title inside the **search filter**, not only the row
label. Translating the label alone would leave a Kriolu user searching the Kriolu word they can
see and matching nothing. One `untitled` value now drives both, and the test types into the box
rather than asserting the label — **proven non-vacuous**: reverting the filter to `"Untitled"`
fails that test and only that test.

## Review — Joaquim, 2026-09-25 (T-18 merge gate)

11 of 47 keys revised (plus one Wave 2a key for consistency). The rest were approved as drafted.

| Key                                | Draft                                        | Ruled                                       | Why                                                                               |
| ---------------------------------- | -------------------------------------------- | ------------------------------------------- | --------------------------------------------------------------------------------- |
| `migration.aborted`                | `Trabadju para. {message}`                   | `Ka konsigi muda. {message}`                | Names what failed and reuses `ka konsigi` + `muda`, so `para` isn't needed        |
| `migration.completePartialSkipped` | `{count} ka muda (ja tinha na pasta).`       | `{count} ka muda.`                          | Reason dropped. `tinha` read as non-neutral                                       |
| `migration.completeSkippedSuffix`  | `({count} ja tinha i ka muda)`               | `({count} ka muda)`                         | Same                                                                              |
| `migration.completeIntact`         | `…ta fika interu.`                           | `…ka muda.`                                 | Matches `migration.untouched`, so `interu` isn't needed                           |
| `migration.errVanished`            | `Dokumentu disparse di memoria di navegador` | `Ka atxa dokumentu na memoria di navegador` | Reuses `atxa`, so `disparse` isn't needed                                         |
| `migration.prompt`                 | `Bu kre gardal komu fitxeru…?`               | `Garda komu fitxeru…?`                      | `-l` was singular for plural bundles. Object dropped instead of switching to `-s` |
| `restoreDialog.title`              | `Volta pa es verson?`                        | `Uza es verson?`                            | "Use this version"                                                                |
| `restoreDialog.restore`            | `Volta`                                      | `Uza`                                       | Same                                                                              |
| `restoreDialog.body`               | `Antis di volta, … Bu pode disfazel senpri.` | `Antis di uza, … Bu pode disfaze senpri.`   | Same, and the clitic object dropped                                               |
| `importScope.question`             | `Undi ki entrada importadu debe fika?`       | `Undi ki entrada debe fika?`                | The dialog already says "import"                                                  |
| `storage.fsRequiresChromium`       | `…sta seguru na memoria…`                    | `…sta la na memoria…`                       | Avoids `seguru`                                                                   |
| `versionHistory.restore` (2a)      | `Volta pa es verson`                         | `Uza es verson`                             | Matches the dialog it opens                                                       |

**Approved as drafted:** `dokumentu` for "bundle" throughout (Part C item 2), `Muda pa modu skuru/klaru`,
`prujetu`, `Mostra arkivadu`, `sin`/`nau`, `komu`, `Chromium`.

**Wordlist fix it forced:** `Ka atxa dokumentu` raised `ALUPEC_NEGATION_KA_POS`, which broke the
repo-root `lint:catalogs:test` pin (exactly 3 advisories). The cause was data, not the rule: the
extraction row for `atxa` read `pos: "noun"`, `english: "Direction"`, although its `sense` was
already "find". A curator record in `arkhe/audit/wordlist-additions.json` now corrects `pos` → `verb`
and `english` → `Find`, and the catalog is back to 3 advisories. The package-level gate had passed
because only the repo-root gate carries the pin.

## Verification

- `pnpm lint` (repo root) — clean; 17 pre-existing warnings, 0 errors
- `lint:catalogs` — **659 strings clean**, still exactly **3** `Mas` advisories (the contract
  test pins that number)
- `tsc --noEmit` — clean
- `pnpm -C packages/skrebe-web test` — **2124 passed, 192 files**
- `pnpm build:web` — succeeds, **59 routes**, no pre-rendering losses
- en↔kea parity exact at 658 keys; `PENDING_TRANSLATION_NAMESPACES` empty throughout

Three existing suites (`FileTree`, `ProjectPanel`, `MigrationPrompt`) moved from bare `render`
to `renderIntl`, which defaults to `en` — so their English assertions are unchanged, satisfying
T-18's "2c tests pass under `en` unchanged".

## What is NOT done

- **T-18's merge gate** — Joaquim reviews the 2c diff. Packet: `wave-2c-review.md`
  (47 keys, 17 new word types). This branch does not merge on drafted copy.
- **T-17 AC 4** (fs-adapter bilingual message) — not met as written; see finding 2.
- **Wave V** (T-19 locale nav in a browser, T-20 regression sweep) untouched.
- Not seen in a browser: the migration dialog needs a real FS-mode directory pick.
