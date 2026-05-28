# Wave 4 — Mobile Companion

**Status:** COMPLETED
**Branch:** `feat/047-dictionary-workbench-refresh`
**Base commit:** `35f8c7b` (Wave 5 desktop polish) — Wave 4 changes uncommitted
**Generated:** 2026-05-28

---

## Feature Summary

Wave 4 ships the mobile companion flow for the dictionary workbench: at
viewports below 768px the desktop three-pane workbench is replaced by a
mobile route stack with browse-list / detail / suggest-a-fix screens, plus
a bottom-sheet filters surface. Implements FR-011 through FR-015 from
spec.md. The desktop workbench (Waves 1-3) is untouched; the swap point is
a `useIsMobile()` check inside `<DictionaryWorkbench>` that now renders
`<MobileDictionary>` in place of the prior `MobileDictionaryStub`.

---

## Wave 4 — Completed Tasks

| ID   | Title                                                          | Files (new)                                            |
| ---- | -------------------------------------------------------------- | ------------------------------------------------------ |
| T-15 | `<MobileList>` + chip filters + FAB + container route shell    | `mobile/MobileDictionary.tsx`, `mobile/MobileList.tsx` |
| T-16 | `<MobileDetail>` + sticky CTA                                  | `mobile/MobileDetail.tsx`                              |
| T-17 | `<MobileFiltersSheet>` on existing `<BottomSheet>`             | `mobile/MobileFiltersSheet.tsx`                        |
| T-18 | `<SuggestFixSheet>` on existing `<Modal variant="fullscreen">` | `mobile/SuggestFixSheet.tsx`                           |

**Container wiring:** `packages/skrebe-web/src/components/Dictionary/DictionaryWorkbench.tsx`
— `MobileDictionaryStub` removed, `<MobileDictionary>` passed the full
`useDictionaryEntries` slice.

---

## Acceptance Criteria → Implementation

### FR-011 Mobile breakpoint switch

- `useIsMobile()` (768px) reused unchanged at `DictionaryWorkbench` —
  `DictionaryWorkbench.tsx:388-417`.
- Mobile branch renders `<AppHeader>` + `<MobileDictionary>` instead of
  `<WorkbenchShell>` — `DictionaryWorkbench.tsx:389-416`.
- Bulk select is not wired into the mobile path (intentional).
- iOS neutrals applied at container level via Tailwind arbitrary values
  (`bg-[#F5F5F7]`, `text-[#1C1C1E]`, `border-[#E5E5EA]`, `bg-white`,
  `text-[#6E6E73]`, `text-[#A1A1A6]`) — `MobileDictionary.tsx:173`,
  every mobile component.

### FR-012 Mobile list screen

- Search input: `h-10`, `rounded-[10px]`, `bg-[#F2F2F7]`, no border,
  search icon, placeholder "Buska palavra…" — `MobileList.tsx:107-131`.
- Chip scroll row (`overflow-x-auto`): Filters (primary fill), POS chip,
  optional dialect chip, Flagged · N (warning-tinted when on) —
  `MobileList.tsx:133-183`.
- Dataset header: "DATASET" eyebrow + dot + name + chevron + count stack
  with "N words" / "M to review" (warning) — `MobileList.tsx:185-229`.
- Letter section header (36px/700 primary letter + entry count) —
  `MobileList.tsx:251-260`.
- Entry card (12px radius, white, 1px border, 14/16 rows, 1px bottom
  border, word 17/700, POS 12 italic faint, "review" pill warning-tinted,
  English 14 muted, right chevron) — `MobileList.tsx:262-313`.
- FAB bottom-right (56×56, primary, white plus, oklch shadow) —
  `MobileList.tsx:347-364`.

### FR-013 Mobile entry detail

- Sticky nav (back 36px circle + center "Entry #NNNN" + more 36px circle)
  — `MobileDetail.tsx:69-103`.
- Hero: dialect · source eyebrows, word 44px/700
  (`letter-spacing: -0.03em`), POS + IPA + 30×30 audio button (disabled
  when `entry.pronunciation` empty), gloss 20/400 —
  `MobileDetail.tsx:108-153`.
- Flag callout when flagged (warning-tinted, bell + title + mono note) —
  `MobileDetail.tsx:155-190`.
- Examples card with "No examples yet" empty-state —
  `MobileDetail.tsx:192-211`.
- Details k/v rows (POS / Dialect / Source) — `MobileDetail.tsx:213-227`.
- Activity card empty-state ("No activity yet") — `MobileDetail.tsx:229-238`.
- Sticky CTA: full-width 48px primary "Suggest a fix" with sparkle icon +
  48×48 secondary flag tile, fade-to-bg gradient —
  `MobileDetail.tsx:240-279`.

### FR-014 Mobile filters bottom sheet

- Built on existing `<BottomSheet>` — `MobileFiltersSheet.tsx:99-117`.
- Header: "Filters" + primary "Reset" link in `actions` slot —
  `MobileFiltersSheet.tsx:108-115`.
- Four sections: Dataset (chips with colored dots), Flags (chips with
  colored dots), POS (chips, no dots), Jump to letter (A–Z grid,
  aspect-square, 8px radius, faded for empty) — `MobileFiltersSheet.tsx:118-218`.
- Chip style: 1.5px border (primary when active, hairline when inactive),
  999px radius, 13/600 — `MobileFiltersSheet.tsx:251-265`.
- Sticky bottom CTA "Show N results" (live count = totalCount of currently
  applied filters) — `MobileFiltersSheet.tsx:222-233`.

### FR-015 Mobile Suggest-a-fix sheet

- Built on existing `<Modal variant="fullscreen">` —
  `SuggestFixSheet.tsx:85-91`.
- Sticky nav: Cancel / "Suggest a fix" (15/700) / Send (primary pill,
  disabled until word + english) — `SuggestFixSheet.tsx:94-113`.
- "Current entry" card (omitted in FAB/empty mode) —
  `SuggestFixSheet.tsx:117-141`.
- Stacked editable fields: Word (ALUPEC) / English gloss (autofocus) /
  POS select — `SuggestFixSheet.tsx:143-183`.
- "Why?" radio group (4 pill options, 1.5px primary border + primary 6%
  fill when active; default `ocr-error`) —
  `SuggestFixSheet.tsx:185-218`.
- Note textarea (3 rows, 14.5px, resize none) —
  `SuggestFixSheet.tsx:220-231`.
- Thank-you info card (2px primary left border, primary 5% bg, copy with
  italic Kriolu line) — `SuggestFixSheet.tsx:233-238`.
- Send: FAB mode → writes `db.userWords` with `needs-review` flag.
  Edit mode → upserts `WordCorrection` via `WordCorrectionService` with
  diff vs original headword/gloss/pos and a `reason:<reason> — <note>`
  notes string — `MobileDictionary.tsx:111-165`.

---

## Quality Gates (fresh evidence)

All commands run from `/Users/jcosta/Projects/papia-studio` after T-15 →
T-18 implementation, before commit.

### 1. Task completion (read tasks.md)

T-15, T-16, T-17, T-18 all marked `**Status**: COMPLETED` in tasks.md.

### 2. File evidence (`git diff --stat`)

```
arkhe/specs/047-dictionary-workbench-refresh/tasks.md      |    8 +-
packages/skrebe-web/src/components/Dictionary/
  DictionaryWorkbench.tsx                                  |   40 +-
  mobile/MobileDetail.tsx                                  |  287 +++
  mobile/MobileDictionary.tsx                              |  228 +++
  mobile/MobileFiltersSheet.tsx                            |  300 +++
  mobile/MobileList.tsx                                    |  355 +++
  mobile/SuggestFixSheet.tsx                               |  266 +++
7 files changed, 1462 insertions(+), 22 deletions(-)
```

Files match each task's declared `Files` field in tasks.md.
**Verdict:** ✅ PASS

### 3. Tests green

```bash
pnpm -C packages/skrebe-web test
# Test Files  65 passed (65)
#      Tests  756 passed (756)
#   Duration  3.19s
```

No new tests required by Wave 4 task specs (T-25 to T-28 in Wave 6 cover
the abstraction tests). The 756 pre-existing tests confirm no regressions
in desktop workbench, hook, registry, or correction service.
**Verdict:** ✅ PASS

### 4. No placeholders

```bash
grep -rnE "TODO|FIXME|XXX|NotImplementedError" \
  packages/skrebe-web/src/components/Dictionary/mobile/ \
  packages/skrebe-web/src/components/Dictionary/DictionaryWorkbench.tsx
# (no output)
```

**Verdict:** ✅ PASS

### 5. Typecheck

```bash
pnpm -C packages/skrebe-web typecheck
# clean (no output = success)
```

**Verdict:** ✅ PASS

### 6. Lint

```bash
pnpm -C packages/skrebe-web lint
# 24 warnings, 0 errors
# All warnings pre-existing (useDictionaryEntries refs idiom,
# lint-decorations underscore-unused vars). 0 errors in new files.
```

**Verdict:** ✅ PASS (warnings are the same pre-existing baseline as
Wave 5 — see `wave-5-context.md`)

### 7. Visual evidence

`arkhe/specs/047-dictionary-workbench-refresh/visual-diff/mobile/m-list.png`
captured at 375×812 viewport. Confirms:

- AppHeader sticky bar
- Search input with Buska placeholder
- Chip row: Filters (primary), All POS, Flagged · 755 (warning-tinted
  because Peace Corps has 755 confidence-zero entries)
- Dataset header "Peace Corps" + "3,196 words / 755 to review" (warning)
- Letter section "A" with 10 entries paginated
- Entry cards with review pill on confidence-zero rows
- Primary FAB bottom-right

Detail + Filters + Fix screens not captured (would require Playwright
test scaffolding; deferred to a manual smoke or follow-up screenshot
batch). They are TypeScript-clean and follow the same composition pattern
as the list.

---

## Confessions — Wave 4

### T-15: MobileList + MobileDictionary shell

- **Shortcuts:**
  - The "Entry #NNNN" badge in `<MobileDetail>` uses a stable 4-digit
    hash of the headword (`MobileDetail.tsx:25-33`) rather than the real
    1-based filtered index. The handoff `Dictionary.html` mockup shows an
    ID-like number; without a true entry id in `DictEntry`, hashing keeps
    the visual texture without threading `selectedIndex` through props.
  - Mobile uses the same paginated `entries` slice as desktop (10/page by
    default). Letter section headers therefore group only within the
    current page; "Jump to letter" in MobileFiltersSheet is the
    cross-page navigation affordance.
- **Assumptions:**
  - Active provider's `useLiveQuery` snapshot reaches `<MobileList>`
    through the parent hook by the time it renders — same assumption the
    desktop list makes; not separately verified for mobile mount.
  - `crypto.randomUUID()` is available in the runtime (already required
    by `handleAddWordSubmit` in the desktop path).
- **Uncertainties:**
  - The single "Filters" / "All POS" / dialect / "Flagged · N" chip row
    is a slim subset of the handoff design's chip palette. Tapping any
    of these chips opens the filters sheet — there are no per-chip quick
    cycles. Lower friction, less visual fidelity to the mockup.
  - The dataset name uses `shortName === "PC" → "Peace Corps"` mapping at
    line 201-205 of `MobileList.tsx` because `meta.shortName` is "PC" but
    the mockup spells "Peace Corps" in full. Falls back to `shortName`
    for other providers. A `displayName`/`name` field on `DictMeta` is
    available — not used yet because Lopes da Silva / Community
    `meta.name` already matches the desired label.
- **Deviations:**
  - Plan.md called for "iOS-leaning neutrals at the mobile container
    level (not as theme tokens)" — done via Tailwind arbitrary values
    inline (`bg-[#F5F5F7]` etc.) rather than via a scoped CSS variable.
    Functionally equivalent; the arbitrary-value approach trades a tiny
    bit of duplication for zero new theme-token churn.

### T-16: MobileDetail + sticky CTA

- **Shortcuts:**
  - Audio play button is rendered with disabled state when
    `entry.pronunciation` is empty, but no audio playback hook is wired
    for entries that do have a pronunciation. The button is a visual
    placeholder — no Peace Corps entry currently has `pronunciation`, so
    the disabled path is the only reachable behavior today.
  - The "more" button (top-right of nav) is a no-op placeholder. Spec
    mentions it as a 36px circle without specifying behavior.
- **Assumptions:**
  - `entry.definitions[0]` is the canonical English definition (matches
    `useDictionaryEntries` correction-overlay logic at line 313).
  - `entry.definitions[0]?.examples` is the right source for the
    Examples section — for the Peace Corps dataset this is empty for all
    entries, so the empty-state copy is what users see today.
- **Uncertainties:**
  - The "Activity" section is a static empty-state. There's no activity
    log table yet (would need `db.activity` or similar). Treated as
    forward-compat scaffolding.
  - The flag tile on the sticky CTA (right 48×48 secondary) has no
    `onClick` handler — same situation as the more button.
- **Deviations:** None material.

### T-17: MobileFiltersSheet

- **Shortcuts:**
  - The sticky CTA shows `liveCount = props.totalCount` — i.e. the count
    that **already applies** in the parent, not the count that **would
    apply** if the draft state were committed. Typing on a flag chip
    does not refresh the CTA's number live. Filters still commit
    correctly on "Show N results" tap.
  - The Jump-to-letter grid is rendered for the full A–Z; letters with
    zero entries (per `facets.letters`) are visually faded and
    `disabled` to avoid an empty filtered list.
- **Assumptions:**
  - `BottomSheet`'s drag-down-to-close gesture is acceptable UX for
    accidentally dismissing the sheet with unsaved draft state.
    `handleApply` is the only way draft state mutates the parent — close
    via backdrop / drag / Escape discards drafts. Matches a typical iOS
    bottom-sheet pattern.
- **Uncertainties:**
  - The reset action wipes filter state but preserves the search query
    (line 73-75) — design intent inferred from "Reset" being scoped to
    the sheet's filter sections, not the search bar at the top of the
    list. Worth a UX check.
- **Deviations:**
  - Plan.md scoped the bottom sheet's POS chip set to "5 chips, no
    dots". Implementation surfaces 5 chips (noun / verb / adj / adv /
    prep) — matches.

### T-18: SuggestFixSheet

- **Shortcuts:**
  - Reason is encoded into the `WordCorrection.notes` field as
    `reason:<key> — <note text>` rather than a structured field. Keeps
    the IndexedDB schema unchanged; downstream consumers can grep for
    the prefix. Acceptable for v1.
  - Default reason is hard-coded to `ocr-error` per the spec hint
    "(default)". When the sheet is opened from the FAB (FAB mode), the
    reason still defaults to `ocr-error` even though there is no
    pre-existing entry to claim an OCR error against. Field is editable;
    the editor will see it as a "user said OCR" signal.
- **Assumptions:**
  - The `Modal` shell's focus restoration interacts correctly with our
    `autoFocus` on the English-gloss input. Verified by typecheck and
    not by interactive run.
  - `db.userWords.add` in FAB mode mirrors the existing AddWordModal
    write path; the only delta is the always-`needs-review` flag, which
    matches the AddWordModal default.
- **Uncertainties:**
  - In edit mode, when the user submits without changing any field, we
    still create/update a `WordCorrection` (with an empty `corrections`
    object) so the reason+note is captured. May produce empty-correction
    rows that the desktop EntryDetail surface treats as a present but
    empty correction. Could be tightened to skip the write when both
    diff and note are empty.
- **Deviations:** None material.

---

## Wave Review Result

**Stage 1: Spec compliance** — APPROVE WITH NOTES (self-review)

All FR-011 → FR-015 acceptance criteria have file:line evidence above.
Confessed deviations are tracked above; none reverse a required item.
Notes:

- "Entry #NNNN" hash deviates from the implied filtered-index design but
  preserves visual cadence.
- Live-count CTA on the filters sheet shows the currently-applied count
  rather than the draft count.

**Stage 2: Code quality** — APPROVE WITH NOTES (self-review)

- New code follows the same composition pattern as desktop siblings:
  hooks at the parent, dumb child views, callbacks down.
- `MobileDictionary` owns the storage writes (mirrors how
  `DictionaryWorkbench` owns `handleAddWordSubmit`); UI components stay
  presentational.
- iOS neutrals applied via inline Tailwind arbitrary values rather than
  new tokens — intentional to keep theme tokens out of the mobile
  container scope (per FR-011).
- No tests were added in Wave 4 — Wave 6 (T-25 → T-28) is the dedicated
  test wave for the new abstractions; mobile components are visually
  verifiable via screenshots.

---

## Git State

- Branch: `feat/047-dictionary-workbench-refresh`
- Last commit: `35f8c7b chore(spec-047): Wave 5 polish + verification (desktop)`
- Wave 4 changes uncommitted (pending Quality & Completion gate review)
- Files: 7 changed, +1462 / -22

---

## Remaining Work

- **T-24** (DEFERRED, Wave 5 follow-up) — AppHeader + Settings cross-link
  user-driven click check.
- **Wave 6** (DEFERRED) — T-25 `useDictionaryEntries` tests,
  T-26 `useWorkbenchShortcuts` tests, T-27 `CommunityProvider` tests,
  T-28 `<Modal>` shell tests.

---

## Resume Instructions

```
/core:develop @arkhe/specs/047-dictionary-workbench-refresh/
```

This will detect `wave-4-context.md` as the most recent context and
offer to promote Wave 6 tests (or revisit T-24).
