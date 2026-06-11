# Changelog

All notable changes to the `@papia/text-core` package are documented here.
The format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/);
this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [Unreleased]

### Changed

- **`ALUPEC_NEGATION_NPI` (`validateNpiConcord`) scoped to negative arguments** (spec `053-alupec-npi-concord-carveouts`). The rule no longer treats all four NPIs identically. `ningen`/`nada`/`ninhun` remain negative _arguments_ requiring strict `ka` concord (incl. preverbal subjects — unchanged). Two always-on bugfixes: a `sen`/`sem` ("without") token now licenses a following NPI in the same clause (`Sen instala nada` → clean, FR-001), and an NPI enclosed in a parenthetical gloss list (`(vazi, zeru, nada)`) is no longer flagged (FR-002). The `sen`/`sem` licenser is scoped so a code-call boundary (`sem list(), nada …`) still flags the real preverbal-subject error.
- **`nunka` recategorized from a strict-concord argument to a negative adverb** (FR-003 — **behavior change**). Bare `nunka` in imperatives and elliptical contrasts (`Nunka skexi …`, `senpri X, nunka Y`) is now exempt (no diagnostic). Preverbal `nunka` + finite clause without `ka` (`ma nunka txiga`, `bo nunka más ta skrebe`) downgrades from `error` → `warning` via the single `ADVERB_NPI_SEVERITY` constant (OQ-2 ruling; flip to `error` to restore strict concord). Closes the full 14-FP residual set found in the Skola `intro-python` corpus (evidence commit `9d2b5fa7`).

## [0.3.0] — 2026-06-09

Vocabulary helpers promoted from `vscode-papia` per ADR-0025; superseding ADR-0014's two-file split.

### Added

- **`papia.vocabulary.txt` helpers in the main barrel.** `parseVocabulary`, `serializeVocabulary`, `sortedInsert`, `sortWords`, `vocabularyToUserWordEntries`, plus the `VOCABULARY_FILENAME` / `VOCABULARY_HEADER` constants and `ParsedVocabulary` type. Pure functions, safe for browser bundles. Promoted from `packages/vscode-papia/src/alupec/vocabulary-file.ts` so text-cli, vscode-papia, and skrebe-web all consume the canonical parser instead of forking it.
- **`findVocabularyUp(start)` in `@papia/text-core/node`.** Companion to `findConfigUp`; walks up from `start` toward the filesystem root for the first `papia.vocabulary.txt` match. Same trust-boundary caveat as `findConfigUp` — callers gate workspace trust before honoring the result.
- **`vocabularyToUserWordEntries(parsed): UserWordEntry[]`** maps a parsed vocabulary into the runtime shape the linter's `userWords` suppression path consumes. `source: "imported"`; synthetic `id` (`nanoid`) and `createdAt` per entry.

### Changed

- `src/config/walk-up.ts` internal `walkUp(start, filename)` helper added; `findConfigUp` and `findVocabularyUp` both delegate to it. ADR-0014's "parameterizing is YAGNI" reasoning was time-bound — with two callers the duplication was getting tedious. Public API unchanged.

### Notes

- `papia.dictionary.json` parser and `toUserWordEntries` are kept (deprecated by ADR-0025). The export surface is unchanged; only the canonical recommendation moves. text-cli emits the deprecation warning at load time.

## [0.2.0] — 2026-05-20

Walk-up config discovery promoted from `@papia/text-cli` + NAU skip-mask fix.

### Added

- **`findConfigUp(start: string): string | null`** — new public export from `src/config/walk-up.ts`, exposed via the Node-only `@papia/text-core/node` subpath (`import { findConfigUp } from "@papia/text-core/node"`). The main `@papia/text-core` barrel intentionally does _not_ re-export it because `walk-up.ts` imports `node:fs`, which Turbopack and other strict client bundlers refuse to chunk into browser modules — leaking it through the root barrel would break `next dev` for any `skrebe-web` client component that transitively imports from text-core. The subpath isolation is documented at `src/node.ts` and called out via comments in `src/index.ts` and `src/config/index.ts`. The function walks from `start` toward the filesystem root looking for `papia.config.json`, returning the first hit or `null`. Promoted from `@papia/text-cli/src/config/walk-up.ts` so both the CLI and the VS Code extension share a single discovery primitive. The filename is hard-coded internally — the codebase doesn't currently share walk-up logic across config types (e.g. `papia.glossary.json` has its own hand-rolled duplicate at `packages/text-cli/src/config/load-glossary.ts`), so parameterizing was YAGNI.

### Fixed

- `NAU_CROSSOVER_RULE` (`ALUPEC_NEGATION_NAU_CROSSOVER`) now consults `ctx.skipMask` and no longer fires on `nau` + TMA followers that sit inside fenced code blocks, inline code spans, HTML/JSX tags, JSX/MDX expressions, or YAML frontmatter. Aligns the rule with the contract documented in `types.ts` (`RuleScope`) and the pattern already used by `AND_*` document-scope rules. Two regression tests added in `src/alupec/ka-negation.test.ts` covering fenced and inline code.

## [0.1.2] — 2026-05-17

### Added

- `src/alupec/regex-utils.ts` — `unicodeWord(escapedSource)` plus `UNICODE_WORD_BEFORE` / `UNICODE_WORD_AFTER` constants. Internal helper for rule authors; emits `\p{L}\p{N}_` lookarounds that give true Unicode word-boundary semantics (requires the `u` flag on the resulting `RegExp`). Replaces the ASCII-only `\b` previously used inline across the rule files.
- `src/alupec/proper-nouns.ts` — `PROPER_NOUNS` set and `isProperNoun(token)` helper. Re-exported from `src/alupec/index.ts` so downstream tools can compose against it. Seeded with `ChatGPT`, `Chrome`, `Cherokee`, `Chia`, `Chicago`, `Chechen` from the field-retrospective recommendation.
- `src/alupec/word-utils.ts` — `getFullWord(text, start, end)` extracted from `linter.ts` so both the linter pipeline and individual rules (now `CH_TO_TX_RULE`) can call it without duplication.
- 10 new regression tests in `src/alupec/unicode-boundary-rules.test.ts` pinning the specific FP classes from the 2026-05 intro-Python field retrospective (`saúdi`, `kachupa`, `não` still-flagged, etc.).
- 24 new tests in `src/alupec/digraphs.test.ts` covering the CH_TO_TX brand allowlist (true positives still flagged; brand seeds suppressed in standalone + in-sentence + mixed-case forms).
- Regression-guard test at `src/alupec/rules/no-ascii-boundary.test.ts` that fails CI if any new `\b` byte sequence appears in a `rules/*.ts` source file.

### Fixed

- **All `\b` boundaries in rule regexes replaced with Unicode-aware lookarounds.** Affected: `tma-consistency.ts` (the TMA marker scan; was matching `sa` inside `saúdi`), `ka-negation.ts` (the `ka` test and NPI scan; was matching inside `kachupa` and `Pakaná`), `calques.ts` (`mas`, `porque`, `não`), `function-words.ts` (the AND-conjunction candidate scan), `digraphs.ts` (all four digraph patterns). Behavior change: rules no longer fire spuriously on substrings that sit next to non-ASCII letters.
- **`CH_TO_TX_RULE` converted from pattern-only to validate-based**, consulting `isProperNoun(getFullWord(...))` to skip brand names. Same `id` / `name` / `severity` / `message`; autofix mapping (`ch`/`Ch`/`CH` → `tx`/`Tx`/`TX`) is now computed inline in the rule.

### Notes

- Field retrospective driving these fixes: [`docs/30-research/text-cli-field-retrospective-intro-python-2026-05.md`](../../docs/30-research/text-cli-field-retrospective-intro-python-2026-05.md).
- `regex-utils.ts` is intentionally NOT exported from the public surface — it is an internal authoring helper. `proper-nouns.ts` IS exported because downstream tools compose against it.

## [0.1.1] — 2026-05-15

### Added

- New shared `buildSkipMask(text)` utility at `src/alupec/skip-mask.ts`, re-exported from `src/alupec/index.ts`. Builds a character-indexed boolean overlay marking positions inside fenced code blocks, inline code spans, HTML/JSX tags, JSX/MDX expressions, and YAML frontmatter — the same heuristic previously embedded inside the AND-conjunction rules in `function-words.ts`.
- New `RuleContext` type carrying the shared `skipMask` and `dialect`; passed into every `ALUPECRule.validate` callback by the linter pipeline.

### Changed

- **ALUPEC linter pipeline (`linter.ts`) now applies the shared skip mask to every pattern-based rule at the match-iteration chokepoint**, not just the document-scope AND rules that built their own mask. As a result, the entire `DIGRAPH_*` family (`ALUPEC_DIGRAPH_TX`, `ALUPEC_DIGRAPH_DJ`, `ALUPEC_DIGRAPH_LH`, `ALUPEC_DIGRAPH_NH`) no longer fires on triggers that sit inside fenced code, inline code, HTML/JSX tags, JSX expressions, or YAML frontmatter. Rule struct definitions in `rules/digraphs.ts` are unchanged — the behavior shift is entirely pipeline-side. Downstream impact: English/HTML/CSS tokens like `<meta charset="utf-8">`, `` `charset` ``, or CSS selectors `li:first-child` inside ` ```css ` fences no longer surface as ALUPEC errors.
- `ALUPECRule.validate` signature: `(text, dialect?)` → `(text, ctx: RuleContext)`. In-package contract change only — `@papia/text-core` is `"private": true` and only consumed inside the monorepo (bundled into `@papia/text-cli` via tsup's `noExternal: [/^@papia\//]`).
- AND-conjunction rules (`AND_CONSISTENCY_RULE`, `AND_COPULA_RULE`, `AND_NP_NUDGE_RULE`) now consume the pipeline-built mask via `ctx.skipMask` instead of building their own. Behavior unchanged; ~370 existing AND tests still green.
- `TMA_CONSISTENCY_RULE.validate` signature migrated to the new `(text, ctx)` shape; reads `ctx.dialect` instead of the prior positional `dialect` argument.

### Tests

- 9 new regression tests under `describe('DIGRAPH rules — skip mask')` covering TX/DJ/LH/NH inside fenced code, inline code, HTML tags, JSX expressions, and YAML frontmatter, plus a positive-control test that asserts TX still fires loud in plain prose.

## [0.1.0] — 2026-05-12

First package version. `@papia/text-core` is `"private": true` and only consumed inside this monorepo — `@papia/text-cli` bundles it via tsup's `noExternal: [/^@papia\//]`.

### Added

- ALUPEC orthography rule engine with pattern-based and document-scope rules, dialect filtering, word-list-aware digraph rules, user dictionary suppression, and a public glossary-fold for source/target document pairs.
