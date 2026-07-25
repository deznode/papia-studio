# KG Phase 1.5 — "Alternatives" Popover (first user-facing graph consumer)

**Date:** 2026-07-10
**Status:** Design approved, ready for implementation plan
**Theme:** Skrebe Backlog Theme 11 (Linguistic Knowledge Graph) — Phase 1 payoff
**Depends on:** [`2026-07-10-kg-phase1-word-graph-design.md`](2026-07-10-kg-phase1-word-graph-design.md) (PR #158)

---

## Goal

Give the Phase 1 word-graph a **user-facing consumer** for the surface it built but
nothing uses yet. Today the graph's _correction_ edge (orthographic variant →
canonical) already ships as a linter warning + autofix. Its _non-correction_ edges
— **synonyms** and **dialect variants** — plus the ranked reverse index and
`getVariants()` have **zero consumers**. This spec surfaces them as an on-demand
**Alternatives popover**: caret in a Kriolu word + `⌘.` shows that word's synonyms
and dialect variants; `↵` inserts the chosen one.

This closes the "infrastructure ahead of need" gap the Phase 1 review flagged — the
richer graph API finally earns its place by powering a real writer affordance.

## Non-Goals

- **Orthographic variants are excluded from the insert list.** Offering to insert a
  known misspelling is backwards — the linter already corrects those the other way
  (that path ships). The popover is purely valid lexical/dialectal choices.
- **No dialect-preference ranking.** Variants are labeled by bucket only
  (`badiu:` / `sanpajudu:`); "prefer the Barlavento form" is KG-002, deferred
  (data-blocked — zero barlavento/sanpajudu primary entries).
- **No mobile/touch trigger.** The invocation is keyboard-only in v1 (matches the
  keyboard-native design philosophy). A touch affordance is a documented follow-up.
- **No new persistence, no glossary Concept nodes** (KG-003), no user-graph mutation.

## Context: what already exists

- **`packages/text-core/src/kg/`** — `getCanonical(variant)` (ranked reverse edges),
  `getVariants(word)` (forward orthographic/dialect/synonym edges),
  `getOrthographicVariantStrings()`. All pure, O(1)-ish map lookups over the static
  wordlist. `getVariants` and the synonym/dialect edges currently have **no consumer**.
- **Proofread overlay = the template to mirror.** `lib/editor/proofread-overlay.ts`
  is a CM6 extension; `lib/editor/lint-decorations.ts` exports a mutable
  `suggestionBridge` object whose methods React patches (the CM6→React seam);
  `components/proofread/ProofreadPopover.tsx` is presentational and anchored by the
  page via `editorView.coordsAtPos(...)`; `editor/[id]/page.tsx` owns the anchor
  state and renders the popover.
- **`Mod-.` keymap** (`lib/editor/lint-decorations.ts`, `Prec.high`) is "Quick Fix":
  applies the annotation fix at the caret, and **returns `false` when there is no
  fix**, so a lower-precedence handler on the same key composes cleanly.
- **Unicode word boundaries** — `alupec/regex-utils.ts` (`UNICODE_WORD_CHAR`,
  `unicodeWord`) is the single source of truth for what counts as a word char; the
  caret-word span helper must use it, not ASCII `\b`.

## Architecture

### Decision 1 — Resolver lives in text-core (`getAlternatives`), not the extension

A new pure function **`getAlternatives(word: string): WordAlternatives`** in
`src/kg/graph.ts`, exported through `kg/index.ts` and the package root. It assembles
the caret word's _family_ by combining the two existing directions:

- **word-is-headword:** `getVariants(word)` → its synonyms + dialect variants.
- **word-is-variant:** `getCanonical(word)` → for each canonical `C`, add `C` itself
  plus `C`'s synonyms and `C`'s _other_ dialect variants (via `getVariants(C)`).

Then dedupe, drop the caret word itself (case-insensitively), and **omit
orthographic variants entirely**. Result shape:

```ts
export interface WordAlternative {
  word: string; // the insertable form (canonical casing)
  kind: "synonym" | "dialect" | "canonical";
  dialect?: Dialect; // set when kind === "dialect"
}
export interface WordAlternatives {
  word: string; // the queried word, lowercased
  alternatives: WordAlternative[]; // [] when the word has no family
}
```

Putting this in text-core keeps it unit-testable with synthetic + real-wordlist
fixtures and gives every downstream editor (skrebe-web, text-cli, vscode-papia) the
same resolver for free. Ordering: canonical first, then synonyms, then dialect
variants (stable, alphabetical within group). This is the function that finally
exercises Phase 1's synonym/dialect edges.

### Decision 2 — Overload `Mod-.` via a lower-precedence fall-through

A new keymap in `lib/editor/alternatives.ts` bound to `Mod-.` at a precedence
**below** `lintKeymap`. Behavior: if the lint handler applied a fix it already
returned `true` and this never runs; otherwise this handler resolves the caret word,
calls `getAlternatives`, and if the family is non-empty invokes
`alternativesBridge.open(...)` and returns `true`. One coherent "quick actions at
cursor" key — nothing new to teach. If the family is empty it still opens the popover
in a **"No alternatives"** empty state (explicit invoke deserves feedback), then
returns `true`.

### Module: `lib/editor/alternatives.ts` (new CM6 extension)

- **`alternativesBridge`** — mutable object `{ open, close }`, patched by the page
  (mirrors `suggestionBridge`). Default no-ops so the extension is inert until wired.
- **caret-word span** — a helper that expands from `selection.main.head` using
  `UNICODE_WORD_CHAR` to find the `[from, to)` span and the word text.
- **`alternativesKeymap`** — the `Mod-.` fall-through above.
- **`insertAlternative(view, from, to, replacement)`** — dispatches one CM6
  transaction replacing `[from, to)`, **preserving leading-capital casing** of the
  original word, and moving the caret to the end of the inserted text. Undoable as a
  single history step.

### Component: `components/AlternativesPopover.tsx` (new, presentational)

Mirrors `ProofreadPopover`: `position: fixed`, anchored at viewport-relative coords
the page computes via `coordsAtPos(from)`. Renders the family grouped with kind
labels; roving `↓/↑` selection, `↵` inserts the highlighted item, `Esc` closes,
click inserts. Empty state renders a single muted "No alternatives" row. Themed via
existing semantic tokens; no new design primitives.

### Page wiring (`editor/[id]/page.tsx`)

Owns `alternativesState` (open flag, word, `from`/`to`, family, anchor coords) and
patches `alternativesBridge.open`/`.close` in an effect (same shape as the existing
proofread popover wiring). `insert` delegates to `insertAlternative` and closes.
Gated to the **target/Kriolu** editor instance only.

## Data flow

```
caret in "tcheu" + ⌘.
  → lintKeymap (Prec.high): no fix at caret → returns false
  → alternativesKeymap: caretWordSpan() → { from, to, word:"tcheu" }
      getAlternatives("tcheu")
        getCanonical("tcheu") → txeu (dialectVariantOf, badiu)
        getVariants("txeu")   → synonyms:[muintu], dialect:[tcheu]
        assemble → [{txeu,canonical}, {muintu,synonym}]  (tcheu dropped: it's the query)
      alternativesBridge.open(word, family, coordsAtPos(from))
  → page sets state, renders <AlternativesPopover>
  → ↵ on "muintu" → insertAlternative(view, from, to, "muintu") → close
```

## Error handling / edge cases

- **Unknown word / empty family** → "No alternatives" popover (not a silent no-op).
- **Caret between words / on whitespace** → no span → no-op, `Mod-.` falls through
  to default (returns false).
- **Selection spans multiple words** → use the word at `selection.main.head`; the
  insert replaces that word's span, not the raw selection.
- **Case preservation** — `Tcheu` → inserting `muintu` yields `Muintu`; all-lower
  and interior casing pass through unchanged.
- **Collision (variant → multiple canonicals)** — the wordlist has 0 today (integrity
  guard), but the resolver merges all canonicals' families rather than picking one.
- **Source/English pane** — extension not mounted there; shortcut is a no-op.

## Testing

- **text-core (`kg/graph.test.ts` + a new suite):** `getAlternatives` for
  headword-direction, variant-direction, synonym+dialect merge, self-exclusion,
  orthographic exclusion, empty family, case-insensitive query, real-wordlist
  round-trip (e.g. `txeu`/`tcheu`/`muintu`).
- **extension (`alternatives.test.ts`):** caret-word span (Unicode boundaries),
  `insertAlternative` replace + case preservation + single undo, keymap fall-through
  (fix present → not opened; no fix + family → opened; no fix + empty → empty state).
- **component (`AlternativesPopover.test.tsx`):** grouped render, roving nav, `↵`
  insert, `Esc` close, empty state.

## Files touched

**New**

- `packages/text-core/src/kg/graph.ts` — add `getAlternatives` + types (export via
  `kg/index.ts` and root `index.ts`).
- `packages/skrebe-web/src/lib/editor/alternatives.ts` — extension, bridge, keymap,
  `insertAlternative`, caret-word helper.
- `packages/skrebe-web/src/components/AlternativesPopover.tsx`
- Tests alongside each.

**Modified**

- `packages/skrebe-web/src/lib/editor/extensions.ts` — register `alternativesKeymap`
  (below `lintKeymap`).
- `packages/skrebe-web/src/app/(app)/editor/[id]/page.tsx` — state + bridge wiring +
  render (target editor only).

## Open questions

None blocking. Mobile trigger and dialect-preference ranking (KG-002) are captured
under Non-Goals.
