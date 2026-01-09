# Changelog

All notable changes to this project will be documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/).

## [Unreleased]

### Added
- **skrebe-web**: Phase 0 MVP with split-view markdown editor
  - IndexedDB storage with 500ms auto-save
  - Bundle import/export as JSON
  - Playwright e2e acceptance tests
- **text-core**: Shared TypeScript package
  - Bundle schema v0.2 with source/target split
  - Bundle validation (v0.2 format only)
- **desktop**: Electron + React app with Tailwind CSS 4
  - Python inference sidecar with ZeroMQ communication
  - Platform-aware transcription (mlx-whisper on Apple Silicon)
- **infrastructure**: pnpm + uv hybrid monorepo setup

### Changed
- Reorganized docs structure with Skrebe execution plan
- Updated .gitignore with Playwright patterns

### Documentation
- CLAUDE.md with development commands and architecture
- Design-intent project structure and specs
- Google Stitch wireframes for UI cleanup
- Phase 1-2 ecosystem research
