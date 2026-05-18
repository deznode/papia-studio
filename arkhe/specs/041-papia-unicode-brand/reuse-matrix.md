# Reuse Matrix — 041-papia-unicode-brand

Existing-system analysis performed in `/core:discuss` and Phase 0 grep sweep.

## `\b` regex sites inventoried in `packages/text-core/src/alupec/rules/`

| File                       | Site                                                          | Pattern                                                               | Risk                                                                                                                          |
| -------------------------- | ------------------------------------------------------------- | --------------------------------------------------------------------- | ----------------------------------------------------------------------------------------------------------------------------- |
| `tma-consistency.ts:76`    | `new RegExp(\`\\b${escapedMarker}\\b\`, "gi")`                | All TMA markers (sa, ta, sata, sa ta, sta, sta ta, sta na, ata, tita) | **Confirmed false positive** — `sa` inside `saúdi`                                                                            |
| `ka-negation.ts:52`        | `/\bka\b/i.test(sentence.text)`                               | NPI-concord sentence-level guard                                      | Theoretical FP — `ka` adjacent to non-ASCII letter would skip NPI flag                                                        |
| `ka-negation.ts:55`        | `new RegExp(\`\\b${npi}\\b\`, 'gi')`                          | NPI list (ningen, nada, nunka, ninhun)                                | Theoretical FP — same `\b` issue                                                                                              |
| `ka-negation.ts:93`        | `/\bka\b/gi`                                                  | ka-position scan                                                      | Theoretical FP                                                                                                                |
| `calques.ts:24`            | `/\bmas\b/gi`                                                 | calque `mas`                                                          | Theoretical FP                                                                                                                |
| `calques.ts:39`            | `/\b(porque\|porkê)\b/gi`                                     | calque `porque`                                                       | Theoretical FP — note `ê` not affected since `\b` already separates ASCII from non-ASCII                                      |
| `calques.ts:57`            | `/\b(não\|nao)\b/gi`                                          | calque `não`                                                          | Theoretical FP — `não` starts with non-ASCII; `\b` wraps an ASCII region                                                      |
| `digraphs.ts:37,64,88,111` | `/\bch.../`, `/\bj.../`, `/\b\w*l[iy].../`, `/\b\w*n[iy].../` | digraph candidate regexes                                             | Lower risk (digraph rules already wordlist-filtered or document-onset only); leave as-is for 0.1.4 unless trivially adaptable |
| `function-words.ts:86,102` | `/\b[iIeEyY]\b/`, `/\b([iIeEyY])\b/g`                         | AND-consistency candidate scan                                        | Theoretical FP at edges; conservative tokenizer downstream already handles edge cases                                         |

`phonology.ts` uses `new RegExp` but no `\b` — out of scope.

## Helper to introduce

`packages/text-core/src/alupec/regex-utils.ts` (new) — exports:

- `unicodeWord(escapedMarker: string): string` — returns the regex source fragment `(?<![\\p{L}\\p{N}_])${escapedMarker}(?![\\p{L}\\p{N}_])`.
- Callers compose with the `u` flag: `new RegExp(unicodeWord(escaped), "giu")`.

Centralizing in one helper means future rule authors can't reintroduce the bug, and the regression guard test only needs to allow `\b` in raw literals if the file imports `unicodeWord` (cheaper: just ban `\\b` in `new RegExp` template strings inside `rules/`).

## CH_TO_TX brand allowlist

| Decision                                                                                                                                                                  | Rationale                                                                                              |
| ------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------ |
| **CREATE** `packages/text-core/src/alupec/proper-nouns.ts`                                                                                                                | Nothing like this exists. The wordlist is descriptive, not a brand list.                               |
| Shape: `Set<string>` of lowercase entries + `isProperNoun(token: string): boolean`                                                                                        | Case-insensitive; works for whichever capitalization the author uses.                                  |
| Seed: `chatgpt`, `chrome`, `cherokee`, `chia`, `chicago`, `chechen`                                                                                                       | From retro recommendation.                                                                             |
| Integration: `CH_TO_TX_RULE` gains a `validate` function (replacing pure `pattern`) that runs the regex and skips matches whose surrounding token is a known proper noun. | Pattern-only rule can't do contextual checks. Linter pipeline already supports `validate`-based rules. |

## REUSE / ENHANCE / CREATE

| Component                                                | Classification    | Why                                                                                                                                                              |
| -------------------------------------------------------- | ----------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `packages/text-core/src/alupec/rules/tma-consistency.ts` | ENHANCE           | Replace one `new RegExp` site with `unicodeWord` call                                                                                                            |
| `packages/text-core/src/alupec/rules/ka-negation.ts`     | ENHANCE           | Replace 3 sites with `unicodeWord` (or equivalent literal regex with Unicode lookarounds)                                                                        |
| `packages/text-core/src/alupec/rules/calques.ts`         | ENHANCE           | Replace 3 pattern-only rules — must keep pattern-rule shape, so use literal Unicode-aware regex with `u` flag                                                    |
| `packages/text-core/src/alupec/rules/function-words.ts`  | ENHANCE           | Replace 2 sites                                                                                                                                                  |
| `packages/text-core/src/alupec/rules/digraphs.ts`        | ENHANCE (partial) | Only `CH_TO_TX_RULE` is upgraded to use allowlist + Unicode boundary. The other 3 digraph rules already do wordlist filtering downstream; defer the sweep.       |
| `packages/text-core/src/alupec/regex-utils.ts`           | CREATE            | New helper (≤30 LOC)                                                                                                                                             |
| `packages/text-core/src/alupec/proper-nouns.ts`          | CREATE            | New allowlist module (≤40 LOC)                                                                                                                                   |
| Regression guard test                                    | CREATE            | `packages/text-core/test/no-ascii-boundary-in-rules.test.ts` — fails if any `rules/*.ts` contains the byte sequence `\\b` inside a `new RegExp` template literal |

## Integration points (no changes needed)

- Linter pipeline in `packages/text-core/src/alupec/linter.ts` already dispatches `pattern` and `validate` rules; converting CH_TO_TX from pattern→validate is a same-interface swap.
- CHANGELOG: `packages/text-cli/CHANGELOG.md` (and `packages/text-core/CHANGELOG.md` if it exists).
