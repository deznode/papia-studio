# Wave 4 Context — Composer (FR-004)

**Spec:** 049-glossary-dict-integration
**Wave:** 4 of 7 (Composer — FR-004 "Create glossary policy")
**Branch:** `feat/049-glossary-dict-integration`
**Completed:** 2026-05-31

---

## Feature Summary

W4 lights up the FR-004 "Create glossary policy" composer: a 560px modal
on the spec-047 `Modal` shell, pre-filled from the source dictionary
entry's post-correction fields. Two entry points fire it — EntryDetail's
empty-state inlay button (W2 left a hook; W4 activates it) and a new
3-dot row kebab on `DictionaryListRow`. Both surfaces respect the
"no English gloss" disabled-with-tooltip rule per FR-004 AC.

The duplicate guard is a case-insensitive `source` lookup against the
live `globalGlossary` snapshot (`useLiveQuery` in `DictionaryWorkbench`);
a warning banner under the source field offers click-through to
`/glossary?selectedId={existing.id}`. The link still 404s — W6 ships
the `/glossary` route — but the banner already exposes the right href so
W6/T-29 verification just becomes "the link works now," not a wiring
change.

On save: `nanoid()` mints the id, `GlobalGlossaryService.create()`
writes to Dexie, the modal closes, and W2's `useCrossRefIndex`
re-emits within one tick so the G badge appears on the source row
without any additional plumbing.

## Architecture Anchors

- **ADR-0021 invariant** (cross-refs derived at render time, never
  persisted) unchanged. W4 only WRITES to `db.globalGlossary` —
  cross-refs are still computed at render time by W2's selectors.
- **Risk 2** (correction overrides): the modal NEVER reads prefill from
  the raw entry. `DictionaryWorkbench` derives `effectiveEnglish`,
  `effectiveHeadword`, `prefillContext`, `prefillNotes` from
  `correction.corrections` first, then falls back to entry fields.
  The modal's `entry: DictEntry | null` prop is used ONLY for the
  eyebrow label (`headword · dialect`).
- **Modal shell reuse**: `CreateGlossaryPolicyModal` mounts on the
  shared spec-047 `Modal` (Escape, focus trap, focus restoration). The
  composer adds form-level keydown for ⌘⏎ submit (chip-input intercepts
  bare Enter for chip commit; segmented control buttons don't submit
  forms — so form-native Enter isn't enough).
- **Single live query**: the workbench grows ONE additional
  `useLiveQuery` (`globalGlossary`). The duplicate guard inside the
  modal is a pure `useMemo` over the snapshot — no per-keystroke Dexie
  reads, no debounce, no race.

---

## Completed Tasks

| Task | Title                                           | Files                                                                                                                                                                                                          | Tests                                                 |
| ---- | ----------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ----------------------------------------------------- |
| T-17 | `CreateGlossaryPolicyModal` component           | `components/Dictionary/CreateGlossaryPolicyModal.tsx` (NEW)                                                                                                                                                    | 13 pass (covered by T-19)                             |
| T-18 | Wire composer into `EntryDetail` + row kebab    | `EntryDetail.tsx` (button activation), `DictionaryListRow.tsx` (kebab + menu), `DictionaryList.tsx` (per-row closure threading), `DictionaryWorkbench.tsx` (state + modal mount + live `globalGlossary` query) | 4 new row-kebab tests in `DictionaryListRow.test.tsx` |
| T-19 | Composer unit tests — prefill + duplicate guard | `__tests__/CreateGlossaryPolicyModal.test.tsx` (NEW)                                                                                                                                                           | 13 pass                                               |

Net new tests: **17** (composer 13 + kebab 4). Full skrebe-web suite:
**1050/1050** pass (was 1033 after W3 — +17 net). llm-core: 78/78
unchanged (no llm-core diff in W4).

### Quality Gate Evidence

- **Lint:** `pnpm lint` → exit 0, 0 errors / 0 warnings (post-autofix).
- **Typecheck:** `pnpm -C packages/skrebe-web exec tsc --noEmit` → exit 0.
- **Tests:** `pnpm -C packages/skrebe-web test` → 93 files, 1050 tests pass.
- **No placeholders:** `grep -n "TODO\|FIXME\|XXX\|NotImplemented"` over
  all six changed/created files → 0 matches.
- **Acceptance criteria → evidence** (file:line):
  - FR-004 / T-17 AC1 (prefill 5 fields): `CreateGlossaryPolicyModal.tsx:104-111` (`useState` initialisers), `127` (re-sync on `open`/`effective*`).
  - FR-004 / T-17 AC2 (required fields): `CreateGlossaryPolicyModal.tsx:137-140` (`isValid`).
  - FR-004 / T-17 AC3 (duplicate guard CI): `CreateGlossaryPolicyModal.tsx:131-135` (memoized lookup).
  - FR-004 / T-17 AC4 (banner href): `CreateGlossaryPolicyModal.tsx:284` (`/glossary?selectedId=…`).
  - FR-004 / T-17 AC5 (save w/ nanoid + create): `CreateGlossaryPolicyModal.tsx:176-185`.
  - FR-004 / T-17 AC6 (⌘⏎ + Esc + Cancel): `CreateGlossaryPolicyModal.tsx:208-216` (⌘⏎), `Modal.tsx:82-92` (Esc), `CreateGlossaryPolicyModal.tsx:339-345` (Cancel button).
  - FR-004 / T-18 AC1 (EntryDetail button activates): `EntryDetail.tsx:722-728` (`disabled={!onCreateGlossaryPolicy}`), `DictionaryWorkbench.tsx:889-893` (wire-up).
  - FR-004 / T-18 AC2 (row kebab opens modal): `DictionaryListRow.tsx:148-172` (kebab button), `DictionaryListRow.tsx:173-217` (menu + item), `DictionaryList.tsx:337-342` (per-row closure).
  - FR-004 / T-18 AC3 (disabled-with-tooltip when no English): `DictionaryListRow.tsx:189-192` (`disabled={!hasEffectiveEnglish}` + `title=` rule); EntryDetail inlay doesn't render at all when `effectiveEnglish` is empty, so the implicit case is structural.
  - FR-004 / T-18 AC4 (G badge appears within one tick): `DictionaryWorkbench.tsx:102` (`useCrossRefIndex`) — W2 livequery fires automatically on `globalGlossary` write; no plumbing change needed.

---

## Confessions — Wave 4

### T-17: `CreateGlossaryPolicyModal` component

- **Shortcuts:** The chip-input is intentionally minimal — no paste-list
  expansion (`"a,b,c"` pasted into the draft would commit only on
  Enter/comma, not as 3 chips at once). FR-004 explicitly seeds a
  single chip per pre-fill rule, so multi-paste is out of scope; if
  glossary-editor reuse in W6 needs it, lift it then.
- **Assumptions:** "Notes" prefill takes `correction?.notes` rather
  than any field on `DictEntry` (no such field exists). The spec text
  ("notes = entry.notes") was a conceptual placeholder for "the user's
  per-entry editor note," which IS `WordCorrection.notes`. Verified by
  reading `text-core/src/dictionary/types.ts:48-87`.
- **Uncertainties:** The "Backspace pops last chip" behavior is a
  standard chip-input UX nicety but is NOT in FR-004's AC list. Kept it
  because the alternative (force user to click the X) is fussier for
  keyboard-first curators; happy to remove if the eval pass dislikes
  it.
- **Deviations:** Spec said "Cancel discards changes" — implemented by
  closing the modal (Modal shell focus restoration + the `useEffect`
  that re-syncs state on `open`); no separate "discard" confirmation.

### T-18: Wire composer into `EntryDetail` + row kebab

- **Shortcuts:** The row kebab uses the same hover-fade-in opacity
  pattern as the checkbox (`opacity-0 group-hover/row:opacity-100`).
  Mobile / touch-only users will need to tap the row to surface the
  kebab — acceptable given the EntryDetail inlay is the primary path on
  desktop, and mobile parity for the composer is explicitly out of
  scope for spec-049 (per the spec's "deferred" list: mobile composer
  not in scope).
- **Assumptions:** "Both disabled with tooltip when entry has no
  English" — for the EntryDetail surface, "no English" means the inlay
  is hidden entirely (the empty-state button is INSIDE the inlay which
  only renders when `effectiveEnglish !== ""`). For the row kebab, the
  menu item itself is disabled-with-tooltip. This is a deliberate
  asymmetry — opening a modal-spawning button on an empty-English
  inlay would be confusing.
- **Uncertainties:** The W2 inlay's "Coming in W4" tooltip text was a
  W2 placeholder; the W4 disabled state changes to use no tooltip when
  `onCreateGlossaryPolicy` IS wired (the structural "no inlay" rule
  handles the empty-English case). If a future reviewer prefers an
  explicit defensive tooltip, the slot is there.
- **Deviations:** Plan said the composer state lives in
  `DictionaryWorkbench`; I added one local `useLiveQuery` on
  `db.globalGlossary` alongside the existing `useCrossRefIndex`. The
  duplicate-guard needs the WRITABLE global glossary, not the merged
  effective glossary, so I used `db.globalGlossary.toArray()` directly
  rather than reusing `useEffectiveGlossary` (which mixes in
  bundle-glossary entries that can't be edited from the dictionary
  surface anyway).

### T-19: Composer unit tests — prefill + duplicate guard

- **Shortcuts:** Each prefill rule has its own focused test rather than
  one combined "all 5 fields at once" assertion. Slightly verbose, but
  failure messages point to the specific field that drifted.
- **Assumptions:** The `vi.mock("@/lib/storage/global-glossary")` must
  appear BEFORE `import { CreateGlossaryPolicyModal }` because vitest's
  hoisting only hoists `vi.mock` to the top of the file, not above the
  import (jest semantics). Verified by deliberately placing the mock
  below the import in a draft; tests fail because the real Dexie call
  fires.
- **Uncertainties:** The ⌘⏎ test asserts `metaKey: true` on a
  `keydown` dispatched to `<form>`. Works in jsdom + the real
  browser; on Windows/Linux the `ctrlKey` path applies — the modal
  treats both equivalently (`metaKey || ctrlKey`), but I only tested
  the `metaKey` branch directly. The `||` is a one-line guard, so the
  risk is low.
- **Deviations:** None. Added two extra validation-gate tests
  (submit disabled when targets empty / source whitespace) because
  they were trivial coverage adjacent to the AC list.

---

## Wave Review Result

### Stage 1: Spec Compliance — **PASS** (self-review)

All 17 acceptance criteria across T-17/T-18/T-19 mapped to file:line
evidence above. FR-004 deliberate-cuts honored:

- **No bulk-from-selection composer.** The row kebab is per-row only.
  `BulkPane` (the bulk-selection panel) was not modified — the only
  bulk action remains existing flag/move/delete.
- **Per-entry "deliberate decision" framing preserved.** The composer
  is a modal action that closes after one save; no inline editing on
  the row.

ADR-0021 invariant unchanged — W4 writes to `db.globalGlossary` only
(the existing normative-vs-descriptive boundary). No cross-write into
`collections` / `collectionEntries`.

Risk 2 (correction-override safety) honored by deriving the four
prefill props in `DictionaryWorkbench` from
`getCorrectionForWord(composerEntry.headword)` first, then falling back
to the entry's own fields. The modal's tests assert this contract
explicitly (`prefills source from effectiveEnglish (post-correction)`
passes `effectiveEnglish="dwelling"` while the entry's
`definitions[0].gloss` is `"house"`).

### Stage 2: Code Quality — **PASS** (self-review)

- **Composer modal** follows the `NewCollectionModal` pattern (same
  Modal-shell wrapping, same form-level submit gating, same
  `useEffect` on `open` to re-sync state). Net new surface area is the
  chip-input + segmented control + duplicate-banner — all kept inline
  in the same file because none is reused elsewhere yet (a W6 split
  into `<ChipInput>` / `<SegmentedControl>` is fair game when
  `GlossaryDetail` grows the same shape, per plan.md W6 notes).
- **Row kebab** is feature-flagged on `onCreateGlossaryPolicy`
  presence — older call sites that don't pass it (none in production;
  this is a defensive future-proof) render no kebab at all.
- **`DictionaryWorkbench`** gained one `useLiveQuery` +
  one `useState<DictEntry | null>` + one IIFE-mounted modal block.
  No changes to the existing render tree above the modal mount.
- **Color tokens:** Segmented control's active tint uses
  `oklch(from var(--token) l c h / 0.12)` via inline `style`, matching
  `PolicyChip.tsx`'s exact pattern (`POLICY_TOKEN` mapping). This is
  the single source of truth for must/should/avoid color so the
  composer's "Policy" preview matches the chip the user sees after
  save.
- **No placeholders / TODOs** in any changed file (grep clean).

---

## Forward Note for W5 / W6

- **W5 (joint preset bundle)** — no new surface area shared with W4.
  W5's `PapiaPresetBundle.glossary` field will reuse
  `GlobalGlossaryService.bulkCreate` + `getAll` (existing); the bundle
  import path's "skip on conflict" merge can reuse the same
  case-insensitive source lookup pattern the composer's duplicate
  guard uses (line 131-135 of the modal).
- **W6 (glossary editor)** — `GlossaryDetail` will need the same
  segmented control + targets chip input. When W6 splits those into
  `<PolicySegmentedControl>` and `<TargetsChipInput>`, the composer
  should adopt the extracted primitives in the same wave.
- **W6 (Open in glossary)** — both the W2 inlay's "Open in glossary"
  link AND the W4 duplicate banner's "edit the existing entry" link
  point at `/glossary?selectedId=…`. Both light up the moment W6/T-25
  ships the route. Playwright in W7 verifies both surfaces (per W7's
  smoke flow list in plan.md:222-226).

---

## Git State

```
Branch: feat/049-glossary-dict-integration
Status: dirty (W4 not yet committed)
Modified: 5 files (tasks.md + DictionaryList.tsx + DictionaryListRow.tsx + DictionaryWorkbench.tsx + EntryDetail.tsx + DictionaryListRow.test.tsx)
Untracked: 2 files (CreateGlossaryPolicyModal.tsx + CreateGlossaryPolicyModal.test.tsx + wave-4-context.md)
Last commit before W4: 416b64c feat(skrebe-web): spec 049 W3 — translation context (FR-005 + FR-006)
```

---

## Resume Instructions

To continue with Wave 5:

```bash
/core:develop @arkhe/specs/049-glossary-dict-integration/
```
