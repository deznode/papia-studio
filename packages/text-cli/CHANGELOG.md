# Changelog

All notable changes to the `@papia/text-cli` package are documented here.
The format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/);
this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [Unreleased]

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
