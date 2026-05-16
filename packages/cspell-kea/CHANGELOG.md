# Changelog

All notable changes to the `@papia/cspell-kea` package are documented here.
The format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/);
this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [Unreleased]

## [2.0.2] — 2026-05-14

### Changed

- Publish pipeline migrated from manual `npm publish` (Automation token with 2FA bypass) to npm Trusted Publishing via GitHub Actions OIDC. The published tarball now ships with a signed [provenance attestation](https://docs.npmjs.com/generating-provenance-statements) linking it back to the exact workflow run that produced it. Verify with `npm view @papia/cspell-kea dist`. No functional changes to the dictionary.

## [2.0.1] — 2026-05-14

### Fixed

- README: replaced broken Marketplace URL for `vscode-papia` (extension is sideload-only via GitHub Releases, not on Marketplace yet) with a working GitHub repo link. Without this fix the README displayed on npmjs.com pointed to a 404.

## [2.0.0] — 2026-05-13

First public npm release — `@papia/cspell-kea`.

### Added

- CSpell dictionary for Cape Verdean Kriolu (Kabuverdianu, ISO 639-3 `kea`), generated from `@papia/text-core`'s ALUPEC wordlist. 3267 entries.
- `cspell-ext.json` exposing the `kea` dictionary under the `cspell` extension contract — `import` it from any `.cspell.json` / `cspell.config.yaml` to stop CSpell from flagging valid Kriolu words as misspelled.
- ALUPEC orthography enforcement: entries containing forbidden Portuguese-influenced characters (`ç`, `ã`, `õ`, `ñ`) are excluded by the generator.
- MIT license. Package consumed both internally by `vscode-papia` (Kriolu detection gate, spec 032) and now as a standalone npm dependency.

### Notes

- Version 2.0.0 reflects the underlying wordlist version (v2.0.0 introduced `pos:conj` entries `ku` / `y` / `i` for the spec 038 ALUPEC "and" rule); it is not a breaking change relative to a prior 1.x npm publish (there was none).
- `repository`, `homepage`, and `bugs` fields are intentionally absent from `package.json` for this release because the source repo is still private. They will be restored when `deznode/papia-studio` flips public — see `RELEASING.md`.
