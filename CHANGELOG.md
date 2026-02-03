# Changelog

All notable changes to this project will be documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [Unreleased]

## [0.1.0] - 2026-02-02

Initial release of Papia Studio — a suite of tools for Cape Verdean Kriolu language preservation.

### Added

#### Skrebe (Translation Editor)
- Phase 0 MVP with split-view markdown editor ([#1](../../pull/1))
  - IndexedDB storage with 500ms auto-save
  - Bundle import/export as JSON
  - Playwright e2e acceptance tests
- UI refactor with skrebe-ideate patterns + Phase 1 documentation
- ALUPEC linting and quality checks (trust guards) ([#3](../../pull/3))
- Word-list-aware ALUPEC rules with unit tests ([#4](../../pull/4))
- TMA consistency and "ka" negation rules ([#6](../../pull/6))
- Version history UI for document revisions
- MVP enhancement sprint with 18 completed tasks ([#8](../../pull/8))

#### Papia ASR (Speech Recognition)
- Voice recording UI with Kriolu localization
- Refined UI components with Stitch design alignment
- English UI with design system integration
- Web-first hybrid architecture (ADR-0007)

#### Data Pipeline
- Extraction quality verification and supplemental words
- Dictionary extraction utilities

#### Core Infrastructure
- Electron + Python monorepo scaffold with pnpm + uv hybrid workspace
- skrebe-web Next.js app (port 3001)
- text-core shared TypeScript package
  - Bundle schema v0.2 with source/target split
  - Bundle validation (v0.2 format only)
- Desktop Electron + React app with Tailwind CSS 4
  - Python inference sidecar with ZeroMQ communication
  - Platform-aware transcription (mlx-whisper on Apple Silicon)

#### Design
- Google Stitch wireframes for UI cleanup
- Stitch UI prompts and generated screens

### Changed

- Rebrand from `@papia-asr` to `@papia` scope ([#5](../../pull/5))
- Migrate to ESLint 9 flat config
- Simplify Papia ASR UI components and extract shared utilities
- Simplify data-pipeline `extract_dictionary` with idiomatic patterns

### Fixed

- Markdown syntax and document format corrections
- Remove stale migration

### Documentation

- CLAUDE.md with development commands and architecture
- Phase 1-2 ecosystem research
- Reorganize docs structure and add Skrebe execution plan
- Restructure documentation with Johnny.Decimal convention ([#2](../../pull/2))
- Skrebe MVP status updates — Phase 1 Trust Guards complete
- Align documentation with ADR-0007 web-first architecture
- ALUPEC orthography sources reference archive
- Papia ASR UI design spec and implementation plan
- Integrate Stitch design specs with detailed UI requirements
- Consolidate Quick Start and document ALUPEC dictionary flow
- Project status updates for Papia ASR and Skrebe
- ADR for English labels throughout MVP
- Skrebe quality checks architecture documentation
- Papia ASR task completion and deprecation notes

[Unreleased]: https://github.com/jcosta/papia-studio/compare/v0.1.0...HEAD
[0.1.0]: https://github.com/jcosta/papia-studio/releases/tag/v0.1.0
