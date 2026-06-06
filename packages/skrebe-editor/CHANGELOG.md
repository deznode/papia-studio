# Changelog

All notable changes to `@papia/skrebe-editor` are documented here.
The format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/);
this package follows independent SemVer (release tag `skrebe-editor-vX.Y.Z`).

## [Unreleased]

### Added

- **Wave 1 — seams & scaffold (spec 051):** new `@papia/skrebe-editor` package
  built with tsup (ESM + `.d.ts`); public type surface (`SkrebeEditorProps`,
  `SkrebeEditorHandle`, `EditorViewState`, `FeatureFlags`, `TranslateAdapter` /
  `SuggestAdapter`, `SaveStatus`); pure `mergeGlossaries` / `orderPresets`
  exports relocated Dexie-free from skrebe-web (FR-005); transport-based
  `createTranslateAdapter` / `createSuggestAdapter` behind the `/ai` subpath
  (FR-006); `./styles.css` export stub.
