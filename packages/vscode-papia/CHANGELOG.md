# Changelog

All notable changes to the `vscode-papia` extension are documented here.
The format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/);
this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [Unreleased]

## [0.2.0] — 2026-05-03

Kriolu detection gate (spec 032).

### Breaking

- Linting is now scoped to documents marked as Kriolu. By default the extension is **silent** on Markdown/MDX files with no Kriolu marker, so users editing English/Portuguese docs in mixed-language repos no longer see ALUPEC diagnostics.
- A document is treated as Kriolu when **any** of the following is true:
  - filename matches `*.kea.{md,mdx}` or `kea.{md,mdx}` (e.g., `intro.kea.md`, `kea.mdx`),
  - YAML frontmatter contains `language: kea` (alias: `lang: kea`),
  - the new setting `alupec.detectKriolu` is `"always"`.
- **Migration:** to restore v0.1.0 behavior in a Kriolu-only workspace, set `"alupec.detectKriolu": "always"` in workspace settings. Alternatively, add `language: kea` frontmatter to existing files or rename them to `*.kea.{md,mdx}`.

### Added

- New setting `alupec.detectKriolu`: `"auto" | "always" | "never"` (default `"auto"`). Controls how the extension decides whether to lint a document.
- `ALUPEC: Lint Workspace` summary now reports the count of files skipped because they were not detected as Kriolu (e.g., `Linted 12/30 Kriolu files, 18 skipped non-Kriolu`).
- Companion workspace package `@papia/cspell-kea` ships a CSpell-compatible Kriolu dictionary generated from the `@papia/text-core` ALUPEC wordlist. Add it to your `.cspell.json` to silence false positives from `streetsidesoftware.code-spell-checker` on Kriolu prose.

### Changed

- The status bar item is now hidden for Markdown/MDX documents that aren't detected as Kriolu in `auto` mode (instead of showing zero-count counts).

### Fixed

- `ALUPEC: Suggest Replacement` now drift-guards the apply step: if the document text at the original range no longer matches the flagged word when the user picks a suggestion, the edit is skipped and a hint is surfaced. Previously a racing edit (e.g. another quick-fix applied during the LLM call) could land the picked replacement at a stale offset and corrupt unrelated content.

## [0.1.0] — 2026-05-03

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
- Status bar (compact): `ALUPEC $(check)` when clean / `ALUPEC $(error) N $(warning) M` with issues, for `.md`/`.mdx` editors. Full counts, dialect, and config source surface in the hover tooltip.
- Settings: `alupec.{configPath, debounceMs, treatWarningsAsErrors, enableLLMSuggest, dialect, lintWorkspaceConcurrency}`.
- `papia.config.json` discovery (workspace root) + override path setting.
- API-key resolution via env var or config file.

### Notes

- Sideload only via `.vsix` from GitHub Releases. Not on Marketplace.
- License: `UNLICENSED`. Source available via the repository; the VSIX is sideload-only and the parent monorepo carries no LICENSE file. `vsce` emits an informational `LICENSE not found` warning on package — accepted for v0.
- Bundled with esbuild (`format: cjs`, `target: node18`); `vscode` API external.
