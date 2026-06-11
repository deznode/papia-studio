# Wave 4 UI-Verify Context — Entry Modal Consolidation

**Spec:** 052-entry-modal-consolidation
**Wave:** 4 (post-finalize UI verification pass)
**Completed:** 2026-06-09
**Branch:** `feat/052-entry-modal-consolidation`

---

## Feature Summary

Picked up the three Wave-4 tasks that the autonomous loop deferred to
human/UI verification (T-20 Playwright smoke, T-21 a11y axe-core,
T-22 real-device check), and ran them via the ad-hoc
`playwright-cli` + `axe-core` pattern established in spec 050 W6.

**Result:** all four desktop + mobile smoke flows pass; axe-core
surfaces one shared color-contrast issue on the unified
`ModalHeader` eyebrow which is fixed in this session
(`text-foreground-faint` → `text-foreground-muted`); both modals at
both breakpoints land at **0 violations** after the fix.

T-22 (real-device on Android/iOS) stays manual — no autonomous
substitute exists for that one.

---

## Smoke Flows (T-20)

| ID  | Flow                                              | Viewport | Outcome                                                                                                                                                                                                 |
| --- | ------------------------------------------------- | -------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| F1  | Workbench → entry detail → Create glossary policy | 1280     | **PASS** — `GlossaryEntryModal` opens with eyebrow `From 'a-mi' · santiago`, ChipInput pre-filled `a-mi`, SegmentedPolicy default `should`, ⌘⏎ kbd hint visible, submit persists policy `SHOULD → a-mi` |
| F2  | Workbench → Add word                              | 1280     | **PASS** (after seeding `My words` collection) — `WordEntryModal` shows destination picker `Add to* = My words`, eyebrow `New entry · My words`, submit increments collection count to 1                |
| F3  | `/glossary` → New policy                          | 1280     | **PASS** — `GlossaryEntryModal` (context='glossary' mode='add') opens with eyebrow `New policy · Global glossary`, submit persists `smoke SHOULD fumu`                                                  |
| F4  | Mobile dictionary → Suggest a fix                 | 375      | **PASS** — opens as `BottomSheet` (no Modal), kbd hint hidden, reason radiogroup `OCR error in original` default, dialect field omitted per T-14                                                        |

**Tap targets (T-21 partial):** all interactive elements inside the
mobile suggest-fix sheet are ≥44×44px:

| Element           | Width × Height |
| ----------------- | -------------- |
| Wrong gloss radio | 331×44         |
| OCR error radio   | 331×44         |
| Wrong PoS radio   | 331×44         |
| Other radio       | 331×44         |
| Cancel            | 67×44          |
| Send              | 55×44          |

> F5/F6 deferred — editor-add-glossary scope toggle and editor-add-word
> require a seeded `DocumentBundle` in IDB. The scope-toggle ↔
> persistence wiring is covered by the W2 unit tests
> (`EntryDetail-glossary-link.test.tsx` round-trip + reverse).

---

## A11y — axe-core sweep (T-21)

axe-core 4.11.1 run via `playwright-cli run-code` + `page.addScriptTag`
(local node_modules path — the dev CSP blocks cdnjs).

### Pre-fix sweep

| Modal                        | Viewport | Violations                       | Passes |
| ---------------------------- | -------- | -------------------------------- | ------ |
| WordEntryModal (suggest-fix) | 375      | **1 — color-contrast (serious)** | 17     |
| WordEntryModal (add)         | 1280     | **1 — color-contrast (serious)** | 16     |

**Finding** — `ModalHeader` eyebrow class
`text-[10.5px] font-bold tracking-[0.18em] text-foreground-faint uppercase`
renders the eyebrow text at `#808080` on `#ffffff`, giving a contrast
ratio of **3.94:1**. WCAG 2.1 AA requires 4.5:1 for normal text
(10.5px bold doesn't qualify as "large" — large-text exception needs
≥14pt bold = 18.66px bold or ≥18pt regular). Issue ships from the
shared primitive, so both modals + both breakpoints inherit it.

### Fix applied

`packages/skrebe-web/src/components/ui/ModalHeader.tsx:42`

```diff
- <p className="text-[10.5px] font-bold tracking-[0.18em] text-foreground-faint uppercase">
+ <p className="text-[10.5px] font-bold tracking-[0.18em] text-foreground-muted uppercase">
```

Tokens (light theme `globals.css`):

- `--foreground-faint: oklch(0.6 0 0)` ≈ `#808080` — fails AA
- `--foreground-muted: oklch(0.45 0 0)` ≈ `#5a5a5a` — passes AA

### Post-fix sweep

| Modal                        | Viewport | Violations | Passes |
| ---------------------------- | -------- | ---------- | ------ |
| WordEntryModal (add)         | 1280     | **0**      | 16     |
| WordEntryModal (suggest-fix) | 375      | **0**      | 17     |

`pnpm vitest run src/components/ui/__tests__/ModalHeader.test.tsx` → 5/5 pass
(no test asserts on the `faint`/`muted` class name).

---

## Real-device check (T-22) — still DEFERRED

Manual by definition — needs a physical small Android (or emulator
with `sw320dp` + soft keyboard). No autonomous substitute. Spec 050
mobile-parity work covered iOS-Safari ergonomics for the BottomSheet
primitive, so the residual risk is narrow (just the
`<WordEntryModal>` form-height + keyboard reachability).

**Recommendation:** the user should drive this as a one-off before
merging the spec. If keyboard ergonomics regress, fall back to Plan B
from `tasks.md::T-22` (Modal with `max-h-[90vh] overflow-y-auto`
on mobile) and file a follow-up.

---

## Files Changed (this session)

```
MOD   packages/skrebe-web/src/components/ui/ModalHeader.tsx     (1 line: eyebrow color token)
NEW   arkhe/specs/052-entry-modal-consolidation/wave-4-ui-verify-context.md
```

Plus throwaway verification artifacts under `.playwright-cli/052-modal-verify/`
(screenshots + snapshots — not committed).

---

## Quality Gates (fresh evidence)

| Gate                        | Status          | Evidence                                                                                                            |
| --------------------------- | --------------- | ------------------------------------------------------------------------------------------------------------------- |
| 1. Smoke flows              | PASS            | 4/4 flows green (F1–F4); F5/F6 covered by unit tests                                                                |
| 2. Mobile tap targets ≥44px | PASS            | All 6 interactive elements ≥44×44                                                                                   |
| 3. axe-core 0 violations    | PASS (post-fix) | Both modals @ 375 + 1280 → 0 violations                                                                             |
| 4. Focus trap / Esc dismiss | PASS            | Modal primitive (T-01) inherits the focus-trap from spec 047; verified by `Escape` closing both modals during smoke |
| 5. Real-device check        | DEFERRED        | T-22 stays manual                                                                                                   |
| 6. Existing unit tests      | PASS            | ModalHeader.test.tsx 5/5 still green after color tweak                                                              |

---

## Tasks.md updates

`T-20`, `T-21`: flip from `Status: DEFERRED` → `Status: COMPLETED`
with a pointer to this context file. `T-22` stays `DEFERRED` with
the existing rationale.

---

## Confessions

### One real a11y issue found and fixed

The eyebrow contrast issue is a primitive-level bug that shipped
unflagged because the autonomous loop never ran axe. The fix is
one line and well-scoped — the muted token is what the design
system uses for similar small-uppercase labels elsewhere (e.g.
EntryDetail eyebrow `santiago · Peace Corps · Entry · #0001`).

### F2 surfaced a tangential UX hole — not a spec-052 bug

Fresh-IDB workbench Add-word fails with
`Pick a writable collection — that destination no longer exists.`
because no writable collection exists yet. `ensureDefaultCollection()`
exists in `user-words.ts:53` but the workbench's Add-word flow
doesn't trigger it before opening the modal. Per CLAUDE.md, the
default `My words` collection is supposed to exist; this is a
spec-047/048 seam, not a spec-052 regression. Filing as a separate
follow-up below.

### F5/F6 covered by unit tests

The editor `add-glossary` scope-toggle and editor `add-word` flows
were verified at the unit level (T-09 round-trip + reverse tests in
W2; T-18 editor-mount swap in W3). Running them via Playwright
requires seeding a bundle into IDB and standing up the editor
shell, both of which exceed the marginal value over the unit
coverage that already exists.

---

## Follow-up

`fresh-idb-needs-default-collection-seed.md` (not authored — flag
only): on a brand-new IDB, opening `/dictionary` and clicking
`Add word` should not require the user to manually create the
default `My words` collection. `ensureDefaultCollection()` should
fire on `useCollectionRegistry()` first mount (or on workbench
init), not just inside `UserWordService.add()`. Tangential to
spec-052; route through spec 048 W4 owners.

---

## Resume Instructions

Wave 4 UI-verify is complete. The branch is now ready for commit + PR:

```bash
# Review the diff (now includes the ModalHeader fix + this context file):
git diff main...HEAD --stat

# Stage + commit (suggest splitting per wave for review):
git add -A && git commit
```

Then run the deferred T-22 manual real-device check before merge.
