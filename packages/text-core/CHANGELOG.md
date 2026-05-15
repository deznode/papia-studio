# Changelog

All notable changes to the `@papia/text-core` package are documented here.
The format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/);
this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [Unreleased]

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
