# Knowledge Graph Phase 1 — Word-Node Graph + Variant-Correction Linting

**Date:** 2026-07-10
**Status:** Design approved, ready for implementation plan
**Theme:** Skrebe Backlog Theme 11 (Linguistic Knowledge Graph) — Phase 1
**Stories:** KG-001 (Word nodes from wordlist) + a scoped linter payoff
**Research:** [`docs/skrebe/30-research/knowledge-graph.md`](../../skrebe/30-research/knowledge-graph.md)

---

## Goal

Establish a Word-node graph foundation in `packages/text-core` and ship one visible
payoff: a linter rule that suggests the canonical ALUPEC spelling when a known
orthographic variant appears in the target editor (e.g. `ben vindo` → `benvindu`).

The "graph" is built **over the existing wordlist lookups** — no data duplication and
no new storage. This is the honest Phase-1 scope after discovering that
`text-core/src/alupec/wordlist.ts` already contains ~80% of the machinery.

## Non-Goals (Phase 1)

Explicitly deferred:

- **KG-002 dialect-preference ranking** — the wordlist `dialect` field is skewed
  `badiu` (2093) / `common` (1103) with **zero `barlavento`/`sanpajudu` primary
  entries**, so "prefer the Barlavento variant" has almost no data to act on. Defer
  until dialect enrichment (research Phase 5, community feedback). The
  `src/dialect/mapping.ts` bridge is already in place for when we return.
- **KG-003 Concept nodes** from the glossary.
- **IndexedDB persistence** — Phase 1 is a pure function of the static wordlist;
  persistence only earns its place in later phases when TM / review-log data mutates
  the graph.
- **User-graph mutation**, `.papia.json` graph export, and community contribution flow.

## Context: what already exists

`packages/text-core/src/alupec/wordlist.ts` builds these at module load from the
static `alupec-wordlist.json` (3196 entries, schema v2 per ADR-0011):

- `orthographicToWord: Map<variant, canonical>` → `getOrthographicCorrection(variant)`
- `dialectVariantToWord: Map<variant, { word, dialect }>` → `isDialectVariant(text)`
- `getSynonyms`, `getDialectVariants`, `getOrthographicVariants`, `getEntry`, `hasWord`

Wordlist entry schema (relevant fields):

```jsonc
{
  "word": "benvindu",          // canonical ALUPEC form
  "english": "welcome",
  "pos": "adj",
  "dialect": "badiu",          // 'badiu' | 'sanpajudu' | 'common'
  "alupec_verified": true,
  "confidence": 1,
  "dialect_variants": { "badiu": [...], "sanpajudu": [...] },
  "orthographic_variants": ["ben vindo", "bem-vindo"],  // spelling variants (may be multi-word)
  "synonyms": [...]            // distinct words, overlapping meaning
}
```

`src/dialect/mapping.ts` already bridges UI `Sotavento/Barlavento` ↔ linter
`sotavento/barlavento` ↔ wordlist `badiu/sanpajudu/common`.

### Three real gaps Phase 1 fills

1. **No unified `getCanonical(variant)`** — the two reverse maps are separate; no single
   entry point consults both, and neither handles multi-canonical collisions honestly.
2. **No synonym reverse edge** — `synonyms` deliberately has no reverse map (ADR-0011:
   "discoverable only via parent entry").
3. **No linter rule surfaces variant → canonical** — the reverse maps are consumed
   _only_ by the digraph rules (`findDjForm/Lh/Nh`). Nothing today says "`ben vindo` is a
   known variant → did you mean **benvindu**?". This rule is the net-new payoff.

---

## Architecture

### Decision 1 — New thin `kg/` facade (not a new store, not an in-place `wordlist.ts` extension)

A new `packages/text-core/src/kg/` module establishes the graph vocabulary
(`WordNode`, `variant_of` relations, `getCanonical`/`getVariants`) **implemented over**
the existing `wordlist.ts` maps. No data duplication. Keeps `wordlist.ts` (already 426
lines) from growing, and gives a real, named seam for Phases 2–5 (Concept / Phrase nodes)
without speculative node/edge machinery.

### Module: `packages/text-core/src/kg/`

```
src/kg/
  index.ts        # public surface, re-exported from src/index.ts
  types.ts        # WordNode, CanonicalMatch, Relation
  graph.ts        # getCanonical(), getVariants(), reverse-edge construction
  graph.test.ts
```

**Types**

```ts
export type Relation =
  | "orthographicVariantOf" // pure spelling variant (correction-worthy)
  | "dialectVariantOf" // valid alternate-dialect spelling (not a correction)
  | "synonymOf"; // distinct word, overlapping meaning (not a correction)

export interface WordNode {
  word: string; // canonical ALUPEC headword (lowercased key)
  pos?: PartOfSpeech | null;
  dialect: Dialect; // 'badiu' | 'sanpajudu' | 'common'
}

export interface CanonicalMatch {
  word: string; // canonical headword this variant maps to
  relation: Relation; // which edge produced the match
  dialect?: Dialect; // originating bucket for dialectVariantOf edges
  confidence: number; // from the canonical entry
  alupecVerified: boolean; // from the canonical entry
}
```

**API**

- `getCanonical(variant: string): CanonicalMatch[]` — consults the orthographic, dialect,
  and synonym reverse edges. Returns **ranked** candidates:
  `alupecVerified` (true first) → `confidence` desc → `word` alphabetical (deterministic
  tie-break). Returns `[]` when the string is not a known variant of anything.
- `getVariants(word: string): { orthographic: string[]; dialect: string[]; synonym: string[] }`
  — forward edges for a headword (thin wrapper over existing getters). `[]`s when unknown.

**Construction.** Built once at module load from `getEntries()`. Adds the **synonym
reverse map** that `wordlist.ts` omits — scoped to `kg/`, does not change `wordlist.ts`'s
public contract. Orthographic and dialect reverse edges reuse the existing exported
getters where possible; where the existing maps are last-write-wins (collision-lossy),
`kg/` builds its own **multi-value** reverse index (`Map<variant, CanonicalMatch[]>`) so
collisions are preserved rather than clobbered.

### Decision 2 — Linter fires on orthographic variants only

The graph _holds_ all three relation types (cheap, useful for Phases 2+). The **linter
rule fires only on `orthographicVariantOf`** — these are genuine non-ALUPEC spellings.
Dialect variants are valid alternates (KG-002, deferred); synonyms are distinct words
(flagging `txeu` as "did you mean muintu?" would be wrong).

### Decision 3 — Collision handling + `hasWord` guard

- `getCanonical` returns **ranked candidates** (array), never last-write-wins. Surfaces
  genuine wordlist ambiguity instead of hiding it.
- **`hasWord` guard (non-negotiable):** the linter rule skips any token where
  `hasWord(token)` is true, even if that token is also listed as some entry's variant. A
  string that is itself a valid headword is not an error.
- On multi-canonical ambiguity, the linter autofixes to the ranked `[0]`.

### Rule: `packages/text-core/src/alupec/rules/variant-correction.ts`

- **Category** `"orthography"`, **severity** `warning`, **autofixable**
  (`RuleMatch.expected = canonical`, same posture as `forbidden-chars` and the `prefer`
  policy).
- **`validate` callback**, **`document` scope**. `validate` rules get **no** automatic
  skip-mask filtering (`runRule` returns their matches verbatim), so the rule reads
  `ctx.skipMask` itself and drops masked matches — no fire inside fenced/inline code,
  HTML/JSX, JSX expressions, or YAML frontmatter. This matches the existing validate-based
  `AND_COPULA_RULE`/`AND_CONSISTENCY_RULE` (`rules/function-words.ts`), which are also
  `scope: "document"`.
- **Matching:** scans for known **orthographic** variant strings using
  **longest-match-first**, **`unicodeWord`-anchored** boundaries (repo convention — not
  `\b`). Longest-first handles multi-word variants (`ben vindo` is two tokens → one
  canonical) and prevents a shorter variant from shadowing a longer one.
- **Guards:** skip if `hasWord(token)`; skip if best-canonical `confidence < 0.5`
  (`MIN_SUGGESTION_CONFIDENCE`, the existing threshold). Emit `expected = getCanonical(v)[0].word`.
- **Registration:** the rule file exports a `VARIANT_CORRECTION_RULES: ALUPECRule[]`
  array (matching the per-file `*_RULES` convention), which is spread into
  `ALL_ALUPEC_RULES` in `src/alupec/index.ts` alongside the other rule groups.

---

## Data flow

```
static alupec-wordlist.json
        │  (module load)
        ▼
wordlist.ts reverse maps ──► kg/graph.ts facade
                               • getCanonical(variant): ranked CanonicalMatch[]
                               • getVariants(word)
                               • multi-value reverse index (collision-preserving)
                               • synonym reverse edge (new)
        editor target text
              │  lint()
              ▼
   linter pipeline ──► variant-correction rule (region scope, skip-mask aware)
              │           • longest-match, unicodeWord-anchored scan
              │           • hasWord guard, confidence >= 0.5
              │           • getCanonical(token)[0] → expected
              ▼
   RuleMatch { found, expected, severity: warning }
              │
              ▼
   annotation UI: warning underline + one-click autofix to canonical
```

## Error handling / edge cases

| Case                                      | Behavior                                                                    |
| ----------------------------------------- | --------------------------------------------------------------------------- |
| Token not a known variant                 | `getCanonical` → `[]` → no annotation (silent fall-through, no empty flash) |
| Variant is also a valid headword          | `hasWord` guard → rule does not fire                                        |
| Variant maps to multiple canonicals       | ranked `[0]` used for autofix; build-time census counts the collision       |
| Best canonical below confidence 0.5       | rule does not fire                                                          |
| Multi-word variant (`ben vindo`)          | longest-match scan matches the phrase, single `expected`                    |
| Variant inside a code fence / frontmatter | skip mask suppresses it                                                     |
| Empty / whitespace-only region            | no matches                                                                  |

## Testing (all three layers)

1. **`kg/graph.test.ts`** — `getCanonical` ranking (verified-first → confidence → alpha),
   multi-canonical collision returns >1 ranked, synonym reverse edge resolves, `getVariants`
   forward edges, and the "variant string is also a headword" case.
2. **`variant-correction.test.ts`** — fires on `ben vindo` → `benvindu` including the
   multi-word match; does **not** fire on a valid headword (the `hasWord` guard), on
   synonyms, or on dialect variants; emits `expected` for autofix; respects the skip mask
   (no fire inside code fences); honors the confidence threshold.
3. **Wordlist data-integrity census** — counts variant→canonical collisions across all
   3196 entries and asserts the `kg/` module builds without throwing. Standing regression
   guard so future wordlist edits that introduce ambiguity are visible, not silent. No
   wall-clock budget (per CLAUDE.md testing convention).

## Files touched

**New**

- `packages/text-core/src/kg/index.ts`
- `packages/text-core/src/kg/types.ts`
- `packages/text-core/src/kg/graph.ts`
- `packages/text-core/src/kg/graph.test.ts`
- `packages/text-core/src/alupec/rules/variant-correction.ts`
- `packages/text-core/src/alupec/variant-correction.test.ts` (colocated in `src/alupec/`, matching existing rule tests)

**Modified**

- `packages/text-core/src/index.ts` — re-export `kg/` public surface
- `packages/text-core/src/alupec/index.ts` — export `VARIANT_CORRECTION_RULES` and spread it into `ALL_ALUPEC_RULES`

## Open questions

None blocking. Deferred items are captured under Non-Goals.
