# Add-word / Glossary modal consolidation audit

**Status:** Draft for review
**Author:** Joaquim (notes drafted by Claude)
**Date:** 2026-06-09
**Scope:** All modal surfaces that create or edit a dictionary word, a user word, a glossary entry, or a glossary policy — desktop and mobile.

---

## TL;DR

We have **five** modal surfaces doing variants of "add a word" or "add a glossary entry," totalling **~1,737 LOC**. Two of them (`UserWordForm`, `GlossaryEntryForm`) are pre-Spec-048 bespoke shells that predate the Modal/BottomSheet primitives, the collection model, and the new chrome (eyebrow, ⌘⏎ hint, semantic policy chips). They live only in the editor route. They should be retired.

**Recommendation:** consolidate to **two desktop modals + one mobile sheet pattern**, sharing a small primitives layer (`ModalHeader`, `ModalFooter`, `ChipInput`, `SegmentedPolicy`). Net delete ~600–800 LOC; gain a single ⌘⏎ contract, consistent eyebrow, and a real mobile path for every add/edit flow.

The one non-trivial product call: the editor's `bundle` glossary scope (`This document only`) is **live code, not fossilized**. `handleScopedGlossarySave` in `editor/[id]/page.tsx` actually routes to per-document storage. The unified modal must preserve this as an editor-context-only affordance — see §5.

---

## 1. Surface inventory

| #   | File                                                  | Title                      | LOC | Width             | Shell                   | Call site                                                 | Era              |
| --- | ----------------------------------------------------- | -------------------------- | --- | ----------------- | ----------------------- | --------------------------------------------------------- | ---------------- |
| 1   | `components/UserWordForm.tsx`                         | Add Word to Dictionary     | 273 | 440px             | bespoke `fixed inset-0` | editor `/editor/[id]/page.tsx:2976`                       | pre-Spec-048     |
| 2   | `components/GlossaryEntryForm.tsx`                    | Add Glossary Entry         | 313 | 440px             | bespoke `fixed inset-0` | editor `/editor/[id]/page.tsx:2947`                       | pre-Spec-048     |
| 3   | `components/Dictionary/AddWordModal.tsx`              | Add a word                 | 351 | 560px             | `ui/Modal` shell        | `DictionaryWorkbench:1028`, `/dictionary/new`             | Spec 048 T-23    |
| 4   | `components/Dictionary/CreateGlossaryPolicyModal.tsx` | Create glossary policy     | 534 | 560px             | `ui/Modal` shell        | `DictionaryWorkbench:1052`, `Glossary/GlossaryEditor:333` | Spec 049 T-17    |
| 5   | `components/Dictionary/mobile/SuggestFixSheet.tsx`    | Suggest a fix / Edit entry | 266 | mobile fullscreen | `ui/Modal` fullscreen   | `MobileDictionary:245`                                    | Spec 048 W4 T-18 |

Plus secondary reuse:

- `components/ImportScopeDialog.tsx` re-implements the pill toggle from `GlossaryEntryForm` ("Reuses the same pill-toggle UI from GlossaryEntryForm" per its header) — that's three places carrying the same `global/bundle` markup.

**Total: 5 modals + 1 re-implementation = ~1,737 LOC + duplicated pill toggle.**

---

## 2. Add-word divergence

| Concept                           | (1) UserWordForm                     | (3) AddWordModal                                   | (5) SuggestFixSheet                                    |
| --------------------------------- | ------------------------------------ | -------------------------------------------------- | ------------------------------------------------------ |
| Destination picker (`collection`) | ❌ writes directly to `db.userWords` | ✅ required `<select>` of writable collections     | ❌ writes through `handleSubmitFix` (correction merge) |
| Eyebrow context                   | ❌                                   | ✅ `New entry · {collection name}`                 | ❌                                                     |
| Word + English layout             | stacked, full-width                  | 2-col grid                                         | stacked, full-width                                    |
| POS                               | `<select>` w/ "Other" option         | `<select>` (no "Other")                            | `<select>`, slightly different option set              |
| Dialect                           | 3 large radio cards w/ descriptions  | `<select>`                                         | ❌ omitted entirely                                    |
| Example sentence                  | ❌                                   | ✅ optional                                        | ❌                                                     |
| Free-text field                   | `notes` (textarea, 2 rows)           | (none — example is the field)                      | `note` (text input)                                    |
| Reason picker                     | ❌                                   | ❌                                                 | ✅ `wrong-gloss / ocr-error / wrong-pos / other`       |
| "Needs review" banner             | ❌                                   | ✅                                                 | ❌                                                     |
| ⌘⏎ submit + footer hint           | ❌                                   | ✅                                                 | ❌                                                     |
| ALUPEC char validation            | ✅ inline `[çõñãêîôûàèìòù]` regex    | ❌ relies on linter elsewhere                      | ❌                                                     |
| Edit mode                         | ✅ same component, title swap        | ❌ (add-only — Edit lives in `EntryDetail` inline) | ✅ `mode: 'empty' \| 'edit'`                           |

### What's actually different in product terms

- **Editor path (UserWordForm)** never thinks about collections — the editor's "add to dictionary" predates the My Collections model. Today, calling `handleUserWordSave` writes a `UserWord` to `db.userWords` (legacy table), bypassing the collection registry.
- **Workbench path (AddWordModal)** is collection-first. It's the canonical write path.
- **Mobile (SuggestFixSheet)** uses a totally different mental model — it's a _correction request_ with a typed reason, not a clean add. The "empty" mode (used as `+ Add` from the mobile no-results CTA) is the same write but wearing the suggest-fix UI.

The editor and the mobile path are both ignoring collections, the eyebrow context, the dialect picker, and ⌘⏎. The newer chrome is strictly an upgrade.

---

## 3. Glossary divergence

| Concept                              | (2) GlossaryEntryForm                                    | (4) CreateGlossaryPolicyModal                                                                       |
| ------------------------------------ | -------------------------------------------------------- | --------------------------------------------------------------------------------------------------- |
| Source field                         | text input                                               | text input + autoFocus                                                                              |
| Target input                         | comma-separated string in a single `<input>`             | **chip input** (Enter/comma commits, Backspace pops, click ✕ removes)                               |
| Policy control                       | 3 large radio cards w/ descriptions                      | **segmented control** with semantic policy colors (must=success, should=warning, avoid=destructive) |
| Pre-fill source                      | `initialSource`/`initialTarget` from editor selection    | `effectiveEnglish`/`effectiveHeadword` from dictionary entry                                        |
| Eyebrow context                      | ❌                                                       | ✅ `From '{headword}' · {dialect}` w/ leading book icon                                             |
| Duplicate guard                      | ❌                                                       | ✅ live case-insensitive lookup → warning banner w/ deep-link                                       |
| Scope toggle (`global`/`bundle`)     | ✅ **live behavior** — drives `handleScopedGlossarySave` | ❌ always writes global via `GlobalGlossaryService.create`                                          |
| "Saves to global glossary" info card | ❌                                                       | ✅                                                                                                  |
| Avoid policy → optional source       | ✅ branched validator                                    | ❌ (would need to be ported)                                                                        |
| `notes` field                        | textarea, 2 rows                                         | input                                                                                               |
| `context` field                      | ❌                                                       | ✅ optional                                                                                         |
| ⌘⏎ submit + footer hint              | ❌                                                       | ✅                                                                                                  |
| Editing existing entry               | ✅ same component, swaps title                           | ❌ create-only (Edit lives inline in `GlossaryDetail`)                                              |

### The bundle-scope concept is load-bearing

Editor wiring at `editor/[id]/page.tsx:2947–2966`:

```tsx
<GlossaryEntryForm
  initialScope={
    glossaryFormEntry &&
    effectiveGlossary.find(
      (e) => e.id === glossaryFormEntry.id &&
      "_origin" in e && e._origin.kind === "global"
    ) ? "global"
      : glossaryFormEntry ? "bundle" : "global"
  }
  onSave={handleScopedGlossarySave}
```

`handleScopedGlossarySave` actually branches on `scope` and persists into either the global glossary or `DocumentBundle.glossary`. **This is not fossilized — it is the only way a per-document glossary entry exists today.** Whether that capability is still wanted is a product call (§5).

---

## 4. Mobile audit

### 4.1 What breaks today

| Modal                     | Mobile (≤375px) failure mode                                                                                                                                                                                                                                        |
| ------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| UserWordForm (440px)      | Shrinks via `max-w-[90vw]` but the dialect radio rows — `flex items-center gap-3` w/ label + side-by-side description ("**Badiu (Sotavento)** Santiago, Fogo, Brava, Maio") — wrap awkwardly and the tap row collapses to ~32px tall, well under WCAG 2.1 AA 44×44. |
| GlossaryEntryForm (440px) | Same radio-row pattern for the 3-policy stack. Pill toggle at the top renders below dialog padding but each pill is ~38px tall — also under tap target.                                                                                                             |
| AddWordModal (560px)      | `grid grid-cols-2 gap-[14px]` for Word/English/POS/Dialect → each field ≈ 165px wide at 375px, and the uppercase `tracking-[0.05em]` labels wrap to 2 lines ("PART OF SPEECH" → "PART OF<br>SPEECH"). The `⌘ ⏎ to save` footer hint is meaningless on touch.        |
| CreateGlossaryPolicyModal | Same 2-col grid problem on Context/Notes. The policy segmented control is `inline-flex` with `px-3.5` — at 375px the three pills cram into ~280px and lose their visual hierarchy. Chip input wraps OK but the input affordance disappears below the chips.         |
| SuggestFixSheet           | Already mobile-tuned (`Modal` fullscreen), but it's a parallel codebase — the user never reaches the _good_ desktop add-word UX on mobile.                                                                                                                          |

None of (1)–(4) currently switch to `BottomSheet`. Spec 050's `ProposalSheet` set the precedent for 50/90 snap on mobile rails; the same idiom fits well-formed entry sheets.

### 4.2 Recommendation: responsive shell, not a separate component

Wrap the consolidated modals in a `useResponsiveModalShell()` chooser:

- Desktop (≥768px): `<Modal>` with current 560px width
- Mobile (<768px): `<BottomSheet>` with 90% snap (entry forms aren't really "preview-then-confirm" content, so the 50% snap doesn't earn its weight)

This kills the SuggestFixSheet/AddWordModal split. The reason picker becomes a conditional field inside the unified add-word flow (`mode: 'suggest-fix'`).

---

## 5. Proposed consolidation

### 5.1 Decision: Dictionary modals are the baseline

The Spec 048 / Spec 049 chrome wins as the canonical UI. We keep:

- **`Dictionary/AddWordModal.tsx`** → renamed/refactored into `<WordEntryModal>`
- **`Dictionary/CreateGlossaryPolicyModal.tsx`** → renamed/refactored into `<GlossaryEntryModal>`

We retire `UserWordForm.tsx`, `GlossaryEntryForm.tsx`, and `SuggestFixSheet.tsx`. `ImportScopeDialog.tsx` keeps existing but drops its pill copy in favour of the shared `<ScopePillToggle>` primitive.

### 5.2 What we port forward from the retired forms

The Dictionary modals have the better chrome, but the legacy forms carry six concrete capabilities the new ones don't. All six get folded into the consolidation, not lost:

| Source              | Capability                                                          | How it surfaces in the unified modal                                                                                                                                                                                        |
| ------------------- | ------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `GlossaryEntryForm` | `bundle` glossary scope (`This document only`)                      | New `showScopeToggle` prop, true only when `context='editor'`. Routes through `handleScopedGlossarySave`. **Live behavior — not optional.**                                                                                 |
| `GlossaryEntryForm` | Avoid-policy → optional source validator                            | Validator branches on selected policy: `policy === 'avoid'` skips the trimmed-source non-empty check.                                                                                                                       |
| `GlossaryEntryForm` | Multi-line `notes` (textarea, 2 rows)                               | Swap `<input>` → `<textarea rows={2}>` on the Notes field. `context` field stays single-line.                                                                                                                               |
| `UserWordForm`      | ALUPEC char validation (`/[çõñãêîôûàèìòù]/i`)                       | New inline validator on the Word field — fails before submit with the same "Contains non-ALUPEC characters: …" message.                                                                                                     |
| `UserWordForm`      | Edit mode (same component, title swap)                              | New `mode: 'edit'` branch on `<WordEntryModal>` — title becomes "Edit word", primary CTA becomes "Save changes", form pre-fills from `entry`. Inline edits in `EntryDetail` stay as the primary path; modal edit is opt-in. |
| `SuggestFixSheet`   | Reason picker (`wrong-gloss` / `ocr-error` / `wrong-pos` / `other`) | New `mode: 'suggest-fix'` branch surfaces the reason select + note field. Available on desktop too (current mobile-only path is an asymmetry, not a feature).                                                               |

### 5.3 `<WordEntryModal>` shape

```ts
interface WordEntryModalProps {
  open: boolean;
  onClose: () => void;
  mode: "add" | "edit" | "suggest-fix"; // suggest-fix surfaces reason + note
  context: "editor" | "workbench" | "mobile-dictionary";
  // Destination picker rendered only when collections.length > 0 AND
  // context !== 'editor'. (Editor path still TBD — see §6.1.)
  collections?: AddWordCollectionOption[];
  defaultCollectionId?: string;
  // Pre-fill / edit / suggest-fix:
  entry?: DictEntry | UserWord;
  initialWord?: string;
  onSubmit: (data: WordEntrySubmission) => Promise<void>;
}
```

### 5.4 `<GlossaryEntryModal>` shape

```ts
interface GlossaryEntryModalProps {
  open: boolean;
  onClose: () => void;
  mode: "add" | "edit" | "from-dictionary";
  context: "editor" | "dictionary" | "glossary";
  // Eyebrow context (only when mode='from-dictionary')
  sourceEntry?: { headword: string; dialect: string };
  // Pre-fill (any context)
  initialSource?: string;
  initialTargets?: string[];
  // Editor context only — the only place per-doc scope is offered:
  showScopeToggle?: boolean; // default false; true only when context='editor'
  initialScope?: "global" | "bundle";
  existingGlossary: GlossaryEntry[]; // for duplicate guard
  onSubmit: (entry: GlossaryEntry, scope: "global" | "bundle") => Promise<void>;
}
```

### 5.5 Behavioral decisions baked in

| Decision                       | Choice                                                                                                                                                                       | Rationale                                                                                                                                                  |
| ------------------------------ | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Target input                   | Chip input (Enter/comma commit, Backspace pop)                                                                                                                               | Strictly better than comma-separated; no parsing ambiguity around target names containing commas                                                           |
| Policy control                 | Segmented w/ semantic colors                                                                                                                                                 | Matches `PolicyChip` token contract in `EntryDetail`; the radio-card version forces extra vertical space without adding info                               |
| Submit shortcut                | ⌘⏎ on desktop only                                                                                                                                                           | Footer kbd hint hidden on mobile (no Cmd key); ⌘⏎ handler still active for hardware keyboards                                                              |
| Per-doc glossary scope         | Preserved as editor-only via `showScopeToggle`                                                                                                                               | Live behavior in `handleScopedGlossarySave` — losing this would silently break per-document glossary policies                                              |
| Avoid policy → optional source | Carried forward                                                                                                                                                              | Already correct in `GlossaryEntryForm`; port the branch                                                                                                    |
| ALUPEC char validation         | Carried forward, in-modal                                                                                                                                                    | Failing fast is friendlier than relying on the linter downstream                                                                                           |
| Free-text field naming         | Standardize on `notes` (multi-line) and `example` (optional, single-line) on `<WordEntryModal>`; `notes` (single-line) and `context` (single-line) on `<GlossaryEntryModal>` | Match the data-model field names; kill the `notes`/`note` confusion                                                                                        |
| Edit mode                      | Modal edit exists, inline stays primary                                                                                                                                      | Inline edits remain fastest for trivial changes; modal edit is for cases needing the destination/eyebrow context (e.g. moving entries between collections) |
| Destination picker default     | Active provider if writable, else `defaultCollectionId`                                                                                                                      | Preserves the AddWordModal contract from Spec 048 T-23                                                                                                     |
| Mobile shell                   | `useResponsiveModalShell()` → BottomSheet 90% snap below 768px                                                                                                               | See §5.6                                                                                                                                                   |

### 5.6 Mobile strategy — yes, it works, but it requires real work

Today the Dictionary modals **do not work well on mobile** out of the box. `max-w-[92vw]` keeps the dialog on-screen, but the layout primitives inside collapse poorly. The consolidation has to fix all of the following — none are optional:

| Failure                                                                                                              | Today                             | Fix                                                                                                     |
| -------------------------------------------------------------------------------------------------------------------- | --------------------------------- | ------------------------------------------------------------------------------------------------------- |
| `grid grid-cols-2` cramps Word/English/POS/Dialect to ~165px each at 375px; uppercase tracked labels wrap to 2 lines | `grid grid-cols-2 gap-[14px]`     | `grid-cols-1 md:grid-cols-2` on every 2-col grid (both modals)                                          |
| ⌘⏎ footer hint has no meaning on touch                                                                               | Always rendered                   | Hide `kbd` hint via `hidden md:inline-flex`; submit still works from hardware keyboards                 |
| Modal scrolls awkwardly under the on-screen keyboard                                                                 | Fixed-position centered modal     | `<BottomSheet>` wrapper at 90% snap, sheet itself scrolls — keyboard pushes content up cleanly          |
| Close button + footer buttons are ~28px tall (sub-44 tap target)                                                     | `h-7 w-7` close, `py-1.5` buttons | Bump to ≥44px on mobile via `min-h-11 md:min-h-0`                                                       |
| Eyebrow leading icon box (30px square) eats horizontal space on `CreateGlossaryPolicyModal` at 375px                 | Always rendered                   | Drop the icon box below `md:` breakpoint; eyebrow text alone is enough                                  |
| Segmented policy control crams 3 pills into ~280px and loses hierarchy                                               | `inline-flex`                     | Switch to `grid grid-cols-3 w-full` below `md:` so each pill is a fixed third with comfortable tap area |
| Chip input wrap area can hide the typing affordance behind chips                                                     | `flex flex-wrap`                  | Make the input the last grid row at narrow widths (`order-last`) so the placeholder is always visible   |
| Reason picker (when `mode='suggest-fix'`) wasn't designed for desktop                                                | n/a                               | Render as `<select>` desktop / radio-row list mobile, matching `SuggestFixSheet`'s current treatment    |

Implementation lives in **`useResponsiveModalShell({ mobileBreakpoint: 768 })`** which:

- Returns `<Modal>` above 768px (current chrome unchanged)
- Returns `<BottomSheet snap={[0.9]} dismissable>` below 768px
- Exposes the body container's scroll behavior so chip-input/typing keeps the active field above the keyboard
- Picks `display` for header/footer chrome (e.g. hiding the kbd hint, swapping the eyebrow icon)

Result: a single set of forms works at 375px, 768px, and 1280px. `SuggestFixSheet`'s mobile-tuned ergonomics carry into the unified components by virtue of the BottomSheet + tap-target rules above. The existing 5 Playwright smoke breakpoints from Spec 050 W5 give us a regression net.

**Open risk:** BottomSheet for _entry_ forms (chips, segmented controls, keyboard-heavy typing) is unproven. Spec 050 uses it for _review queues_ — different ergonomics. Wave 4 below adds the validation step.

### 5.7 Shared primitives to extract first

These live in `components/ui/` and stay unaware of dictionary/glossary semantics:

1. **`<ModalHeader eyebrow title icon onClose />`** — pulled from AddWordModal:163–195 + CreateGlossaryPolicyModal:237–289
2. **`<ModalFooter kbdHint primaryLabel onCancel onSubmit submitting disabled />`** — pulled from AddWordModal:289–312 + CreateGlossaryPolicyModal:507–530
3. **`<ChipInput value onChange placeholder draftPlaceholder onCommit />`** — pulled from CreateGlossaryPolicyModal:351–402 (chip render + handleChipKeyDown + commitChip)
4. **`<SegmentedPolicy value onChange policies />`** — pulled from CreateGlossaryPolicyModal:405–452 (POLICY_VAR token map + active-state CSS-vars)
5. **`<ScopePillToggle value onChange options />`** — pulled from GlossaryEntryForm:124–172; also lets ImportScopeDialog drop its copy
6. **`useResponsiveModalShell({ mobileBreakpoint })`** — picks Modal vs BottomSheet, returns the wrapper component

Estimated extraction cost: ~250 LOC of primitives that delete ~600 LOC of duplication.

### 5.8 Migration plan (suggested wave shape)

**Wave 1 — Primitives.** Extract the 6 components above. No call-site changes; everything still compiles. Tests + Storybook entries for each primitive. Net LOC neutral.

**Wave 2 — `<GlossaryEntryModal>`.** Build it on the primitives. Replace `CreateGlossaryPolicyModal` callers (workbench, glossary editor) first since they're already on the new shell. Then replace `GlossaryEntryForm` callers in the editor — this is the only wave that touches `handleScopedGlossarySave`. Port the avoid-policy optional-source validator. Delete `GlossaryEntryForm.tsx` and update `ImportScopeDialog` to use `<ScopePillToggle>`.

**Wave 3 — `<WordEntryModal>`.** Replace `AddWordModal` callers first (workbench, `/dictionary/new`). Then replace `UserWordForm` in the editor (decision §6.1 must land before this step). Then route `MobileDictionary`'s `+ Add` and `Suggest fix` paths through it. Delete `UserWordForm.tsx` and `SuggestFixSheet.tsx`.

**Wave 4 — Responsive shell + mobile validation.** Wire `useResponsiveModalShell()` into both unified modals. Apply every §5.6 fix (grid collapse, tap targets, kbd-hint hiding, eyebrow icon). Playwright smoke at 375px / 768px / 1280px on each flow — entry form + chip input + segmented policy with on-screen keyboard open. Real-device check on at least one small Android (the BottomSheet + keyboard combination is the residual risk).

Quality gates each wave: lint, typecheck, `test:web`, Playwright smoke at one breakpoint.

---

## 6. Open product questions

The audit-level direction is locked. Three questions resolved themselves once we picked the Dictionary baseline:

- ~~`bundle` glossary scope — keep/retire?~~ → **Keep as editor-only** via `showScopeToggle`. Live behavior; cheap to preserve, expensive to re-add. §5.2.
- ~~Reason picker — port or drop?~~ → **Port** as `mode='suggest-fix'` on desktop + mobile. Removes the asymmetry. §5.2.
- ~~Edit-in-modal vs edit-inline?~~ → **Inline stays primary**, modal edit exists for cases needing eyebrow/destination context (e.g. moving entries between collections). §5.5.

One question remains and **must land before Wave 3**:

### 6.1 Editor `+ Add to dictionary` — collection-aware or keep `db.userWords` legacy?

The editor today writes to `db.userWords`, a legacy table that predates Spec 048's collection model. Every other write path goes through `db.collectionEntries` keyed on a collection id. Wave 3 has to pick one:

| Option                                                                           | What changes                                                                                                                                                | Cost                                       | Risk                                                                                                                                 |
| -------------------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------ | ------------------------------------------------------------------------------------------------------------------------------------ |
| **(a) Status quo** — editor keeps writing `db.userWords`                         | `<WordEntryModal context='editor'>` hides the destination picker, writes to `db.userWords`                                                                  | None at write time                         | `db.userWords` lingers as a parallel store forever. Future features (export, cross-collection sync) have to handle both shapes.      |
| **(b) Collection-aware** — editor requires a destination, defaults to "My words" | One-time migration: copy existing `db.userWords` rows into a "My words" `Collection` (or the user's already-active default), drop the table after a release | One migration job + one Dexie version bump | Migration logic — if a user has both `db.userWords` rows and a "My words" collection with same headwords, dedup logic needs spec'ing |

**Recommendation:** (b). Closes the legacy table for good and gives the editor the same collection-first ergonomics as the workbench. Migration is small (the `db.userWords` rows have a known shape) and matches the trajectory we've been on since Spec 048.

If we pick (a), the audit's "single source of truth" claim is slightly weakened — the modal is unified but the data model isn't.

---

## 7. Cost / benefit summary

**Cost.** ~3–4 wave-scoped days of work (rough sense — comparable to Spec 048 W5). Each wave is independently shippable. No data migration unless we go with §6.1 option (b).

**Benefit.**

- Net delete ~600–800 LOC after extraction (the primitives reuse pays back the wave-1 cost within wave-2).
- Single ⌘⏎ contract across every entry form.
- Mobile coverage for _every_ add/edit flow — currently the desktop AddWordModal eyebrow/destination/⌘⏎ UX is invisible to mobile users.
- One source of truth for chip input, segmented policy, and scope toggle — Spec 049's primitives layer (`PolicyChip`, `MiniToggle`) gets its modal-side companion.
- `ImportScopeDialog` stops carrying a copy of the pill markup.

**Risk.**

- `handleScopedGlossarySave` is the only writer of `DocumentBundle.glossary`. Any refactor that drops `bundle` scope by accident would silently lose user data. Wave 2 needs a regression test that round-trips a bundle-scoped entry.
- Editor's `db.userWords` write path is legacy. Decision §6.1 has to be made before Wave 3 to avoid two passes.
- BottomSheet for entry forms is unproven — Spec 050 uses it for review queues, which have different ergonomics. A 90% snap with on-screen keyboard might still feel cramped on small Androids; Playwright smoke alone won't catch this.

---

## 8. Appendix — full file paths

- `packages/skrebe-web/src/components/UserWordForm.tsx`
- `packages/skrebe-web/src/components/GlossaryEntryForm.tsx`
- `packages/skrebe-web/src/components/ImportScopeDialog.tsx`
- `packages/skrebe-web/src/components/Dictionary/AddWordModal.tsx`
- `packages/skrebe-web/src/components/Dictionary/CreateGlossaryPolicyModal.tsx`
- `packages/skrebe-web/src/components/Dictionary/mobile/SuggestFixSheet.tsx`
- `packages/skrebe-web/src/components/Dictionary/mobile/MobileDictionary.tsx`
- `packages/skrebe-web/src/components/ui/Modal.tsx`
- `packages/skrebe-web/src/components/ui/BottomSheet.tsx`
- `packages/skrebe-web/src/app/(app)/editor/[id]/page.tsx` (call sites: 2947, 2976; handlers: `handleScopedGlossarySave`, `handleUserWordSave`)
- `packages/skrebe-web/src/components/Dictionary/DictionaryWorkbench.tsx` (call sites: 1028, 1052)
- `packages/skrebe-web/src/components/Glossary/GlossaryEditor.tsx` (call site: 333)

Related ADRs: ADR-0011 (virtual flags), ADR-0020 (My Collections), ADR-0021 (global glossary), ADR-0022 (proofread mobile shell — pattern reference for BottomSheet).
