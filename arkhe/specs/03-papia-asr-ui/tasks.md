# Papia ASR UI Tasks

**Spec:** 03-papia-asr-ui
**Total Tasks:** 12
**Estimated Effort:** ~20-28 hours

---

## Dependency Diagram

```mermaid
graph TD
    subgraph Wave1[Wave 1 - Foundation]
        T-01[T-01: Python deps]
        T-02[T-02: TS types/config]
    end

    subgraph Wave2[Wave 2 - Backend]
        T-03[T-03: FastAPI server]
        T-04[T-04: transcribe_bytes]
    end

    subgraph Wave3[Wave 3 - Core UI]
        T-05[T-05: useAudioRecorder]
        T-06[T-06: useTranscribe]
        T-07[T-07: RecordButton]
        T-08[T-08: TranscriptPanel]
        T-09[T-09: /papia route]
    end

    subgraph Wave4[Wave 4 - Visual]
        T-10[T-10: Visualizer + Timer]
    end

    subgraph Wave5[Wave 5 - Polish]
        T-11[T-11: Error states]
        T-12[T-12: A11y + keyboard]
    end

    T-01 --> T-03
    T-01 --> T-04
    T-02 --> T-05
    T-02 --> T-06
    T-02 --> T-07
    T-02 --> T-08
    T-03 --> T-06
    T-04 --> T-06
    T-05 --> T-09
    T-06 --> T-09
    T-07 --> T-09
    T-08 --> T-09
    T-09 --> T-10
    T-09 --> T-11
    T-10 --> T-12
    T-11 --> T-12
```

---

## Summary

| ID | Title | Type | Priority | Effort | Wave | Dependencies |
|----|-------|------|----------|--------|------|--------------|
| T-01 | Add Python dependencies | task | P1 | S | 1 | none |
| T-02 | Create TypeScript types and config | task | P1 | S | 1 | none |
| T-03 | Create FastAPI server | feature | P0 | L | 2 | T-01 |
| T-04 | Add transcribe_bytes() | feature | P0 | M | 2 | T-01 |
| T-05 | Create useAudioRecorder hook | feature | P0 | M | 3 | T-02 |
| T-06 | Create useTranscribe hook | feature | P0 | M | 3 | T-02, T-03, T-04 |
| T-07 | Create RecordButton component | feature | P1 | M | 3 | T-02 |
| T-08 | Create TranscriptPanel component | feature | P1 | M | 3 | T-02 |
| T-09 | Create /papia route | feature | P0 | M | 3 | T-05, T-06, T-07, T-08 |
| T-10 | Add AudioVisualizer and Timer | feature | P2 | L | 4 | T-09 |
| T-11 | Create error states | feature | P1 | M | 5 | T-09 |
| T-12 | Add accessibility and keyboard shortcuts | feature | P1 | M | 5 | T-10, T-11 |

---

## Wave 1 - Foundation

### T-01: Add Python dependencies

**Type**: task
**Priority**: P1 (high)
**Effort**: S (1-2h)
**Dependencies**: none
**Wave**: 1
**Files**: `packages/inference/pyproject.toml`

#### Description
Add FastAPI, uvicorn, and python-multipart dependencies for HTTP server.

#### Acceptance Criteria
- [ ] `fastapi>=0.115.0` added to dependencies
- [ ] `uvicorn[standard]>=0.34.0` added to dependencies
- [ ] `python-multipart>=0.0.20` added to dependencies
- [ ] `uv sync` runs successfully

#### Technical Notes
Add to `[project.dependencies]` section. These are runtime dependencies, not dev.

---

### T-02: Create TypeScript types and config

**Type**: task
**Priority**: P1 (high)
**Effort**: S (1-2h)
**Dependencies**: none
**Wave**: 1
**Files**: `packages/skrebe-web/src/lib/asr/types.ts`, `packages/skrebe-web/src/lib/asr/config.ts`

#### Description
Create TypeScript interfaces for ASR and backend URL configuration.

#### Acceptance Criteria
- [ ] `TranscribeResponse` type defined (text, language, duration)
- [ ] `RecordingState` enum defined (6 states)
- [ ] `getBackendUrl()` function resolves local/cloud URL
- [ ] Backend mode stored in localStorage

#### Technical Notes
```typescript
// types.ts
export type RecordingState =
  | 'initial'
  | 'starting'
  | 'recording'
  | 'processing'
  | 'complete'
  | 'error';

export interface TranscribeResponse {
  text: string;
  language: string;
  duration?: number;
}
```

---

## Wave 2 - Backend

### T-03: Create FastAPI server

**Type**: feature
**Priority**: P0 (critical)
**Effort**: L (4-8h)
**Dependencies**: T-01
**Wave**: 2
**Files**: `packages/inference/src/http_server.py`

#### Description
Create FastAPI HTTP server with transcription and health endpoints.

#### Acceptance Criteria
- [ ] Server starts with `uv run python -m src.http_server`
- [ ] `POST /api/transcribe` accepts multipart audio file
- [ ] `POST /api/transcribe` returns JSON `{text, language, duration}`
- [ ] `GET /api/health` returns `{status, model, device, version}`
- [ ] CORS configured for localhost:3001
- [ ] curl test works: `curl -X POST localhost:8000/api/transcribe -F "audio=@test.wav"`

#### Technical Notes
Follow pattern from api-contract.md. Use `python-multipart` for file uploads. CORS:
```python
from fastapi.middleware.cors import CORSMiddleware
app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:3001"],
    allow_methods=["GET", "POST"],
    allow_headers=["*"],
)
```

---

### T-04: Add transcribe_bytes()

**Type**: feature
**Priority**: P0 (critical)
**Effort**: M (2-4h)
**Dependencies**: T-01
**Wave**: 2
**Files**: `packages/inference/src/transcriber.py`

#### Description
Add function to transcribe audio from bytes instead of file path.

#### Acceptance Criteria
- [ ] `transcribe_bytes(audio: bytes, format: str) -> dict` function added
- [ ] Writes temp file, calls existing transcribe, cleans up
- [ ] Returns `{text, language, duration}`
- [ ] Works with webm, wav, mp3 formats

#### Technical Notes
Use `tempfile.NamedTemporaryFile` with appropriate suffix. The existing `transcribe()` function handles model loading, so reuse that.

---

## Wave 3 - Core UI

### T-05: Create useAudioRecorder hook

**Type**: feature
**Priority**: P0 (critical)
**Effort**: M (2-4h)
**Dependencies**: T-02
**Wave**: 3
**Files**: `packages/skrebe-web/src/hooks/useAudioRecorder.ts`

#### Description
React hook wrapping MediaRecorder API for audio capture.

#### Acceptance Criteria
- [ ] `requestPermission()` requests microphone access
- [ ] `startRecording()` begins capture
- [ ] `stopRecording()` returns audio Blob
- [ ] `cancelRecording()` discards capture
- [ ] Returns `{isRecording, audioBlob, error, stream}`
- [ ] Handles permission denied gracefully

#### Technical Notes
Use `navigator.mediaDevices.getUserMedia({ audio: true })`. Prefer webm/opus for smaller files, fallback to wav. Pattern after `useAutosave` state machine.

---

### T-06: Create useTranscribe hook

**Type**: feature
**Priority**: P0 (critical)
**Effort**: M (2-4h)
**Dependencies**: T-02, T-03, T-04
**Wave**: 3
**Files**: `packages/skrebe-web/src/hooks/useTranscribe.ts`

#### Description
React hook for sending audio to backend and receiving transcript.

#### Acceptance Criteria
- [ ] `transcribe(audioBlob)` sends to backend
- [ ] Returns `{transcript, isLoading, error}`
- [ ] Supports local and cloud backends
- [ ] Handles network errors gracefully
- [ ] Preserves audio blob on error (for retry/download)

#### Technical Notes
Use `FormData` with audio blob. Pattern after `geminiService.ts`. Check backend availability with health endpoint first.

---

### T-07: Create RecordButton component

**Type**: feature
**Priority**: P1 (high)
**Effort**: M (2-4h)
**Dependencies**: T-02
**Wave**: 3
**Files**: `packages/skrebe-web/src/components/papia/RecordButton.tsx`

#### Description
6-state recording button with visual feedback.

#### Acceptance Criteria
- [ ] Initial: Mic icon, "Start Recording", primary color
- [ ] Starting: Spinner, "Connecting...", muted color
- [ ] Recording: Solid circle, "Stop Recording", destructive color
- [ ] Processing: Spinner, "Transcribing...", muted color
- [ ] Complete: Mic icon, "Record Again", primary color
- [ ] Error: Warning icon, "Try Again", warning color
- [ ] Uses Skrebe Button component as base
- [ ] 80x80px circular button

#### Technical Notes
Use `data-state` attribute for CSS styling. Use lucide-react icons: `Mic`, `Loader2`, `AlertTriangle`. Pattern after state machine in design docs.

---

### T-08: Create TranscriptPanel component

**Type**: feature
**Priority**: P1 (high)
**Effort**: M (2-4h)
**Dependencies**: T-02
**Wave**: 3
**Files**: `packages/skrebe-web/src/components/papia/TranscriptPanel.tsx`

#### Description
Display transcription result with action buttons.

#### Acceptance Criteria
- [ ] Display transcript text in styled container
- [ ] Copy button copies to clipboard
- [ ] Download Audio button downloads the original recording
- [ ] Try Again button triggers new recording
- [ ] Empty state when no transcript

#### Technical Notes
Use Skrebe Card component. Use `navigator.clipboard.writeText()` for copy. Use `URL.createObjectURL()` and `<a download>` for audio download.

---

### T-09: Create /papia route

**Type**: feature
**Priority**: P0 (critical)
**Effort**: M (2-4h)
**Dependencies**: T-05, T-06, T-07, T-08
**Wave**: 3
**Files**: `packages/skrebe-web/src/app/papia/page.tsx`, `packages/skrebe-web/src/components/papia/RecordingInterface.tsx`

#### Description
Wire up all components into working /papia route.

#### Acceptance Criteria
- [ ] Route accessible at localhost:3001/papia
- [ ] Header with "Papia ASR" title and back link
- [ ] RecordButton centered in main area
- [ ] TranscriptPanel below button
- [ ] Full recording flow works: click -> record -> stop -> transcript
- [ ] Desktop layout matches design spec

#### Technical Notes
Create `RecordingInterface.tsx` as container component managing state. Use flex layout for centering. Follow Skrebe header pattern.

---

## Wave 4 - Visual Feedback

### T-10: Add AudioVisualizer and Timer

**Type**: feature
**Priority**: P2 (medium)
**Effort**: L (4-8h)
**Dependencies**: T-09
**Wave**: 4
**Files**: `packages/skrebe-web/src/hooks/useAudioAnalysis.ts`, `packages/skrebe-web/src/components/papia/AudioVisualizer.tsx`, `packages/skrebe-web/src/components/papia/RecordingTimer.tsx`

#### Description
Add real-time waveform visualization and recording timer.

#### Acceptance Criteria
- [ ] `useAudioAnalysis` hook uses Web Audio API AnalyserNode
- [ ] AudioVisualizer displays animated frequency bars
- [ ] RecordingTimer shows `0:00` format, updates every second
- [ ] Pulse animation on RecordButton during recording
- [ ] `prefers-reduced-motion` disables animations

#### Technical Notes
Use `AudioContext` and `AnalyserNode.getByteFrequencyData()`. For reduced motion, use box-shadow glow instead of scale animation. Timer uses `setInterval` with cleanup.

---

## Wave 5 - Error Handling & Accessibility

### T-11: Create error states

**Type**: feature
**Priority**: P1 (high)
**Effort**: M (2-4h)
**Dependencies**: T-09
**Wave**: 5
**Files**: `packages/skrebe-web/src/components/papia/ErrorState.tsx`, `packages/skrebe-web/src/components/papia/BackendToggle.tsx`

#### Description
Handle all error scenarios with appropriate UI.

#### Acceptance Criteria
- [ ] Mic permission denied: instructions to enable
- [ ] Backend unavailable: server start command + cloud switch
- [ ] Processing failed: preserve audio, offer download + retry
- [ ] BackendToggle switches between Local/Cloud
- [ ] Backend preference persisted

#### Technical Notes
Use Skrebe Card for error containers. BackendToggle can use Badge component for visual indicator. Store preference in localStorage.

---

### T-12: Add accessibility and keyboard shortcuts

**Type**: feature
**Priority**: P1 (high)
**Effort**: M (2-4h)
**Dependencies**: T-10, T-11
**Wave**: 5
**Files**: Multiple component files

#### Description
Complete accessibility implementation and keyboard navigation.

#### Acceptance Criteria
- [ ] Space/Enter starts/stops recording
- [ ] Esc cancels recording
- [ ] Tab navigates all controls
- [ ] `aria-label` on all interactive elements
- [ ] `aria-live="polite"` announces state changes
- [ ] Screen reader announces: "Recording started", "Recording stopped", "Transcription complete"
- [ ] Mobile layout works on iPhone SE width
- [ ] VoiceOver testing passes

#### Technical Notes
Use `useEffect` with `keydown` listener for shortcuts. Use `role="status"` with `aria-live` for announcements. Test with Chrome DevTools device emulation.
