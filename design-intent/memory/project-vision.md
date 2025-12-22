# Project Vision

**Author:** Joaquim Costa
**Created:** 2025-12-21
**Last Updated:** 2025-12-21

---

## Overview

**Papia ASR** is an offline speech recognition system for Cape Verdean Kriolu, focusing initially on the Brava dialect. The project enables Kriolu speakers to transcribe speech locally without relying on cloud services, preserving privacy and enabling use in low-connectivity environments.

---

## Problem Statement

Cape Verdean Kriolu is a minority language with limited support in mainstream speech recognition systems. Existing ASR solutions:
- Don't support Kriolu at all
- Require internet connectivity
- Send voice data to external servers (privacy concerns)
- Use Portuguese models that poorly match Kriolu phonetics

---

## Solution

A desktop application that:
1. **Runs completely offline** - No cloud APIs, no data leaving the device
2. **Uses fine-tuned Whisper** - Adapted for Kriolu through LoRA training
3. **Leverages local hardware** - MLX on Apple Silicon, faster-whisper elsewhere
4. **Provides simple UX** - Record, transcribe, done

---

## Target Users

### Primary: Kriolu Speakers
- Cape Verdean diaspora wanting to transcribe voice notes
- Researchers documenting oral histories
- Content creators producing Kriolu media
- Anyone needing accurate Kriolu transcription

### User Characteristics
- May not be technical users
- Value privacy (voice is personal)
- Need accuracy for their specific dialect
- Appreciate simple, beautiful tools

---

## Key Features

### MVP (Current Phase)
- [ ] Audio recording with visual feedback
- [ ] Real-time transcription display
- [ ] Copy/export transcription text
- [ ] Dark theme UI

### Future
- [ ] Multiple dialect support (Santiago, Santo Antão, etc.)
- [ ] Custom vocabulary/corrections
- [ ] Batch file transcription
- [ ] Integration with productivity tools

---

## Technical Architecture

```
┌─────────────────────────────────────────────┐
│              Electron App                    │
│  ┌───────────────────────────────────────┐  │
│  │         React UI (Renderer)           │  │
│  │  • Recording controls                 │  │
│  │  • Transcription display              │  │
│  │  • Settings                           │  │
│  └───────────────────────────────────────┘  │
│                    │ IPC                     │
│  ┌───────────────────────────────────────┐  │
│  │         Main Process                  │  │
│  │  • Window management                  │  │
│  │  • Python sidecar lifecycle           │  │
│  └───────────────────────────────────────┘  │
└─────────────────────────────────────────────┘
                     │ ZeroMQ (TCP:5555)
┌─────────────────────────────────────────────┐
│           Python Inference Server            │
│  • mlx-whisper (Apple Silicon)              │
│  • faster-whisper (Windows/Linux)           │
│  • Portuguese language token (≈ Kriolu)     │
└─────────────────────────────────────────────┘
```

---

## Design Principles

1. **Privacy First** - All processing happens locally
2. **Simplicity** - One-click recording, minimal configuration
3. **Performance** - Leverage hardware acceleration (Metal, CUDA)
4. **Accessibility** - Usable by non-technical speakers
5. **Beauty** - Polished, modern UI that respects the user

---

## Success Metrics

- **Accuracy:** Word Error Rate competitive with Portuguese models
- **Speed:** Transcription completes within 2x real-time
- **Usability:** Users complete first transcription without help
- **Adoption:** Active users across Cape Verdean communities

---

## Roadmap

### Phase 1: Foundation (Current)
- Electron + React app scaffold
- Python inference server integration
- Basic recording and transcription UI

### Phase 2: Model Training
- Data pipeline for Kriolu audio collection
- LoRA fine-tuning on Whisper
- Model evaluation and iteration

### Phase 3: Polish
- UI/UX refinement based on user feedback
- Performance optimization
- Distribution packaging

### Phase 4: Expansion
- Additional dialects
- Windows/Linux builds
- Community features

---

## Open Questions

- How to source quality Kriolu training data?
- What dialect variations need dedicated models?
- How to handle code-switching (Kriolu ↔ Portuguese)?
- Distribution strategy for reaching Kriolu speakers?

---

## References

- [Whisper](https://github.com/openai/whisper) - Base ASR model
- [MLX](https://github.com/ml-explore/mlx) - Apple Silicon ML framework
- [faster-whisper](https://github.com/guillaumekln/faster-whisper) - CTranslate2 Whisper implementation
