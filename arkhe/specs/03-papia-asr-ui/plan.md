# Papia ASR UI Implementation Plan

**Spec:** 03-papia-asr-ui
**Created:** 2026-02-01
**Architecture:** Phased (per design docs)

---

## Overview

Implement the `/papia` route for voice recording and transcription, following the phased approach from the UI design docs. Backend first (FastAPI), then core UI, visual feedback, and finally error handling with accessibility.

---

## Technical Architecture

### Component Structure

```
packages/skrebe-web/src/
├── app/papia/
│   └── page.tsx                    # Main route
├── components/papia/
│   ├── RecordingInterface.tsx      # Container component
│   ├── RecordButton.tsx            # 6-state button (FR-002)
│   ├── AudioVisualizer.tsx         # Waveform display (FR-003)
│   ├── TranscriptPanel.tsx         # Results + actions (FR-007)
│   ├── BackendToggle.tsx           # Local/Cloud switch (FR-006)
│   ├── RecordingTimer.tsx          # Duration display (FR-004)
│   └── ErrorState.tsx              # Error handling UI (FR-008)
├── hooks/
│   ├── useAudioRecorder.ts         # MediaRecorder wrapper (FR-001)
│   ├── useTranscribe.ts            # API client (FR-005)
│   └── useAudioAnalysis.ts         # Web Audio API (FR-003)
└── lib/asr/
    ├── config.ts                   # Backend URL resolution
    └── types.ts                    # TypeScript interfaces

packages/inference/src/
├── http_server.py                  # FastAPI server (NEW)
└── transcriber.py                  # Add transcribe_bytes() (ENHANCE)
```

### Data Flow

```
User clicks Record
    │
    ▼
useAudioRecorder (MediaRecorder API)
    │
    ├── [recording] ──> useAudioAnalysis ──> AudioVisualizer
    │                                        RecordingTimer
    ▼
User clicks Stop
    │
    ▼
useTranscribe (HTTP POST)
    │
    ├── [local]  ──> localhost:8000/api/transcribe
    │                    └── transcriber.transcribe_bytes()
    │
    └── [cloud]  ──> Modal HTTPS endpoint (future)
    │
    ▼
TranscriptPanel displays result
    ├── Copy to clipboard
    ├── Download audio
    └── Try again
```

### Key Files

| File | Purpose |
|------|---------|
| `packages/inference/src/http_server.py` | FastAPI server with CORS |
| `packages/inference/src/transcriber.py` | Add `transcribe_bytes()` |
| `packages/skrebe-web/src/app/papia/page.tsx` | Route entry point |
| `packages/skrebe-web/src/hooks/useAudioRecorder.ts` | MediaRecorder wrapper |
| `packages/skrebe-web/src/hooks/useTranscribe.ts` | API client |
| `packages/skrebe-web/src/components/papia/RecordButton.tsx` | 6-state button |

---

## Implementation Phases

### Phase 1a: Backend (FastAPI)

1. Add FastAPI, uvicorn, python-multipart to `pyproject.toml`
2. Create `http_server.py` with:
   - `POST /api/transcribe` - Accept audio file, return JSON transcript
   - `GET /api/health` - Server status + model info
   - CORS middleware for localhost:3001
3. Add `transcribe_bytes(audio: bytes, format: str)` to `transcriber.py`
4. Test with curl:
   ```bash
   uv run python -m src.http_server
   curl -X POST localhost:8000/api/transcribe -F "audio=@test.wav"
   ```

**Verification:**
- [ ] Server starts on port 8000
- [ ] Health endpoint returns model info
- [ ] Transcribe endpoint returns JSON

### Phase 1b: Frontend Core

1. Create `/papia` route with layout (header, main content)
2. Create `useAudioRecorder` hook:
   - Request microphone permission
   - Start/stop MediaRecorder
   - Return audio blob
3. Create `useTranscribe` hook:
   - POST audio to backend
   - Return transcript or error
4. Create `RecordButton` with 6 states (use state machine pattern from `useAutosave`)
5. Create `TranscriptPanel` with Copy/Download/Try Again
6. Create `lib/asr/config.ts` for backend URL resolution
7. Create `lib/asr/types.ts` for TypeScript interfaces

**Verification:**
- [ ] `/papia` route loads at localhost:3001/papia
- [ ] Click record -> speak -> stop -> transcript appears
- [ ] Copy button works

### Phase 1c: Visual Feedback

1. Create `useAudioAnalysis` hook (Web Audio API AnalyserNode)
2. Create `AudioVisualizer` component with frequency bars
3. Create `RecordingTimer` component (0:00 format)
4. Add pulse animation to RecordButton (recording state)
5. Add `prefers-reduced-motion` support

**Verification:**
- [ ] Waveform animates during recording
- [ ] Timer counts up during recording
- [ ] Pulse animation works (and respects reduced motion)

### Phase 1d: Error Handling & Accessibility

1. Create `ErrorState` component with 3 variants:
   - Mic permission denied
   - Backend unavailable
   - Processing failed
2. Create `BackendToggle` component (Local/Cloud)
3. Add ARIA labels to all interactive elements
4. Add `aria-live` regions for status announcements
5. Add keyboard shortcuts (Space/Enter, Esc)
6. Test with VoiceOver
7. Mobile responsive testing

**Verification:**
- [ ] Error states display correctly
- [ ] Space/Enter starts/stops recording
- [ ] Esc cancels recording
- [ ] Screen reader announces state changes
- [ ] Mobile layout is usable

---

## Dependencies & Risks

### Dependencies

**Python (add to pyproject.toml):**
- `fastapi>=0.115.0`
- `uvicorn[standard]>=0.34.0`
- `python-multipart>=0.0.20`

**Already installed:**
- `mlx-whisper` (Apple Silicon)
- `faster-whisper` (CUDA/CPU fallback)

**Browser APIs (no install):**
- MediaRecorder API
- Web Audio API (AnalyserNode)

### Risks

| Risk | Mitigation |
|------|------------|
| MediaRecorder format incompatible with Whisper | Test webm/opus and wav, fallback to wav |
| iOS Safari MediaRecorder issues | Test on real device, document limitations |
| CORS issues with localhost | Configure FastAPI CORSMiddleware properly |
| Large audio files slow to upload | Consider chunked upload for long recordings |

---

## Decision Rationale

**Selected Approach:** Phased (per design docs)

**Alternatives Considered:**
1. Vertical Slice - Faster demo but deviates from design docs
2. Backend-First - Good separation but delays visual progress

**Key Factors:**
- Design docs already define phases 1a-1d with clear boundaries
- Each phase produces testable, shippable increment
- Verification checklist in design docs aligns with phases
- Backend first (1a) de-risks integration early
