# Skrebe Launch Gate Specification

**Spec ID:** 065-skrebe-launch-gate
**Status:** Complete
**Created:** 2026-08-04
**Completed:** 2026-08-05
**Stories:** `UX-001` … `UX-005` (Epic A)
**Sources:** [`skrebe-ux-findings-stories.md`](../../roadmap/requirements/skrebe-ux-findings-stories.md) ·
[`2026-08-04-priorities.md`](../../roadmap/requirements/2026-08-04-priorities.md) ·
[`skrebe-ux-review-2026-08-04.md`](../../../docs/skrebe/10-product/skrebe-ux-review-2026-08-04.md)

---

## Summary

The 2026-08-04 pre-release UX review produced 30 findings. The five Epic A stories — every one
sized Small, every one ranked **Must** — are the gate that closes before the Skrebe
announcement. They are aggregated into one spec because each is a handful of lines and they
share a review and a verification pass.

Spec 064 (lexicon build pipeline) is the real fix for the dictionary _data_. FR-001 is the
presentation gate and ships independently of it.

---

## Functional Requirements

### FR-001: Hide unverified dictionary entries

**Story:** `UX-001` · **Finding:** `P0-1`

755 of 3,196 Peace Corps entries carry row-misaligned — factually wrong — glosses
(`abajour` is a lampshade, not a kitchen), all marked `confidence: 0`. A first-time visitor
arriving from a social link reads them as evidence the tool is broken. Hide the entries; never
strip the marker.

**Acceptance Criteria**

- [x] Default Browse on a bundled provider shows no entry where
      `confidence === 0 && !correction?.reviewedAt`
- [x] Checking the "Needs review" flag filter reveals all 755, markers intact
- [x] The header progress bar still reports true totals (2,441 clean · 755 need review) —
      hiding is a view filter, not a data change
- [x] The sidebar "Needs review" facet count still reads 755
- [x] Pagination counts and the letter-jump rail reflect the filtered set
- [x] An entry a curator has marked resolved (`reviewedAt`) reappears in Browse
- [x] A deep link (`?selectedId=` or `?word=`) to a hidden entry resolves and shows the review
      badge rather than falling through to the first visible entry
- [x] The editor's Dictionary panel applies the same predicate to browse and search

**Invariant — bundled providers only.** `UserCollectionProvider.toEntry` _synthesizes_
`confidence: 0` from user `needs-review`/`ocr-artifact` flags, and every import path lands rows
flagged `needs-review`. A literal "hide all `confidence === 0`" would make a curator's freshly
imported collection render empty. This refines ADR-0011's Phase-0 virtual flags rather than
deciding something new, so no new ADR — but it is documented on the predicate.

### FR-002: Tell the truth about draft modes

**Story:** `UX-002` · **Finding:** `P0-3`

The start screen states a constraint that is false. `ModeConvertMenu` converts mono ↔ bilingual
in browser-storage mode; only folder-storage is genuinely one-way (ADR-0023).

**Acceptance Criteria**

- [x] In browser-storage (IDB) mode the copy says modes are convertible and names the cost —
      converting to Kriolu-only drops the English source
- [x] In folder-storage (FS) mode the copy says Kriolu-only is the only option here, and why
- [x] The copy matches what the editor's mode chip actually offers
- [x] The empty-state hero's Bilingual card is disabled in FS mode with its reason, matching
      the modal — today the hero offers a draft `FsAdapter.create()` rejects
- [x] `StartChooser`'s module docstring no longer asserts the stale "effectively irreversible"
      claim

### FR-003: Make findings readable

**Story:** `UX-003` · **Finding:** `P1-2`

Findings are `truncate`d with no `title` and no expansion, so the product's core differentiator
gives advice you cannot finish reading.

**Acceptance Criteria**

- [x] A finding whose message overflows exposes the full text via `title` on hover
- [x] Clicking the row expands it to show the untruncated message
- [x] Expansion is available whether or not the finding has suggestion candidates
- [x] Desktop and mobile offer the same affordance

**Correction to the story.** `IssueRow` is a single shared component with one consumer
(`IssuesPanel`). The chevron is viewport-independent; it is gated on _candidates existing_.
The story's "mobile already has a chevron, desktop doesn't" premise is inverted.

### FR-004: Mark Kriolu as Kriolu

**Story:** `UX-004` · **Finding:** `A11Y-1` (WCAG 3.1.2 AA)

The app ships exactly one `lang` attribute. Screen readers pronounce Kriolu with English
phonetics — the wrong first impression for a language-preservation product.

**Acceptance Criteria**

- [x] The Kriolu editor pane carries `lang="kea"` (ISO 639-3 Kabuverdianu)
- [x] In a bilingual document the source pane carries `lang="en"` and the target `lang="kea"`
- [x] Dictionary headwords and glossary Kriolu targets carry `lang="kea"`
- [x] `<html lang="en">` remains — UI chrome is English

### FR-005: Meet contrast minimums

**Story:** `UX-005` · **Finding:** `A11Y-3` (WCAG 1.4.3 AA)

89 of 260 rendered text nodes on `/dictionary` fail, identically in light and dark — a token
bug, not a theme bug. Root cause is `--foreground-faint` applied at 9–11px.

**Acceptance Criteria**

- [x] `--foreground-faint` meets 4.5:1 against every surface it is used on, in both modes
- [x] `--foreground-muted` meets 4.5:1 against every surface, in both modes
- [x] The three `.dark[data-brand=…]` themes do not end up with faint lighter than muted
- [x] Surface hierarchy still reads — this is a retune, not a flattening
- [x] A test computes the ratios from the token values actually present in `globals.css`
- [ ] **Not met:** zero text nodes fail on `/dictionary` at 1440. Measured 2026-08-05:
      **89 → 4** in both themes. All four survivors are `--primary` text on the
      `--primary-muted` selected-row tint (4.30 light / 3.99 dark) — a different token pair
      whose fix is a brand decision. Filed as `UX-020`. The one survivor that _was_ this
      spec's token (`--foreground-faint` on the same tint, 4.06:1) was fixed here.

      **Amended 2026-08-05 (verification pass).** That measurement walked `/dictionary`
          only, so it undercounted: `GlossaryListRow` carried the same faint-on-selected-tint
          pair at two sites (the ×N multi-hit count and the em-dash empty state) that the
          dictionary walkthrough could not reach. Both are now fixed the same way
          `DictionaryListRow` was. The `--foreground-faint` half of this criterion is therefore
          met on both list surfaces; the residual failures remain exactly the four `--primary`
          nodes of `UX-020`. Guarded by `components/__tests__/selected-row-contrast.test.tsx` —
          the token test proves which pairs are legal, not that components pick legal ones.

---

## Constraints

- **No hard wall-clock budgets in unit tests** (CLAUDE.md) — CI runners are 3–5× slower than
  dev Apple Silicon.
- **Prompt-cache invariance** is untouched: nothing here changes translate or proofread prompt
  serialization.
- **Backward compatibility** — no schema, storage or API changes. `db` version stays at v11.
- **Mobile parity** comes free for FR-001 and FR-003, which share components/hooks with
  desktop; FR-002 and FR-005 are surface-agnostic.

## Out of Scope

- Spec 064's lexicon rebuild (the data fix behind the 755 wrong glosses)
- `UX-006` copula disambiguation — reclassified Must → Should in the priorities doc because it
  is rule work, not a flag flip
- The `/papia` cloud endpoint and the landing-page card relabel
- `UX-017` type floor, which is sequenced _after_ FR-005 so it is decided with real numbers

## Design Assets

**Source:** None — every change modifies an existing component; there are no new surfaces.
**Status:** Skipped.
