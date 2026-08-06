# Reuse Matrix — 065 Skrebe Launch Gate

**Phase 0 output** · 2026-08-04

Nothing in this spec is new feature scope — it is finishing what is already built. Four of the
five requirements are ENHANCE; only language tagging is genuinely new.

---

## Classifications

| FR     | Area                       | Class       | Evidence                                                                                                                                                                                                                          |
| ------ | -------------------------- | ----------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| FR-001 | Dictionary filter pipeline | **ENHANCE** | `useDictionaryEntries.ts:341-405` is a single filter pipeline feeding desktop _and_ mobile. `progress`/`flagCounts` already derive from unfiltered `allEntries` (`:410-465`) — "true totals" needs the change to _not_ touch them |
| FR-001 | Visibility predicate       | **CREATE**  | The `confidence === 0 && !reviewedAt` test is inlined in 7 places. Two new consumers justify extracting it to `lib/dictionary/visibility.ts`                                                                                      |
| FR-002 | Start-chooser copy         | **ENHANCE** | The false string is one site (`Home.tsx:230-231`). `StartChooser` already receives `adapterMode` and owns `FS_BILINGUAL_DISABLED_REASON` (`:235-236`)                                                                             |
| FR-003 | Finding readability        | **ENHANCE** | `IssueRow.tsx:76` already has `isExpanded` + a chevron (`:207`). Only the trigger condition and a `title` are missing                                                                                                             |
| FR-004 | Language tagging           | **CREATE**  | The app has exactly one `lang=` (`app/layout.tsx:58`). Nothing marks Kriolu anywhere                                                                                                                                              |
| FR-005 | Contrast tokens            | **ENHANCE** | Two token lines (`globals.css:24`, `:88`) drive 262 usage sites                                                                                                                                                                   |

---

## Integration Points

| Point                                    | Detail                                                                                                                                  |
| ---------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------- |
| `bundledIds`                             | `useDictionaryEntries.ts:145` — already partitions bundled vs collection providers; the scope gate for FR-001                           |
| `isAnyFlagOn(flagFilter)`                | `useDictionaryEntries.ts:115` — the reveal condition                                                                                    |
| URL-init effect                          | `useDictionaryEntries.ts:476-522` — normalizes `?selectedId=` (3 shapes) and `?word=` to a single uid; the anchor for the pinned reveal |
| `ChoiceCard` `disabled`/`disabledReason` | `StartChooser.tsx:44-47` — already built, just not passed by the hero                                                                   |
| `Editor` `containerRef` div              | `Editor.tsx:150` — the `lang` anchor; CodeMirror's contenteditable inherits                                                             |
| Hook test scaffolding                    | `useDictionaryEntries.url-handling.test.tsx` — provider/livequery/`next-navigation` mocks + `settle()`                                  |

---

## Defects Found During Discovery

Three live defects the stories did not name, all folded into scope:

1. **FS empty-state hero bypasses the ADR-0023 bilingual lock.** `Home.tsx:239` renders
   `<ChoiceCard mode="bilingual">` with no `disabled` prop while the modal passes
   `disabled={adapterMode === "fs"}` (`StartChooser.tsx:235`). In folder mode the hero offers a
   draft `FsAdapter.create()` rejects at the adapter boundary. → FR-002.

2. **`WordListPanel` leaks the same 755 wrong glosses.** `:86-92` browses Peace Corps through
   `registry.search()` / `provider.listEntries()` with no confidence filter — the same defect
   as `/dictionary`, on the surface a translator actually works in. → FR-001.

3. **Brand dark themes would invert the faint/muted hierarchy.**
   `.dark[data-brand=…]` (`globals.css:153`, `:209`, `:265`) override `--foreground-muted` to
   `0.6` and never set `--foreground-faint`. Raising base dark faint to `0.68` would leave faint
   _lighter_ than muted. Latent, not live — `data-brand` is set nowhere in the app. → FR-005.

---

## Corrections to the Stories

| Story    | Claim                                           | Reality                                                                                                                                                                  |
| -------- | ----------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `UX-001` | "no entry with `confidence === 0` appears"      | Taken literally this empties a curator's imported collection — `UserCollectionProvider.toEntry` synthesizes `confidence: 0` from user flags. Scoped to bundled providers |
| `UX-003` | "Mobile already has a chevron; desktop doesn't" | Inverted. `IssueRow` is one shared component with one consumer; the chevron is viewport-independent and gated on candidates existing                                     |
| `UX-005` | "One edit, broad blast radius"                  | Optimistic. Dark `--background-tertiary` needs faint ≥ 0.678, which collides with muted at 0.708 — muted has to move too, plus the three brand blocks                    |

---

## Similar Components Considered

- **`<Kriolu>` wrapper for FR-004** — rejected at the Phase 2c gate. Indirection over a native
  HTML attribute with no behavioral gain; the render sites are already distinct components.
- **`TruncatedText` primitive for FR-003** — rejected for the same reason; `title` + the
  existing `isExpanded` state cover it.
- **Hardcoded expected ratios in the contrast test** — rejected (this was Option A). The test
  parses `globals.css` so the gate keeps holding after a future token edit.
