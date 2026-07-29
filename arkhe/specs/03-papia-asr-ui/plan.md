# Papia ASR UI Implementation Plan

**Spec:** 03-papia-asr-ui
**Created:** 2026-02-01
**Updated:** 2026-02-01
**Architecture:** Phased (per design docs)

---

## Overview

Implement the `/papia` route for voice recording and transcription, following the phased approach from the UI design docs. Backend first (FastAPI), then core UI, visual feedback, and finally error handling with accessibility.

---

## Design References

**Stitch Exports:** `design-intent/google-stitch/papia-asr/exports/`

| Asset          | File                      | Key Specifications                                                     |
| -------------- | ------------------------- | ---------------------------------------------------------------------- |
| Layout         | `01-layout-papia-asr.png` | Centered 600px max-width, timer + waveform + button + transcript stack |
| Record Button  | `02-record-button.png`    | 6 states, circular 80x80px, specific colors per state                  |
| Visualizer     | `03-audio-visualizer.png` | 12-16 bars, gray idle (#d1d5db), blue recording (#3b82f6)              |
| Transcript     | `04-transcript-panel.png` | "TRASNKRISON" header, ghost action buttons, copy feedback              |
| Backend Toggle | `05-backend-toggle.png`   | Pill segmented control, Local/Cloud with icons                         |
| Error States   | `06-error-states.png`     | Three variants with specific layouts and terminal command              |

---

## Technical Architecture

### Component Structure

```
packages/skrebe-web/src/
├── app/papia/
│   └── page.tsx                    # Main route
├── components/papia/
│   ├── RecordingInterface.tsx      # Container component
│   ├── RecordButton.tsx            # 6-state circular button (FR-002)
│   │   ├── 80x80px, rounded-full
│   │   ├── Ring animation: 2px border with pulse keyframe
│   │   └── Colors: primary (#3b82f6), destructive (#ef4444), warning (#f59e0b), muted (#9ca3af)
│   ├── AudioVisualizer.tsx         # Waveform display (FR-003)
│   │   ├── 12-16 vertical bars, 80px container height
│   │   ├── Idle: gray (#d1d5db), Recording: blue (#3b82f6)
│   │   └── 100ms transitions, prefers-reduced-motion support
│   ├── TranscriptPanel.tsx         # Results + actions (FR-007)
│   │   ├── Card with 12px radius, #e5e7eb border
│   │   ├── "TRASNKRISON" header (Kriolu)
│   │   └── Ghost-style action buttons: Copy, Download, Try Again
│   ├── BackendToggle.tsx           # Local/Cloud switch (FR-006)
│   │   ├── Pill segmented control
│   │   ├── Icons: Server (lucide-react), Cloud (lucide-react)
│   │   └── Sliding indicator with 150ms transform animation
│   ├── RecordingTimer.tsx          # Duration display (FR-004)
│   │   ├── Three-segment layout: ORA | MINUTU | SEGUNDU
│   │   ├── Monospace font: JetBrains Mono
│   │   └── Card containers for each digit pair
│   └── ErrorState.tsx              # Error handling UI (FR-008)
│       ├── Three variants: mic-denied, server-unavailable, processing-failed
│       ├── Dismissible X button
│       └── Terminal command code block for server start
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
    ├── [recording] ──> useAudioAnalysis ──> AudioVisualizer (blue bars)
    │                                        RecordingTimer (ORA:MINUTU:SEGUNDU)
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
    ├── "TRASNKRISON" header
    ├── Copy to clipboard (with "Copied!" feedback)
    ├── Download audio
    └── Try again
```

### Key Files

| File                                                        | Purpose                  |
| ----------------------------------------------------------- | ------------------------ |
| `packages/inference/src/http_server.py`                     | FastAPI server with CORS |
| `packages/inference/src/transcriber.py`                     | Add `transcribe_bytes()` |
| `packages/skrebe-web/src/app/papia/page.tsx`                | Route entry point        |
| `packages/skrebe-web/src/hooks/useAudioRecorder.ts`         | MediaRecorder wrapper    |
| `packages/skrebe-web/src/hooks/useTranscribe.ts`            | API client               |
| `packages/skrebe-web/src/components/papia/RecordButton.tsx` | 6-state circular button  |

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
- [ ] Transcribe endpoint returns JSON `{text, language, duration}`

### Phase 1b: Frontend Core

1. Create `/papia` route with layout:
   - Header: "Papia ASR" title + BackendToggle (right-aligned)
   - Main: Centered content (max-width 600px)
   - Light background (#fafafa)
2. Create `useAudioRecorder` hook:
   - Request microphone permission
   - Start/stop MediaRecorder
   - Return audio blob
3. Create `useTranscribe` hook:
   - POST audio to backend
   - Return transcript or error
4. Create `RecordButton` with 6 states:
   - Circular 80x80px shape
   - Colors per Stitch design
   - State machine pattern from `useAutosave`
5. Create `TranscriptPanel` with:
   - "TRASNKRISON" header (Kriolu)
   - Ghost-style Copy/Download/Try Again buttons
   - "Copied!" feedback badge
6. Create `lib/asr/config.ts` for backend URL resolution
7. Create `lib/asr/types.ts` for TypeScript interfaces

**Verification:**

- [ ] `/papia` route loads at localhost:3001/papia
- [ ] Layout matches Stitch 01-layout design
- [ ] Click record -> speak -> stop -> transcript appears
- [ ] Copy button shows "Copied!" feedback

### Phase 1c: Visual Feedback

1. Create `useAudioAnalysis` hook (Web Audio API AnalyserNode)
2. Create `AudioVisualizer` component:
   - 12-16 vertical bars
   - Idle: gray (#d1d5db), Recording: blue (#3b82f6)
   - 100ms transitions
3. Create `RecordingTimer` component:
   - Three segments: ORA | MINUTU | SEGUNDU
   - JetBrains Mono font
   - Card containers per segment
4. Add pulse ring animation to RecordButton (recording state)
5. Add `prefers-reduced-motion` support

**Verification:**

- [ ] Waveform matches Stitch 03-audio-visualizer design
- [ ] Timer shows Kriolu labels (ORA, MINUTU, SEGUNDU)
- [ ] Pulse animation works (and respects reduced motion)

### Phase 1d: Error Handling & Accessibility

1. Create `ErrorState` component with 3 variants per Stitch design:
   - Mic permission denied (orange icon)
   - Backend unavailable (gray icon + terminal command)
   - Processing failed (red icon)
2. Create `BackendToggle` component:
   - Pill segmented control
   - Server/Cloud icons
   - Sliding indicator animation
3. Add ARIA labels to all interactive elements
4. Add `aria-live` regions for status announcements
5. Add keyboard shortcuts (Space/Enter, Esc)
6. Test with VoiceOver
7. Mobile responsive testing

**Verification:**

- [ ] Error states match Stitch 06-error-states design
- [ ] Backend toggle matches Stitch 05-backend-toggle design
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

| Risk                                           | Mitigation                                  |
| ---------------------------------------------- | ------------------------------------------- |
| MediaRecorder format incompatible with Whisper | Test webm/opus and wav, fallback to wav     |
| iOS Safari MediaRecorder issues                | Test on real device, document limitations   |
| CORS issues with localhost                     | Configure FastAPI CORSMiddleware properly   |
| Large audio files slow to upload               | Consider chunked upload for long recordings |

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

**Design Decisions from Stitch:**

- Circular button (80x80px) instead of pill-shaped
- Kriolu labels (ORA/MINUTU/SEGUNDU) for cultural identity
- Three-segment timer with card containers
- Segmented backend toggle with privacy messaging
- Specific error state layouts with terminal command
