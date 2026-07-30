# Papia ASR UI Design: `/papia` Route

> **Status**: Draft — ready for implementation
> **Based on**: [ASR UX Research](~/.claude/plugins/research/entries/asr-voice-recording-interface-ux/)
> **Design System**: [Skrebe Design System](../../skrebe/10-product/design-system.md)

## Design Philosophy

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

.recording-button[data-state="recording"] {
  animation: recording-pulse 2s ease-in-out infinite;
}

@media (prefers-reduced-motion: reduce) {
  .recording-button[data-state="recording"] {
    animation: none;
    /* Use border glow instead */
    box-shadow: 0 0 0 4px var(--destructive-muted);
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
│  Start it with:                         │
│                                         │
│  uv run python -m src.http_server       │
│                                         │
│  Or switch to cloud processing.         │
│                                         │
│  [Switch to Cloud]  [Retry Local]       │
└─────────────────────────────────────────┘
```

### Processing Failed

**Critical: Never lose user's audio**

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

### 1. Keyboard Navigation

| Key               | Action               |
| ----------------- | -------------------- |
| `Space` / `Enter` | Start/Stop recording |
| `Esc`             | Cancel recording     |
| `Tab`             | Navigate controls    |
| `Cmd/Ctrl + C`    | Copy transcript      |

### 2. ARIA Labels

```html
<!-- Record button -->
<button
  aria-label="Start recording"
  aria-pressed="false"
  aria-describedby="recording-hint"
>
  <span className="sr-only">Microphone</span>
</button>

<p id="recording-hint" className="sr-only">
  Press Space or Enter to start recording
</p>

<!-- Live status announcements -->
<div role="status" aria-live="polite" aria-atomic="true">
  Recording in progress
</div>

<!-- Transcript region -->
<div role="region" aria-label="Transcript" aria-live="polite">{transcript}</div>
```

### 3. Screen Reader Announcements

- "Recording started"
- "Recording stopped, transcribing audio"
- "Transcription complete"
- "Error: microphone access denied"

### 4. Reduced Motion

When `prefers-reduced-motion: reduce`:

- Disable pulse animation
- Use opacity or box-shadow changes instead
- Keep visual state indicators

---

## Color Tokens (from Skrebe Design System)

| Element                    | Light Mode                | Dark Mode                 |
| -------------------------- | ------------------------- | ------------------------- |
| Record button (initial)    | `--primary` (#2563eb)     | `--primary` (#3b82f6)     |
| Record button (recording)  | `--destructive` (#dc2626) | `--destructive` (#ef4444) |
| Record button (processing) | `--muted` (#f5f5f5)       | `--muted` (#3a3a3a)       |
| Timer text                 | `--foreground-muted`      | `--foreground-muted`      |
| Transcript text            | `--foreground`            | `--foreground`            |
| Waveform bars              | `--primary`               | `--primary`               |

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

## Implementation Phases

### Phase 1a: Backend (FastAPI)

1. Create `packages/inference/src/http_server.py` with FastAPI + CORS
2. Add `transcribe_bytes(audio: bytes, format: str)` to `transcriber.py`
3. Endpoints:
   - `POST /api/transcribe` — Accept audio file, return JSON transcript
   - `GET /api/health` — Server status + model info
4. Test with curl

### Phase 1b: Frontend Core

1. Create `/papia` route with layout
2. Build `RecordButton` with 6 states
3. Build `useAudioRecorder` hook (MediaRecorder wrapper)
4. Build `useTranscribe` hook (API calls)
5. Wire up basic transcript display

### Phase 1c: Visual Feedback

1. Add `AudioVisualizer` component (Web Audio API)
2. Add `RecordingTimer` component
3. Add pulse animation with reduced-motion support

### Phase 1d: Error Handling & Accessibility

1. Handle all error states (permission, backend, processing)
2. Add ARIA labels and live regions
3. Add keyboard shortcuts
4. Test with VoiceOver/NVDA
5. Mobile responsive testing

---

## Verification Checklist

- [ ] `uv run python -m src.http_server` starts on port 8000
- [ ] `curl -X POST localhost:8000/api/transcribe -F "audio=@test.wav"` returns JSON
- [ ] `GET localhost:8000/api/health` returns `{"status": "ok", "model": "..."}`
- [ ] `/papia` route loads in browser at `localhost:3001/papia`
- [ ] Click record → speak → stop → transcript appears
- [ ] Space/Enter keyboard shortcuts work
- [ ] Esc cancels recording
- [ ] Error states display correctly for all scenarios
- [ ] Mobile layout is usable on small screens (iPhone SE)
- [ ] Screen reader announces state changes correctly
- [ ] Pulse animation respects `prefers-reduced-motion`

---

## References

- [ADR-0007: Web-First Hybrid Architecture](../../adr/0007-asr-web-first-hybrid.md)
- [Web-First Implementation Plan](./web-first-plan.md)
- [Skrebe Design System](../../skrebe/10-product/design-system.md)
- [ASR UX Research](~/.claude/plugins/research/entries/asr-voice-recording-interface-ux/) (cached)
