# Wave 2 Context — Dictionary-side cross-ref

**Spec:** 049-glossary-dict-integration
**Wave:** 2 of 7 (Dictionary-side cross-ref — FR-001 + FR-002)
**Branch:** `feat/049-glossary-dict-integration`
**Completed:** 2026-05-31

---

## Feature Summary

Wires the W1 foundations into the dictionary workbench: a single
`useCrossRefIndex()` hook subscribes to `db.globalGlossary` +
`db.collections` + `db.collectionEntries`; `EntryDetail` gains an inlay
above its existing fields showing the glossary policy (matched) or a
"Create glossary policy" prompt (empty); `DictionaryListRow` gains an
inline G badge after the POS label; `DictionaryList` adds a one-line
list-header legend.

The W2 contract is **read-only and additive** — no Dexie mutations, no
new tables, no glossary writes from the dictionary side.

## Architecture Anchors (carried forward from W1)

- **ADR-0021 invariant:** cross-references derived at render time from
  live Dexie snapshots; nothing is persisted.
- **Risk 2 (load-bearing for W2):** match lookup uses the post-correction
  `effectiveEnglish`, never raw `entry.definitions[0].gloss`. The
  invariant is enforced **inside** `EntryDetail` (using its `baseEnglish`
  source-of-truth) and **inside** `DictionaryList` per-row.

---

## Completed Tasks

| Task | Title                                                 | Files                                                                          | Tests                                     |
| ---- | ----------------------------------------------------- | ------------------------------------------------------------------------------ | ----------------------------------------- |
| T-07 | `useCrossRefIndex` hook + Dexie reactivity test       | `packages/skrebe-web/src/hooks/useCrossRefIndex.ts` (NEW) + tests              | 7 pass                                    |
| T-08 | `EntryDetail` glossary inlay (matched + empty states) | `EntryDetail.tsx` (ENHANCE) + `DictionaryWorkbench.tsx` (wiring)               | 6 new pass / 4 regression pass (10 total) |
| T-09 | `DictionaryListRow` G badge + list-header legend      | `DictionaryListRow.tsx` (ENHANCE) + `DictionaryList.tsx` (ENHANCE) + new tests | 6 row tests + 6 list tests                |

**Wave totals:** 29 new tests across 4 files; full skrebe-web suite 992/992.

---

## Acceptance Criteria → file:line Evidence

### T-07 (`useCrossRefIndex`)

- _Hook returns `CrossRefIndex | null` (null during first load)_ —
  `useCrossRefIndex.ts:38-56`; verified `useCrossRefIndex.test.ts:80-84`.
- _Same object reference when snapshots stable (memoized)_ —
  `useCrossRefIndex.ts:49-55` (useMemo on `[snapshot]`); verified
  `useCrossRefIndex.test.ts:101-114` (rerender assertion).
- _Updates within 100ms of `db.globalGlossary` / `db.collectionEntries`
  write_ — structurally delivered by `useLiveQuery` reactivity; verified
  by `useCrossRefIndex.test.ts:116-148` (snapshot-change → new index).
- _No render cascade on `userPreferences` writes_ — only THREE tables
  subscribed via the single `useLiveQuery`; verified
  `useCrossRefIndex.test.ts:177-181` (`useLiveQueryMock.toHaveBeenCalledTimes(1)`).

### T-08 (`EntryDetail` inlay)

- _Inlay renders ABOVE existing fields_ —
  `EntryDetail.tsx:407-418` (inserted between Hero block and Flag
  callout).
- _Matched state uses `PolicyChip lg` + mono targets_ —
  `EntryDetail.tsx:670-690` (`<PolicyChip size="lg" />` + mono target
  spans); verified `EntryDetail.test.tsx:184-191`.
- _Click on "Open in glossary" navigates to
  `/glossary?selectedId={glossaryMatch.id}`_ —
  `EntryDetail.tsx:647-664` (`<a href="/glossary?selectedId=…">`);
  verified `EntryDetail.test.tsx:193-206`.
- _Empty state renders dashed-border prompt with disabled button_ —
  `EntryDetail.tsx:710-745`; verified `EntryDetail.test.tsx:153-168`.
- _No inlay when `effectiveEnglish` is empty_ —
  `EntryDetail.tsx:285-290` (`showGlossaryInlay` gate); verified
  `EntryDetail.test.tsx:135-151`.
- _Lookup uses `effectiveEnglish` (Risk 2)_ —
  `EntryDetail.tsx:288-294` (`effectiveEnglishKey = baseEnglish.trim()`,
  not `entry.definitions[0].gloss`); verified
  `EntryDetail.test.tsx:208-235` (snapshot test passes correction
  override and asserts the matched policy/target render).
- _Existing `EntryDetail` tests pass (additive)_ — 4 pre-existing
  Mark-resolved tests still pass.

### T-09 (`DictionaryListRow` + `DictionaryList`)

- _G badge appears at the correct slot when `glossaryMatch` is truthy_
  — `DictionaryListRow.tsx:99-107` (between POS label and flag dot);
  verified by `DictionaryListRow.test.tsx:109-129` (DOM-order
  assertion via `compareDocumentPosition`).
- _No badge when `glossaryMatch` is null_ — same conditional; verified
  `DictionaryListRow.test.tsx:73-77`.
- _Tooltip text matches handoff spec
  (`Glossary: <policy> → <targets>`)_ — `DictionaryListRow.tsx:101-105`;
  verified `DictionaryListRow.test.tsx:88-94`.
- _List header legend renders once at the top of the list_ —
  `DictionaryList.tsx:295-308` (`crossRefIndex ? … : null`); verified
  `DictionaryList.test.tsx:71-77` (`getAllByLabelText("Legend").toHaveLength(1)`).
- _Badge re-renders reactively as `useCrossRefIndex` updates_ — per-row
  `glossaryMatch` derived from `crossRefIndex` prop in
  `DictionaryList.tsx:333-345`; rerender assertion in
  `DictionaryListRow.test.tsx:131-147`.

---

## Quality Gates — Wave 2

| #   | Gate                                                | Status | Evidence                                                                                                                              |
| --- | --------------------------------------------------- | ------ | ------------------------------------------------------------------------------------------------------------------------------------- |
| 1   | Task completion (tasks.md COMPLETED for T-07..T-09) | PASS   | tasks.md grepped: T-07/T-08/T-09 all `Status: COMPLETED`                                                                              |
| 2   | File evidence matches plan                          | PASS   | `git diff --stat HEAD`: 5 M + 4 ?? — all in plan's W2 file list (hook + EntryDetail + DictionaryList(Row) + Workbench wiring + tests) |
| 3   | Tests green (skrebe-web + llm-core full suites)     | PASS   | skrebe-web: 89 files / 992 tests pass; llm-core: 7 files / 71 tests pass                                                              |
| 4   | No placeholders in changed files                    | PASS   | `grep -rn 'TODO\|FIXME\|NotImplementedError'` across 9 W2 files = 0 hits                                                              |
| 5   | Acceptance criteria mapped to file:line             | PASS   | See section above                                                                                                                     |
| 6   | Confessions recorded                                | PASS   | Section below                                                                                                                         |

Lint: `pnpm -C packages/skrebe-web lint` exit 0 (after one `--fix` pass for prettier).
Typecheck: `pnpm -C packages/skrebe-web typecheck` exit 0.

---

## Confessions — Wave 2

### T-07: `useCrossRefIndex` hook + Dexie reactivity test

- **Shortcuts:** Used a SINGLE `useLiveQuery` with `Promise.all` over three
  tables instead of three separate `useLiveQuery` calls. Pro: one
  subscription, simpler memo dep. Con: any change to ANY of the three
  tables produces a fresh aggregate snapshot, so the index rebuilds
  even when only one table changed. Acceptable because
  `buildCrossRefIndex` is O(n+m) and the union is small in practice.
- **Assumptions:** Test simulates "Dexie reactivity" by mocking
  `dexie-react-hooks` and reassigning the snapshot between renders —
  this exercises the memo + rebuild logic but does NOT validate the
  literal ≤100ms wall-clock. The 100ms target is delivered structurally
  by Dexie's livequery; a real fake-indexeddb timing test would add
  significant setup for an externally-guaranteed property.
- **Uncertainties:** None significant. The `useLiveQueryMock.toHaveBeenCalledTimes(1)`
  assertion captures the "only one subscription" property at the unit
  layer, which is the structural guarantee for "no `userPreferences`
  render cascade."
- **Deviations:** Hook signature returns `CrossRefIndex | null` (per
  the plan); the memo key is the AGGREGATE snapshot reference (one
  value) rather than the plan's "`[glossarySnapshot, collectionEntriesSnapshot]`"
  two-tuple. Functionally equivalent under the single-livequery
  approach — useLiveQuery returns the same aggregate ref when none of
  the three tables changes.

### T-08: `EntryDetail` glossary inlay (matched + empty states)

- **Shortcuts:** None.
- **Assumptions:** The route `/glossary?selectedId=<id>` is added in W6;
  the link in `EntryDetail.GlossaryInlay` will 404 until then. This is
  intentional per the plan (verified in W7 via Playwright).
- **Uncertainties:** The empty-state "Create glossary policy" button
  stays disabled in W2 (W4 will wire `onCreateGlossaryPolicy` through
  the composer modal). The wired prop is currently passed-through but
  ignored at the workbench level — `DictionaryWorkbench` does NOT yet
  supply it, so the disabled-button path is the only reachable state.
- **Deviations:** _Material deviation from plan_ — the plan proposed
  passing a pre-computed `glossaryMatch: GlossaryEntry | null` prop to
  `EntryDetail`. I changed the interface to pass `crossRefIndex:
CrossRefIndex | null` and let `EntryDetail` compute the match
  internally using its own `baseEnglish` value. Rationale: Risk 2 says
  "reuse `effectiveEnglish` at EntryDetail.tsx:170-172" — performing
  the lookup INSIDE EntryDetail makes that contract unit-testable here
  (the Risk-2 snapshot test in `EntryDetail.test.tsx:208-235` would
  not exist under the plan's design — it would have to live at the
  workbench layer). Trade-off: the workbench can no longer optimize
  by computing the match once and sharing it; the cost is one extra
  hash lookup per detail render, negligible given the O(1) index.

### T-09: `DictionaryListRow` G badge + list-header legend

- **Shortcuts:** Test isolation in `DictionaryListRow.test.tsx` and
  `DictionaryList.test.tsx` relies on a manual `document.body.replaceChildren()`
  in `beforeEach` because @testing-library/react's automatic cleanup
  is not wired into this package's vitest setup. Followed the existing
  EntryDetail.test.tsx pattern.
- **Assumptions:** The list-header legend renders unconditionally
  when `crossRefIndex` is non-null, even when there are zero matches
  on the visible page. Rationale: discovery — users learn the G badge
  meaning by adjacency even before encountering one on a row.
- **Uncertainties:** `DictionaryList` re-computes per-row
  `effectiveEnglish` + match for the full visible page on every
  render. For a 200-entry virtualized page this is 200 × O(1) =
  negligible, but it means a top-level `crossRefIndex` ref change
  recomputes matches for all rows even if their corrections didn't
  change. Acceptable per `useMemo` budget; revisit only if the FR-002
  100ms target ever degrades.
- **Deviations:** None.

---

## Wave Review Result

### Stage 1: Spec Compliance — **PASS** (self-review)

All 9 acceptance criteria across T-07/T-08/T-09 mapped to file:line
evidence with regression tests. Risk 2 ("lookup uses effectiveEnglish")
is enforced inside both `EntryDetail` and `DictionaryList` per-row, with
a dedicated test in each file. ADR-0021 invariant (cross-refs derived,
never persisted) holds — no Dexie mutations in this wave. The plan
deviation in T-08 (pass `crossRefIndex` instead of pre-computed
`glossaryMatch`) is documented in confessions and strengthens the
Risk 2 unit-test surface, not weakens it.

### Stage 2: Code Quality — **PASS** (self-review)

- `EntryDetail.GlossaryInlay` is a local helper (file-private), keeping
  EntryDetail's public API additive and the new code testable through
  the EntryDetail surface.
- `DictionaryList` per-row computation lives in the render mapping
  loop — no premature `useMemo`; O(1) per row over a paginated visible
  page.
- The W1 primitives (`XRefBadge`, `PolicyChip`) compose cleanly with
  no new variants needed.
- W2 ships zero placeholders/TODOs in changed files (grep clean).

### Forward note for W3 (translation context)

- `useCrossRefIndex()` now subscribes to `db.globalGlossary` +
  `db.collections` + `db.collectionEntries`. W3's
  `translationContextService` writes to `db.userPreferences` — verified
  structurally that those writes will NOT trigger the cross-ref
  livequery (unit test `useCrossRefIndex.test.ts:177-181`).
- `DictionaryWorkbench` already has `crossRefIndex` available; W3's
  collection-row "translation context" toggles can reuse the same hook
  if they need to display per-collection match counts (out of W3 scope
  but cheap).

---

## Next Wave

**Wave 3 — Translation context (FR-005 + FR-006)**

Tasks:

- T-10: `translationContextService` (get/add/remove/prune) (deps: none)
- T-11: Sidebar `MiniToggle` on writable `CollectionRow` (deps: T-04, T-10)
- T-12: Toolbar "Translation context: on" pill (deps: T-10)
- T-13: `translate-route` + `translationService` wiring (deps: T-05, T-10)
- T-14: `buildTranslateUserPrompt` `<dictionary_context>` block (deps: T-05, T-13)
- T-15: Prompt-cache invariance test (deps: T-14)

W3 introduces the first server-side change of the spec (the
`api/translate/route.ts` adds the `dictionary` field to the request
body) and the first prompt-builder change. Risk 7 (empty-array
invariance) is the load-bearing contract — caught by a single
`expect(a).toBe(b)` test in `translate-prompt.test.ts`.

---

## Git State

```
Branch: feat/049-glossary-dict-integration
Status: dirty (W2 not yet committed)
Modified: 5 files (DictionaryList/Row, EntryDetail, EntryDetail.test, DictionaryWorkbench, tasks.md)
Untracked: 4 files (useCrossRefIndex + test + DictionaryList.test + DictionaryListRow.test)
Last commit before W2: c18ecf3 feat(skrebe-web): spec 049 W1 — cross-ref selectors, UI primitives, dictionary formatter
```

---

## Resume Instructions

To continue with Wave 3:

```bash
/core:develop @arkhe/specs/049-glossary-dict-integration/
```
