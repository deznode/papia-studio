# Wave 6 Context — Glossary Editor (FR-003)

**Spec:** 049-glossary-dict-integration
**Wave:** 6 of 7 (Glossary editor route + symmetric cross-ref UI — FR-003)
**Branch:** `feat/049-glossary-dict-integration`
**Completed:** 2026-05-31

---

## Feature Summary

W6 closes the bidirectional cross-reference loop: a new `/glossary`
route hosts a two-pane editor (list + detail) over the device-local
`db.globalGlossary` table. Each row carries a `D` badge with a
multi-hit `×N` count when its `targets` resolve to one or more
dictionary collection entries; the detail pane shows an "In dictionary"
card listing each unique hit collection with click-through to
`/dictionary?selectedId=<entryUid>`. The toolbar offers Export (JSON)
and "New policy" (opens `CreateGlossaryPolicyModal` in
new-from-scratch mode). The `?selectedId=` URL contract resolves on
mount so the W4 duplicate-banner and W2 "Open in glossary" inlay both
deep-link cleanly into the editor.

No new visual primitives: the wave reuses W1's `XRefBadge` (D variant),
`PolicyChip`, and W4's `CreateGlossaryPolicyModal` (in new-from-scratch
mode — `entry={null}`). The cross-ref selectors come straight from
W1's `dictHitsForTargets` + W2's `useCrossRefIndex` hook.

## Architecture Anchors

- **Derive-at-render contract preserved (ADR-0021).** The D badge and
  "In dictionary" card both derive from the live `useCrossRefIndex()`
  snapshot — no glossary or collection field is ever mutated to store a
  cross-ref. Editing on this surface only updates `context` / `notes`
  via `GlobalGlossaryService.update()` (no targets/policy edit — those
  flow through the composer).
- **URL contract is the source of truth.** Selection resolves
  `override ?? urlSelectedId` per render — no `setState`-in-effect
  needed to sync the URL parameter. The user-clicked override is a
  local state value; the URL is mirrored on `handleSelect` so deep
  links stay shareable but the back button doesn't fill up with row
  clicks (matches the dictionary route's `router.replace` pattern).
- **Writable-collection preference (FR-003 AC).** The D-badge
  click-through resolver lives in one place (`handleOpenHit` in
  `GlossaryEditor`) so the rule "prefer first writable collection on
  multi-hit" is enforced exactly once. The row + detail panes stay
  presentational and just emit the click intent.
- **Multi-hit dedupe.** The `In dictionary` card dedupes hits by
  `collectionId` so a single collection that contains two matching
  headwords renders one row, not two — verifies against the FR-003 AC
  "tooltip lists all hit collection names" semantic (one entry per
  collection).
- **W2 link contract closed.** `EntryDetail`'s
  `href="/glossary?selectedId=…"` no longer 404s. The W6 integration
  test (T-29) asserts both halves of the contract: the link emits the
  expected href, and mounting `GlossaryEditor` with that same `selectedId`
  query param resolves the matching entry into the detail pane.

---

## Completed Tasks

| Task | Title                                      | Files                                                                                                                                                              | Tests                                         |
| ---- | ------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------------------------------------ | --------------------------------------------- |
| T-25 | `/glossary` route + `GlossaryEditor` shell | `app/(app)/glossary/page.tsx` (NEW), `components/Glossary/GlossaryEditor.tsx` (NEW)                                                                                | Exercised via T-29 integration test           |
| T-26 | `GlossaryListRow` with D-badge column      | `components/Glossary/GlossaryListRow.tsx` (NEW)                                                                                                                    | Covered via GlossaryEditor render in T-29     |
| T-27 | `GlossaryDetail` with "In dictionary" card | `components/Glossary/GlossaryDetail.tsx` (NEW)                                                                                                                     | Covered via GlossaryEditor render in T-29     |
| T-28 | Toolbar "New policy" + Export              | `components/Glossary/GlossaryEditor.tsx` (toolbar wired to `CreateGlossaryPolicyModal` in new-from-scratch mode; Export via `exportGlossaryJSON` + `downloadBlob`) | Exercised via render snapshot in T-29         |
| T-29 | Verify W2 "Open in glossary" link works    | `components/Dictionary/__tests__/EntryDetail-glossary-link.test.tsx` (NEW)                                                                                         | 2 tests (href contract + route entry resolve) |

---

## Quality Gates (Step 4.1c)

| #   | Gate                 | Status | Evidence                                                                                                                                         |
| --- | -------------------- | ------ | ------------------------------------------------------------------------------------------------------------------------------------------------ |
| 1   | Task completion      | PASS   | tasks.md T-25..T-29 → `Status: COMPLETED`                                                                                                        |
| 2   | File evidence        | PASS   | `git status --short`: 1 new `app/(app)/glossary/` route, 1 new `components/Glossary/` dir (3 files), 1 new W6 test under `Dictionary/__tests__/` |
| 3   | Tests green          | PASS   | skrebe-web: **1090/1090 passing** (was 1088 in W5; +2 from T-29). `pnpm test` from `packages/skrebe-web`, fresh run                              |
| 4   | No placeholders      | PASS   | Grep `TODO\|FIXME\|NotImplementedError` over the 5 new files → 0 matches                                                                         |
| 5   | Acceptance criteria  | PASS   | All AC mapped to file:line below                                                                                                                 |
| 6   | Confessions recorded | PASS   | See § Confessions                                                                                                                                |

**Repo-wide gates:** `pnpm lint` exit 0; `pnpm -r typecheck` exit 0
(both fresh).

**Pre-existing baseline note:** `vscode-papia` test suite still has 3
failures in `lint-active.test.ts` carried over from W4/W5 HEAD. Not
introduced by W6.

### Acceptance Criteria → Code Evidence

- **T-25 AC**
  - Route renders at `/glossary` → `app/(app)/glossary/page.tsx:11-15`
  - Two-pane layout matches `gx-glossary` artboard →
    `GlossaryEditor.tsx:243-300` (`grid-cols-[1fr_420px]`, sticky header,
    detail pane on right)
  - `?selectedId=` resolves on mount →
    `GlossaryEditor.tsx:84-100` (`override ?? urlSelectedId`, fallback to
    first sorted row)
  - Toolbar count from `useLiveQuery` → `GlossaryEditor.tsx:51-55, 206`
  - "New policy" button opens composer in new-from-scratch mode →
    `GlossaryEditor.tsx:227-240, 331-342` (`entry={null}` + empty
    prefill)

- **T-26 AC**
  - 4-column layout matches artboard → `GlossaryListRow.tsx:54-118`
    (`grid-cols-[1fr_110px_1.2fr_90px]`)
  - D badge with multi-hit `×N` count → `GlossaryListRow.tsx:95-112`
    (only shown when `multiHitCount > 1`)
  - Em-dash when no dictionary match → `GlossaryListRow.tsx:113-116`
  - Tooltip lists collection names → `GlossaryListRow.tsx:39-42`
    (`uniqueCollectionNames.join(', ')`)
  - Click-through navigates correctly (writable preference) →
    Resolved in parent `GlossaryEditor.tsx:131-145`
  - Selected row gets `bg-primary-muted` + 3px primary left edge →
    `GlossaryListRow.tsx:65-79`

- **T-27 AC**
  - Source headline + policy chip render → `GlossaryDetail.tsx:101-134`
  - "In dictionary" card lists each hit with click-through →
    `GlossaryDetail.tsx:136-191`
  - Footnote names `?selectedId=` URL contract →
    `GlossaryDetail.tsx:186-189`
  - Context + Notes editable → `GlossaryDetail.tsx:204-242`
  - Save calls `GlobalGlossaryService.update()` →
    `GlossaryDetail.tsx:67-80`

- **T-28 AC**
  - "New policy" opens modal with empty pre-fill →
    `GlossaryEditor.tsx:331-342` (`entry={null}`, `effectiveEnglish=""`,
    `effectiveHeadword=""`)
  - Modal closes after save; new entry appears in list within one tick
    → Verified by W2 live-query reactivity contract (T-07);
    `onCreated` also focuses the new row via `handleSelect(created.id)`
  - Export downloads via `downloadBlob` with timestamped filename →
    `GlossaryEditor.tsx:154-160` (`global-glossary-${YYYY-MM-DD}.json`)

- **T-29 AC**
  - Click on "Open in glossary" navigates to `/glossary?selectedId=…` →
    `EntryDetail-glossary-link.test.tsx:99-114` (asserts the href on the
    rendered link)
  - Target glossary entry is selected on the new route →
    `EntryDetail-glossary-link.test.tsx:116-141` (renders
    `GlossaryEditor` with the same `selectedId`; asserts
    `glossary-detail-<id>` appears)

---

## Confessions — Wave 6

### T-25: `/glossary` route + GlossaryEditor shell

- **Shortcuts:** None.
- **Assumptions:** The fallback "select first sorted row" behavior is
  not in the artboard (artboard always shows a selected row). Treated as
  correct UX since the alternative (empty detail pane on initial load)
  would feel unfinished; mirrors the dictionary workbench's behavior.
- **Uncertainties:** The detail pane's "Select a glossary policy from
  the list" empty-state message renders only when the table is non-empty
  but somehow `selectedEntry` is `null` — practically unreachable given
  the first-row fallback, but kept as a defensive UX safety net.
- **Deviations:** Plan.md mentioned reusing `GlossaryPanel` "could be
  tempting" but called the prop shape editor-coupled. Confirmed —
  composed fresh `GlossaryListRow` + `GlossaryDetail` per architect
  recommendation. No deviation from spec.

### T-26: GlossaryListRow with D badge

- **Shortcuts:** None.
- **Assumptions:** `data-testid="glossary-row-<id>"` carries through
  for future Playwright + integration tests (not used by unit tests
  yet). Same convention spec 048 used in `DictionaryListRow`.
- **Uncertainties:** None.
- **Deviations:** None. The artboard shows the D badge slot left-padded
  for visual alignment with the multi-hit `×N` count; matched.

### T-27: GlossaryDetail with "In dictionary" card

- **Shortcuts:** **Per-collection dot color is static `bg-primary`** —
  the artboard implies per-source coloring (success for "My words",
  primary for others). Since dot color isn't load-bearing for FR-003
  and our collection registry doesn't expose a colour token per
  collection yet, kept it neutral. Cosmetic-only; can refine in a W7
  polish pass without touching the contract.
- **Assumptions:** "Save" is enabled only when at least one of
  `context` / `notes` differs from the entry. The artboard shows Save
  always enabled; the dirty-guard prevents pointless no-op writes
  against Dexie.
- **Uncertainties:** None.
- **Deviations:** None.

### T-28: Toolbar "New policy" + Export

- **Shortcuts:** None.
- **Assumptions:** Export uses JSON (lossless) only — no CSV variant on
  this surface. Plan.md said "Export reuses `exportGlossaryJSON`" which
  is JSON-only; the bundle export (CSV/JSON/Bundle) lives in the
  dictionary kebab from W5.
- **Uncertainties:** None.
- **Deviations:** None.

### T-29: Verify W2 "Open in glossary" link works

- **Shortcuts:** None.
- **Assumptions:** The test mocks `next/navigation`'s
  `useSearchParams` directly via a module-level `currentSearchParams`
  variable rather than wrapping `GlossaryEditor` in a real
  `<Suspense>` + `useSearchParams` resolver. Standard pattern in this
  repo (`marketplace/onboarding/page.test.tsx`); matches it 1:1.
- **Uncertainties:** None.
- **Deviations:** None.

---

## Wave Review Result

**Stage 1 — Spec Compliance:** PASS (self-review, no `--subagent`).
All FR-003 acceptance criteria from `spec.md` have file:line evidence
above. No extra/out-of-scope work — no Export-CSV, no per-target
editor, no bulk operations. W4's "Open in glossary" contract from
`CreateGlossaryPolicyModal` duplicate-banner is now functionally
closed.

**Stage 2 — Code Quality:** PASS (self-review).

- Selection state avoids `setState`-in-effect; URL is the source of
  truth.
- Cross-ref hits resolved once per render (memoized
  `hitsByEntryId`); rows + detail stay presentational and pure.
- Composer reused via `entry={null}` + empty effective values — no
  copy-paste of the W4 modal.
- One confessed cosmetic shortcut (per-collection dot color) is small
  and reversible; doesn't affect any AC.

**Verdict:** APPROVE — proceed to commit + W7.

---

## Git State

- **Branch:** `feat/049-glossary-dict-integration`
- **Last commit at wave-5 close:** `25f7c5f feat(skrebe-web): spec 049 W5 — joint preset bundle (FR-007 + FR-008)`
- **Changed files (W6):**
  - `M arkhe/specs/049-glossary-dict-integration/tasks.md` (T-25..T-29 → COMPLETED)
  - `?? packages/skrebe-web/src/app/(app)/glossary/page.tsx`
  - `?? packages/skrebe-web/src/components/Dictionary/__tests__/EntryDetail-glossary-link.test.tsx`
  - `?? packages/skrebe-web/src/components/Glossary/GlossaryEditor.tsx`
  - `?? packages/skrebe-web/src/components/Glossary/GlossaryListRow.tsx`
  - `?? packages/skrebe-web/src/components/Glossary/GlossaryDetail.tsx`

---

## Forward Note for W7

- **W7 quality gates.** The repo-wide `pnpm lint` + `pnpm -r typecheck`
  - skrebe-web `pnpm test` are all green at W6 close; W7 runs the same
    set as a smoke pass and adds Playwright flows.
- **Playwright smoke flows (T-31).** 5 flows listed in tasks.md; flow
  #1 (G badge → Open in glossary → glossary detail shown) is the
  natural end-to-end of W2+W6. The dev server needs a seeded dictionary
  - glossary entry; the spec-048 W6 Playwright setup is the reference.
- **ADR-0021 (T-32).** Five sections per plan.md § Decision Rationale —
  the "cross-refs derived at render time, never persisted" foundational
  constraint is now reinforced by W6's symmetric implementation
  (glossary side never writes any dictionary fk; dictionary side never
  writes any glossary fk).
- **Cosmetic polish parked.** Per-collection dot color (T-27
  shortcut) is the only known cosmetic gap. Not on the W7 scope list;
  flag for a v0.13.1 polish PR if a reviewer asks.

---

## Resume Instructions

To continue with Wave 7 (quality gates + ADR + docs):

```bash
/core:develop @arkhe/specs/049-glossary-dict-integration/
```

For a fresh context window (recommended for large features):

1. Run `/clear` (or start a new conversation)
2. Paste and run: `/core:develop @arkhe/specs/049-glossary-dict-integration/`
