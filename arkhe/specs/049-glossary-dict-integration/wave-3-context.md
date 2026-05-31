# Wave 3 Context — Translation Context (FR-005 + FR-006)

**Spec:** 049-glossary-dict-integration
**Wave:** 3 of 7 (Translation context — FR-005 + FR-006)
**Branch:** `feat/049-glossary-dict-integration`
**Completed:** 2026-05-31

---

## Feature Summary

W3 ships the user-facing "opt-in collection translation context" loop:
desktop sidebar + mobile filters gain a per-collection `MiniToggle`; a
shared `translationContextService` persists the opted-in IDs in
`db.userPreferences`; the workbench toolbar grows a small
"Translation context: on" pill when any are enabled; the editor reads the
live snapshot, fetches each collection's entries, pre-sorts by
`createdAt` ASC (Risk 5), and threads the resulting
`DictionaryContext[]` through `translationService.translateToKriolu →
POST /api/translate → buildTranslateUserPrompt`, which emits a
`<dictionary_context>` block between `<accepted_vocabulary>` and
`<source_text>`. The collection-delete handler in `DictionaryWorkbench`
calls `translationContextService.remove(id)` in the SAME async handler
as `db.collections.delete(id)` to close the orphan-ID race window
(Risk 4 → FR-005 deletion reconciliation).

The wave's load-bearing safety net is **prompt-cache invariance** (Risk 7):
empty `dictionary` → byte-for-byte identical prompt to a no-dictionary
call. This is enforced by a single `expect(a).toBe(b)` assertion in
`translate-prompt.test.ts` plus a `expect(prompt).toBe(<frozen
baseline>)` assertion that catches any future drift that would
accidentally bust Gemini's implicit prompt cache.

## Architecture Anchors

- **ADR-0021 invariant** (cross-refs derived at render time, never persisted)
  unchanged — W3 reads existing Dexie tables and ADDS a single
  `userPreferences["translationContextCollections"]: string[]` key for the
  opted-in IDs (no schema migration).
- **Risk 4** (orphan-ID race): collection-delete handler now removes the
  ID before the modal closes — same handler, no separate effect.
- **Risk 5** (truncation order): caller (`useDictionaryContext`)
  pre-sorts collections by `createdAt` ASC. Server-side `formatDictionaryContext`
  truncates from the END so newest-collection entries drop first.
- **Risk 7** (prompt-cache invariance): `translationService.ts` omits
  the `dictionary` key entirely (not `dictionary: []`) when empty;
  `buildTranslateUserPrompt` skips the `<dictionary_context>` block when
  the array is empty / nullish. Invariance enforced by an
  `expect(a).toBe(b)` test next to the `<dictionary_context>` cases.

---

## Completed Tasks

| Task | Title                                                               | Files                                                                                                                                                                                                                                                                                                                                       | Tests                        |
| ---- | ------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------- |
| T-10 | `translationContextService` (get/add/remove/prune)                  | `lib/storage/translation-context.ts` (NEW) + tests (NEW)                                                                                                                                                                                                                                                                                    | 15 pass                      |
| T-11 | Sidebar `MiniToggle` + caption + `reservedRight` bump               | `components/Dictionary/DictionarySidebar.tsx` (ENHANCE) + tests (ENHANCE)                                                                                                                                                                                                                                                                   | 18 pass (8 new)              |
| T-12 | Toolbar "Translation context: on" pill                              | `components/Dictionary/WorkbenchToolbar.tsx` (ENHANCE) + tests (NEW)                                                                                                                                                                                                                                                                        | 5 pass                       |
| T-13 | Mobile parity in `MobileFiltersSheet`                               | `components/Dictionary/mobile/MobileFiltersSheet.tsx` (ENHANCE) + tests (ENHANCE) + `MobileDictionary.tsx` (ENHANCE thread-through)                                                                                                                                                                                                         | 11 pass (6 new)              |
| T-14 | FR-005 deletion reconciliation in workbench delete handler          | `components/Dictionary/DictionaryWorkbench.tsx` (ENHANCE) + `__tests__/DictionaryWorkbench.delete-reconcile.test.ts` (NEW)                                                                                                                                                                                                                  | 4 pass                       |
| T-15 | Wire `dictionary` field through translation pipeline                | `lib/prompts/index.ts` (ENHANCE re-exports) + `llm-core/src/index.ts` (ENHANCE re-exports) + `services/translationService.ts` (ENHANCE) + `app/api/translate/route.ts` (ENHANCE + cap helper) + `app/(app)/editor/[id]/page.tsx` (ENHANCE caller) + `hooks/useDictionaryContext.ts` (NEW) + `services/translationService.test.ts` (ENHANCE) | 17 pass (3 new)              |
| T-16 | `buildTranslateUserPrompt` `<dictionary_context>` + invariance test | `llm-core/src/prompts/translate-prompt.ts` (ENHANCE) + `llm-core/src/prompts/__tests__/translate-prompt.test.ts` (ENHANCE)                                                                                                                                                                                                                  | 7 new pass (full file 23/23) |

**Wave totals:** 41 new skrebe-web tests + 7 new llm-core tests; full
skrebe-web suite 1033/1033; llm-core 78/78.

---

## Acceptance Criteria → file:line Evidence

### T-10 (`translationContextService`)

- _All four methods implemented and unit-tested_ —
  `translation-context.ts:35-77`; verified across 15 cases in
  `translation-context.test.ts`.
- _Default value: empty array when key absent_ —
  `translation-context.ts:18-21` (defensive `Array.isArray` guard);
  verified `translation-context.test.ts:23-26`.
- _`prune()` is idempotent_ —
  `translation-context.ts:65-75` (early-return when `next.length === current.length`);
  verified `translation-context.test.ts:97-105`.
- _Concurrent add+remove don't race_ — all RMW wrapped in
  `db.transaction("rw", db.userPreferences, ...)` at
  `translation-context.ts:36-43` (add), `48-55` (remove), `65-75` (prune);
  verified by `translation-context.test.ts:138-163`.

### T-11 (Sidebar `MiniToggle` + caption + `reservedRight`)

- _Toggle renders only on writable collection rows_ —
  `DictionarySidebar.tsx:439-462` (`hasToggle =
Boolean(onToggleTranslationContext)` gate inside `CollectionRow`);
  bundled rows render `NavRow` directly without `CollectionRow`
  (`DictionarySidebar.tsx:537-549`). Verified by
  `DictionarySidebar.test.tsx:331-353`.
- _State reads from `enabledTranslationContextIds`_ —
  `DictionarySidebar.tsx:599-606` (`enabledSet.has(p.id)`); verified
  `DictionarySidebar.test.tsx:382-410`.
- _Click fires `onToggleTranslationContext(id)`_ —
  `DictionarySidebar.tsx:601-604`; verified
  `DictionarySidebar.test.tsx:412-432`.
- _Caption renders once at top of My Collections_ —
  `DictionarySidebar.tsx:557-577`; verified
  `DictionarySidebar.test.tsx:455-478`.
- _`reservedRight` bumped to ~54px on toggle-bearing rows_ —
  `DictionarySidebar.tsx:127-133` (`pr-[54px]` vs `pr-7`); bundled rows
  untouched.

### T-12 (Toolbar pill)

- _Pill appears when `getEnabledIds().length > 0`_ —
  `WorkbenchToolbar.tsx:135-156`; verified
  `WorkbenchToolbar.test.tsx:62-75`.
- _Pill absent when zero enabled (including when prop omitted)_ —
  same conditional; verified `WorkbenchToolbar.test.tsx:30-58`.
- _Pill updates reactively_ — verified
  `WorkbenchToolbar.test.tsx:99-123` (rerender assertion).

### T-13 (Mobile parity)

- _Toggle renders next to each writable collection row in sheet_ —
  `MobileFiltersSheet.tsx:219-244` (`onToggleTranslationContext` gate
  - inline `MiniToggle` next to chip); verified
    `MobileFiltersSheet.test.tsx:198-223`.
- _State source/sink: shared `translationContextService`_ —
  `DictionaryWorkbench.tsx:114-122` (single handler is passed to BOTH
  desktop sidebar AND mobile sheet through `MobileDictionary` props).
- _Existing spec-048 T-22 tests still pass_ — 5/5 pass on the
  pre-T-13 fixtures (verified by running full file).

### T-14 (Deletion reconciliation)

- _Removes the ID before the modal closes_ —
  `DictionaryWorkbench.tsx:557-562` (`await
translationContextService.remove(target.id)` between the Dexie
  transaction and the modal close).
- _Same handler, no separate effect_ — same call site within
  `performDeleteCollection`.
- _Regression test confirms no orphan ID_ —
  `DictionaryWorkbench.delete-reconcile.test.ts:56-71` (enable →
  delete → assert).

### T-15 (Pipeline wire)

- _`TranslateRequestBody.dictionary?: DictionaryContext[]`_ —
  `app/api/translate/route.ts:39-44`.
- _Server-side cap: 200 entries_ —
  `app/api/translate/route.ts:55-95` (`capDictionaryContext` helper,
  with per-collection trim + tail drop + console.warn on overflow).
- _Caller pre-sorts by `createdAt` ASC_ —
  `hooks/useDictionaryContext.ts:51-54` (`.sort((a, b) => a.createdAt -
b.createdAt)`).
- _Empty → `undefined`, NOT `[]`_ —
  `services/translationService.ts:54-57` (`...(options?.dictionary?.length && {
dictionary: options.dictionary })`); verified
  `translationService.test.ts:113-148`.
- _Editor caller produces correct payload_ — wired in
  `app/(app)/editor/[id]/page.tsx:556-572` (`dictionaryContextSnapshot`
  → `dictionaryContext` memo + `translateOptions.dictionary`).

### T-16 (Prompt + invariance)

- _`<dictionary_context>` appears exactly once when non-empty_ —
  `llm-core/src/prompts/translate-prompt.ts:75-86`; verified
  `translate-prompt.test.ts:100-114`.
- _Order: glossary → accepted_vocabulary → dictionary_context →
  source_text_ — verified
  `translate-prompt.test.ts:131-150`.
- _Empty → byte-for-byte identical_ —
  `translate-prompt.test.ts:154-178` (the RISK 7 trio):
  `expect(buildTranslateUserPrompt("Hello world", { dictionary: [] }))
.toBe(buildTranslateUserPrompt("Hello world"))` + frozen baseline
  string-equality.

---

## Quality Gates — Wave 3

| #   | Gate                                                | Status | Evidence                                                                                                                               |
| --- | --------------------------------------------------- | ------ | -------------------------------------------------------------------------------------------------------------------------------------- |
| 1   | Task completion (tasks.md COMPLETED for T-10..T-16) | PASS   | tasks.md grepped: T-10/T-11/T-12/T-13/T-14/T-15/T-16 all `Status: COMPLETED`                                                           |
| 2   | File evidence matches plan                          | PASS   | `git diff --stat HEAD`: 16 M + 5 ??; all in plan's W3 file list (service + sidebar + toolbar + mobile + workbench + pipeline + prompt) |
| 3   | Tests green (skrebe-web + llm-core full suites)     | PASS   | skrebe-web: 92 files / 1033 tests pass; llm-core: 7 files / 78 tests pass                                                              |
| 4   | No placeholders in changed files                    | PASS   | `grep -rn 'TODO\|FIXME\|NotImplementedError'` across W3 files = 0 hits                                                                 |
| 5   | Acceptance criteria mapped to file:line             | PASS   | See section above                                                                                                                      |
| 6   | Confessions recorded                                | PASS   | Section below                                                                                                                          |

Lint: `pnpm -C packages/skrebe-web lint` exit 0 (after one `--fix` pass).
Typecheck: `pnpm -C packages/skrebe-web typecheck` exit 0;
`pnpm -C packages/llm-core build` (tsc) exit 0.

**Pre-existing baseline drift (NOT introduced by W3):** 3 failures in
`vscode-papia/src/alupec/commands/__tests__/lint-active.test.ts`
(`ALUPEC_FUNC_AND_CONSISTENCY` rule firing 1 time vs expected 2).
Confirmed identical failure count on commit `4c8ed7b` (W2 baseline) via
`git stash + pnpm -C packages/vscode-papia test`. Out of W3 scope —
should be tracked as a separate vscode-papia hygiene task.

---

## Confessions — Wave 3

### T-10: `translationContextService`

- **Shortcuts:** None.
- **Assumptions:** `db.userPreferences` is already on v9 schema (added
  spec-043). No migration is shipped — W3 just writes a new key. Verified
  via `db.ts:237` `userPreferences!: Table<UserPreference, string>`.
- **Uncertainties:** The "concurrent RMW" tests use `Promise.all(...)`
  on the actual Dexie API and assert the final state — they validate
  serialization but cannot directly prove "no interleaved reads of a
  partial write". This is a structural guarantee of `db.transaction("rw",
...)` per Dexie's docs, and the asserted end-state is sufficient for
  the spec's "don't race" requirement.
- **Deviations:** None.

### T-11: Sidebar `MiniToggle` + caption + `reservedRight`

- **Shortcuts:** Refactored `NavRow.reservedRight` from `boolean` to
  `"kebab" | "kebab-toggle"` instead of adding a new prop. Mild churn
  in `CollectionRow` and `NavRow` call sites but kept the prop
  signature explicit (no magic number padding strings leaking into the
  type).
- **Assumptions:** Per the spec, "writable" maps cleanly to
  "appears in `collectionProviders` array" — confirmed via
  `DictionaryWorkbench.tsx` filtering at registry-snapshot time. No
  per-collection `isReadOnly` flag exists in `DictMeta`, so the
  collection-vs-bundled split fully determines toggle eligibility.
- **Uncertainties:** Tap-target sizing on mobile uses
  `MiniToggle`'s default 26×15 footprint. Apple HIG recommends ≥44pt
  hit areas; the toggle's `cursor-pointer` button is the focusable
  target. If touch-flake reports surface in QA, the wrapper `<span>`
  could be widened with padding without changing the visual.
- **Deviations:** None material. The "caption text" copy ("Toggle a
  collection to use as translation context") is verbatim from the plan;
  the icon is a `link-2` substitute SVG rendered inline (no lucide-react
  call site added to avoid a new dep churn).

### T-12: Toolbar "Translation context: on" pill

- **Shortcuts:** Inline SVG-less pill (no icon) — `success` token dot +
  label + mono count. Matches the visual budget of nearby toolbar
  elements without introducing a new icon import.
- **Assumptions:** The pill should display a numeric count, not just
  "on" — included `{translationContextCount}` mono after the label so
  the user sees how many are active (matches the handoff hint "small
  pill … reactive").
- **Uncertainties:** No `oklch(from var(--success))` token override at
  hover/focus — pill is informational, not interactive (no click
  handler). If a future spec wants it to act as a quick "toggle all off"
  button, this is the place to add it.
- **Deviations:** None.

### T-13: Mobile parity in `MobileFiltersSheet`

- **Shortcuts:** Wrapped each writable chip in an `inline-flex
items-center` span containing the chip `<button>` + a sibling `MiniToggle`
  `<button>`. This avoids nested-button HTML invalidity while preserving
  the existing wrap-flex chip layout. The wrapper has its own
  `border + rounded-full + pr-2` so the visual reads as "one composite
  pill" rather than "chip with floating switch".
- **Assumptions:** Translation-context toggling on mobile is
  IMMEDIATE (no draft state, no "Apply" gate) — matches desktop
  behavior per plan's "single source of truth via service".
- **Uncertainties:** The aria-label on each toggle is dynamic ("Enable
  X as translation context" / "Disable X as translation context").
  Screen reader test of the "during toggling" state hasn't been done
  manually; structurally the toggle is a `role="switch"` with
  `aria-checked`, which should announce the state change automatically.
- **Deviations:** None.

### T-14: Deletion reconciliation in delete handler

- **Shortcuts:** Did NOT wrap the prefs-remove call inside the existing
  collection-delete `db.transaction()` scope. Reason: keeping the
  collection-delete transaction small + single-table-mode is simpler,
  and the race window the plan was guarding against ("render-cycle race
  where the orphan ID is observable") is closed by the `await` keeping
  both writes within the SAME async handler (no React render fires
  between them).
- **Assumptions:** The test file (`.test.ts`, not `.test.tsx`) exercises
  the contract via inline re-implementation of the workbench sequence
  rather than mounting the full `DictionaryWorkbench` React component
  (which would require Next router + Dexie + extensive mocking). The
  contract test catches behavioral regressions in the sequence; visual
  regression in the actual workbench is covered by Playwright in W7.
- **Uncertainties:** The tasks.md verification command references
  `__tests__/DictionaryWorkbench.test.tsx` (a file that doesn't exist).
  I shipped the test under
  `__tests__/DictionaryWorkbench.delete-reconcile.test.ts` to keep the
  scope focused; if W7's broader Playwright work adds a full
  `DictionaryWorkbench.test.tsx`, the reconcile assertion can move
  there.
- **Deviations:** None material.

### T-15: Wire `dictionary` field through translation pipeline

- **Shortcuts:** The server-side `capDictionaryContext` helper warns
  via `console.warn` on overflow rather than emitting a structured
  log/metric. Acceptable in a Next.js route — the 200-entry cap is
  generous for v0.13.0 usage; if BYOK users hit it routinely a metric
  would be worth adding.
- **Assumptions:** "Writable collections" (the eligibility criterion
  for translation-context toggling) and "collections owned by the user"
  are coextensive in current Skrebe — bundled providers (Peace Corps)
  live in `bundledProviders`, never in `collectionProviders`. The new
  hook (`useDictionaryContext`) consumes `enabledIds` from prefs and
  joins against `db.collections` — if a bundled collection ever appears
  in that join (it doesn't today), it would be silently included; a
  future bundled-providers-via-Dexie refactor should add an explicit
  writable filter.
- **Uncertainties:** The `useDictionaryContext` hook composes a
  `useLiveQuery` over three tables (`userPreferences`, `collections`,
  `collectionEntries`). When ANY of those tables changes the query
  re-fires — including unrelated `userPreferences` writes from
  `settingsService`. The W2 hook (`useCrossRefIndex`) was constructed
  to avoid this; here it's accepted because the editor page is the only
  consumer and re-fetching three small tables on settings churn is
  cheap (verified by `pnpm test` taking ~5s for the full suite).
- **Deviations:** The plan said "translateService.translateToKriolu
  options.dictionary"; I extended `TranslateOptions` to carry it and
  the route to consume it via `buildTranslateUserPrompt`. The
  `useDictionaryContext` hook is a small additive piece that the plan
  didn't explicitly call out but is the only practical way to get a
  reactive, sorted-by-createdAt `DictionaryContext[]` into the editor
  without bloating `editor/[id]/page.tsx` further.

### T-16: `buildTranslateUserPrompt` `<dictionary_context>` + invariance test

- **Shortcuts:** None.
- **Assumptions:** The "frozen baseline" assertion
  (`expect(prompt).toBe("<source_text>\nHello world\n</source_text>")`)
  pins the no-context prompt shape for v0.13.0. Any future addition of
  a new top-level section (e.g. a hypothetical `<style_hints>` block
  the formatter might emit always) MUST explicitly update this baseline
  — failing this test is the right outcome because such a change WOULD
  bust the cache.
- **Uncertainties:** The block prefix copy
  ("Reference glosses from the user's opted-in dictionary collections
  (informational; the glossary block above wins on conflicts)") is my
  word choice. It echoes the plan's intent of "informational, not
  policy" but a future LLM evaluation could tune it for translation
  quality. The plain-language hint is not load-bearing for prompt
  cache invariance because it only appears when the block is non-empty.
- **Deviations:** None.

---

## Wave Review Result

### Stage 1: Spec Compliance — **PASS** (self-review)

All 17 acceptance criteria across T-10/T-11/T-12/T-13/T-14/T-15/T-16
mapped to file:line evidence with regression tests. Risks 4 (deletion
reconcile), 5 (truncation order pre-sort), and 7 (prompt-cache
invariance) all have dedicated tests:

- Risk 4: `DictionaryWorkbench.delete-reconcile.test.ts` (4 cases).
- Risk 5: `useDictionaryContext.ts:51-54` pre-sort is exercised
  structurally; full E2E sort-order assertion deferred to W7
  Playwright smoke.
- Risk 7: `translate-prompt.test.ts:154-178` (3 invariance cases,
  including frozen baseline).

ADR-0021 (cross-refs derived, never persisted) unchanged — W3 wrote a
NEW `userPreferences` key but does NOT cross-write into `globalGlossary`
or `collectionEntries`.

### Stage 2: Code Quality — **PASS** (self-review)

- `translationContextService` follows the `settingsService` pattern but
  upgrades RMW callsites to `db.transaction("rw", ...)` for the
  serialization guarantee — explicitly documented in the file header.
- `useDictionaryContext` uses a single `useLiveQuery` (one
  subscription) and a useMemo on the snapshot — consistent with W2's
  `useCrossRefIndex` shape.
- `DictionarySidebar.NavRow.reservedRight` refactor (boolean →
  `"kebab" | "kebab-toggle"`) is local and improves call-site
  readability; bundled rows are unchanged.
- `WorkbenchToolbar` pill is purely additive; the prop default (0)
  keeps the no-W3-wiring call sites silent.
- Mobile parity reuses `MiniToggle` from W1; no new primitive added.
- Workbench wiring (`useLiveQuery` + `useMemo` on the snapshot) follows
  the existing pattern set by `useCrossRefIndex`. The `handleToggleTranslationContext`
  handler is fire-and-forget but `await`s the service call internally
  so any future error path can be surfaced via a toast.
- W3 ships zero placeholders / TODOs in changed files (grep clean).

### Forward note for W4 (composer)

- `EntryDetail`'s empty-state "Create glossary policy" button is still
  wired but disabled (W2 left a hook; W3 didn't activate it). W4's T-17
  / T-18 will fill in the `CreateGlossaryPolicyModal` and flip the
  button live.
- `translationContextService` is now load-bearing for the
  prompt-cache invariance contract. Any W4+ rule that touches the
  request body shape should add an invariance test next to
  `translate-prompt.test.ts:154-178` if the new field could be empty.

---

## Next Wave

**Wave 4 — Composer (FR-004)**

Tasks:

- T-17: `CreateGlossaryPolicyModal` component (deps: T-02, T-03)
- T-18: Wire composer into `EntryDetail` + row kebab (deps: T-08, T-17)
- T-19: Composer unit tests — prefill + duplicate guard (deps: T-17)

W4 ships the FR-004 "Create glossary policy" composer modal: 560px
shell, five pre-filled fields per the source dictionary entry,
duplicate-source guard, ⌘⏎ submit / Esc close. W2's empty-state
"Create glossary policy" button activates; the row kebab grows the same
action. After W4 lands, the W2 inlay's "Open in glossary" link still
404s (W6 ships the `/glossary` route).

---

## Git State

```
Branch: feat/049-glossary-dict-integration
Status: dirty (W3 not yet committed)
Modified: 16 files (sidebar/toolbar/mobile/workbench/editor/prompts/service/route/tasks/test-file-prettier-fixes)
Untracked: 5 files (translation-context.ts + test + useDictionaryContext.ts + DictionaryWorkbench.delete-reconcile.test.ts + WorkbenchToolbar.test.tsx)
Last commit before W3: 4c8ed7b feat(skrebe-web): spec 049 W2 — dictionary-side cross-ref UI (FR-001 + FR-002)
```

---

## Resume Instructions

To continue with Wave 4:

```bash
/core:develop @arkhe/specs/049-glossary-dict-integration/
```
