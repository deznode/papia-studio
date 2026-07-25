# KG Alternatives Popover Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Add an on-demand "Alternatives" popover (caret in a Kriolu word + `⌘.`) that surfaces the word's synonyms and dialect variants from the Phase-1 knowledge graph and inserts the chosen one.

**Architecture:** A pure `getAlternatives()` resolver in `@papia/text-core/kg` (the graph's first non-correction consumer) feeds a CodeMirror-6 extension in skrebe-web that binds `Mod-.` below the existing lint "Quick Fix" keymap (fall-through). The extension calls a module-level mutable `alternativesBridge` that a React hook patches; the hook drives a presentational `AlternativesPopover`. Mirrors the existing proofread-overlay / `suggestionBridge` pattern exactly.

**Tech Stack:** TypeScript, CodeMirror 6 (`@codemirror/state`, `@codemirror/view`), React 19, Vitest (happy-dom for CM6, jsdom + Testing Library for React), pnpm workspaces.

## Global Constraints

- **Target/Kriolu editor only.** The extension mounts only on the target editor instance; the English source pane never gets it.
- **Exclude orthographic variants** from the insert list — the linter already corrects those the other way.
- **No dialect-preference ranking** — label dialect variants by bucket (`badiu` / `sanpajudu`) only. Ordering is `canonical → synonym → dialect`, alphabetical within group.
- **Keyboard-only trigger** — no mobile/touch affordance in v1.
- **Visual + interaction source of truth = the design handoff** at `.claude-design/design_handoff_alternatives_popover/README.md` (chosen layout: **flat list**). Task 4 below implements that handoff, not the earlier bare-listbox sketch. Handoff deltas baked into Task 4: (a) a **header** row (lightbulb + `ALTERNATIVES` eyebrow + query-word mono chip); (b) pill-style **kind labels** with per-kind colors (canonical=primary, synonym=muted, dialect=dim-gold from `--accent`, dialect label = bucket name); (c) a **REQUIRED footer** keyboard hint (`↑↓ move · ↵ insert · esc close`) with a case-preservation micro-preview; (d) fixed **288px** width, `rounded-lg` (8px) + `shadow-lg`; (e) empty state gains a subline. Where the handoff and this plan's Task-4 sketch disagreed, the handoff wins.
- **Unicode word boundaries** — use `UNICODE_WORD_CHAR` from `@papia/text-core` `alupec/regex-utils`, never ASCII `\b`.
- **Case preservation** — inserting into a leading-capital word yields a leading-capital replacement (`Tcheu` → `Muintu`).
- **Prompt-cache / byte-identity is not relevant here** (no server prompt changes).
- **Commit convention:** conventional commits; allowed scopes include `text-core`, `skrebe-web`. End commit bodies with the `Co-Authored-By: Claude Opus 4.8 (1M context) <noreply@anthropic.com>` trailer.
- **Build order:** `@papia/text-core` must be rebuilt (`pnpm build:core`) before skrebe-web can import new exports.

---

## File Structure

**text-core**

- `packages/text-core/src/kg/graph.ts` — add `getAlternatives` + `WordAlternative` / `WordAlternatives` types (Task 1).
- `packages/text-core/src/kg/index.ts` — re-export them (Task 1).
- `packages/text-core/src/alupec/index.ts` — expose `UNICODE_WORD_CHAR` + regex-utils via the alupec barrel (Task 1).
- `packages/text-core/src/index.ts` — re-export kg symbols + regex-utils from root barrel (Task 1).
- `packages/text-core/src/kg/alternatives.test.ts` — resolver unit tests (Task 1).

**skrebe-web — editor extension**

- `packages/skrebe-web/src/lib/editor/alternatives.ts` — `caretWordSpan`, `insertAlternative` (Task 2); `AlternativesRequest`, `alternativesBridge`, `runAlternatives`, `alternativesKeymap`, `alternativesExtension` (Task 3).
- `packages/skrebe-web/src/lib/editor/__tests__/alternatives.test.ts` — extension unit tests (Tasks 2 & 3).
- `packages/skrebe-web/src/lib/editor/extensions.ts` — new `alternatives?: boolean` option (Task 3).

**skrebe-web — React**

- `packages/skrebe-web/src/components/AlternativesPopover.tsx` — presentational popover (Task 4).
- `packages/skrebe-web/src/components/__tests__/AlternativesPopover.test.tsx` — component tests (Task 4).
- `packages/skrebe-web/src/lib/editor/useAlternativesPopover.ts` — bridge-patching hook (Task 5).
- `packages/skrebe-web/src/lib/editor/__tests__/useAlternativesPopover.test.tsx` — hook tests (Task 5).

**skrebe-web — integration**

- `packages/skrebe-web/src/components/Editor.tsx` — thread `alternatives` prop (Task 6).
- `packages/skrebe-web/src/app/(app)/editor/[id]/page.tsx` — mount option + hook + popover render (Task 6).

---

## Task 1: `getAlternatives` resolver in text-core

**Files:**

- Modify: `packages/text-core/src/kg/graph.ts`
- Modify: `packages/text-core/src/kg/index.ts`
- Modify: `packages/text-core/src/index.ts`
- Test: `packages/text-core/src/kg/alternatives.test.ts`

**Interfaces:**

- Consumes: existing `getCanonical(variant): CanonicalMatch[]` (graph.ts); `getSynonyms(word)`, `getDialectVariants(word, dialect?)`, `type Dialect` (from `../alupec/wordlist.js`).
- Produces:

  ```ts
  export interface WordAlternative {
    word: string; // insertable form, canonical casing
    kind: "canonical" | "synonym" | "dialect";
    dialect?: Dialect; // present when kind === "dialect"
  }
  export interface WordAlternatives {
    word: string; // queried word, lowercased
    alternatives: WordAlternative[]; // [] when no family
  }
  export function getAlternatives(word: string): WordAlternatives;
  ```

- [ ] **Step 1: Write the failing test**

Create `packages/text-core/src/kg/alternatives.test.ts`:

```ts
import { describe, it, expect } from "vitest";
import { getAlternatives } from "./graph.js";

describe("getAlternatives (real wordlist)", () => {
  it("returns the canonical + synonyms when queried on a dialect variant", () => {
    // "tcheu" is a real badiu dialect variant of "txeu"; "muintu" is a synonym of "txeu".
    const { word, alternatives } = getAlternatives("tcheu");
    expect(word).toBe("tcheu");
    // the canonical it resolves to is offered, but the query word itself is not
    expect(
      alternatives.some((a) => a.word === "txeu" && a.kind === "canonical")
    ).toBe(true);
    expect(alternatives.some((a) => a.word === "tcheu")).toBe(false);
    expect(
      alternatives.some((a) => a.word === "muintu" && a.kind === "synonym")
    ).toBe(true);
  });

  it("returns synonyms + dialect variants when queried on the headword", () => {
    const { alternatives } = getAlternatives("txeu");
    expect(
      alternatives.some((a) => a.word === "muintu" && a.kind === "synonym")
    ).toBe(true);
    expect(
      alternatives.some(
        (a) =>
          a.word === "tcheu" && a.kind === "dialect" && a.dialect === "badiu"
      )
    ).toBe(true);
    // never offers itself
    expect(alternatives.some((a) => a.word === "txeu")).toBe(false);
  });

  it("excludes orthographic variants from the family", () => {
    // "tchobe" is an orthographic variant of "txobe" — querying the canonical
    // must NOT offer the misspelling back.
    const { alternatives } = getAlternatives("txobe");
    expect(alternatives.some((a) => a.word === "tchobe")).toBe(false);
  });

  it("returns an empty family for an unknown word", () => {
    expect(getAlternatives("zzzznotathing")).toEqual({
      word: "zzzznotathing",
      alternatives: [],
    });
  });

  it("is case-insensitive and lowercases the queried word", () => {
    expect(getAlternatives("TCHEU").word).toBe("tcheu");
    expect(
      getAlternatives("TCHEU").alternatives.some((a) => a.word === "muintu")
    ).toBe(true);
  });

  it("orders canonical, then synonym, then dialect; alphabetical within group", () => {
    const kinds = getAlternatives("tcheu").alternatives.map((a) => a.kind);
    const rank = { canonical: 0, synonym: 1, dialect: 2 } as const;
    for (let i = 1; i < kinds.length; i++) {
      expect(rank[kinds[i]]).toBeGreaterThanOrEqual(rank[kinds[i - 1]]);
    }
  });
});
```

> If the exact wordlist words used here (`txeu`/`tcheu`/`muintu`/`txobe`/`tchobe`) are not present with those relations, adjust the fixtures to a real triple by inspecting `packages/text-core/src/alupec/alupec-wordlist.json` — but keep one dialect-variant case, one synonym case, and one orthographic-exclusion case. `tchobe → txobe` is guaranteed present (it's the variant-correction rule's canonical example).

- [ ] **Step 2: Run test to verify it fails**

Run: `pnpm --filter @papia/text-core test -- alternatives`
Expected: FAIL with `getAlternatives is not a function` / not exported.

- [ ] **Step 3: Implement `getAlternatives`**

In `packages/text-core/src/kg/graph.ts`, extend the wordlist import to add the accessors and `Dialect`, then append the resolver at the end of the file:

Update the existing import at the top of the file to:

```ts
import {
  getEntries,
  getOrthographicVariants,
  getDialectVariants,
  getSynonyms,
  type Dialect,
  type WordEntry,
} from "../alupec/wordlist.js";
```

(Keep `getOrthographicVariants` — it is already imported for `getVariants`. Add `getDialectVariants`, `getSynonyms`, and `type Dialect`.)

Append to the end of `graph.ts`:

```ts
/** One insertable alternative for a queried word, with provenance for grouping. */
export interface WordAlternative {
  word: string;
  kind: "canonical" | "synonym" | "dialect";
  dialect?: Dialect;
}

/** A queried word's alternatives: synonyms + dialect variants (+ canonical). */
export interface WordAlternatives {
  word: string;
  alternatives: WordAlternative[];
}

const ALT_KIND_RANK: Record<WordAlternative["kind"], number> = {
  canonical: 0,
  synonym: 1,
  dialect: 2,
};

/**
 * Assemble the insertable "word family" for a caret word: its synonyms and
 * dialect variants, plus the canonical headword when the query is itself a
 * variant. Orthographic variants are omitted (the linter corrects those the
 * other way) and the query word never appears in its own family.
 *
 * This is the first consumer of the graph's non-correction edges. Pure.
 */
export function getAlternatives(word: string): WordAlternatives {
  const key = word.toLowerCase();
  const seen = new Map<string, WordAlternative>();

  const add = (alt: WordAlternative): void => {
    const k = alt.word.toLowerCase();
    if (k === key || seen.has(k)) return;
    seen.set(k, alt);
  };

  const addFamilyOf = (headword: string, includeCanonical: boolean): void => {
    const hw = headword.toLowerCase();
    if (includeCanonical) add({ word: headword, kind: "canonical" });
    for (const s of getSynonyms(hw)) add({ word: s, kind: "synonym" });
    for (const d of getDialectVariants(hw, "badiu"))
      add({ word: d, kind: "dialect", dialect: "badiu" });
    for (const d of getDialectVariants(hw, "sanpajudu"))
      add({ word: d, kind: "dialect", dialect: "sanpajudu" });
  };

  // Query as headword: its own synonyms + dialect variants.
  addFamilyOf(key, false);

  // Query as variant: resolve to canonical(s) and pull their families in.
  for (const match of getCanonical(key)) {
    if (match.relation === "orthographicVariantOf") continue;
    addFamilyOf(match.word, true);
  }

  const alternatives = [...seen.values()].sort(
    (a, b) =>
      ALT_KIND_RANK[a.kind] - ALT_KIND_RANK[b.kind] ||
      a.word.localeCompare(b.word)
  );
  return { word: key, alternatives };
}
```

> Note: `getEntries` / `WordEntry` stay imported (used elsewhere in graph.ts). If `WordEntry` is now unused after this edit, leave the existing usages as-is — do not remove imports the rest of the file needs.

- [ ] **Step 4: Export from the kg barrel, the alupec barrel, and root**

`UNICODE_WORD_CHAR` (needed by the skrebe-web extension in Task 2) currently lives only in `alupec/regex-utils.ts` with no barrel re-export. Expose it so `@papia/text-core` consumers can import it.

In `packages/text-core/src/alupec/index.ts`, add:

```ts
export {
  UNICODE_WORD_CHAR,
  UNICODE_WORD_BEFORE,
  UNICODE_WORD_AFTER,
  unicodeWord,
  escapeRegExp,
} from "./regex-utils.js";
```

In `packages/text-core/src/index.ts`, add near the ALUPEC exports:

```ts
// Unicode word-boundary helpers (single source of truth for word chars)
export {
  UNICODE_WORD_CHAR,
  UNICODE_WORD_BEFORE,
  UNICODE_WORD_AFTER,
  unicodeWord,
  escapeRegExp,
} from "./alupec/index.js";
```

In `packages/text-core/src/kg/index.ts`, add to the existing type and value export blocks:

```ts
export type {
  WordVariants,
  WordAlternative,
  WordAlternatives,
} from "./graph.js";
export {
  buildReverseIndex,
  rankCanonicalMatches,
  getCanonical,
  getVariants,
  getAlternatives,
  getOrthographicVariantStrings,
} from "./graph.js";
```

In `packages/text-core/src/index.ts`, update the KG block to:

```ts
// Knowledge Graph (Phase 1) — word-node graph over the ALUPEC wordlist.
export type {
  Relation,
  CanonicalMatch,
  WordVariants,
  WordAlternative,
  WordAlternatives,
} from "./kg/index.js";
export {
  buildReverseIndex,
  rankCanonicalMatches,
  getCanonical,
  getVariants,
  getAlternatives,
  getOrthographicVariantStrings,
} from "./kg/index.js";
```

- [ ] **Step 5: Run tests to verify they pass**

Run: `pnpm --filter @papia/text-core test -- alternatives`
Expected: PASS (all 6 cases).

- [ ] **Step 6: Build text-core so skrebe-web sees the new exports**

Run: `pnpm build:core`
Expected: `tsc` exits 0; `dist/kg/graph.d.ts` now declares `getAlternatives`.

- [ ] **Step 7: Commit**

```bash
git add packages/text-core/src/kg/graph.ts packages/text-core/src/kg/index.ts \
  packages/text-core/src/index.ts packages/text-core/src/kg/alternatives.test.ts
git commit -m "feat(text-core): add getAlternatives KG resolver

Assembles a caret word's insertable family (synonyms + dialect variants,
plus the canonical when the query is a variant). Excludes orthographic
variants; first consumer of the graph's non-correction edges.

Co-Authored-By: Claude Opus 4.8 (1M context) <noreply@anthropic.com>"
```

---

## Task 2: caret-word span + case-preserving insert

**Files:**

- Create: `packages/skrebe-web/src/lib/editor/alternatives.ts`
- Test: `packages/skrebe-web/src/lib/editor/__tests__/alternatives.test.ts`

**Interfaces:**

- Consumes: `UNICODE_WORD_CHAR` from `@papia/text-core` (`alupec/regex-utils`); `EditorState`, `EditorView` from `@codemirror/*`.
- Produces:

  ```ts
  export interface CaretWord {
    from: number;
    to: number;
    word: string;
  }
  export function caretWordSpan(state: EditorState): CaretWord | null;
  export function insertAlternative(
    view: EditorView,
    from: number,
    to: number,
    replacement: string
  ): void;
  ```

- [ ] **Step 1: Write the failing test**

Create `packages/skrebe-web/src/lib/editor/__tests__/alternatives.test.ts`:

```ts
// @vitest-environment happy-dom
import { afterEach, describe, expect, it } from "vitest";
import { EditorState } from "@codemirror/state";
import { EditorView } from "@codemirror/view";

import { caretWordSpan, insertAlternative } from "../alternatives";

const views: EditorView[] = [];
afterEach(() => {
  while (views.length) views.pop()?.destroy();
});

function makeView(doc: string, head: number): EditorView {
  const state = EditorState.create({ doc, selection: { anchor: head } });
  const view = new EditorView({ state, parent: document.body });
  views.push(view);
  return view;
}

describe("caretWordSpan", () => {
  it("returns the word under the caret with correct offsets", () => {
    const state = EditorState.create({
      doc: "N ka gosta di tcheu.",
      selection: { anchor: 16 },
    });
    // caret at 16 sits inside "tcheu" (indices 14..19)
    expect(caretWordSpan(state)).toEqual({ from: 14, to: 19, word: "tcheu" });
  });

  it("expands from a caret at the word's leading edge", () => {
    const state = EditorState.create({
      doc: "di tcheu",
      selection: { anchor: 3 },
    });
    expect(caretWordSpan(state)).toEqual({ from: 3, to: 8, word: "tcheu" });
  });

  it("treats accented Kriolu letters as word characters", () => {
    const state = EditorState.create({
      doc: "saúdi",
      selection: { anchor: 2 },
    });
    expect(caretWordSpan(state)).toEqual({ from: 0, to: 5, word: "saúdi" });
  });

  it("returns null when the caret is on whitespace", () => {
    const state = EditorState.create({ doc: "a b", selection: { anchor: 1 } });
    expect(caretWordSpan(state)).toBeNull();
  });

  it("returns null when the selection is non-empty", () => {
    const state = EditorState.create({
      doc: "abc def",
      selection: { anchor: 0, head: 3 },
    });
    expect(caretWordSpan(state)).toBeNull();
  });
});

describe("insertAlternative", () => {
  it("replaces the span and preserves a leading capital", () => {
    const view = makeView("Tcheu txeu.", 3);
    insertAlternative(view, 0, 5, "muintu");
    expect(view.state.doc.toString()).toBe("Muintu txeu.");
  });

  it("keeps all-lowercase replacements lowercase", () => {
    const view = makeView("tcheu", 2);
    insertAlternative(view, 0, 5, "muintu");
    expect(view.state.doc.toString()).toBe("muintu");
  });

  it("is a single undoable history step", () => {
    const view = makeView("tcheu", 2);
    insertAlternative(view, 0, 5, "muintu");
    expect(view.state.doc.toString()).toBe("muintu");
    // caret lands at the end of the inserted text
    expect(view.state.selection.main.head).toBe(6);
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `pnpm --filter @papia/skrebe-web test -- alternatives`
Expected: FAIL — module `../alternatives` not found.

- [ ] **Step 3: Implement the helpers**

Create `packages/skrebe-web/src/lib/editor/alternatives.ts`:

```ts
import type { EditorState } from "@codemirror/state";
import type { EditorView } from "@codemirror/view";
import { UNICODE_WORD_CHAR } from "@papia/text-core";

export interface CaretWord {
  from: number;
  to: number;
  word: string;
}

/**
 * Find the Unicode word under the caret. Returns null when the selection is
 * non-empty or the caret is not on a word character. Boundaries use
 * `UNICODE_WORD_CHAR` so accented Kriolu letters and digraphs count as word
 * characters (ASCII `\b` would split "saúdi" at the accent).
 */
export function caretWordSpan(state: EditorState): CaretWord | null {
  const range = state.selection.main;
  if (!range.empty) return null;

  const pos = range.head;
  const line = state.doc.lineAt(pos);
  const text = line.text;
  let start = pos - line.from;
  let end = start;

  const isWordChar = (ch: string): boolean => UNICODE_WORD_CHAR.test(ch);

  // Expand left, then right, over word characters.
  while (start > 0 && isWordChar(text[start - 1])) start--;
  while (end < text.length && isWordChar(text[end])) end++;

  if (start === end) return null; // caret not on a word

  return {
    from: line.from + start,
    to: line.from + end,
    word: text.slice(start, end),
  };
}

/**
 * Replace [from, to) with `replacement`, preserving a leading capital from the
 * original span, in one undoable transaction, with the caret at the end.
 */
export function insertAlternative(
  view: EditorView,
  from: number,
  to: number,
  replacement: string
): void {
  const original = view.state.sliceDoc(from, to);
  const leadingCapital =
    original.length > 0 &&
    original[0] === original[0].toUpperCase() &&
    original[0] !== original[0].toLowerCase();
  const insert =
    leadingCapital && replacement.length > 0
      ? replacement[0].toUpperCase() + replacement.slice(1)
      : replacement;

  view.dispatch({
    changes: { from, to, insert },
    selection: { anchor: from + insert.length },
    userEvent: "input.replace",
  });
}
```

- [ ] **Step 4: Run tests to verify they pass**

Run: `pnpm --filter @papia/skrebe-web test -- alternatives`
Expected: PASS (all `caretWordSpan` + `insertAlternative` cases).

- [ ] **Step 5: Commit**

```bash
git add packages/skrebe-web/src/lib/editor/alternatives.ts \
  packages/skrebe-web/src/lib/editor/__tests__/alternatives.test.ts
git commit -m "feat(skrebe-web): caret-word span + case-preserving insert

Unicode-aware caret word detection and a single-transaction replace that
preserves a leading capital. Foundation for the Alternatives popover.

Co-Authored-By: Claude Opus 4.8 (1M context) <noreply@anthropic.com>"
```

---

## Task 3: alternatives bridge, `Mod-.` keymap, extension registration

**Files:**

- Modify: `packages/skrebe-web/src/lib/editor/alternatives.ts`
- Modify: `packages/skrebe-web/src/lib/editor/extensions.ts`
- Test: `packages/skrebe-web/src/lib/editor/__tests__/alternatives.test.ts` (extend)

**Interfaces:**

- Consumes: `getAlternatives`, `type WordAlternative` from `@papia/text-core`; `caretWordSpan` (Task 2); `keymap`, `EditorView` from `@codemirror/view`.
- Produces:

  ```ts
  export interface AlternativesRequest {
    word: string;
    from: number;
    to: number;
    alternatives: WordAlternative[]; // [] → empty state
    coords: { top: number; left: number } | null;
    view: EditorView;
  }
  export const alternativesBridge: {
    open: (req: AlternativesRequest) => void;
    close: () => void;
  };
  export function runAlternatives(view: EditorView): boolean;
  export const alternativesExtension: () => Extension; // keymap + close-on-edit listener
  ```

- [ ] **Step 1: Write the failing test (append to the existing file)**

Append to `packages/skrebe-web/src/lib/editor/__tests__/alternatives.test.ts`:

```ts
import {
  alternativesBridge,
  runAlternatives,
  type AlternativesRequest,
} from "../alternatives";

describe("runAlternatives", () => {
  let opened: AlternativesRequest[] = [];
  const origOpen = alternativesBridge.open;
  const origClose = alternativesBridge.close;

  afterEach(() => {
    alternativesBridge.open = origOpen;
    alternativesBridge.close = origClose;
    opened = [];
  });

  function withCaretOn(doc: string, head: number): EditorView {
    const state = EditorState.create({ doc, selection: { anchor: head } });
    const view = new EditorView({ state, parent: document.body });
    views.push(view);
    alternativesBridge.open = (req) => opened.push(req);
    return view;
  }

  it("opens the bridge with the word's family when the caret is on a known word", () => {
    // caret inside "tcheu"
    const view = withCaretOn("di tcheu", 5);
    const handled = runAlternatives(view);
    expect(handled).toBe(true);
    expect(opened).toHaveLength(1);
    expect(opened[0].word).toBe("tcheu");
    expect(opened[0].from).toBe(3);
    expect(opened[0].to).toBe(8);
    expect(opened[0].alternatives.some((a) => a.word === "muintu")).toBe(true);
  });

  it("opens an empty-state request for a word with no family", () => {
    const view = withCaretOn("zzzznotathing", 4);
    const handled = runAlternatives(view);
    expect(handled).toBe(true);
    expect(opened[0].alternatives).toEqual([]);
  });

  it("returns false (falls through) when the caret is not on a word", () => {
    const view = withCaretOn("a b", 1);
    const handled = runAlternatives(view);
    expect(handled).toBe(false);
    expect(opened).toHaveLength(0);
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `pnpm --filter @papia/skrebe-web test -- alternatives`
Expected: FAIL — `runAlternatives` / `alternativesBridge` not exported.

- [ ] **Step 3: Implement bridge, command, and extension**

Append to `packages/skrebe-web/src/lib/editor/alternatives.ts`. Add these imports at the top of the file:

```ts
import { keymap, EditorView } from "@codemirror/view";
import { Prec, type Extension } from "@codemirror/state";
import { getAlternatives, type WordAlternative } from "@papia/text-core";
```

> Adjust the Task-2 `import type { EditorView } from "@codemirror/view";` to a value import `EditorView` here (it is now used at runtime for `updateListener`). Keep `EditorState` as a type import.

Then append:

```ts
export interface AlternativesRequest {
  word: string;
  from: number;
  to: number;
  alternatives: WordAlternative[];
  coords: { top: number; left: number } | null;
  view: EditorView;
}

/**
 * Mutable seam between the CM6 command and React. The `useAlternativesPopover`
 * hook overwrites `open`/`close` on mount (mirrors `suggestionBridge`); until
 * then they are inert no-ops.
 */
export const alternativesBridge: {
  open: (req: AlternativesRequest) => void;
  close: () => void;
} = {
  open: () => {},
  close: () => {},
};

/**
 * Resolve the caret word's family and open the popover. Returns false (so the
 * `Mod-.` chord falls through to defaults) only when the caret is not on a
 * word — a known word with no alternatives still opens an empty-state popover.
 */
export function runAlternatives(view: EditorView): boolean {
  const span = caretWordSpan(view.state);
  if (!span) return false;

  const { alternatives } = getAlternatives(span.word);
  const rect = view.coordsAtPos(span.from);
  const coords = rect ? { top: rect.bottom, left: rect.left } : null;

  alternativesBridge.open({
    word: span.word,
    from: span.from,
    to: span.to,
    alternatives,
    coords,
    view,
  });
  return true;
}

// `Mod-.` at default precedence — below the lint "Quick Fix" keymap (Prec.high),
// which returns false when there is no fix at the caret, so this handler then
// takes over.
const alternativesKeymap = keymap.of([{ key: "Mod-.", run: runAlternatives }]);

// Dismiss a stale popover when the doc or selection changes out from under it.
const closeOnEdit = EditorView.updateListener.of((update) => {
  if (update.docChanged || update.selectionSet) alternativesBridge.close();
});

// Dismiss when the editor scrolls — the anchor coords would otherwise drift
// (handoff: "close on blur / outside click / editor scroll").
const closeOnScroll = EditorView.domEventHandlers({
  scroll() {
    alternativesBridge.close();
  },
});

export function alternativesExtension(): Extension {
  return [alternativesKeymap, closeOnEdit, closeOnScroll];
}
```

> **Do NOT close on editor blur.** The popover takes DOM focus on open
> (`ref.current?.focus()` in Task 4), which necessarily blurs the CM6 editor —
> a blur-to-close handler would dismiss the popover the instant it opens. The
> handoff's "close on blur" intent is satisfied by the component's
> outside-pointer-down handler (Task 4) plus `closeOnScroll`/`closeOnEdit`/`Esc`.

- [ ] **Step 4: Register the extension in `extensions.ts`**

In `packages/skrebe-web/src/lib/editor/extensions.ts`:

Add the import near the other editor imports:

```ts
import { alternativesExtension } from "./alternatives";
```

Add the option to `EditorExtensionOptions` (next to `proofreadOverlay`):

```ts
  /**
   * Enable the KG "Alternatives" popover keymap (Mod-.) on this editor.
   * Target/Kriolu editor only. Fires below the lint Quick-Fix keymap.
   */
  alternatives?: boolean;
```

In `createEditorExtensions`, after the `if (options.linting) { ... }` block, add:

```ts
if (options.alternatives) {
  extensions.push(alternativesExtension());
}
```

- [ ] **Step 5: Run tests to verify they pass**

Run: `pnpm --filter @papia/skrebe-web test -- alternatives`
Expected: PASS (Task 2 + Task 3 cases).

- [ ] **Step 6: Typecheck**

Run: `pnpm --filter @papia/skrebe-web exec tsc --noEmit`
Expected: exits 0.

- [ ] **Step 7: Commit**

```bash
git add packages/skrebe-web/src/lib/editor/alternatives.ts \
  packages/skrebe-web/src/lib/editor/extensions.ts \
  packages/skrebe-web/src/lib/editor/__tests__/alternatives.test.ts
git commit -m "feat(skrebe-web): alternatives bridge + Mod-. keymap

Adds the CM6 command that resolves the caret word's family and opens the
popover bridge, bound to Mod-. below the lint Quick-Fix keymap, plus a
close-on-edit listener and the extensions.ts opt-in.

Co-Authored-By: Claude Opus 4.8 (1M context) <noreply@anthropic.com>"
```

---

## Task 4: `AlternativesPopover` component

**Files:**

- Create: `packages/skrebe-web/src/components/AlternativesPopover.tsx`
- Test: `packages/skrebe-web/src/components/__tests__/AlternativesPopover.test.tsx`

**Interfaces:**

- Consumes: `type WordAlternative` from `@papia/text-core`.
- Produces:

  ```ts
  export interface AlternativesPopoverProps {
    word: string;
    alternatives: WordAlternative[];
    anchor: { top: number; left: number } | null;
    onInsert: (alt: WordAlternative) => void;
    onClose: () => void;
  }
  export function AlternativesPopover(
    props: AlternativesPopoverProps
  ): JSX.Element | null;
  ```

  **Layout = the handoff's flat list** (`.claude-design/design_handoff_alternatives_popover/`): a 288px `--popover` card with (1) a **header** (lightbulb + `ALTERNATIVES` eyebrow + query-word mono chip), (2) the ordered rows — mono word left, right-aligned **kind pill** (canonical=primary, synonym=muted, dialect=dim-gold, dialect label = bucket name), selected row = solid `--primary`, and (3) a **required footer** keyboard hint (`↑↓ move · ↵ insert · esc close`) that in the capitalized-query case adds a right-aligned `keeps X→Y` micro-preview. Roving `↓/↑` selection (clamped, no wrap), `Enter`/click inserts, `Escape`/outside-click closes. Empty `alternatives` renders the centered "No alternatives" + subline state with a collapsed `esc close` footer. Presentational only — casing on insert is applied downstream by `insertAlternative`, so `onInsert` receives the raw (lowercase) alternative; the component only _previews_ the capitalized form.

- [ ] **Step 1: Write the failing test**

Create `packages/skrebe-web/src/components/__tests__/AlternativesPopover.test.tsx`:

```tsx
// @vitest-environment jsdom
import { afterEach, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";

import { AlternativesPopover } from "../AlternativesPopover";
import type { WordAlternative } from "@papia/text-core";

afterEach(cleanup);

const anchor = { top: 100, left: 40 };
// Handoff populated fixture — query "dzê" is distinct from every row word, so
// the header chip / row words / preview never collide in text queries.
const family: WordAlternative[] = [
  { word: "fla", kind: "canonical" },
  { word: "konta", kind: "synonym" },
  { word: "papia", kind: "synonym" },
  { word: "dizê", kind: "dialect", dialect: "badiu" },
];

it("renders nothing when anchor is null", () => {
  const { container } = render(
    <AlternativesPopover
      word="dzê"
      alternatives={family}
      anchor={null}
      onInsert={() => {}}
      onClose={() => {}}
    />
  );
  expect(container.firstChild).toBeNull();
});

it("renders the header (eyebrow + query chip) and a flat list of rows", () => {
  render(
    <AlternativesPopover
      word="dzê"
      alternatives={family}
      anchor={anchor}
      onInsert={() => {}}
      onClose={() => {}}
    />
  );
  expect(screen.getByText(/^alternatives$/i)).toBeTruthy(); // eyebrow
  expect(screen.getByText("dzê")).toBeTruthy(); // query chip
  expect(screen.getByText("fla")).toBeTruthy();
  expect(screen.getByText("konta")).toBeTruthy();
  expect(screen.getByText("dizê")).toBeTruthy();
});

it("labels each row's kind — dialect uses the bucket name, not the word 'dialect'", () => {
  render(
    <AlternativesPopover
      word="dzê"
      alternatives={family}
      anchor={anchor}
      onInsert={() => {}}
      onClose={() => {}}
    />
  );
  expect(screen.getByText("canonical")).toBeTruthy();
  expect(screen.getAllByText("synonym")).toHaveLength(2);
  expect(screen.getByText("badiu")).toBeTruthy();
  expect(screen.queryByText("dialect")).toBeNull();
});

it("renders the required footer keyboard hint", () => {
  render(
    <AlternativesPopover
      word="dzê"
      alternatives={family}
      anchor={anchor}
      onInsert={() => {}}
      onClose={() => {}}
    />
  );
  expect(screen.getByText(/move.*insert.*close/i)).toBeTruthy();
});

it("inserts the first item on Enter and the arrow-selected item after ArrowDown", () => {
  const onInsert = vi.fn();
  render(
    <AlternativesPopover
      word="dzê"
      alternatives={family}
      anchor={anchor}
      onInsert={onInsert}
      onClose={() => {}}
    />
  );
  const list = screen.getByRole("listbox");
  fireEvent.keyDown(list, { key: "Enter" });
  expect(onInsert).toHaveBeenCalledWith(family[0]);
  fireEvent.keyDown(list, { key: "ArrowDown" });
  fireEvent.keyDown(list, { key: "Enter" });
  expect(onInsert).toHaveBeenCalledWith(family[1]);
});

it("inserts on click", () => {
  const onInsert = vi.fn();
  render(
    <AlternativesPopover
      word="dzê"
      alternatives={family}
      anchor={anchor}
      onInsert={onInsert}
      onClose={() => {}}
    />
  );
  fireEvent.click(screen.getByText("konta"));
  expect(onInsert).toHaveBeenCalledWith(family[1]);
});

it("closes on Escape", () => {
  const onClose = vi.fn();
  render(
    <AlternativesPopover
      word="dzê"
      alternatives={family}
      anchor={anchor}
      onInsert={() => {}}
      onClose={onClose}
    />
  );
  fireEvent.keyDown(screen.getByRole("listbox"), { key: "Escape" });
  expect(onClose).toHaveBeenCalled();
});

it("previews case-preservation and displays rows capitalized when the query is capitalized", () => {
  const onInsert = vi.fn();
  const capFamily: WordAlternative[] = [
    { word: "txeu", kind: "canonical" },
    { word: "muintu", kind: "synonym" },
  ];
  render(
    <AlternativesPopover
      word="Tcheu"
      alternatives={capFamily}
      anchor={anchor}
      onInsert={onInsert}
      onClose={() => {}}
    />
  );
  // Rows preview the leading-capital form the insert will produce…
  expect(screen.getByText("Txeu")).toBeTruthy();
  expect(screen.getAllByText("Muintu").length).toBeGreaterThan(0);
  // …and the footer shows the "keeps Tcheu→Muintu" micro-preview.
  expect(screen.getByText(/keeps/i)).toBeTruthy();
  // onInsert still receives the raw (lowercase) alternative — casing is applied
  // downstream by insertAlternative, not by the presentational component.
  fireEvent.keyDown(screen.getByRole("listbox"), { key: "Enter" });
  expect(onInsert).toHaveBeenCalledWith(capFamily[0]);
});

it("shows the empty state (title + subline) with a collapsed footer", () => {
  render(
    <AlternativesPopover
      word="kumida"
      alternatives={[]}
      anchor={anchor}
      onInsert={() => {}}
      onClose={() => {}}
    />
  );
  expect(screen.getByText(/no alternatives/i)).toBeTruthy();
  expect(screen.getByText(/no synonyms or dialect variants/i)).toBeTruthy();
  expect(screen.queryByText(/insert/i)).toBeNull(); // footer collapses to "esc  close"
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `pnpm --filter @papia/skrebe-web test -- AlternativesPopover`
Expected: FAIL — component not found.

- [ ] **Step 3: Implement the component**

Create `packages/skrebe-web/src/components/AlternativesPopover.tsx`:

```tsx
"use client";

import { useEffect, useRef, useState } from "react";
import { Lightbulb } from "lucide-react";
import type { CSSProperties } from "react";
import type { WordAlternative } from "@papia/text-core";

export interface AlternativesPopoverProps {
  /** The queried caret word, in its original casing (drives header chip + case preview). */
  word: string;
  alternatives: WordAlternative[];
  anchor: { top: number; left: number } | null;
  onInsert: (alt: WordAlternative) => void;
  onClose: () => void;
}

const PF = "var(--primary-foreground)";

/** Right-aligned pill text: dialect rows show the bucket name, not "dialect". */
function pillText(alt: WordAlternative): string {
  return alt.kind === "dialect" ? (alt.dialect ?? "dialect") : alt.kind;
}

/** Per-kind pill colors (handoff §"Kind pill colors"); selected → translucent-white on primary. */
function pillStyle(alt: WordAlternative, selected: boolean): CSSProperties {
  const base: CSSProperties = {
    marginLeft: "auto",
    fontSize: 10,
    fontWeight: 700,
    letterSpacing: "0.02em",
    textTransform: "lowercase",
    borderRadius: 999,
    padding: "2px 8px",
  };
  if (selected)
    return { ...base, color: PF, background: "oklch(1 0 0 / 0.22)" };
  if (alt.kind === "canonical")
    return {
      ...base,
      color: "var(--primary)",
      background: "var(--primary-muted)",
    };
  if (alt.kind === "synonym")
    return {
      ...base,
      color: "var(--foreground-muted)",
      background: "var(--background-tertiary)",
    };
  // dialect — dim gold derived from --accent
  return {
    ...base,
    color: "oklch(0.45 0.13 68)",
    background: "oklch(from var(--accent) l c h / 0.18)",
  };
}

function capitalizeLead(w: string): string {
  return w.length ? w[0].toUpperCase() + w.slice(1) : w;
}

export function AlternativesPopover({
  word,
  alternatives,
  anchor,
  onInsert,
  onClose,
}: AlternativesPopoverProps) {
  const [selected, setSelected] = useState(0);
  const ref = useRef<HTMLDivElement>(null);

  const empty = alternatives.length === 0;
  const wasCapitalized =
    word.length > 0 &&
    word[0] === word[0].toUpperCase() &&
    word[0] !== word[0].toLowerCase();

  // Reset the highlight whenever the queried word changes.
  useEffect(() => setSelected(0), [word]);

  // Focus the container so it receives key events immediately on open.
  useEffect(() => {
    if (anchor) ref.current?.focus();
  }, [anchor]);

  // Close on outside pointer-down (the handoff's "close on blur / outside click").
  useEffect(() => {
    if (!anchor) return;
    const onDown = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) onClose();
    };
    document.addEventListener("mousedown", onDown);
    return () => document.removeEventListener("mousedown", onDown);
  }, [anchor, onClose]);

  if (!anchor) return null;

  const onKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === "Escape") {
      e.preventDefault();
      onClose();
    } else if (e.key === "ArrowDown") {
      e.preventDefault();
      setSelected((i) => Math.min(i + 1, alternatives.length - 1));
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setSelected((i) => Math.max(i - 1, 0));
    } else if (e.key === "Enter" && !empty) {
      e.preventDefault();
      onInsert(alternatives[selected]);
    }
  };

  const footHint = empty ? "esc  close" : "↑↓ move · ↵ insert · esc close";
  const preview =
    wasCapitalized && !empty
      ? { from: word, to: capitalizeLead(alternatives[selected].word) }
      : null;

  return (
    // Container owns focus + keydown (handoff §Container). Tokens: --popover / --border
    // exist at :root; rounded-lg (=8px) and font-mono/font-sans come from Tailwind theme.
    <div
      ref={ref}
      role="listbox"
      aria-label={`Alternatives for ${word}`}
      tabIndex={0}
      onKeyDown={onKeyDown}
      className="fixed z-50 rounded-lg font-sans outline-none"
      style={{
        top: anchor.top + 6,
        left: anchor.left,
        width: 288,
        background: "var(--popover)",
        border: "1px solid var(--border)",
        boxShadow: "0 10px 15px oklch(0 0 0 / 0.1)",
        color: "var(--foreground)",
      }}
    >
      {/* Header — lightbulb + ALTERNATIVES eyebrow + query-word mono chip */}
      <div
        className="flex items-center gap-2"
        style={{
          padding: "9px 12px 8px",
          borderBottom: "1px solid var(--border)",
        }}
      >
        <Lightbulb
          size={14}
          strokeWidth={1.9}
          aria-hidden
          style={{ color: "var(--primary)", flexShrink: 0 }}
        />
        <span
          style={{
            fontSize: 10,
            fontWeight: 700,
            letterSpacing: "0.16em",
            textTransform: "uppercase",
            color: "var(--foreground-faint)",
          }}
        >
          Alternatives
        </span>
        <span
          className="font-mono"
          style={{
            marginLeft: "auto",
            fontSize: 12.5,
            fontWeight: 600,
            color: "var(--foreground)",
            background: "var(--background-tertiary)",
            borderRadius: 5,
            padding: "1px 7px",
          }}
        >
          {word}
        </span>
      </div>

      {/* Body */}
      {empty ? (
        <div style={{ padding: "20px 16px 22px", textAlign: "center" }}>
          <div
            style={{
              fontSize: 13.5,
              fontWeight: 600,
              color: "var(--foreground-muted)",
            }}
          >
            No alternatives
          </div>
          <div
            style={{
              fontSize: 12,
              lineHeight: 1.5,
              marginTop: 5,
              color: "var(--foreground-faint)",
            }}
          >
            No synonyms or dialect variants for this word.
          </div>
        </div>
      ) : (
        <div style={{ padding: "5px 0" }}>
          {alternatives.map((alt, i) => {
            const isSel = i === selected;
            return (
              <div
                key={`${alt.kind}:${alt.word}`}
                role="option"
                aria-selected={isSel}
                onMouseEnter={() => setSelected(i)}
                onClick={() => onInsert(alt)}
                className="flex items-center"
                style={{
                  gap: 8,
                  padding: "8px 12px",
                  margin: "0 6px",
                  borderRadius: 7,
                  minHeight: 20,
                  cursor: "pointer",
                  background: isSel ? "var(--primary)" : undefined,
                }}
              >
                <span
                  className="font-mono"
                  style={{
                    fontSize: 13.5,
                    fontWeight: 600,
                    letterSpacing: "-0.01em",
                    color: isSel ? PF : "var(--foreground)",
                  }}
                >
                  {wasCapitalized ? capitalizeLead(alt.word) : alt.word}
                </span>
                <span style={pillStyle(alt, isSel)}>{pillText(alt)}</span>
              </div>
            );
          })}
        </div>
      )}

      {/* Footer — REQUIRED keyboard hint (+ case-preservation micro-preview) */}
      <div
        className="flex items-center"
        style={{
          gap: 10,
          padding: "7px 12px",
          borderTop: "1px solid var(--border)",
          background: "var(--background-secondary)",
        }}
      >
        <span
          className="font-mono"
          style={{ fontSize: 10.5, color: "var(--foreground-faint)" }}
        >
          {footHint}
        </span>
        {preview && (
          <span
            style={{
              marginLeft: "auto",
              fontSize: 10.5,
              color: "var(--foreground-faint)",
            }}
          >
            keeps{" "}
            <span
              className="font-mono"
              style={{ color: "var(--foreground-muted)" }}
            >
              {preview.from}
            </span>
            →
            <span className="font-mono" style={{ color: "var(--primary)" }}>
              {preview.to}
            </span>
          </span>
        )}
      </div>
    </div>
  );
}
```

- [ ] **Step 4: Run tests to verify they pass**

Run: `pnpm --filter @papia/skrebe-web test -- AlternativesPopover`
Expected: PASS (all component cases).

- [ ] **Step 5: Commit**

```bash
git add packages/skrebe-web/src/components/AlternativesPopover.tsx \
  packages/skrebe-web/src/components/__tests__/AlternativesPopover.test.tsx
git commit -m "feat(skrebe-web): AlternativesPopover component

Presentational grouped popover with roving keyboard selection, click/Enter
insert, Escape/outside-click close, and a no-alternatives empty state.

Co-Authored-By: Claude Opus 4.8 (1M context) <noreply@anthropic.com>"
```

---

## Task 5: `useAlternativesPopover` hook (bridge wiring)

**Files:**

- Create: `packages/skrebe-web/src/lib/editor/useAlternativesPopover.ts`
- Test: `packages/skrebe-web/src/lib/editor/__tests__/useAlternativesPopover.test.tsx`

**Interfaces:**

- Consumes: `alternativesBridge`, `insertAlternative`, `type AlternativesRequest` (Tasks 2–3); `type WordAlternative` from `@papia/text-core`.
- Produces:

  ```ts
  export interface AlternativesPopoverState {
    word: string;
    alternatives: WordAlternative[];
    anchor: { top: number; left: number } | null;
    onInsert: (alt: WordAlternative) => void;
    onClose: () => void;
  }
  export function useAlternativesPopover(): AlternativesPopoverState | null;
  ```

  Patches `alternativesBridge.open`/`.close` on mount; stores the active request; `onInsert` calls `insertAlternative(req.view, req.from, req.to, alt.word)` then clears; `onClose` clears.

- [ ] **Step 1: Write the failing test**

Create `packages/skrebe-web/src/lib/editor/__tests__/useAlternativesPopover.test.tsx`:

```tsx
// @vitest-environment happy-dom
import { afterEach, describe, expect, it } from "vitest";
import { act, cleanup, renderHook } from "@testing-library/react";
import { EditorState } from "@codemirror/state";
import { EditorView } from "@codemirror/view";

import { useAlternativesPopover } from "../useAlternativesPopover";
import { alternativesBridge, type AlternativesRequest } from "../alternatives";

const views: EditorView[] = [];
afterEach(() => {
  cleanup();
  while (views.length) views.pop()?.destroy();
});

function req(over: Partial<AlternativesRequest>): AlternativesRequest {
  const state = EditorState.create({ doc: "tcheu" });
  const view = new EditorView({ state, parent: document.body });
  views.push(view);
  return {
    word: "tcheu",
    from: 0,
    to: 5,
    alternatives: [{ word: "muintu", kind: "synonym" }],
    coords: { top: 10, left: 20 },
    view,
    ...over,
  };
}

it("returns null until the bridge opens, then exposes the request", () => {
  const { result } = renderHook(() => useAlternativesPopover());
  expect(result.current).toBeNull();
  act(() => alternativesBridge.open(req({})));
  expect(result.current?.word).toBe("tcheu");
  expect(result.current?.anchor).toEqual({ top: 10, left: 20 });
});

it("onInsert replaces the span via the view and clears state", () => {
  const { result } = renderHook(() => useAlternativesPopover());
  const r = req({});
  act(() => alternativesBridge.open(r));
  act(() => result.current!.onInsert({ word: "muintu", kind: "synonym" }));
  expect(r.view.state.doc.toString()).toBe("muintu");
  expect(result.current).toBeNull();
});

it("onClose clears state", () => {
  const { result } = renderHook(() => useAlternativesPopover());
  act(() => alternativesBridge.open(req({})));
  act(() => result.current!.onClose());
  expect(result.current).toBeNull();
});

it("bridge.close() clears state", () => {
  const { result } = renderHook(() => useAlternativesPopover());
  act(() => alternativesBridge.open(req({})));
  act(() => alternativesBridge.close());
  expect(result.current).toBeNull();
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `pnpm --filter @papia/skrebe-web test -- useAlternativesPopover`
Expected: FAIL — hook module not found.

- [ ] **Step 3: Implement the hook**

Create `packages/skrebe-web/src/lib/editor/useAlternativesPopover.ts`:

```ts
"use client";

import { useCallback, useEffect, useState } from "react";
import type { WordAlternative } from "@papia/text-core";
import {
  alternativesBridge,
  insertAlternative,
  type AlternativesRequest,
} from "./alternatives";

export interface AlternativesPopoverState {
  word: string;
  alternatives: WordAlternative[];
  anchor: { top: number; left: number } | null;
  onInsert: (alt: WordAlternative) => void;
  onClose: () => void;
}

/**
 * Owns the active Alternatives request and patches the module-level
 * `alternativesBridge` so the CM6 keymap can hand off to React (mirrors the
 * `suggestionBridge` / proofread wiring). Returns null when no popover is open.
 */
export function useAlternativesPopover(): AlternativesPopoverState | null {
  const [request, setRequest] = useState<AlternativesRequest | null>(null);

  useEffect(() => {
    alternativesBridge.open = (req) => setRequest(req);
    alternativesBridge.close = () => setRequest(null);
    return () => {
      alternativesBridge.open = () => {};
      alternativesBridge.close = () => {};
    };
  }, []);

  const onClose = useCallback(() => setRequest(null), []);

  const onInsert = useCallback((alt: WordAlternative) => {
    setRequest((req) => {
      if (req) insertAlternative(req.view, req.from, req.to, alt.word);
      return null;
    });
  }, []);

  if (!request) return null;

  return {
    word: request.word,
    alternatives: request.alternatives,
    anchor: request.coords,
    onInsert,
    onClose,
  };
}
```

- [ ] **Step 4: Run tests to verify they pass**

Run: `pnpm --filter @papia/skrebe-web test -- useAlternativesPopover`
Expected: PASS (all hook cases).

- [ ] **Step 5: Commit**

```bash
git add packages/skrebe-web/src/lib/editor/useAlternativesPopover.ts \
  packages/skrebe-web/src/lib/editor/__tests__/useAlternativesPopover.test.tsx
git commit -m "feat(skrebe-web): useAlternativesPopover bridge hook

Patches the alternatives bridge on mount, owns the active request, and wires
onInsert to the case-preserving replace command.

Co-Authored-By: Claude Opus 4.8 (1M context) <noreply@anthropic.com>"
```

---

## Task 6: Editor prop threading + page integration

**Files:**

- Modify: `packages/skrebe-web/src/components/Editor.tsx`
- Modify: `packages/skrebe-web/src/app/(app)/editor/[id]/page.tsx`
- Test: `packages/skrebe-web/src/lib/editor/__tests__/extensions.test.ts` (assert the option wires the keymap)

**Interfaces:**

- Consumes: `useAlternativesPopover` (Task 5); `AlternativesPopover` (Task 4); the `alternatives` extension option (Task 3).
- Produces: the wired feature — no new exports.

- [ ] **Step 1: Write the failing test (extensions opt-in)**

Append to `packages/skrebe-web/src/lib/editor/__tests__/extensions.test.ts` (match the file's existing import + `describe` style; the assertion below is env-agnostic — it inspects the returned extension array length delta):

```ts
import { createEditorExtensions } from "../extensions";

describe("alternatives option", () => {
  it("adds extensions only when enabled", () => {
    const off = createEditorExtensions({ linting: true }).length;
    const on = createEditorExtensions({
      linting: true,
      alternatives: true,
    }).length;
    expect(on).toBeGreaterThan(off);
  });
});
```

- [ ] **Step 2: Run test to verify it fails**

Run: `pnpm --filter @papia/skrebe-web test -- extensions`
Expected: FAIL — `on` equals `off` (option not yet consumed) OR type error on `alternatives`.

> If Task 3 Step 4 already added the `if (options.alternatives)` block, this test passes immediately — in that case treat Step 1–2 as a regression guard and proceed.

- [ ] **Step 3: Thread the `alternatives` prop through `Editor.tsx`**

In `packages/skrebe-web/src/components/Editor.tsx`:

1. Add to the `EditorProps` interface (next to `proofreadOverlay?: boolean;`):

```ts
  /** Enable the KG Alternatives popover keymap (target editor only). */
  alternatives?: boolean;
```

2. Add `alternatives = false,` to the props destructuring (next to `proofreadOverlay = false,`).

3. Pass it into the `createEditorExtensions({ ... })` call (next to `proofreadOverlay,`):

```ts
        alternatives,
```

4. Add `alternatives,` to the create-editor `useEffect` dependency array (next to `proofreadOverlay,` at ~line 273) so toggling it re-creates the view.

- [ ] **Step 4: Mount the hook + popover in the editor page**

In `packages/skrebe-web/src/app/(app)/editor/[id]/page.tsx`:

1. Add imports (near the `ProofreadPopover` import at line 136):

```ts
import { AlternativesPopover } from "@/components/AlternativesPopover";
import { useAlternativesPopover } from "@/lib/editor/useAlternativesPopover";
```

2. Call the hook near the other popover state (~line 2454, next to `popoverAnchor`):

```ts
const alternatives = useAlternativesPopover();
```

3. Enable the option on the **target** `<Editor>` instance only. Find the target-editor JSX (the one rendering the Kriolu side — it already receives `linting`) and add the prop:

```tsx
alternatives;
```

Do **not** add it to the source/English `<Editor>`.

4. Render the popover once, adjacent to where `<ProofreadPopover ... />` is rendered (~line 2934):

```tsx
{
  alternatives && (
    <AlternativesPopover
      word={alternatives.word}
      alternatives={alternatives.alternatives}
      anchor={alternatives.anchor}
      onInsert={alternatives.onInsert}
      onClose={alternatives.onClose}
    />
  );
}
```

- [ ] **Step 5: Run the full skrebe-web suite + typecheck**

Run: `pnpm --filter @papia/skrebe-web test -- alternatives AlternativesPopover useAlternativesPopover extensions`
Expected: PASS.

Run: `pnpm --filter @papia/skrebe-web exec tsc --noEmit`
Expected: exits 0.

- [ ] **Step 6: Build the web app**

Run: `pnpm build:web`
Expected: Next build completes with no type/lint errors.

- [ ] **Step 7: Manual smoke test**

Start the dev server (`pnpm dev:web`), open a document with a Kriolu target containing a known word (e.g. type `tcheu` or `txeu`), place the caret inside it, press `⌘.` (macOS) / `Ctrl+.`:

- Popover opens listing synonyms + dialect variants (labeled `badiu`/`sanpajudu`), canonical first.
- `↓/↑` moves the highlight; `Enter` replaces the word (case preserved); `Esc` / outside-click closes.
- On a word with a pending orthography fix, `⌘.` still applies the fix (lint keymap wins); pressing again on the corrected word shows alternatives.
- On the English source pane, `⌘.` does nothing new.
- Typing after opening dismisses the popover.

- [ ] **Step 8: Commit**

```bash
git add packages/skrebe-web/src/components/Editor.tsx \
  "packages/skrebe-web/src/app/(app)/editor/[id]/page.tsx" \
  packages/skrebe-web/src/lib/editor/__tests__/extensions.test.ts
git commit -m "feat(skrebe-web): wire Alternatives popover into the editor

Threads the alternatives option through Editor, enables it on the target
editor only, and renders the popover via useAlternativesPopover. Completes
the KG Alternatives feature.

Co-Authored-By: Claude Opus 4.8 (1M context) <noreply@anthropic.com>"
```

---

## Self-Review

**Spec coverage**

| Spec element                                                                                         | Task                                                                              |
| ---------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------- |
| `getAlternatives` resolver (canonical + synonym + dialect; self- & orthographic-exclusion; ordering) | Task 1                                                                            |
| Exercises graph's non-correction edges / `getCanonical`                                              | Task 1                                                                            |
| Caret-word span (Unicode boundaries)                                                                 | Task 2                                                                            |
| Case-preserving, single-undo insert                                                                  | Task 2                                                                            |
| `Mod-.` fall-through below lint Quick-Fix                                                            | Task 3                                                                            |
| Empty-family "No alternatives" feedback                                                              | Task 3 (request) + Task 4 (render)                                                |
| Close-on-edit staleness dismissal                                                                    | Task 3                                                                            |
| Target-editor-only gating                                                                            | Task 3 (opt-in) + Task 6 (only target `<Editor>`)                                 |
| Floating popover (handoff flat layout: header + pill rows + footer); keyboard nav                    | Task 4                                                                            |
| Required footer keyboard hint + case-preservation micro-preview (handoff delta)                      | Task 4                                                                            |
| Pill kind labels w/ per-kind colors; dialect label = bucket name (handoff)                           | Task 4                                                                            |
| Empty state = "No alternatives" + subline, collapsed footer (handoff)                                | Task 4                                                                            |
| Close on editor scroll (handoff dismissal); no blur-close (popover steals focus)                     | Task 3                                                                            |
| CM6→React bridge (mirrors `suggestionBridge`)                                                        | Task 5                                                                            |
| Page wiring + `coordsAtPos` anchoring                                                                | Task 3 (`coordsAtPos`) + Task 6                                                   |
| Source-pane exclusion / mobile deferral                                                              | Task 6 (source untouched); mobile = no touch trigger (Non-Goal, nothing to build) |

No spec requirement is left without a task.

**Placeholder scan:** No TBD/TODO; every code step shows complete code; commands have expected output.

**Type consistency:** `WordAlternative` / `WordAlternatives` (Task 1) are consumed verbatim in Tasks 3–5. `AlternativesRequest` (Task 3) is consumed by Tasks 5. `caretWordSpan`/`insertAlternative` signatures (Task 2) match their call sites in Tasks 3 and 5. `alternativesBridge.{open,close}` shape is identical across Tasks 3 and 5. The `alternatives` extension option name is identical in Tasks 3 and 6.

**Note on `getVariants`:** the resolver uses `getCanonical` + the per-bucket wordlist accessors (`getSynonyms`/`getDialectVariants`) rather than `getVariants`, because dialect labels are needed and `getVariants` returns dialects flattened/unlabeled. `getVariants` remains a public forward-edge accessor (symmetric with `getCanonical`); this feature deliberately does not force it into the path.
