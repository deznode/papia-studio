# Skrebe Launch Gate Implementation Plan

**Spec:** 065-skrebe-launch-gate
**Status:** In Progress
**Created:** 2026-08-04
**Approach:** Option C — shared predicate + in-place edits + token single-sourcing

---

## Selected Approach

Three approaches were weighed at the Phase 2c gate:

|                                  | A — point fixes | B — presentation primitives | **C — A + token single-source** |
| -------------------------------- | --------------- | --------------------------- | ------------------------------- |
| Diff size                        | smallest        | largest                     | small                           |
| Contrast test can drift from CSS | **yes**         | no                          | **no**                          |
| New indirection over native HTML | none            | `<Kriolu>`, `TruncatedText` | none                            |

**C selected.** A `<Kriolu>` wrapper buys nothing over a `lang` attribute — it is indirection
around a native primitive, and the render sites are already distinct components. But a contrast
test with hardcoded values becomes a lie the moment someone edits `globals.css`, and correct
token values are the entire deliverable of FR-005.

One shared predicate is extracted because FR-001 has two consumers
(`useDictionaryEntries` and `WordListPanel`). Everything else is edited in place.

---

## Technical Architecture

### FR-001 data flow

```
BundledProvider.listEntries()  ─┐
UserCollectionProvider…         ├─→ allEntries ──→ progress      (raw — true totals)
                                │              └─→ flagCounts    (raw — reveal affordance)
                                │
                                └─→ visibleBase ──→ letters, posCounts
                                     │  ↑ isUnverifiedEntry() suspended when:
                                     │      !bundledIds.has(activeProvider)
                                     │      isAnyFlagOn(flagFilter)
                                     │      entry.uid === pinnedUid
                                     └─→ filteredEntries → totalCount → paginated
```

`progress` and `flagCounts` already derive from unfiltered `allEntries`, so "true totals" needs
no work — it needs the change to _not_ touch them.

`registry.search()` in `WordListPanel` gets the same predicate, which is what justifies
extracting it rather than inlining a fourth copy.

### Pinned reveal

`?selectedId=` accepts three shapes (bundled compound `peace-corps:kaza`, opaque collection
nanoid, bare headword) and `?word=` is a headword-only legacy shim. Both are normalized through
`provider.lookup() → match.uid` in the URL-init effect **before** anything downstream sees them,
so a single `entry.uid === pinnedUid` comparison covers every case with no per-param branching.

Deriving `pinnedUid` post-resolution rather than from the raw search param is what avoids racing
the corrections livequery — an entry already marked `reviewedAt` is not hidden, so pinning it is
a harmless no-op rather than a wrong-state bug.

### FR-005 contrast model

All relevant tokens are achromatic (chroma 0), so contrast is exactly computable:

```
Y      = L³                                    (oklch L → linear luminance, gray)
ratio  = (Y_lighter + 0.05) / (Y_darker + 0.05)
```

This reproduces the review's measured 3.95:1 for `oklch(0.6)` on white, which is what validates
the model before it is used to pick new values.

| Theme      | Token             | now → new            | vs `--background` | vs `-secondary` | vs `-tertiary` |
| ---------- | ----------------- | -------------------- | ----------------- | --------------- | -------------- |
| light      | faint             | `0.6` → **`0.545`**  | 4.96              | 4.75            | **4.54**       |
| dark       | faint             | `0.556` → **`0.68`** | 6.87              | 6.22            | **5.25**       |
| dark       | muted             | `0.708` → **`0.79`** | —                 | —               | 7.82           |
| brand dark | faint (inherited) | —                    | 7.02              | 6.62            | **5.86**       |

Hierarchy is preserved: light `0.145 / 0.45 / 0.545`, dark `0.985 / 0.79 / 0.68`.

**Why dark muted has to move too.** Dark mode's `--background-tertiary` (`oklch(0.269)`)
requires faint ≥ `0.678` to clear 4.5:1. That lands 0.03 from the current muted (`0.708`) —
indistinguishable. Raising muted to `0.79` restores a readable gap.

**Why the brand blocks matter.** `.dark[data-brand="deznode"|"kabuverdianu"|"atlantic"]`
override `--foreground-muted` to `0.6` but never set `--foreground-faint`, so they inherit
`.dark`'s faint. Raising base dark faint to `0.68` would leave faint _lighter_ than muted there
— an inverted hierarchy. Deleting the three overrides makes them inherit both corrected values,
and both then pass on brand surfaces. Their current `0.6` muted already fails at 4.28:1.
`data-brand` is set nowhere in the app today, so this is latent rather than live.

---

## Implementation Phases

| Wave | Scope                                 | Rationale for order                                                                                                                                                    |
| ---- | ------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 1    | FR-005 tokens + contrast test         | Broadest visual blast radius (262 usage sites) — land it first so the visual pass has the whole wave window, and so `UX-017`'s type floor is decided with real numbers |
| 2    | FR-001 predicate, hook, panel, notice | The only non-trivial logic change                                                                                                                                      |
| 3    | FR-002 + FR-003 + FR-004              | Independent small edits; no ordering constraint among them                                                                                                             |

---

## Key Files

**Wave 1**

- `packages/skrebe-web/src/app/globals.css` — `:24`, `:87`, `:88`; delete `:153`, `:209`, `:265`
- `packages/skrebe-web/src/app/__tests__/contrast-tokens.test.ts` _(new)_

**Wave 2**

- `packages/skrebe-web/src/lib/dictionary/visibility.ts` _(new)_
- `packages/skrebe-web/src/hooks/useDictionaryEntries.ts` — `filteredEntries` `:341`,
  `facets` `:410`, URL-init `:476`
- `packages/skrebe-web/src/components/WordListPanel.tsx` — `browseEntries` `:86`
- `packages/skrebe-web/src/components/Dictionary/DictionaryList.tsx` — count row `:268`
- `packages/skrebe-web/src/components/Dictionary/DictionaryWorkbench.tsx` — prop threading `:878`

**Wave 3**

- `packages/skrebe-web/src/components/Home.tsx` — copy `:230`, hero card `:239`
- `packages/skrebe-web/src/components/StartChooser.tsx` — docstring `:6`
- `packages/skrebe-web/src/components/IssueRow.tsx` — `:79`, `:114`, `:117`, `:236`
- `packages/skrebe-web/src/components/Editor.tsx` — `lang` prop → `containerRef` div
- `packages/skrebe-web/src/components/SplitView.tsx`, `app/(app)/editor/[id]/page.tsx`
- `Dictionary/DictionaryListRow.tsx`, `Dictionary/EntryDetail.tsx`, `Dictionary/mobile/*`
- `Glossary/GlossaryDetail.tsx`, `Glossary/GlossaryListRow.tsx`

---

## Reuse

Established helpers this plan builds on rather than reinventing:

- `bundledIds` — `useDictionaryEntries.ts:145`, already partitions bundled vs collection
- `isAnyFlagOn(flagFilter)` — `useDictionaryEntries.ts:115`
- `FS_BILINGUAL_DISABLED_REASON` + `ChoiceCard`'s `disabled`/`disabledReason` — `StartChooser.tsx`
- `IssueRow`'s `isExpanded` state + chevron — `:76`, `:207`
- `Editor`'s `containerRef` div — the `lang` anchor; CodeMirror's contenteditable inherits
- Existing hook test scaffolding (provider/livequery/`next-navigation` mocks, `settle()`) —
  `hooks/__tests__/useDictionaryEntries.url-handling.test.tsx`

---

## Risks

| Risk                                                              | Mitigation                                                                                |
| ----------------------------------------------------------------- | ----------------------------------------------------------------------------------------- |
| Hiding `confidence === 0` empties a curator's imported collection | Predicate gated on `bundledIds`; covered by an explicit test                              |
| Contrast retune flattens the surface hierarchy                    | Gaps sized comparably in both modes; manual visual pass is part of the gate, not optional |
| `facets.flagCounts` accidentally narrowed along with `letters`    | They are separate memos; test asserts the count stays 755 while the list narrows          |
| Token test asserts stale hardcoded values                         | Test parses `globals.css` (the point of Option C)                                         |

## ADR

None. The bundled-only scope refines ADR-0011's Phase-0 virtual flags rather than deciding
something new; it lands as a documented invariant on the predicate.

## Design Assets

**Source:** None — no new surfaces. **Status:** Skipped.
