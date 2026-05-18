# @papia/text-cli 0.1.4 — Implementation Plan

**Spec:** 041-papia-unicode-brand
**Status:** Implemented (2026-05-17)
**Created:** 2026-05-17

---

## Selected Approach

**Pragmatic balance**: small surface-area changes, prefer same-interface swaps over new abstractions, ban the bug pattern with a single regression-guard test, and ship in one wave.

---

## Components

### 1. `packages/text-core/src/alupec/regex-utils.ts` (NEW, ~30 LOC)

```ts
/**
 * Unicode-aware word-boundary helper for ALUPEC rule regexes.
 *
 * JavaScript's `\b` only recognizes `[A-Za-z0-9_]` as word characters, so
 * `\bsa\b` matches the `sa` inside `saúdi` (the position between `a` and `ú`
 * qualifies as a boundary). This helper emits `\p{L}\p{N}_` lookarounds that
 * give true Unicode word-boundary semantics — provided the resulting RegExp
 * is built with the `u` flag.
 *
 * Usage:
 *   const pattern = new RegExp(unicodeWord(escapedMarker), "giu");
 *   const literal = new RegExp(unicodeWord("ka"), "giu");
 *
 * Static `pattern` rules can inline the same lookaround pattern with the `u`
 * flag (see calques.ts, digraphs.ts).
 */
export function unicodeWord(escapedSource: string): string {
  return `(?<![\\p{L}\\p{N}_])${escapedSource}(?![\\p{L}\\p{N}_])`;
}
```

- **Internal-only** (not exported from `alupec/index.ts`).
- Centralizing the pattern in one helper keeps the regression-guard test cheap (just ban `\b` in `rules/*.ts`).

### 2. `packages/text-core/src/alupec/proper-nouns.ts` (NEW, ~40 LOC)

```ts
/**
 * Brand and proper-noun allowlist consulted by rules that would otherwise
 * misfire on capitalized foreign tokens (e.g. CH_TO_TX flagging `ChatGPT`).
 *
 * Entries are lowercase; lookup is case-insensitive.
 */
export const PROPER_NOUNS: ReadonlySet<string> = new Set([
  "chatgpt",
  "chrome",
  "cherokee",
  "chia",
  "chicago",
  "chechen",
]);

export function isProperNoun(token: string): boolean {
  return PROPER_NOUNS.has(token.toLowerCase());
}
```

- **Exported** from `alupec/index.ts` so downstream tools (the kriolu-proofread skill, future VS Code extension) can compose against it.

### 3. Rule edits (5 files)

| File                          | Sites                                              | Change                                                                                                                  |
| ----------------------------- | -------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------- |
| `tma-consistency.ts:76`       | 1 dynamic regex                                    | Swap to `new RegExp(unicodeWord(escapedMarker), "giu")`                                                                 |
| `ka-negation.ts:52, 55, 93`   | 3 sites (2 literal `/\bka\b/`, 1 dynamic NPI loop) | Replace literals with `new RegExp(unicodeWord("ka"), "iu")`; NPI loop uses `unicodeWord(npi)`                           |
| `calques.ts:24, 39, 57`       | 3 static `pattern` rules                           | Inline `(?<![\p{L}\p{N}_])(…)(?![\p{L}\p{N}_])` with `u` flag                                                           |
| `function-words.ts:86, 102`   | 2 literal regexes                                  | Same inline treatment + `u` flag                                                                                        |
| `digraphs.ts:37, 64, 88, 111` | 4 static patterns                                  | Same inline treatment + `u` flag. `CH_TO_TX_RULE` additionally converts to `validate`-based and consults `isProperNoun` |

### 4. CH_TO_TX rule body (in `digraphs.ts`)

Before:

```ts
export const CH_TO_TX_RULE: ALUPECRule = {
  // ...
  pattern: /\bch(?=[aeiouáéíóú])/gi,
};
```

After: the rule becomes a `validate`-based rule that runs the Unicode-aware pattern itself and consults `isProperNoun` on the surrounding full word, skipping any match that lands inside a known brand.

`getFullWord` already exists in `linter.ts:37` — extract to a shared helper module (`alupec/word-utils.ts`) or duplicate the 6-line function inside `digraphs.ts`. **Decision:** extract to `alupec/word-utils.ts` (used by both `linter.ts` and `digraphs.ts`). Cleaner than duplication; ~10 LOC module.

### 5. Regression-guard test

`packages/text-core/src/alupec/rules/no-ascii-boundary.test.ts` (NEW)

Reads every `.ts` file under `rules/` (excluding `.test.ts` siblings), strips line comments, and scans for `\b` byte sequences in regex sources. Fails with a message naming the offending file/line and pointing at `regex-utils.ts::unicodeWord`.

Note: lives **inside** `rules/` so the directory scan finds itself; the test file's `.test.ts` suffix excludes it from the scan loop.

### 6. Version bumps & CHANGELOGs

- `packages/text-cli/package.json`: `0.1.3` → `0.1.4`
- `packages/text-core/package.json`: `0.1.1` → `0.1.2`
- `packages/text-cli/CHANGELOG.md`: new `## [0.1.4] — 2026-05-17` section
- `packages/text-core/CHANGELOG.md`: new `## [0.1.2] — 2026-05-17` section

### 7. Corpus re-run

After the build succeeds, lint each `.mdx` file under `skola-research/topics/intro-python/drafts/lessons/` using the freshly built CLI, aggregate by ruleId, compare to the retro baseline (39 errors / 134 warnings), and capture in `arkhe/specs/041-papia-unicode-brand/corpus-rerun.md`.

---

## Data flow

```
Linter pipeline (unchanged)
        │
        ├─ pattern rules → regex match → matches (now Unicode-aware)
        │
        └─ validate rules → rule.validate(text, ctx)
                              ├─ CH_TO_TX_RULE.validate → match + isProperNoun filter → matches
                              ├─ TMA_CONSISTENCY_RULE.validate → uses unicodeWord(marker) internally
                              └─ NPI / KA_POS rules → uses unicodeWord internally
```

The skip-mask pipeline and `RuleMatch` shape do not change.

---

## Implementation phases (one wave, sequenced)

| #   | Step                                                                                    | Files                                                 |
| --- | --------------------------------------------------------------------------------------- | ----------------------------------------------------- |
| 1   | Create `regex-utils.ts` + unit tests                                                    | `regex-utils.ts`, `regex-utils.test.ts`               |
| 2   | Create `proper-nouns.ts` + unit tests, export from `index.ts`                           | `proper-nouns.ts`, `proper-nouns.test.ts`, `index.ts` |
| 3   | Create `word-utils.ts` (extract `getFullWord`), update `linter.ts` to import            | `word-utils.ts`, `linter.ts`                          |
| 4   | Sweep `\b` in `tma-consistency.ts`, `ka-negation.ts`, `calques.ts`, `function-words.ts` | 4 files                                               |
| 5   | Update `digraphs.ts`: Unicode sweep + CH_TO_TX `validate` + allowlist integration       | `digraphs.ts`                                         |
| 6   | Add CH_TO_TX brand allowlist tests (positive + negative cases for each seed brand)      | `digraphs.test.ts` (new or extend existing)           |
| 7   | Add regression-guard test                                                               | `rules/no-ascii-boundary.test.ts`                     |
| 8   | Run `pnpm test:core`; fix any regressions                                               | —                                                     |
| 9   | Bump versions in both `package.json`s, write CHANGELOG entries                          | 4 files                                               |
| 10  | Build text-cli, run corpus re-run, write `corpus-rerun.md`                              | `corpus-rerun.md`                                     |

---

## Risks & mitigations

| Risk                                                      | Mitigation                                                                                                                      |
| --------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------- |
| Lookarounds + `u` flag are slightly slower than `\b`      | Negligible on real corpora (<2s for 32 files); no perf gate needed                                                              |
| `getFullWord` extraction touches `linter.ts` (a hot file) | Pure refactor — same function, same callers; covered by existing linter tests                                                   |
| Regression-guard test self-greps and may flag itself      | Test file ends in `.test.ts` and is excluded from the scan loop                                                                 |
| CH_TO_TX `validate` swap changes a public-shaped rule     | `pattern` field stays implicit in the type (`validate` takes precedence); no consumer code depends on the rule's internal regex |
| Brand allowlist seed misses brands in other corpora       | Out of scope for 0.1.4; downstream tools (kriolu-proofread skill, VS Code) compose against `PROPER_NOUNS` to extend             |
| Re-run shows error count > 32                             | Investigate before tagging 0.1.4; the FR-007 acceptance criterion is the gate                                                   |

---

## Out of scope (deferred)

- ka parenthetical carve-out → 0.2.0
- NAU_CROSSOVER rule → 0.2.0 (also requires `--dialect=sotavento` CLI flag)
- NPI per-match severity → 0.2.0 (requires extending `RuleMatch` type)
- FUNC_AND consolidation → 0.2.0
- Canonical-form wordlist + `funsiona` seed → 0.3.0
- kriolu-proofread skill companion changes → separate session (different repo)
