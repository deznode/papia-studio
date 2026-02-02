# Changelog

All notable changes to this project will be documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/).

## [Unreleased]

### Added
- **skrebe-web**: Phase 0 MVP with split-view markdown editor (`fcc0577`)
  - IndexedDB storage with 500ms auto-save
  - Bundle import/export as JSON
  - Playwright e2e acceptance tests
- **skrebe-web**: UI refactor with skrebe-ideate patterns + Phase 1 documentation (`52d9ae8`)
- **skrebe-web**: Version history UI — Phase 1d (`2fa521a`)
- **trust-guards**: ALUPEC linting and quality checks for Skrebe (`353a0c8`)
- **alupec**: Phase 1b word-list-aware ALUPEC rules with unit tests (`88d68a5`)
- **alupec**: Phase 1c TMA consistency and ka negation rules (`dc2e07a`)
- **papia-asr**: Voice recording UI with Kriolu localization (`41ae2e1`)
- **papia-asr**: Refined UI components with Stitch design alignment (`3574e3b`)
- **papia-asr**: Switch UI to English and align with design system (`2da2acb`)
- **data-pipeline**: Extraction quality verification and supplemental words (`0a27220`)
- **text-core**: Shared TypeScript package (`747418f`)
  - Bundle schema v0.2 with source/target split
  - Bundle validation (v0.2 format only)
- **desktop**: Electron + React app with Tailwind CSS 4 (`e43e50c`)
  - Python inference sidecar with ZeroMQ communication
  - Platform-aware transcription (mlx-whisper on Apple Silicon)
- **infrastructure**: pnpm + uv hybrid monorepo scaffold (`bdfc97b`)

### Changed
- Rebrand from `@papia-asr` to `@papia` scope (`2e7d3e5`)
- Migrate to ESLint 9 flat config (`6dc7d1f`)
- **papia-asr**: Simplify UI components and extract shared utilities (`50062c5`)
- **data-pipeline**: Simplify `extract_dictionary` with idiomatic patterns (`87a5ff5`)

### Fixed
- Markdown syntax and document format corrections (`5c69e98`)
- Remove stale migration (`2746e9b`)

### Documentation
- CLAUDE.md with development commands and architecture (`2c9ff33`)
- Phase 1-2 ecosystem research (`9c13be7`)
- Google Stitch wireframes for UI cleanup (`5f35aa7`)
- UI cleanup implementation plan (`91c1620`)
- Reorganize docs structure and add Skrebe execution plan (`e669d6b`)
- Reorganize agents.md into clean architecture spec (`46c10d6`)
- Restructure documentation with Johnny.Decimal convention (`e2b80a0`)
- **skrebe**: Update MVP status — Phase 1 Trust Guards complete (`ea72df2`)
- Align documentation with ADR-0007 web-first architecture (`cc6790d`)
- Mark Phase 1c TMA/negation rules as complete (`59e2dcd`)
- ALUPEC orthography sources reference archive (`0ba6bea`)
- **papia-asr**: UI design spec and implementation plan (`13aba69`)
- **papia-asr**: Stitch UI prompts and generated screens (`b0ad1cf`)
- **papia-asr**: Integrate Stitch design specs with detailed UI requirements (`ab54fef`)
- Consolidate Quick Start and document ALUPEC dictionary flow (`b473f68`)
- Update project status for Papia ASR and Skrebe (`c0aae67`)
- ADR for English labels throughout MVP (`b0a4682`)
- **skrebe**: Quality checks architecture documentation (`696ee45`)
- **papia-asr**: Mark all tasks complete and add deprecation note (`bd50439`)
- Docling research notes (`11b9036`)
