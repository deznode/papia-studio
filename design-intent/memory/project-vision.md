# Project Vision

**Author:** Joaquim Costa
**Date:** 2026-01-09
**Last Updated:** 2026-01-10

---

## Overview

Papia Studio is a suite of tools for Cape Verdean Kriolu language preservation. The project aims to preserve and make accessible the Kriolu language through modern speech recognition and translation tools.

**Suite:** Papia Studio — Tools for Cape Verdean Kriolu language preservation

**Modules:**
- **Papia ASR** — "Speak Kriolu. Get text." (Offline speech recognition, Brava dialect)
- **Skrebe** — "Write Kriolu." (English → Kriolu Markdown translation editor)

---

## Products

### Papia ASR — "Speak Kriolu. Get text."
Offline speech recognition for Kriolu audio.

### Skrebe — "Write Kriolu."
English → Kriolu translation editor with Markdown support. Community-friendly, warm and approachable.

**Taglines:**
- "Skrebe — English in, Kriolu out. You stay in control."
- "Skrebe — Draft • Fix • Share"

---

## Target Users

### Primary Users
- **Linguists and Researchers** - Studying Cape Verdean Kriolu, needing accurate transcription tools
- **Kriolu Speakers** - Creating written content from spoken Kriolu
- **Translators** - Converting between English and Kriolu using the Skrebe editor

### Secondary Users
- **Language Learners** - Using transcriptions as learning aids
- **Content Creators** - Producing Kriolu media content

---

## Core Applications

### Papia Desktop (packages/desktop)
**Purpose:** Offline speech-to-text for Kriolu audio

**Key Features:**
- Record or import audio files
- Real-time transcription using local ML models
- No internet connection required
- Platform-aware inference (mlx-whisper on Apple Silicon)

**Technical Stack:**
- Electron + React 19 + Vite
- Python inference server via ZeroMQ
- mlx-community/whisper-large-v3-mlx model

### Skrebe Web (packages/skrebe-web)
**Purpose:** Markdown translation editor for English → Kriolu

**Design Philosophy:** Obsidian Light + Linear — minimal, distraction-free, content-first.

**Key Features:**
- Split view: English source on left, Kriolu Markdown on right
- CodeMirror-based markdown editing (AST-safe)
- ALUPEC orthography linter + auto-fix
- Glossary enforcement (must-use / avoid terms)
- Local-first storage (IndexedDB via Dexie)
- Export to Markdown or `.papia.json` bundles
- Light/dark theme switching

**Technical Stack:**
- Next.js 15 + React 19
- CodeMirror 6 for editing
- Tailwind CSS 4 with OKLCH color system
- Inter + JetBrains Mono fonts

---

## Language Context

### Cape Verdean Kriolu
- Creole language spoken in Cape Verde and diaspora
- Multiple dialects (this project focuses on Brava dialect)
- No standard ASR models exist - using Portuguese as closest approximation
- ALUPEC (Alfabeto Unificado para a Escrita do Cabo-verdiano) orthography

### Technical Challenges
- Limited training data for Kriolu
- Portuguese language token as proxy for Kriolu
- Need for custom fine-tuning (packages/training scaffold)

---

## Project Goals

### Short-term
- [x] Working Electron app with transcription UI
- [x] Python inference server with mlx-whisper
- [x] Skrebe MVP with editor and local storage
- [ ] End-to-end transcription workflow

### Medium-term
- [ ] LoRA fine-tuning for Kriolu accuracy
- [ ] Data pipeline for collecting training samples
- [ ] Skrebe checks pipeline for translation quality

### Long-term
- [ ] Kriolu-specific acoustic model
- [ ] Community contribution platform for training data
- [ ] Mobile applications

---

## Architecture Principles

### Offline-First
All core functionality must work without internet. Cloud features are additive, not required.

### Local Data Ownership
User data stays on device. Export formats must be open and portable.

### Platform Optimization
Use platform-specific optimizations (mlx on Apple Silicon, faster-whisper elsewhere).

### Monorepo Structure
Shared code in `text-core`, clear package boundaries, dual package managers (pnpm + uv).

---

## Success Metrics

- Transcription accuracy on Kriolu test set
- Time from audio to exportable text
- User satisfaction with Skrebe editor workflow
- Community adoption of data contribution

---

## Related Documentation

- [README.md](/README.md) - Project setup and development
- [README-SKREBE.md](/README-SKREBE.md) - Skrebe design document
- [CLAUDE.md](/CLAUDE.md) - AI assistant guidance
- [design-intent/memory/constitution.md](./constitution.md) - Development principles
