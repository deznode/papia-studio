# Verification Report: 065-skrebe-launch-gate

**Generated:** 2026-08-05
**Mode:** FULL (`--verify-arch` + `--verify-impl`)
**Spec Path:** `arkhe/specs/065-skrebe-launch-gate/`
**Branch:** `feat/065-skrebe-launch-gate` (5 commits ahead of `main`, clean tree)

---

## Summary

| Dimension                   | Score | Status |
| --------------------------- | ----- | ------ |
| Architecture Alignment      | 94%   | PASS   |
| Implementation Completeness | 88%   | PASS   |
| **Overall Confidence**      | 91%   | PASS   |

**Status Legend:** PASS (≥85%) · REVIEW (65–84%) · FAIL (<65%)

Two independent read-only auditors verified the implementation against `plan.md` and `spec.md`.
Both ticks and code were re-checked by the orchestrator for the two findings below. The gate
passes; two small, cheap defects were found that neither the spec's self-verification nor its
manual browser pass caught.

---

## Architecture Alignment — 94% PASS

### Key Files

| File                                                 | Expected (plan.md)                        | Found                                        | Status                                  |
| ---------------------------------------------------- | ----------------------------------------- | -------------------------------------------- | --------------------------------------- |
| `src/app/globals.css`                                | token retune + 3 brand-override deletions | `:27`, `:93-94`, `:159-164`, `:220`, `:276`  | OK                                      |
| `src/app/__tests__/contrast-tokens.test.ts` _(new)_  | CSS-parsing contrast test                 | parses via `blockBody()`/`parseTokens()`     | OK                                      |
| `src/lib/dictionary/visibility.ts` _(new)_           | shared predicate                          | `isUnverifiedEntry()` `:53-58`               | OK                                      |
| `src/hooks/useDictionaryEntries.ts`                  | exclusion, facet split, pin               | `:382-394`, `:472-503`, `:545-602`           | OK                                      |
| `src/components/WordListPanel.tsx`                   | predicate on both branches                | `:111-124`, import `:17`                     | OK                                      |
| `src/components/Dictionary/DictionaryList.tsx`       | hidden-count notice                       | props `:56-58`, render `:307-325`            | OK                                      |
| `src/components/Dictionary/DictionaryWorkbench.tsx`  | prop threading                            | `:975-976`                                   | OK                                      |
| `src/components/Home.tsx`                            | mode copy + hero lock                     | `:235`, `:246-252`                           | OK                                      |
| `src/components/StartChooser.tsx`                    | docstring correction                      | `:11-16`                                     | OK                                      |
| `src/components/IssueRow.tsx`                        | unconditional expansion + titles          | `:121`, `:127`, `:220-244`, `:250-255`       | OK                                      |
| `src/components/Editor.tsx`                          | `lang` prop → `containerRef`              | `:42`, `:364`                                | OK                                      |
| `src/components/SplitView.tsx`                       | `en` source / `kea` target                | `:363`, `:403`, `:494`, `:533`, `:673`       | OK                                      |
| `app/(app)/editor/[id]/page.tsx`                     | listed as `lang` site                     | no `lang=`; renders `EditorView → SplitView` | **DIFFERENT** (benign — see Deviations) |
| `Dictionary/*Row`, `EntryDetail`, `mobile/*`         | `lang="kea"` headwords                    | `:125`, `:339`, `:120`, `:271`               | OK                                      |
| `Glossary/GlossaryDetail.tsx`, `GlossaryListRow.tsx` | `lang="kea"` targets                      | `:135`, `:104`                               | OK                                      |

### Approach Fidelity (Option C)

| Commitment                                                        | Result                                                                                                               |
| ----------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------- |
| One shared predicate, two consumers, no third copy                | CONSISTENT — defined only at `visibility.ts:53`, imported at `useDictionaryEntries.ts:18` and `WordListPanel.tsx:17` |
| No new indirection (`<Kriolu>`, `TruncatedText`) rejected by plan | CONSISTENT — neither component exists in `src/`; `lang` is a bare JSX attribute, `IssueRow` edited in place          |
| Contrast test single-sources from `globals.css`                   | CONSISTENT — `readFileSync` `:29-30`, brace-counting parser `:129-166`; no hardcoded token values                    |
| T-03 docstring accuracy (invariant + why + named duplicates)      | CONSISTENT — `visibility.ts:26-51`; all named inline copies independently confirmed still present and untouched      |

### Data Flow

| Flow Step                                  | Expected               | Actual                                                                | Status  |
| ------------------------------------------ | ---------------------- | --------------------------------------------------------------------- | ------- |
| `progress`                                 | raw `allEntries`       | `useDictionaryEntries.ts:512-534`, deps `[allEntries, correctionMap]` | CORRECT |
| `facets.flagCounts`                        | raw `allEntries`       | `:489-496`                                                            | CORRECT |
| `facets.letters` / `posCounts`             | filtered `visibleBase` | `:475-484`                                                            | CORRECT |
| `filteredEntries → totalCount → paginated` | filtered chain         | `:397`, `:711`, `:656-659`                                            | CORRECT |

No cross-wiring. Enforced by `useDictionaryEntries.visibility.test.tsx:325-345`.

### FR-005 Contrast Model

| Token       | Plan target | `globals.css` | Status |
| ----------- | ----------- | ------------- | ------ |
| light faint | `0.545`     | `:27`         | MATCH  |
| dark faint  | `0.68`      | `:94`         | MATCH  |
| dark muted  | `0.79`      | `:93`         | MATCH  |

Three `.dark[data-brand=…]` `--foreground-muted` overrides deleted with explanatory comments
(`:159-164`, `:220`, `:276`), as T-01 required. Independent recompute of the plan's own model
(`Y = L³`) reproduces the light (4.96 / 4.75 / 4.54) and dark (6.87 / 6.22 / 5.25; muted 7.82)
figures exactly.

### Reuse & Risks

All 6 named reuse targets honored (`bundledIds`, `isAnyFlagOn`, `FS_BILINGUAL_DISABLED_REASON` +
`ChoiceCard.disabled`, `IssueRow.isExpanded`, `Editor.containerRef`, hook test `settle()` helper).
All 4 named risks have a corresponding present-and-passing test.

### No-Change Assertions

- Dexie stays v11 — `src/lib/storage/db.ts:418` is the highest `version()` block. CONFIRMED.
- Prompt serialization untouched — no spec-065 commit reaches `translate-prompt.ts`, the proofread
  prompt builders, or either API route. CONFIRMED by diff surface.

---

## Implementation Completeness — 88% PASS

### Requirements Coverage

| ID     | Requirement                        | Code Evidence                                                                             | Test Evidence                                                                  | Status                                             |
| ------ | ---------------------------------- | ----------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------ | -------------------------------------------------- |
| FR-001 | Hide unverified dictionary entries | `visibility.ts:53-58`, `useDictionaryEntries.ts:382-394`, `WordListPanel.tsx:111-124`     | `visibility.test.ts`, `useDictionaryEntries.visibility.test.tsx` (7 scenarios) | COVERED                                            |
| FR-002 | Truthful draft-mode copy           | `StartChooser.tsx:179-196`, `Home.tsx:230-252`                                            | `StartChooser.test.tsx`                                                        | COVERED                                            |
| FR-003 | Readable findings                  | `IssueRow.tsx:88-131`, `:220-244`, `:247-255`                                             | `IssueRow.readability.test.tsx` (incl. regression lock `:52-65`)               | COVERED                                            |
| FR-004 | Kriolu `lang` tagging              | `Editor.tsx:364`, `SplitView.tsx` ×5, dictionary/glossary rows, `layout.tsx:58` unchanged | none (code-verified only)                                                      | COVERED — no automated regression test             |
| FR-005 | Contrast minimums                  | `globals.css:15-126`, `:153-286`                                                          | `contrast-tokens.test.ts` (live CSS parse + 3.95:1 anchor `:184-190`)          | PARTIAL — see F-1 and the spec's own disclosed gap |

### Acceptance Criteria

All 8 FR-001 criteria, all 5 FR-002, all 4 FR-003, all 4 FR-004, and 5 of 6 FR-005 criteria
**MET** with cited evidence. The 6th FR-005 criterion is marked `[ ]` in spec.md by the authors
themselves (89 → 4 failing nodes; residual pair filed as `UX-020`) — confirmed accurate as
scoped, subject to the undercount in F-1 below.

The three highest-risk criteria were re-verified directly by the orchestrator:

- **Bundled-only invariant** — suspension conditions correct at `useDictionaryEntries.ts:382-383`;
  the user-collection case is exercised against a real `UserCollectionProvider`, not a stub
  (`useDictionaryEntries.visibility.test.tsx:306-321`).
- **`pinnedUid` post-resolution** — set at `:581-601` from `match.uid` after `provider.lookup()`,
  not from the raw search param. Both `?word=` and `?selectedId=` (compound, bare-headword,
  unresolvable no-op) covered at `:349-378`.
- **`hasExpansion` removed, not renamed** — no `hasExpansion` identifier remains in `IssueRow.tsx`.

### Placeholder Code

No placeholder code detected. `git diff main..HEAD` added lines contain zero
`TODO|FIXME|XXX|HACK|Not implemented|NotImplementedError` matches.

### Test Results

| Test Suite               | Total | Passed | Failed | Skipped |
| ------------------------ | ----- | ------ | ------ | ------- |
| `pnpm test:web` (vitest) | 1833  | 1833   | 0      | 0       |

Gates run fresh on 2026-08-05: `pnpm build:core` exit 0 · `pnpm test:web` exit 0
(168 files / 1833 tests) · `pnpm lint` exit 0.

### RULE ZERO Compliance

- [x] Files modified: 30 (22 source/test + 8 docs) — matches plan.md's Key Files, plus the
      `page.tsx` benign deviation
- [x] No placeholder code: PASS
- [x] Tests passing: 1833/1833
- [x] Work left unfinished is marked `[ ]` and filed (`UX-020`), not silently stubbed

---

## Findings

### F-1 · `--foreground-faint` on the glossary selected-row tint — confirmed defect

**File:** `src/components/Glossary/GlossaryListRow.tsx:122-125` · **Severity:** low · **Confidence:** high (orchestrator-verified)

The multi-hit count badge (`×{multiHitCount}`) renders `text-foreground-faint` unconditionally,
including when the row is selected and its background is `bg-primary-muted` (`:76`). That is the
identical token pair commit `5e1790d` fixed in the sibling component — `DictionaryListRow.tsx:132-140`
steps to `text-foreground-muted` when `selected`, with a comment recording the measured 4.06:1.
`contrast-tokens.test.ts:54` even names "the dictionary **and glossary** lists" as the surfaces
this tint covers, so the omission contradicts the spec's own note.

Manifests only when a glossary row is both selected and has ≥2 dictionary cross-ref hits — narrow,
but it means FR-005's "89 → 4" measurement undercounts, because the manual pass walked
`/dictionary`, not `/glossary`.

**Fix:** mirror `DictionaryListRow.tsx:137-140` — `selected ? "text-foreground-muted" : "text-foreground-faint"`.

### F-2 · Hidden-count notice sits outside the `aria-live` region — confirmed deviation from T-07

**File:** `src/components/Dictionary/DictionaryList.tsx:304-325` · **Severity:** low · **Confidence:** high (orchestrator-verified)

T-07 specified "Keep it inside the existing `aria-live="polite"` container." The `aria-live` div
closes at `:302`; the notice is a sibling block starting at `:307`. Screen-reader users therefore
get no announcement when the hidden-count notice appears, or when pressing **Show** makes it
disappear — in a spec whose other three waves are specifically accessibility work.

**Fix:** move the notice inside the `:267` container, or add `aria-live="polite"` to `:308`.

---

## Items Requiring Manual Review

| Item                                                            | Reason                                                                                                                                     | Confidence | Suggested Action                                                   |
| --------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------ | ---------- | ------------------------------------------------------------------ |
| F-1 glossary contrast miss                                      | Same token pair as the fixed dictionary case; not covered by the manual `/dictionary` pass                                                 | High       | Fix before announcement (one-line)                                 |
| F-2 `aria-live` nesting                                         | Direct deviation from T-07's written instruction                                                                                           | High       | Fix before announcement (one-line)                                 |
| FR-004 has no automated test                                    | `lang` attributes are code-verified only; a future refactor could silently drop them                                                       | Medium     | Optional: add a render test asserting `lang="kea"` / `lang="en"`   |
| plan.md brand-dark ratio cells                                  | `7.02` / `6.62` vs recomputed `~6.91` / `~6.41`; plan's achromatic model ignores the brand blocks' small chroma. Tertiary (`5.86`) matches | Medium     | Doc-only correction; shipped test computes live, so no code impact |
| `UX-020` (4 residual `--primary` on `--primary-muted` failures) | Out of scope by spec.md's own statement, but FR-005's AC is left unchecked                                                                 | High       | Confirm it is tracked before the launch announcement               |

---

## Deviations from plan.md

1. **Benign** — `app/(app)/editor/[id]/page.tsx` is listed as a Wave-3 `lang` site, but all five
   `<Editor>` mounts live in `SplitView.tsx` (`:361`, `:401`, `:492`, `:531`, `:671`), reached via
   `page.tsx → EditorView.tsx → SplitView.tsx`. Every mount carries a `lang`. The plan's file list
   was imprecise about the render chain; FR-004 is fully satisfied. No functional gap.
2. **Benign, plan-only** — plan.md's brand-dark inherited-faint ratio cells are ~2% optimistic
   (see manual-review table). Both the plan's and the recomputed figures clear 4.5:1 comfortably.

No other deviations found.

---

**Report generated by:** `/core:develop @arkhe/specs/065-skrebe-launch-gate --verify-arch --verify-impl`
**Artifacts analyzed:** `spec.md`, `plan.md`, `tasks.md`, `reuse-matrix.md` (no `api-contract.md`, no `data-models.md` — this spec has no API or schema surface)
