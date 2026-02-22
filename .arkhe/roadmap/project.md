# Project Overview

## Identity

**Papia Studio** is a suite of tools for Cape Verdean Kriolu language preservation.

- **Skrebe**: Markdown translation editor for English to Kriolu (ALUPEC orthography)
- **Papia ASR**: Offline speech recognition for Kriolu (Brava dialect)

## Personas

### Primary: Kriolu Translator
- Bilingual English/Kriolu speaker
- Translates educational, cultural, or community content into Kriolu
- Needs ALUPEC orthography enforcement and glossary consistency
- Desktop-first workflow, comfortable with keyboard shortcuts

### Secondary: Language Researcher
- Studies Kriolu linguistics or dialectal variation
- Uses ASR to transcribe spoken Kriolu for analysis
- Needs accurate transcription with dialect awareness

## Domain

- **Language**: Cape Verdean Kriolu (ISO 639-3: kea)
- **Orthography**: ALUPEC (Alfabeto Unificado para a Escrita do Cabo-verdiano)
- **Dialect focus**: Sotavento (especially Brava) for MVP
- **Source language**: English (translation direction: EN -> KEA)
- **LLM proxy language**: Portuguese (pt) used as closest match for Whisper ASR

## Constraints

- **Single-user, local-first**: No accounts, no server sync for MVP
- **IndexedDB storage**: Via Dexie, with `.papia.json` export for portability
- **Web-first**: Per ADR-0007, Electron desktop is deprioritized
- **ALUPEC non-negotiable**: Orthography linting is always enforced
- **Markdown integrity**: Edits must never break Markdown structure

## Phases

| Phase | Name | Status |
|-------|------|--------|
| 0 | Bundle + Editor | Done |
| 1a-e | Trust Guards (ALUPEC, glossary, preservation, UX) | Done |
| 2 | Suggestions + Versions + Segment Approvals | Done |
| 3a | UX Polish | Done |
| 3b | Deploy to Fly.io | Done |
| ASR Phase 1 | Local FastAPI + Web UI | Partial |
| ASR Phase 2 | Cloud Inference (Modal) + Backend Toggle | Not Started |
| ASR Phase 3 | ASR Polish & Deploy | Not Started |
| 4 | Translation Memory + Eval Harness | Not Started |
