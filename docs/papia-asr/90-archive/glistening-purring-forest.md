# Papia ASR Phase 1: UI Design + Implementation Plan

> **Status**: UI Design complete, saved to `docs/papia-asr/20-architecture/ui-design-papia-asr.md`
> **Next Step**: Implement when ready

## UI Design: `/papia` Route

### Design Philosophy

Following the Skrebe "Obsidian Light + Linear" aesthetic:

- Content-first, minimal chrome
- Clear state communication (action-oriented labels)
- Accessible by default (keyboard, screen reader, reduced motion)

---

## Desktop Layout (≥1024px)

```
┌─────────────────────────────────────────────────────────────────────┐
│  Header (h-14, border-b)                                            │
│  ┌─────────────────────────────────────────────────────────────────┐│
│  │ ← Back to Skrebe    │    Papia ASR    │  [Local ○ Cloud ●]     ││
│  └─────────────────────────────────────────────────────────────────┘│
├─────────────────────────────────────────────────────────────────────┤
│                                                                     │
│  ┌─────────────────────────────────────────────────────────────────┐│
│  │                     RECORDING PANEL                             ││
│  │  ┌─────────────────────────────────────────────────────────────┐││
│  │  │                                                             │││
│  │  │         ╭──────────────────────────────────────╮            │││
│  │  │         │    ▃▅▇█▅▃▁▃▅▇█▅▃▁▃▅▇█▅▃▁           │            │││
│  │  │         │         (waveform visualizer)        │            │││
│  │  │         ╰──────────────────────────────────────╯            │││
│  │  │                                                             │││
│  │  │                      ● 0:23                                 │││
│  │  │                   (recording timer)                         │││
│  │  │                                                             │││
│  │  │               ┌─────────────────────┐                       │││
│  │  │               │                     │                       │││
│  │  │               │    ◉ RECORDING      │  ← Large circular     │││
│  │  │               │    Stop Recording   │    button (80x80)     │││
│  │  │               │                     │    Red when active    │││
│  │  │               └─────────────────────┘                       │││
│  │  │                                                             │││
│  │  │         Press Space or Enter to stop • Esc to cancel        │││
│  │  │                                                             │││
│  │  └─────────────────────────────────────────────────────────────┘││
│  └─────────────────────────────────────────────────────────────────┘│
│                                                                     │
│  ┌─────────────────────────────────────────────────────────────────┐│
│  │                     TRANSCRIPT PANEL                            ││
│  │  ┌─────────────────────────────────────────────────────────────┐││
│  │  │                                                             │││
│  │  │  "Oi, nha nomi é João e N sta papia na Kriolu di Brava."   │││
│  │  │                                                             │││
│  │  │  ─────────────────────────────────────────────────────────  │││
│  │  │                                                             │││
│  │  │  [Copy]  [Download Audio]  [Try Again]                      │││
│  │  │                                                             │││
│  │  └─────────────────────────────────────────────────────────────┘││
│  └─────────────────────────────────────────────────────────────────┘│
│                                                                     │
└─────────────────────────────────────────────────────────────────────┘
```

---

## Mobile Layout (<768px)

```
┌───────────────────────────┐
│  Papia ASR           [☰]  │
├───────────────────────────┤
│                           │
│  ╭─────────────────────╮  │
│  │  ▃▅▇█▅▃▁▃▅▇█▅▃▁▃▅  │  │
│  │     (waveform)      │  │
│  ╰─────────────────────╯  │
│                           │
│         ● 0:23            │
│      (recording timer)    │
│                           │
│      ┌───────────┐        │
│      │           │        │
│      │    ◉      │ 80x80  │
│      │           │        │
│      └───────────┘        │
│      Stop Recording       │
│                           │
│  ─────────────────────────│
│                           │
│  TRANSCRIPT               │
│  ┌───────────────────────┐│
│  │ "Oi, nha nomi é      ││
│  │  João e N sta papia  ││
│  │  na Kriolu di Brava."││
│  │                      ││
│  │ [Copy] [Download]    ││
│  └───────────────────────┘│
│                           │
└───────────────────────────┘
```

---

## Component States

### RecordButton States

| State          | Visual         | Label             | Color           | Animation  |
| -------------- | -------------- | ----------------- | --------------- | ---------- |
| **Initial**    | ◯ Mic icon     | "Start Recording" | `--primary`     | None       |
| **Starting**   | ◯ Spinner      | "Connecting..."   | `--muted`       | Spin       |
| **Recording**  | ● Solid circle | "Stop Recording"  | `--destructive` | Pulse (2s) |
| **Processing** | ◯ Spinner      | "Transcribing..." | `--muted`       | Spin       |
| **Complete**   | ◯ Mic icon     | "Record Again"    | `--primary`     | None       |
| **Error**      | ⚠ Warning icon | "Try Again"       | `--warning`     | None       |

### Pulse Animation (CSS)

```css
@keyframes recording-pulse {
  0%,
  100% {
    transform: scale(1);
    opacity: 1;
  }
  50% {
    transform: scale(1.05);
    opacity: 0.8;
  }
}

@media (prefers-reduced-motion: reduce) {
  .recording-pulse {
    animation: none;
  }
}
```

---

## Error States

### Microphone Permission Denied

```
┌─────────────────────────────────────────┐
│  ⚠ Microphone Access Required           │
│                                         │
│  Please allow microphone access in your │
│  browser settings to use voice          │
│  recording.                             │
│                                         │
│  [Open Settings]  [Cancel]              │
└─────────────────────────────────────────┘
```

### Backend Unavailable

```
┌─────────────────────────────────────────┐
│  ⚠ Transcription Service Unavailable    │
│                                         │
│  The local server is not running.       │
│  Start it with: uv run python -m        │
│  src.http_server                        │
│                                         │
│  Or switch to cloud processing.         │
│                                         │
│  [Switch to Cloud]  [Retry Local]       │
└─────────────────────────────────────────┘
```

### Processing Failed (Critical: Never lose audio)

```
┌─────────────────────────────────────────┐
│  ⚠ Transcription Failed                 │
│                                         │
│  We couldn't transcribe your recording. │
│  Your audio has been preserved.         │
│                                         │
│  [Download Recording]  [Try Again]      │
└─────────────────────────────────────────┘
```

---

## Accessibility Requirements

1. **Keyboard Navigation**
   - `Space` / `Enter`: Start/Stop recording
   - `Esc`: Cancel recording
   - `Tab`: Navigate controls

2. **ARIA Labels**

   ```html
   <button aria-label="Start recording" aria-pressed="false">
     <div role="status" aria-live="polite">Recording in progress</div>
     <div role="region" aria-label="Transcript">...</div>
   </button>
   ```

3. **Screen Reader Announcements**
   - "Recording started"
   - "Recording stopped, transcribing"
   - "Transcription complete"

4. **Reduced Motion**
   - Disable pulse animation
   - Use opacity changes instead

---

## File Structure

```
packages/skrebe-web/src/
├── app/
│   └── papia/
│       └── page.tsx              # Main route
├── components/
│   └── papia/
│       ├── RecordingInterface.tsx # Container
│       ├── RecordButton.tsx       # Main action button
│       ├── AudioVisualizer.tsx    # Waveform display
│       ├── TranscriptPanel.tsx    # Results display
│       ├── BackendToggle.tsx      # Local/Cloud switch
│       ├── RecordingTimer.tsx     # Duration display
│       └── ErrorState.tsx         # Error handling UI
├── hooks/
│   ├── useAudioRecorder.ts        # MediaRecorder wrapper
│   ├── useTranscribe.ts           # API calls to backend
│   └── useAudioAnalysis.ts        # Web Audio API for visualizer
└── lib/
    └── asr/
        ├── config.ts              # Backend URL resolution
        └── types.ts               # TypeScript interfaces
```

---

## Backend Requirements (FastAPI)

```
packages/inference/src/
├── http_server.py    # NEW: FastAPI server
└── transcriber.py    # EXISTING: Add transcribe_bytes()
```

### Endpoints

- `POST /api/transcribe` - Accept audio file, return transcript
- `GET /api/health` - Server status + model info

---

## Implementation Tasks

### Phase 1a: Backend (FastAPI)

1. Create `http_server.py` with FastAPI + CORS
2. Add `transcribe_bytes()` to `transcriber.py`
3. Test with curl

### Phase 1b: Frontend Core

1. Create `/papia` route with layout
2. Build `RecordButton` with 6 states
3. Build `useAudioRecorder` hook
4. Build `useTranscribe` hook
5. Wire up transcript display

### Phase 1c: Visual Feedback

1. Add `AudioVisualizer` component
2. Add `RecordingTimer` component
3. Add pulse animation

### Phase 1d: Error Handling & Accessibility

1. Handle all error states
2. Add ARIA labels and live regions
3. Add keyboard shortcuts
4. Test with screen reader
5. Add reduced motion support

---

## Verification Checklist

- [ ] `uv run python -m src.http_server` starts on port 8000
- [ ] `curl -X POST localhost:8000/api/transcribe -F "audio=@test.wav"` returns JSON
- [ ] `/papia` route loads in browser
- [ ] Click record → speak → stop → transcript appears
- [ ] Space/Enter keyboard shortcuts work
- [ ] Error states display correctly
- [ ] Mobile layout is usable on small screens
- [ ] Screen reader announces state changes
