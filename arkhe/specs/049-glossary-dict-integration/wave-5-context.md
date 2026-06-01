# Wave 5 Context — Joint Preset Bundle (FR-007 + FR-008)

**Spec:** 049-glossary-dict-integration
**Wave:** 5 of 7 (Joint preset bundle — FR-007 export + FR-008 import)
**Branch:** `feat/049-glossary-dict-integration`
**Completed:** 2026-05-31

---

## Feature Summary

W5 ships the `.papia-preset.json` joint export/import pipeline: a
curator can hand off **one file** containing a collection PLUS every
device-local glossary policy to a teammate, and the teammate can
preview + atomically commit the pair without touching either Dexie
store in isolation.

The export side is the kebab "Bundle (collection + glossary)" item
introduced under the existing CSV/JSON submenu — disabled (with a
"Add at least one glossary entry first" tooltip) when
`db.globalGlossary` is empty. Clicking it streams a
`{slug}-bundle-{YYYY-MM-DD}.papia-preset.json` blob through the same
`downloadBlob` path used by the per-format exports.

The import side is a new 480px `ImportBundlePreviewModal` accessible
from a second "Import preset bundle" eyebrow icon in the My
Collections section. The modal validates the envelope **before any DB
write** (FR-008 AC + Risk 4 mitigation), shows two stat tiles
(Will-add / Already-exist) computed against the live globalGlossary
snapshot, then commits inside a single `db.transaction('rw', ...)`.
Risk 6 is mitigated by a custom skip-on-`source` merge loop (case-
insensitive + whitespace-trimmed) instead of reusing
`importGlossaryJSON`'s blind `bulkPut`. Imported collections
auto-open in the workbench via `setActiveProvider`.

## Architecture Anchors

- **Validation layering.** Envelope structure (kind, version,
  collection presence, glossary array) lives in `parsePresetBundle` →
  returns a discriminated `Result<…>`. Row-level validity
  (`isValidGlossaryEntryRow`) is exported separately so
  `preset-bundle-import.ts` can defense-in-depth check rows inside the
  transaction. **No DB writes anywhere outside the commit handler.**
- **Risk 4 (atomic):** The commit body wraps `collections +
collectionEntries + globalGlossary` in one `db.transaction('rw',
…)`. A test verifies that forcing a throw on `globalGlossary.bulkAdd`
  rolls back the collection + entries writes (verified by re-querying
  `db.collections` post-throw).
- **Risk 6 (skip-on-source merge):** `commitPresetBundle` pre-loads
  the existing source set (provided by caller from the live
  snapshot), iterates the bundle's glossary, skips on
  `source.trim().toLowerCase()` match, and `bulkAdd`s survivors with
  freshly-minted nanoids. Within-bundle dupes (two rows in the same
  bundle sharing a source) also collapse to one row.
- **Collection name collision.** `uniqueCollectionName(base, existing)`
  appends `(2)`, `(3)`, … until free. Mirrors the spec-048 collection-
  rename pattern.
- **No reuse of `importGlossaryJSON`.** Its `bulkPut` overwrites on `id`
  conflict — wrong semantics for curator hand-off. The custom merge
  loop is ~15 lines and lives in its own file.

---

## Completed Tasks

| Task | Title                                                        | Files                                                                                                                                                                             | Tests                                                                                                                      |
| ---- | ------------------------------------------------------------ | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------- |
| T-20 | `PapiaPresetBundle` envelope + IO helpers                    | `lib/preset/preset-bundle-io.ts` (NEW)                                                                                                                                            | 16 in `preset-bundle-io.test.ts`                                                                                           |
| T-21 | Bundle export option in kebab + disabled-when-glossary-empty | `components/Dictionary/DictionarySidebar.tsx` (Bundle kebab item + `glossaryEmpty` prop), `DictionaryWorkbench.tsx` (handler extended, `globalGlossary.length === 0` wired)       | 3 new in `DictionarySidebar.test.tsx`                                                                                      |
| T-22 | `ImportBundlePreviewModal` + eyebrow action                  | `components/Dictionary/ImportBundlePreviewModal.tsx` (NEW), `DictionarySidebar.tsx` (eyebrow button + `onImportBundle` prop), `DictionaryWorkbench.tsx` (state + handler + mount) | 8 in `ImportBundlePreviewModal.test.tsx`                                                                                   |
| T-23 | Atomic write + custom skip-on-source merge                   | `lib/preset/preset-bundle-import.ts` (NEW)                                                                                                                                        | 10 in `preset-bundle-import.test.ts` (incl. rollback-on-throw, case-insensitive skip, within-bundle dedup, name collision) |
| T-24 | Round-trip integrity test                                    | `lib/preset/__tests__/preset-bundle-roundtrip.test.ts` (NEW)                                                                                                                      | 1 (export → import → re-export equivalence modulo `exportedAt` + nanoid)                                                   |

**Bonus hygiene (W4 baseline carry):** Fixed the `CreateGlossaryPolicyModal.test.tsx`
fixture (used `partOfSpeech` instead of `pos`, `"n"` instead of `"noun"`)
that was failing `tsc --noEmit` on HEAD. Two-line edit; W5 quality gate
required typecheck clean.

---

## Quality Gates (Step 4.1c)

| #   | Gate                 | Status | Evidence                                                                                          |
| --- | -------------------- | ------ | ------------------------------------------------------------------------------------------------- |
| 1   | Task completion      | PASS   | tasks.md T-20..T-24 → `Status: COMPLETED` (lines 691/727/758/790/827)                             |
| 2   | File evidence        | PASS   | `git diff --stat` shows 4 changed + 4 new files in skrebe-web only; matches task `Files` metadata |
| 3   | Tests green          | PASS   | skrebe-web: 1088/1088 passing (97 files), `pnpm test` from `packages/skrebe-web`                  |
| 4   | No placeholders      | PASS   | Grep for `TODO\|FIXME\|NotImplementedError` in changed files → 0 matches                          |
| 5   | Acceptance criteria  | PASS   | All AC mapped to file:line below                                                                  |
| 6   | Confessions recorded | PASS   | See § Confessions                                                                                 |

**Pre-existing baseline note:** `vscode-papia` test suite has 3
failures in `lint-active.test.ts` that are unrelated to W5 (present on
HEAD `6e8105b` from W4; verified via `git stash && pnpm -C
packages/vscode-papia test`). Not blocking W5; should be addressed in
a vscode-papia hygiene task.

### Acceptance Criteria → Code Evidence

- **T-20 AC**
  - `CollectionJSON` exported from `dictionary-io.ts` →
    `packages/skrebe-web/src/lib/dictionary/dictionary-io.ts:177`
    (already exported pre-W5; verified)
  - `PapiaPresetBundle` exported from `preset-bundle-io.ts` →
    `preset-bundle-io.ts:38-45`
  - `formatPresetBundle` round-trips → `preset-bundle-io.test.ts:111-125`
    - `preset-bundle-roundtrip.test.ts:71`
  - `parsePresetBundle` Err paths → covers parse-error, not-an-object,
    wrong-kind, wrong-version, missing-collection, missing-glossary
    (`preset-bundle-io.test.ts:128-214`)
  - Unit tests cover happy + error paths → 16 tests in
    `preset-bundle-io.test.ts`

- **T-21 AC**
  - Bundle option in Export submenu → `DictionarySidebar.tsx:271-330`
    (kebab Bundle item rendered after Export JSON)
  - Disabled (tooltip) when global glossary empty →
    `DictionarySidebar.tsx:271-300` (`bundleDisabled` branch +
    `title="Add at least one glossary entry first"`)
  - Filename pattern → `DictionaryWorkbench.tsx:560-565`
    (`${slug}-bundle-${YYYY-MM-DD}.papia-preset.json`)
  - Existing CSV/JSON paths unchanged → `DictionaryWorkbench.tsx:538-553`

- **T-22 AC**
  - File picker accepts both extensions →
    `ImportBundlePreviewModal.tsx:213` (`accept=".papia-preset.json,.json"`)
  - Invalid envelope rejected with clear message →
    `ImportBundlePreviewModal.tsx:138-144` + test
    `ImportBundlePreviewModal.test.tsx:156-181`
  - Preview shows correct stats →
    `ImportBundlePreviewModal.tsx:100-119` (memoized stats)
  - No DB write until commit click → modal only calls `onCommit` from
    `handleConfirm`; verified in `ImportBundlePreviewModal.test.tsx:226-244`
  - Cancel discards → test `ImportBundlePreviewModal.test.tsx:246-262`

- **T-23 AC**
  - Single transaction → `preset-bundle-import.ts:106-129`
  - Mid-transaction throw rolls back ALL writes →
    `preset-bundle-import.test.ts:159-209`
  - Existing entries never overwritten →
    `preset-bundle-import.test.ts:107-139` (case-insensitive skip),
    `141-155` (within-bundle dedup), `163-188` (same-id pre-seed)
  - Skip count accurate → returned in `PresetBundleCommitResult.glossarySkipped`,
    asserted in tests
  - Collection collision → `(N)` suffix tested
    `preset-bundle-import.test.ts:213-227`
  - Imported collection auto-opens → `DictionaryWorkbench.tsx:529-534`
    (`setActiveProvider(result.landingCollectionId)`)

- **T-24 AC**
  - Round-trip test passes → `preset-bundle-roundtrip.test.ts:71-152`
  - ≥3 entries + ≥3 glossary all 3 policies → `ORIGINAL_BUNDLE_JSON`
    has 3 collection words + 3 glossary entries spanning
    `must` / `should` / `avoid`

---

## Confessions — Wave 5

### T-20: PapiaPresetBundle envelope + IO helpers

- **Shortcuts:** None of note.
- **Assumptions:** `CollectionJSON.version` is the numeric literal
  `PAPIA_DICTIONARY_VERSION = 1` (verified at
  `packages/text-core/src/config/papia-dictionary-schema.ts:16`). The
  initial test fixtures hard-coded `"1.0.0"` and failed until the
  validator was tightened to `=== PAPIA_DICTIONARY_VERSION`.
- **Uncertainties:** None.
- **Deviations:** None.

### T-21: Bundle export option in kebab + disabled-when-glossary-empty

- **Shortcuts:** None.
- **Assumptions:** Kebab menu width was widened from `w-[168px]` to
  `w-[224px]` to fit the two-line Bundle item without truncation.
  Sidebar visual review pending (W5b-style screenshot pass) but the
  added tests cover the disabled/enabled toggle.
- **Uncertainties:** None.
- **Deviations:** None.

### T-22: ImportBundlePreviewModal + eyebrow action

- **Shortcuts:** **Mobile parity deferred.** The eyebrow Import-preset-
  bundle button only renders on the desktop sidebar
  (`DictionarySidebar.tsx`), not in `MobileFiltersSheet`. Adding the
  mobile equivalent would require a `MobileDictionary` prop pass-
  through and a BottomSheet tile, mirroring the spec-048 mobile
  collection-modal pattern. Recorded as a W5 follow-up rather than
  blocking the wave (matches spec 048 W4 → W5b cadence on the prior
  spec).
- **Assumptions:** The 480px modal renders cleanly at the smallest
  desktop breakpoint we support (verified visually only via static
  read; no Playwright pass in this wave).
- **Uncertainties:** None.
- **Deviations:** None.

### T-23: Atomic write + custom skip-on-source glossary merge

- **Shortcuts:** None.
- **Assumptions:** The rollback test forces a throw via a function
  monkey-patch on `db.globalGlossary.bulkAdd` rather than triggering a
  real Dexie constraint violation. This is a faster test than
  arranging a unique-index collision against the dynamic nanoid IDs;
  the rollback contract is identical — any throw inside the
  transaction body rolls back all participating tables.
- **Uncertainties:** None.
- **Deviations:** None.

### T-24: Round-trip integrity test

- **Shortcuts:** None.
- **Assumptions:** The order-invariant comparison (`sortByWord` /
  `sortBySource`) is necessary because Dexie's nanoid-keyed storage +
  millisecond-coarse `createdAt` doesn't guarantee a stable insertion
  order across the round trip. The bundle content matters; the array
  ordering does not.
- **Uncertainties:** None.
- **Deviations:** None.

---

## Wave Review Result

**Stage 1 — Spec Compliance:** PASS (self-review, no `--subagent`).
All FR-007 + FR-008 acceptance criteria from `spec.md` have file:line
evidence above. No extra/out-of-scope work.

**Stage 2 — Code Quality:** PASS (self-review).

- Confessed weak spot (mobile parity) is acknowledged as a deferred
  follow-up consistent with spec 048's W4 → W5b cadence.
- Tests cover the explicit Risk 4 + Risk 6 mitigations.
- No layering violations: validation in `*-io.ts`, transaction in
  `*-import.ts`, UI in `ImportBundlePreviewModal.tsx`, wiring in
  `DictionaryWorkbench.tsx`.
- One pre-existing baseline test fixture bug fixed
  (`CreateGlossaryPolicyModal.test.tsx`) — kept the diff minimal.

**Verdict:** APPROVE — proceed to commit + W6.

---

## Git State

- **Branch:** `feat/049-glossary-dict-integration`
- **Last commit at wave-4 close:** `6e8105b feat(skrebe-web): spec 049 W4 — "Create glossary policy" composer (FR-004)`
- **Changed files (W5):**
  - `M packages/skrebe-web/src/components/Dictionary/DictionarySidebar.tsx`
  - `M packages/skrebe-web/src/components/Dictionary/DictionaryWorkbench.tsx`
  - `M packages/skrebe-web/src/components/Dictionary/__tests__/CreateGlossaryPolicyModal.test.tsx`
  - `M packages/skrebe-web/src/components/Dictionary/__tests__/DictionarySidebar.test.tsx`
  - `?? packages/skrebe-web/src/components/Dictionary/ImportBundlePreviewModal.tsx`
  - `?? packages/skrebe-web/src/components/Dictionary/__tests__/ImportBundlePreviewModal.test.tsx`
  - `?? packages/skrebe-web/src/lib/preset/preset-bundle-io.ts`
  - `?? packages/skrebe-web/src/lib/preset/preset-bundle-import.ts`
  - `?? packages/skrebe-web/src/lib/preset/__tests__/preset-bundle-io.test.ts`
  - `?? packages/skrebe-web/src/lib/preset/__tests__/preset-bundle-import.test.ts`
  - `?? packages/skrebe-web/src/lib/preset/__tests__/preset-bundle-roundtrip.test.ts`

---

## Forward Note for W6 / W7

- **W6 (`/glossary` editor — FR-003).** No new bundle surface needed.
  W6's T-29 "verify Open in glossary link" closes the
  cross-reference loop opened in W2. The `/glossary?selectedId={id}`
  href emitted by the existing W4 duplicate-banner is already wired —
  W6 just needs to mount the route at `app/(app)/glossary/page.tsx`.
- **Mobile parity follow-up.** The Import-preset-bundle eyebrow icon
  is desktop-only in W5. Add a mobile parity task in W7 (or as a
  spec-049 W5b/W5c-style follow-up) to mount the same modal from
  `MobileFiltersSheet`. Estimated ~30 min: thread `onImportBundle`
  through `MobileDictionary`, render an import-pill alongside the
  existing collection-import pill, lift `ImportBundlePreviewModal`
  above the mobile early-return (same pattern as spec-048's
  fix/048-mobile-collection-modals branch).
- **vscode-papia baseline failures.** 3 failing tests in
  `lint-active.test.ts` carry over from W4's HEAD. Not blocking
  spec-049 but worth flagging in W7 quality gates or as a separate
  hygiene task.
- **No new ADR-0021 risks introduced.** The cross-ref invariant
  (derived at render time, never persisted) is unchanged — bundle
  import only WRITES to the same three tables that already participate
  in the index; W2's `useCrossRefIndex` will pick up the new entries
  reactively without a single line of change in the hook.

---

## Resume Instructions

To continue with Wave 6 (`/glossary` editor — FR-003):

```bash
/core:develop @arkhe/specs/049-glossary-dict-integration/
```

For a fresh context window (recommended for large features):

1. Run `/clear` (or start a new conversation)
2. Paste and run: `/core:develop @arkhe/specs/049-glossary-dict-integration/`
