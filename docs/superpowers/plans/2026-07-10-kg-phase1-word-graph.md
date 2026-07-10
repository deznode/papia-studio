# Knowledge Graph Phase 1 — Word-Graph + Variant-Correction Linting Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Add a `kg/` Word-graph facade to `@papia/text-core` (over existing wordlist lookups) and a new autofixable linter rule that suggests the canonical ALUPEC spelling when a known orthographic variant appears in the target editor.

**Architecture:** A new `src/kg/` module builds a variant→canonical reverse index from the static `alupec-wordlist.json` at module load, exposing ranked `getCanonical()` / `getVariants()`. A new `validate`-callback linter rule (`variant-correction.ts`) scans target text for known **orthographic** variants and emits `warning` matches with an `expected` canonical for one-click autofix. No IndexedDB, no data duplication — pure functions over the existing wordlist.

**Tech Stack:** TypeScript (ESM, strict), Vitest, existing `text-core` ALUPEC linter pipeline.

**Design spec:** [`docs/superpowers/specs/2026-07-10-kg-phase1-word-graph-design.md`](../specs/2026-07-10-kg-phase1-word-graph-design.md)

## Global Constraints

- **Package:** all work is inside `packages/text-core`. No `skrebe-web` / `inference` / other-package changes.
- **Module system:** ESM. All relative imports use the `.js` extension (e.g. `import { getEntries } from "../alupec/wordlist.js"`), even from `.ts` files — this repo's convention.
- **Word boundaries:** use `unicodeWord()` from `src/alupec/regex-utils.js` with the `u` flag — never `\b` (which mis-splits Kriolu words at diacritics).
- **`validate`-callback rules receive NO automatic skip-mask filtering.** `runRule` (`linter.ts:287-289`) calls `rule.validate(text, { dialect, skipMask })` and returns its matches verbatim. A `validate` rule that needs fence-awareness must read `ctx.skipMask` and drop masked matches itself. Such whole-text rules are declared `scope: "document"` (see the existing `AND_COPULA_RULE` / `AND_CONSISTENCY_RULE` in `rules/function-words.ts`). **This corrects the design spec's "region scope" note** — a validate rule cannot be region-auto-filtered.
- **Autofix contract:** a match is autofixable when `RuleMatch.expected` is set. `linter.ts` copies it to `annotation.data.expected`; `applyFix` (`linter.ts:261`) replaces the span only if `text.slice(start,end) === data.found`, applying `preserveCase`. So `found` must be the **exact original-case** matched substring; do all lookups on a lowercased copy but store `m[0]` as `found`.
- **Confidence threshold:** suppress suggestions whose canonical entry `confidence < 0.5` (mirrors the un-exported `MIN_SUGGESTION_CONFIDENCE` in `wordlist.ts`).
- **`Severity`** union is `"error" | "warning" | "info"` (`src/annotations.ts`).
- **Data reality:** the current wordlist has exactly **32 orthographic variants, all single-word, 0 collisions, 0 variant-is-headword cases.** The collision, multi-word, and `hasWord`-guard code paths are future-proofing — they are tested with **synthetic fixtures**, not the real wordlist. Real-data tests use actual variants (`tchobe → txobe`, `kaza → kasa`, `brinká → brinka`).
- **Commit messages:** `type(scope): subject` with a lowercase subject and `scope` ∈ the commitlint enum (use `text-core`). A `docs`-only change uses scope `docs`. Hooks run gitleaks + prettier + commitlint.
- **Test runner:** `pnpm -C packages/text-core exec vitest run <path>` for one file; `pnpm -C packages/text-core test` for all; `pnpm -C packages/text-core typecheck` for types.

---

### Task 1: `kg/` Word-graph module

**Files:**

- Create: `packages/text-core/src/kg/types.ts`
- Create: `packages/text-core/src/kg/graph.ts`
- Create: `packages/text-core/src/kg/index.ts`
- Create: `packages/text-core/src/kg/graph.test.ts`
- Modify: `packages/text-core/src/index.ts` (add the `kg/` re-export)

**Interfaces:**

- Consumes: `getEntries()`, `getEntry()`, and types `WordEntry`, `Dialect`, `PartOfSpeech` from `../alupec/wordlist.js`.
- Produces (relied on by Task 2 and Task 3):
  - `type Relation = "orthographicVariantOf" | "dialectVariantOf" | "synonymOf"`
  - `interface CanonicalMatch { word: string; relation: Relation; dialect?: Dialect; confidence: number; alupecVerified: boolean }`
  - `buildReverseIndex(entries: readonly WordEntry[]): Map<string, CanonicalMatch[]>`
  - `rankCanonicalMatches(matches: CanonicalMatch[]): CanonicalMatch[]`
  - `getCanonical(variant: string): CanonicalMatch[]` — ranked, `[]` if unknown
  - `getVariants(word: string): { orthographic: string[]; dialect: string[]; synonym: string[] }`
  - `getOrthographicVariantStrings(): readonly string[]` — distinct, longest-first

- [ ] **Step 1: Write `types.ts`**

Create `packages/text-core/src/kg/types.ts`:

```ts
import type { Dialect, PartOfSpeech } from "../alupec/wordlist.js";

/** How a variant string relates to a canonical headword. */
export type Relation =
  | "orthographicVariantOf" // pure spelling variant (correction-worthy)
  | "dialectVariantOf" // valid alternate-dialect spelling (not a correction)
  | "synonymOf"; // distinct word, overlapping meaning (not a correction)

/** A canonical Kriolu headword node. */
export interface WordNode {
  word: string;
  pos?: PartOfSpeech | null;
  dialect: Dialect;
}

/** A canonical a variant maps to, with provenance for ranking. */
export interface CanonicalMatch {
  word: string;
  relation: Relation;
  dialect?: Dialect; // originating bucket for dialectVariantOf edges
  confidence: number;
  alupecVerified: boolean;
}
```

- [ ] **Step 2: Write the failing test file `graph.test.ts`**

Create `packages/text-core/src/kg/graph.test.ts`:

```ts
import { describe, it, expect } from "vitest";
import type { WordEntry } from "../alupec/wordlist.js";
import type { CanonicalMatch } from "./types.js";
import {
  buildReverseIndex,
  rankCanonicalMatches,
  getCanonical,
  getVariants,
  getOrthographicVariantStrings,
} from "./graph.js";

function makeEntry(over: Partial<WordEntry> & { word: string }): WordEntry {
  return {
    word: over.word,
    english: over.english ?? "",
    pos: over.pos ?? null,
    dialect: over.dialect ?? "common",
    alupec_verified: over.alupec_verified ?? false,
    confidence: over.confidence ?? 1,
    dialect_variants: over.dialect_variants ?? { badiu: [], sanpajudu: [] },
    orthographic_variants: over.orthographic_variants ?? [],
    synonyms: over.synonyms ?? [],
  };
}

describe("buildReverseIndex", () => {
  it("maps an orthographic variant to its canonical", () => {
    const idx = buildReverseIndex([
      makeEntry({
        word: "txobe",
        orthographic_variants: ["tchobe"],
        alupec_verified: true,
        confidence: 1,
      }),
    ]);
    expect(idx.get("tchobe")).toEqual([
      {
        word: "txobe",
        relation: "orthographicVariantOf",
        confidence: 1,
        alupecVerified: true,
      },
    ]);
  });

  it("maps dialect and synonym edges with provenance", () => {
    const idx = buildReverseIndex([
      makeEntry({
        word: "txeu",
        dialect_variants: { badiu: ["tcheu"], sanpajudu: [] },
        synonyms: ["muintu"],
      }),
    ]);
    expect(idx.get("tcheu")?.[0]).toMatchObject({
      word: "txeu",
      relation: "dialectVariantOf",
      dialect: "badiu",
    });
    expect(idx.get("muintu")?.[0]).toMatchObject({
      word: "txeu",
      relation: "synonymOf",
    });
  });

  it("preserves collisions (one variant, two canonicals)", () => {
    const idx = buildReverseIndex([
      makeEntry({
        word: "aaa",
        orthographic_variants: ["dup"],
        confidence: 0.6,
        alupec_verified: false,
      }),
      makeEntry({
        word: "bbb",
        orthographic_variants: ["dup"],
        confidence: 0.9,
        alupec_verified: true,
      }),
    ]);
    expect(idx.get("dup")).toHaveLength(2);
  });

  it("lowercases variant keys", () => {
    const idx = buildReverseIndex([
      makeEntry({ word: "txobe", orthographic_variants: ["TchoBe"] }),
    ]);
    expect(idx.has("tchobe")).toBe(true);
  });
});

describe("rankCanonicalMatches", () => {
  it("orders verified-first, then confidence desc, then word asc", () => {
    const unranked: CanonicalMatch[] = [
      {
        word: "aaa",
        relation: "orthographicVariantOf",
        confidence: 0.9,
        alupecVerified: false,
      },
      {
        word: "bbb",
        relation: "orthographicVariantOf",
        confidence: 0.6,
        alupecVerified: true,
      },
      {
        word: "ccc",
        relation: "orthographicVariantOf",
        confidence: 0.9,
        alupecVerified: false,
      },
    ];
    expect(rankCanonicalMatches(unranked).map((m) => m.word)).toEqual([
      "bbb",
      "aaa",
      "ccc",
    ]);
  });

  it("does not mutate its input", () => {
    const input: CanonicalMatch[] = [
      {
        word: "z",
        relation: "synonymOf",
        confidence: 1,
        alupecVerified: false,
      },
      { word: "a", relation: "synonymOf", confidence: 1, alupecVerified: true },
    ];
    const copy = [...input];
    rankCanonicalMatches(input);
    expect(input).toEqual(copy);
  });
});

describe("getCanonical (real wordlist)", () => {
  it("resolves a real orthographic variant to its canonical", () => {
    expect(
      getCanonical("tchobe").some(
        (m) => m.word === "txobe" && m.relation === "orthographicVariantOf"
      )
    ).toBe(true);
  });

  it("returns [] for an unknown string", () => {
    expect(getCanonical("zzzznotathing")).toEqual([]);
  });

  it("is case-insensitive", () => {
    expect(getCanonical("TCHOBE").some((m) => m.word === "txobe")).toBe(true);
  });
});

describe("getVariants (real wordlist)", () => {
  it("returns forward orthographic edges for a headword", () => {
    expect(getVariants("txobe").orthographic).toContain("tchobe");
  });

  it("returns empty arrays for an unknown headword", () => {
    expect(getVariants("zzzznotathing")).toEqual({
      orthographic: [],
      dialect: [],
      synonym: [],
    });
  });
});

describe("getOrthographicVariantStrings", () => {
  it("includes real variants and is sorted longest-first", () => {
    const strs = getOrthographicVariantStrings();
    expect(strs).toContain("tchobe");
    for (let i = 1; i < strs.length; i++) {
      expect(strs[i - 1].length).toBeGreaterThanOrEqual(strs[i].length);
    }
  });
});
```

- [ ] **Step 3: Run the test to verify it fails**

Run: `pnpm -C packages/text-core exec vitest run src/kg/graph.test.ts`
Expected: FAIL — `Failed to resolve import "./graph.js"` (module not yet created).

- [ ] **Step 4: Write `graph.ts`**

Create `packages/text-core/src/kg/graph.ts`:

```ts
/**
 * Knowledge Graph Phase 1 — Word-node graph over the static ALUPEC wordlist.
 *
 * A thin facade that builds a variant → canonical reverse index at module load.
 * No IndexedDB, no data duplication: pure functions over `wordlist.ts`.
 */

import { getEntries, getEntry, type WordEntry } from "../alupec/wordlist.js";
import type { CanonicalMatch } from "./types.js";

/** Build the variant → canonical reverse index from wordlist entries. Pure. */
export function buildReverseIndex(
  entries: readonly WordEntry[]
): Map<string, CanonicalMatch[]> {
  const index = new Map<string, CanonicalMatch[]>();
  const push = (variant: string, match: CanonicalMatch): void => {
    const key = variant.toLowerCase();
    const list = index.get(key);
    if (list) list.push(match);
    else index.set(key, [match]);
  };

  for (const entry of entries) {
    const word = entry.word.toLowerCase();
    const base = {
      word,
      confidence: entry.confidence,
      alupecVerified: entry.alupec_verified,
    };
    for (const v of entry.orthographic_variants) {
      push(v, { ...base, relation: "orthographicVariantOf" });
    }
    for (const v of entry.dialect_variants.badiu) {
      push(v, { ...base, relation: "dialectVariantOf", dialect: "badiu" });
    }
    for (const v of entry.dialect_variants.sanpajudu) {
      push(v, { ...base, relation: "dialectVariantOf", dialect: "sanpajudu" });
    }
    for (const s of entry.synonyms) {
      push(s, { ...base, relation: "synonymOf" });
    }
  }
  return index;
}

/** Rank matches: alupec-verified first, then confidence desc, then word asc. Pure. */
export function rankCanonicalMatches(
  matches: CanonicalMatch[]
): CanonicalMatch[] {
  return [...matches].sort((a, b) => {
    if (a.alupecVerified !== b.alupecVerified) return a.alupecVerified ? -1 : 1;
    if (a.confidence !== b.confidence) return b.confidence - a.confidence;
    return a.word.localeCompare(b.word);
  });
}

// Module-level index built once from the static wordlist.
const reverseIndex = buildReverseIndex(getEntries());

/** All canonicals a variant maps to, ranked best-first. `[]` if unknown. */
export function getCanonical(variant: string): CanonicalMatch[] {
  const matches = reverseIndex.get(variant.toLowerCase());
  return matches ? rankCanonicalMatches(matches) : [];
}

export interface WordVariants {
  orthographic: string[];
  dialect: string[];
  synonym: string[];
}

/** Forward edges for a headword. Empty arrays if unknown. */
export function getVariants(word: string): WordVariants {
  const entry = getEntry(word);
  if (!entry) return { orthographic: [], dialect: [], synonym: [] };
  return {
    orthographic: [...entry.orthographic_variants],
    dialect: [
      ...entry.dialect_variants.badiu,
      ...entry.dialect_variants.sanpajudu,
    ],
    synonym: [...entry.synonyms],
  };
}

// Distinct orthographic variant strings, longest-first (for the linter scan).
const orthographicVariantStrings: readonly string[] = (() => {
  const set = new Set<string>();
  for (const [variant, matches] of reverseIndex) {
    if (matches.some((m) => m.relation === "orthographicVariantOf"))
      set.add(variant);
  }
  return [...set].sort((a, b) => b.length - a.length || a.localeCompare(b));
})();

/** Distinct orthographic variant strings, longest-first. */
export function getOrthographicVariantStrings(): readonly string[] {
  return orthographicVariantStrings;
}
```

- [ ] **Step 5: Write `index.ts`**

Create `packages/text-core/src/kg/index.ts`:

```ts
export type { Relation, WordNode, CanonicalMatch } from "./types.js";
export type { WordVariants } from "./graph.js";
export {
  buildReverseIndex,
  rankCanonicalMatches,
  getCanonical,
  getVariants,
  getOrthographicVariantStrings,
} from "./graph.js";
```

- [ ] **Step 6: Run the test to verify it passes**

Run: `pnpm -C packages/text-core exec vitest run src/kg/graph.test.ts`
Expected: PASS (all `describe` blocks green).

- [ ] **Step 7: Re-export the module from the package root**

In `packages/text-core/src/index.ts`, add a `kg/` re-export block. Locate the ALUPEC re-export section (search for `ALL_ALUPEC_RULES` — around line 115) and add, immediately after the closing `}` of that `export { ... } from "./alupec/index.js";` block:

```ts
// Knowledge Graph (Phase 1) — word-node graph over the ALUPEC wordlist.
export * from "./kg/index.js";
```

- [ ] **Step 8: Typecheck to verify no export clashes**

Run: `pnpm -C packages/text-core typecheck`
Expected: exits 0 with no output. (If a name clash is reported, the culprit would be a duplicate `getCanonical`/`getVariants` — none exists today, but if so, switch the `export *` to a named `export { ... } from "./kg/index.js"` list.)

- [ ] **Step 9: Commit**

```bash
git add packages/text-core/src/kg packages/text-core/src/index.ts
git commit -m "feat(text-core): add kg word-graph facade over wordlist"
```

---

### Task 2: `variant-correction` linter rule

**Files:**

- Create: `packages/text-core/src/alupec/rules/variant-correction.ts`
- Create: `packages/text-core/src/alupec/variant-correction.test.ts`
- Modify: `packages/text-core/src/alupec/index.ts` (export + register into `ALL_ALUPEC_RULES`)

**Interfaces:**

- Consumes: `getCanonical`, `getOrthographicVariantStrings`, `type CanonicalMatch` from `../../kg/index.js`; `hasWord` from `../wordlist.js`; `unicodeWord` from `../regex-utils.js`; `type ALUPECRule`, `RuleContext`, `RuleMatch` from `../types.js`.
- Produces:
  - `scanVariantCorrections(text: string, ctx: RuleContext, deps: VariantScanDeps): RuleMatch[]` (pure, dependency-injected — the testable core)
  - `interface VariantScanDeps { variantStrings: readonly string[]; resolve: (variant: string) => CanonicalMatch | undefined; isHeadword: (word: string) => boolean; minConfidence?: number }`
  - `VARIANT_CORRECTION_RULE: ALUPECRule` and `VARIANT_CORRECTION_RULES: ALUPECRule[]`

- [ ] **Step 1: Write the failing test file `variant-correction.test.ts`**

Create `packages/text-core/src/alupec/variant-correction.test.ts`:

```ts
import { describe, it, expect } from "vitest";
import type { RuleContext } from "./types.js";
import type { CanonicalMatch } from "../kg/index.js";
import {
  scanVariantCorrections,
  VARIANT_CORRECTION_RULE,
  type VariantScanDeps,
} from "./rules/variant-correction.js";

function ctx(len: number, masked = false): RuleContext {
  return { skipMask: new Uint8Array(len).fill(masked ? 1 : 0) };
}

/** Build synthetic deps: variant → {canonical word, confidence}. */
function depsFor(
  map: Record<string, { word: string; confidence: number }>,
  headwords: string[] = []
): VariantScanDeps {
  return {
    variantStrings: Object.keys(map).sort((a, b) => b.length - a.length),
    resolve: (v: string): CanonicalMatch | undefined =>
      map[v]
        ? {
            word: map[v].word,
            relation: "orthographicVariantOf",
            confidence: map[v].confidence,
            alupecVerified: true,
          }
        : undefined,
    isHeadword: (w: string) => headwords.includes(w),
    minConfidence: 0.5,
  };
}

describe("scanVariantCorrections (synthetic)", () => {
  it("fires on a single-word variant and sets found + expected", () => {
    const text = "N ka gosta di tchobe.";
    const m = scanVariantCorrections(
      text,
      ctx(text.length),
      depsFor({ tchobe: { word: "txobe", confidence: 1 } })
    );
    expect(m).toHaveLength(1);
    expect(text.slice(m[0].start, m[0].end)).toBe("tchobe");
    expect(m[0].found).toBe("tchobe");
    expect(m[0].expected).toBe("txobe");
  });

  it("matches a multi-word variant as one span", () => {
    const text = "E ben vindo li.";
    const m = scanVariantCorrections(
      text,
      ctx(text.length),
      depsFor({ "ben vindo": { word: "benvindu", confidence: 1 } })
    );
    expect(m).toHaveLength(1);
    expect(m[0].found).toBe("ben vindo");
    expect(m[0].expected).toBe("benvindu");
  });

  it("preserves original case in found (for autofix)", () => {
    const text = "Tchobe txeu.";
    const m = scanVariantCorrections(
      text,
      ctx(text.length),
      depsFor({ tchobe: { word: "txobe", confidence: 1 } })
    );
    expect(m).toHaveLength(1);
    expect(m[0].found).toBe("Tchobe");
    expect(m[0].expected).toBe("txobe");
  });

  it("does not fire when the token is itself a headword (hasWord guard)", () => {
    const text = "kaza sta limpu.";
    const m = scanVariantCorrections(
      text,
      ctx(text.length),
      depsFor({ kaza: { word: "kasa", confidence: 1 } }, ["kaza"])
    );
    expect(m).toHaveLength(0);
  });

  it("suppresses matches below the confidence threshold", () => {
    const text = "N ta brinka.";
    const m = scanVariantCorrections(
      text,
      ctx(text.length),
      depsFor({ brinka: { word: "brinka2", confidence: 0 } })
    );
    expect(m).toHaveLength(0);
  });

  it("skips matches inside masked regions", () => {
    const text = "tchobe";
    const m = scanVariantCorrections(
      text,
      ctx(text.length, true),
      depsFor({ tchobe: { word: "txobe", confidence: 1 } })
    );
    expect(m).toHaveLength(0);
  });

  it("does not fire on unrelated words", () => {
    const text = "kasa sta li.";
    const m = scanVariantCorrections(
      text,
      ctx(text.length),
      depsFor({ tchobe: { word: "txobe", confidence: 1 } })
    );
    expect(m).toHaveLength(0);
  });

  it("uses whole-word boundaries (no substring match)", () => {
    const text = "atchobele";
    const m = scanVariantCorrections(
      text,
      ctx(text.length),
      depsFor({ tchobe: { word: "txobe", confidence: 1 } })
    );
    expect(m).toHaveLength(0);
  });
});

describe("VARIANT_CORRECTION_RULE (real wordlist)", () => {
  it("is a document-scoped orthography warning", () => {
    expect(VARIANT_CORRECTION_RULE.category).toBe("orthography");
    expect(VARIANT_CORRECTION_RULE.severity).toBe("warning");
    expect(VARIANT_CORRECTION_RULE.scope).toBe("document");
  });

  it("fires on a real orthographic variant with an autofix expected", () => {
    const text = "N ka gosta di tchobe.";
    const matches = VARIANT_CORRECTION_RULE.validate!(text, {
      skipMask: new Uint8Array(text.length),
    });
    expect(
      matches.some((mm) => mm.found === "tchobe" && mm.expected === "txobe")
    ).toBe(true);
  });

  it("does NOT fire on a dialect variant (orthographic-only)", () => {
    // "atividad" is a real dialect_variant of "atividadi", not an orthographic variant.
    const text = "atividad";
    const matches = VARIANT_CORRECTION_RULE.validate!(text, {
      skipMask: new Uint8Array(text.length),
    });
    expect(matches).toHaveLength(0);
  });

  it("does NOT fire on a synonym (orthographic-only)", () => {
    // "konki" is a real synonym of "abajour", not an orthographic variant.
    const text = "konki";
    const matches = VARIANT_CORRECTION_RULE.validate!(text, {
      skipMask: new Uint8Array(text.length),
    });
    expect(matches).toHaveLength(0);
  });
});
```

- [ ] **Step 2: Run the test to verify it fails**

Run: `pnpm -C packages/text-core exec vitest run src/alupec/variant-correction.test.ts`
Expected: FAIL — `Failed to resolve import "./rules/variant-correction.js"`.

- [ ] **Step 3: Write `variant-correction.ts`**

Create `packages/text-core/src/alupec/rules/variant-correction.ts`:

```ts
/**
 * Variant-Correction Rule (Knowledge Graph Phase 1)
 *
 * Suggests the canonical ALUPEC spelling when a known *orthographic* variant
 * appears in the target text (e.g. "tchobe" → "txobe"). Fires on orthographic
 * variants only — dialect variants are valid alternates (KG-002, deferred) and
 * synonyms are distinct words.
 *
 * `validate`-callback + `scope: "document"`: this rule reads `ctx.skipMask`
 * itself, because `runRule` does not auto-filter validate matches.
 */

import type { ALUPECRule, RuleContext, RuleMatch } from "../types.js";
import { unicodeWord } from "../regex-utils.js";
import { hasWord } from "../wordlist.js";
import {
  getCanonical,
  getOrthographicVariantStrings,
  type CanonicalMatch,
} from "../../kg/index.js";

/** Mirrors the un-exported MIN_SUGGESTION_CONFIDENCE in wordlist.ts. */
const MIN_SUGGESTION_CONFIDENCE = 0.5;

function escapeRegExp(source: string): string {
  return source.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

export interface VariantScanDeps {
  /** Orthographic variant strings to scan for, longest-first. */
  variantStrings: readonly string[];
  /** Resolve a variant to its best orthographic canonical, or undefined. */
  resolve: (variant: string) => CanonicalMatch | undefined;
  /** True when the token is itself a valid headword (guard against false fires). */
  isHeadword: (word: string) => boolean;
  /** Minimum canonical confidence to emit a suggestion (default 0). */
  minConfidence?: number;
}

/**
 * Pure scan: find orthographic variants in `text` and emit correction matches.
 * Dependency-injected so every branch is unit-testable with synthetic data.
 */
export function scanVariantCorrections(
  text: string,
  ctx: RuleContext,
  deps: VariantScanDeps
): RuleMatch[] {
  const minConf = deps.minConfidence ?? 0;
  const claimed = new Array<boolean>(text.length).fill(false);
  const matches: RuleMatch[] = [];

  // variantStrings are longest-first so a longer variant claims its span before
  // a shorter one nested inside it can match.
  for (const variant of deps.variantStrings) {
    const re = new RegExp(unicodeWord(escapeRegExp(variant)), "giu");
    for (const m of text.matchAll(re)) {
      const start = m.index;
      if (start === undefined) continue;
      const found = m[0];
      const end = start + found.length;

      if (ctx.skipMask[start]) continue; // masked region (code fence, frontmatter, …)

      let overlaps = false;
      for (let i = start; i < end; i++) {
        if (claimed[i]) {
          overlaps = true;
          break;
        }
      }
      if (overlaps) continue;

      const key = found.toLowerCase();
      if (deps.isHeadword(key)) continue; // token is a valid word — not an error
      const canonical = deps.resolve(key);
      if (!canonical) continue;
      if (canonical.confidence < minConf) continue;

      for (let i = start; i < end; i++) claimed[i] = true;
      matches.push({ start, end, found, expected: canonical.word });
    }
  }

  matches.sort((a, b) => a.start - b.start);
  return matches;
}

const REAL_DEPS: VariantScanDeps = {
  variantStrings: getOrthographicVariantStrings(),
  resolve: (v) =>
    getCanonical(v).find((m) => m.relation === "orthographicVariantOf"),
  isHeadword: hasWord,
  minConfidence: MIN_SUGGESTION_CONFIDENCE,
};

export const VARIANT_CORRECTION_RULE: ALUPECRule = {
  id: "ALUPEC_VARIANT_CORRECTION",
  name: "Non-ALUPEC spelling variant",
  category: "orthography",
  severity: "warning",
  message: "This looks like a non-ALUPEC spelling — use the canonical form",
  scope: "document",
  validate: (text, ctx) => scanVariantCorrections(text, ctx, REAL_DEPS),
};

export const VARIANT_CORRECTION_RULES: ALUPECRule[] = [VARIANT_CORRECTION_RULE];
```

- [ ] **Step 4: Run the test to verify it passes**

Run: `pnpm -C packages/text-core exec vitest run src/alupec/variant-correction.test.ts`
Expected: PASS. (If the "real orthographic variant" test fails, confirm `tchobe → txobe` is still in `alupec-wordlist.json` via `node -e '...'`; the wordlist is the source of truth.)

- [ ] **Step 5: Register the rule in `src/alupec/index.ts`**

Two edits in `packages/text-core/src/alupec/index.ts`:

First, add the import alongside the other `./rules/*` imports (after the `PHONOLOGY_RULES` import, ~line 15):

```ts
import { VARIANT_CORRECTION_RULES } from "./rules/variant-correction.js";
```

Second, add the spread into the `ALL_ALUPEC_RULES` array (the block starting `export const ALL_ALUPEC_RULES: ALUPECRule[] = [` at ~line 147), as the last group before the closing `];`:

```ts
  ...VARIANT_CORRECTION_RULES,
```

Also re-export the rule near the other rule re-exports (after the `PHONOLOGY_RULES` export, ~line 92):

```ts
export {
  VARIANT_CORRECTION_RULE,
  VARIANT_CORRECTION_RULES,
} from "./rules/variant-correction.js";
```

- [ ] **Step 6: Verify registration wires the rule into the default lint pass**

Add this test to the bottom of `src/alupec/variant-correction.test.ts` (new `describe`):

```ts
import { createLinter } from "./linter.js";
import { ALL_ALUPEC_RULES } from "./index.js";

describe("variant-correction registration", () => {
  it("is included in ALL_ALUPEC_RULES and fires via the linter", () => {
    const linter = createLinter().registerAll(ALL_ALUPEC_RULES);
    const annotations = linter.lint("N ka gosta di tchobe.");
    const hit = annotations.find(
      (a) => a.rule_id === "ALUPEC_VARIANT_CORRECTION"
    );
    expect(hit).toBeDefined();
    expect(hit?.data?.expected).toBe("txobe");
    expect(hit?.severity).toBe("warning");
  });

  it("autofix rewrites the variant to its canonical", () => {
    const linter = createLinter().registerAll(ALL_ALUPEC_RULES);
    const text = "N ka gosta di tchobe.";
    const hit = linter
      .lint(text)
      .find((a) => a.rule_id === "ALUPEC_VARIANT_CORRECTION")!;
    expect(linter.applyFix(text, hit)).toBe("N ka gosta di txobe.");
  });
});
```

> **Registration is `createLinter().registerAll(ALL_ALUPEC_RULES)`** — the real pattern used by `skrebe-editor`'s `useAnnotations.ts`, `text-cli`, and `vscode-papia`. Bare `createLinter()` registers no base rules (only opt-in strict rules). Because `useAnnotations.ts` spreads `ALL_ALUPEC_RULES`, our new rule reaches the Skrebe editor automatically once Task 2 Step 5 lands — no `skrebe-web` change is needed.

- [ ] **Step 7: Run the full rule test file**

Run: `pnpm -C packages/text-core exec vitest run src/alupec/variant-correction.test.ts`
Expected: PASS, including the two registration tests.

- [ ] **Step 8: Run the whole alupec suite to catch regressions**

Run: `pnpm -C packages/text-core exec vitest run src/alupec`
Expected: PASS. The new rule must not change existing rule counts — if a prior linter test now sees an extra annotation, investigate whether a fixture legitimately contains a variant (adjust the fixture, not the rule).

- [ ] **Step 9: Commit**

```bash
git add packages/text-core/src/alupec/rules/variant-correction.ts \
        packages/text-core/src/alupec/variant-correction.test.ts \
        packages/text-core/src/alupec/index.ts
git commit -m "feat(text-core): add variant-correction linter rule"
```

---

### Task 3: Wordlist collision-census integrity guard

**Files:**

- Create: `packages/text-core/src/kg/wordlist-integrity.test.ts`

**Interfaces:**

- Consumes: `getEntries` from `../alupec/wordlist.js`; `buildReverseIndex`, `getCanonical` from `./graph.js`.
- Produces: nothing (a standing regression test).

**Purpose:** Turn the Q3 collision-honesty into a durable guard. Asserts (a) the module builds over the real wordlist without throwing, (b) every real `orthographic_variant` round-trips through `getCanonical` back to its parent, and (c) the count of variant strings mapping to multiple **distinct** canonicals matches the documented baseline of **0** — so a future wordlist edit that introduces ambiguity fails the test and gets a human look rather than silently picking a winner.

- [ ] **Step 1: Write the failing test file**

Create `packages/text-core/src/kg/wordlist-integrity.test.ts`:

```ts
import { describe, it, expect } from "vitest";
import { getEntries } from "../alupec/wordlist.js";
import { buildReverseIndex, getCanonical } from "./graph.js";

describe("kg wordlist integrity", () => {
  it("builds the reverse index over the real wordlist without throwing", () => {
    expect(() => buildReverseIndex(getEntries())).not.toThrow();
  });

  it("round-trips every orthographic variant back to its parent canonical", () => {
    const failures: string[] = [];
    for (const entry of getEntries()) {
      const parent = entry.word.toLowerCase();
      for (const variant of entry.orthographic_variants) {
        const resolved = getCanonical(variant).some(
          (m) => m.relation === "orthographicVariantOf" && m.word === parent
        );
        if (!resolved) failures.push(`${variant} -> ${parent}`);
      }
    }
    expect(failures).toEqual([]);
  });

  it("has zero orthographic variant strings mapping to multiple distinct canonicals", () => {
    // Baseline: 0 collisions today. If this fails, the wordlist introduced an
    // ambiguous variant — verify it is intentional, then update this baseline.
    const index = buildReverseIndex(getEntries());
    const collisions: string[] = [];
    for (const [variant, matches] of index) {
      const canonicals = new Set(
        matches
          .filter((m) => m.relation === "orthographicVariantOf")
          .map((m) => m.word)
      );
      if (canonicals.size > 1)
        collisions.push(`${variant} -> {${[...canonicals].join(", ")}}`);
    }
    expect(collisions).toEqual([]);
  });
});
```

- [ ] **Step 2: Run the test**

Run: `pnpm -C packages/text-core exec vitest run src/kg/wordlist-integrity.test.ts`
Expected: PASS immediately (the `kg/` module already exists from Task 1; this test asserts real-data invariants that already hold — it is a guard, not a red→green cycle). If the round-trip test fails, a variant is being dropped by `buildReverseIndex` — inspect the failing `variant -> parent` pairs.

- [ ] **Step 3: Commit**

```bash
git add packages/text-core/src/kg/wordlist-integrity.test.ts
git commit -m "test(text-core): add kg wordlist collision-census guard"
```

---

### Final Verification

- [ ] **Step 1: Full text-core test suite**

Run: `pnpm -C packages/text-core test`
Expected: all suites PASS (existing + 3 new files).

- [ ] **Step 2: Typecheck**

Run: `pnpm -C packages/text-core typecheck`
Expected: exits 0, no errors.

- [ ] **Step 3: Lint**

Run: `pnpm -C packages/text-core lint`
Expected: no errors. (ESLint runs with `--max-warnings=0` posture repo-wide — fix any warning the new files introduce.)

- [ ] **Step 4: Build (so downstream `skrebe-web` can consume the new exports)**

Run: `pnpm build:core`
Expected: `tsc` succeeds; `dist/kg/*` emitted.

- [ ] **Step 5: Mark spec/roadmap follow-up**

The design spec noted the linter is `scope: "document"` (corrected from "region" — validate rules self-filter the skip mask). No code change; this bullet is a reminder that KG-002 (dialect-preference ranking), KG-003 (Concept nodes), and TMX/graph export remain deferred per the spec's Non-Goals. No action needed unless picking up the next phase.

---

## Notes for the implementer

- **Why dependency injection in Task 2?** The real wordlist has 0 collisions and 0 variant-is-headword cases, so those guard branches can't be exercised with real data. `scanVariantCorrections(text, ctx, deps)` takes its lookups as `deps`, so every branch (multi-word, `hasWord` guard, confidence guard, skip-mask, overlap) is unit-tested with synthetic fixtures. The real rule wires `REAL_DEPS` and is smoke-tested against actual variants.
- **Case handling:** all lookups use `found.toLowerCase()`, but `RuleMatch.found` stores the original-case `m[0]` so `applyFix`'s `currentText === found` check passes and `preserveCase` can carry capitalization to the fix.
- **Multi-word future-proofing:** no multi-word orthographic variants exist in the wordlist today, but the scan handles them (longest-first + span claiming) so the feature is correct if the wordlist adds phrase-level variants (as the KG research anticipates with `ben vindo → benvindu`).
