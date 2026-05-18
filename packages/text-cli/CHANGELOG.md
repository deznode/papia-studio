# Changelog

All notable changes to the `@papia/text-cli` package are documented here.
The format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/);
this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [Unreleased]

## [0.1.4] — 2026-05-17

### Fixed

- **Unicode-aware word boundaries across all ALUPEC rule regexes.** Previously, JavaScript's ASCII-only `\b` caused false positives wherever a rule keyword sat adjacent to a non-ASCII letter. The most visible case from the 2026-05 intro-Python field retrospective: `ALUPEC_TMA_INCONSISTENT` matched the `sa` marker inside `saúdi` because the position between `a` and `ú` qualifies as a `\b` boundary. Same class of bug affected `ka` inside `kachupa` / `Pakaná`, the calque rules (`mas`, `porque`, `não`), and the `AND_CONSISTENCY` candidate scan. Bundled `@papia/text-core` upgrade: `0.1.1` → `0.1.2`.
- **`ALUPEC_DIGRAPH_TX` no longer rewrites brand names.** Tokens like `ChatGPT`, `Chrome`, `Cherokee`, `Chia`, `Chicago`, `Chechen` are now skipped via a small proper-noun allowlist (case-insensitive). Previously, `ChatGPT` was rewritten to `TxatGPT`. The allowlist is exported from `@papia/text-core` so downstream tools (the kriolu-proofread skill, the VS Code extension) can compose against it rather than fork it.

### Notes

- Field retrospective driving these fixes: [`docs/30-research/text-cli-field-retrospective-intro-python-2026-05.md`](../../docs/30-research/text-cli-field-retrospective-intro-python-2026-05.md). The retro also documents P1/P2/P3 follow-ups (ka parenthetical carve-out, NAU_CROSSOVER rule, NPI per-match severity, FUNC_AND consolidation, canonical-form wordlist) — those land in `0.2.0` and `0.3.0`.
- A regression-guard test now bans raw `\b` in rule source files; new rule authors must use `unicodeWord()` / `UNICODE_WORD_BEFORE` / `UNICODE_WORD_AFTER` from `regex-utils.ts`.

## [0.1.3] — 2026-05-15

### Fixed

- `ALUPEC_DIGRAPH_TX` (and sibling `DIGRAPH_DJ` / `LH` / `NH` rules) no longer fire on English/HTML/CSS tokens that happen to contain a trigger digraph but live inside fenced code blocks, inline code spans, HTML/JSX tags, JSX/MDX expressions, or YAML frontmatter. Previously, linting a typical web-foundations Markdown cheatsheet would surface `<meta charset="utf-8">`, `` `charset` ``, and CSS selectors like `li:first-child` inside ` ```css ` fences as ALUPEC errors. The skip-mask infrastructure introduced in spec-038 for the AND-conjunction rules is now shared across the entire rule pipeline. Bundled `@papia/text-core` upgrade: `0.1.0` → `0.1.1`.

### Notes

- In-prose false positives (e.g. an English word in a Markdown heading) are **not** addressed by this fix; the skip-mask design is structural, not semantic. Tracked as separate follow-up work.

## [0.1.2] — 2026-05-15

### Changed

- ALUPEC linter: removed the `ALUPEC_FUNC_I_TO_E` rule (the autofix mapped Kriolu `i` "and" → `e`, which is the copula "is" — a Portuguese-influenced false fix that flipped semantics, e.g. `lé i skrebi` "read **and** write" → `lé e skrebi` "read **is** write"). Replaced with a consistency-first design — see ADR-0013 and spec 038.
- Bundled `@papia/text-core` upgrade brings the three replacement rules into the CLI: `ALUPEC_FUNC_AND_CONSISTENCY` (default-on warning, fires only on intra-document inconsistency between `i`/`e`/`y` for "and"; no autofix, no winner picked), plus `ALUPEC_FUNC_AND_COPULA` and `ALUPEC_FUNC_AND_NP_NUDGE` (info-level, opt-in via `alupec.strictSpec: true` in `papia.config.json`).

### Notes

- Downstream consumers pinned to `@papia/text-cli@^0.1.1` (e.g. the `/skola:kriolu-proofread` skill) automatically pick up the fix on the next `npx` resolution. Reports previously polluted by `ALUPEC_FUNC_I_TO_E` warnings should clear.

## [0.1.1] — 2026-05-12

### Added

- JSON reporter now emits per-diagnostic editor URLs when `--editor=…` or `--editor-url-template=…` is set. Each diagnostic gets an optional `editors: { skrebe?, vscode?, finder?, custom?: string[] }` field. Lets downstream consumers (skola.dev pipeline-app, future LSP, CI gates) read deep-link URLs from JSON without re-implementing the URL builders. The `editors` field is omitted entirely when no editor flags are passed, preserving byte-identical output for existing JSON consumers.
- `--editor` flag now applies to `--reporter=json` (previously markdown-only).

### Changed

- `papia lint --reporter=json --editor=…` no longer emits the "editor flags have no effect" warning (it now has effect). Pretty reporter still warns.

## [0.1.0] — 2026-05-12

First public npm release — [`@papia/text-cli`](https://www.npmjs.com/package/@papia/text-cli).

### Added

- `papia lint` — flag ALUPEC orthography violations in a Cape Verdean Kriolu Markdown file or stdin stream. Reporters: `pretty` (eslint-style, default), `json`, `markdown`, `template`. Exit codes: `0` clean, `1` violations, `2` runtime error.
- `papia fix` — apply auto-fixable ALUPEC corrections; `--write` rewrites files in place. Exit codes: `0` clean pass, `1` unfixable violations remain, `2` runtime error or `--write` with stdin.
- `papia suggest` — call an LLM (Gemini via `@papia/llm-core`) for replacement suggestions on each violation. Pretty reporter appends `→ Suggestion: …`; JSON reporter adds `aiSuggestion` per diagnostic.
- Skrebe deep-link emission in the `markdown` reporter via `--editor=skrebe` (named editor registry) and `--editor-url-template=<tpl>` (escape hatch). Implements the Skrebe Deep-Link Contract — see `docs/skrebe/20-architecture/deep-link-contract.md`.
- Configuration walk-up: discovers `papia.config.json` from the input file's directory upward. API key resolution precedence: `apiKey.literal` → `apiKey.envVar` → OS keychain (not implemented in v1) → provider default env var.
- Project-glossary loading via `papia.glossary.json` walk-up; terms stay consistent across CLI, Skrebe, and `vscode-papia`.
- Self-contained ESM bundle via `tsup` with `noExternal: [/^@papia\//]` — installs cleanly outside this monorepo.
