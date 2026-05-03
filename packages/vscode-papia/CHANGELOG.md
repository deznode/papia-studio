# Changelog

All notable changes to the `vscode-papia` extension are documented here.
The format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/);
this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [Unreleased]

## [0.1.0] — 2026-05-02

Initial sideload release (ADR-0012 Phase 2).

### Added

- Inline ALUPEC linting on `.md` and `.mdx` files (debounced 300ms).
- Quick-fix code actions:
  - Engine-level fixes (deterministic replacements).
  - LLM-backed `Suggest Replacement` (Google Gemini, opt-in).
- Commands:
  - `ALUPEC: Lint Active File`
  - `ALUPEC: Lint Workspace` (FR-7, parallel with cancellation).
  - `ALUPEC: Fix All in Active File` (atomic undo).
  - `ALUPEC: Suggest Replacement`.
  - `ALUPEC: Select Dialect`.
  - `ALUPEC: Open papia.config.json`.
- Status bar: `ALUPEC: N errors, M warnings · {dialect} · {source}` for `.md`/`.mdx` editors.
- Settings: `alupec.{configPath, debounceMs, treatWarningsAsErrors, enableLLMSuggest, dialect, lintWorkspaceConcurrency}`.
- `papia.config.json` discovery (workspace root) + override path setting.
- API-key resolution via env var or config file.

### Notes

- Sideload only via `.vsix` from GitHub Releases. Not on Marketplace.
- Bundled with esbuild (`format: cjs`, `target: node18`); `vscode` API external.
