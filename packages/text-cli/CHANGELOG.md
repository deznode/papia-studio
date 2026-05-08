# Changelog

All notable changes to the `@papia/text-cli` package are documented here.
The format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/);
this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [Unreleased]

## [0.1.0] — 2026-05-08

First public npm release.

### Added

- `papia lint` — flag ALUPEC orthography violations in a Cape Verdean Kriolu Markdown file or stdin stream. Pretty (eslint-style) and JSON reporters. Exit codes: `0` clean, `1` violations, `2` runtime error.
- `papia fix` — apply auto-fixable ALUPEC corrections; `--write` for in-place edits when the input is a file path.
- `papia suggest` — call an LLM (Gemini via `@papia/llm-core`) for replacement suggestions on each violation.
- Configuration walk-up: discovers `papia.config.json` from the input file's directory upward; resolves the API key via `resolveApiKey()` precedence (literal > `envVar` > OS keychain > provider default).
- Project-glossary loading via `papia.glossary.json` walk-up (spec 036 W5); folded into `linter.lint()` so terms stay consistent across CLI, Skrebe, and `vscode-papia`.
- Self-contained ESM bundle via `tsup` with `noExternal: [/^@papia\//]` — installs cleanly outside this monorepo.

### Notes

- Implementation shipped in [PR #70](https://github.com/deznode/papia-studio/pull/70) (spec 034) on 2026-05-05; package was held at `private: true` until the npm publish ceremony.
- Project glossary plumbing extended in [PR #74](https://github.com/deznode/papia-studio/pull/74) (spec 036 W5).
