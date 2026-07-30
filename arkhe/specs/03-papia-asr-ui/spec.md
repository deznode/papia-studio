# Papia ASR UI Specification

**ID:** 03-papia-asr-ui
**Created:** 2026-02-01
**Updated:** 2026-02-02
**Status:** Complete
**Note:** English UI labels used per [ADR-0008](../../../docs/adr/0008-english-ui-labels-mvp.md)

---

## Overview

Voice recording interface at `/papia` route for Cape Verdean Kriolu speech-to-text transcription, using browser MediaRecorder and FastAPI backend.

---

## Design References

| Asset          | Path                                                                    | Description              |
| -------------- | ----------------------------------------------------------------------- | ------------------------ |
| Layout         | `design-intent/google-stitch/papia-asr/exports/01-layout-papia-asr.png` | Overall page structure   |
| Record Button  | `design-intent/google-stitch/papia-asr/exports/02-record-button.png`    | 6-state button reference |
| Visualizer     | `design-intent/google-stitch/papia-asr/exports/03-audio-visualizer.png` | Waveform specifications  |
| Transcript     | `design-intent/google-stitch/papia-asr/exports/04-transcript-panel.png` | Result card layout       |
| Backend Toggle | `design-intent/google-stitch/papia-asr/exports/05-backend-toggle.png`   | Segmented control design |
| Error States   | `design-intent/google-stitch/papia-asr/exports/06-error-states.png`     | Error variant layouts    |

---

## Requirements

### FR-001: Audio Recording

**Description:** Record audio from browser microphone via MediaRecorder API.
**Acceptance Criteria:**

- [ ] Request microphone permission on first use
- [ ] Capture audio in web-compatible format (webm/opus or wav)
- [ ] Preserve recorded audio blob for retry/download

### FR-002: Recording Button States

**Description:** 6-state circular button reflecting recording lifecycle.
**Acceptance Criteria:**

- [ ] Circular button shape (80x80px), centered in main area
- [ ] Initial: Mic icon centered, blue background (#3b82f6), white icon
- [ ] Starting: Spinner icon, "Connecting..." label below, muted gray (#9ca3af)
- [ ] Recording: Stop icon (square), "Stop Recording" label, red (#ef4444), pulse ring animation
- [ ] Processing: Spinner icon, "Transcribing..." label, muted gray (#9ca3af)
- [ ] Complete: Mic icon, "Record Again" label, blue (#3b82f6)
- [ ] Error: Warning triangle icon, "Try Again" label, orange (#f59e0b)
- [ ] Visible focus ring (2px blue outline) for keyboard navigation

### FR-003: Audio Visualization

**Description:** Real-time waveform display during recording.
**Acceptance Criteria:**

- [ ] Display 12-16 vertical frequency bars using Web Audio API
- [ ] Idle state: Flat gray bars (#d1d5db), uniform height
- [ ] Recording state: Animated blue bars (#3b82f6), height varies with amplitude (20px min, 60px max)
- [ ] Smooth 100ms transitions between bar heights
- [ ] Respect `prefers-reduced-motion` (static bars when reduced motion enabled)

### FR-004: Recording Timer

**Description:** Display elapsed recording time with Kriolu labels.
**Acceptance Criteria:**

- [ ] Three-segment display with Kriolu labels:
  - ORA (hours): `00`
  - MINUTU (minutes): `00`
  - SEGUNDU (seconds): `00`
- [ ] Each segment in card container with subtle border
- [ ] Monospace font (JetBrains Mono) for digits
- [ ] Update in real-time during recording
- [ ] Hidden or shows `00:00:00` in idle state

### FR-005: Transcription Service

**Description:** Send audio to backend, receive transcript.
**Acceptance Criteria:**

- [ ] POST audio to `/api/transcribe` endpoint
- [ ] Support local mode (localhost:8000) and cloud mode (Modal)
- [ ] Return JSON with transcript text, language, duration

### FR-006: Backend Toggle

**Description:** Segmented control to switch between local and cloud inference.
**Acceptance Criteria:**

- [ ] Pill-shaped segmented control in header area
- [ ] Local option: Server icon + "Local" label
- [ ] Cloud option: Cloud icon + "Cloud" label
- [ ] Selected state: Blue fill (#3b82f6), white text
- [ ] Unselected state: Transparent background, gray text (#6b7280)
- [ ] Smooth sliding indicator animation (150ms)
- [ ] Persist preference in localStorage
- [ ] Default to cloud for lowest friction

### FR-007: Transcript Display

**Description:** Show transcription result with Kriolu header and actions.
**Acceptance Criteria:**

- [ ] Card container with subtle border (#e5e7eb), rounded corners (12px)
- [ ] Header: "TRASNKRISON" label (Kriolu, uppercase)
- [ ] Empty state: "Kumesa papia pa odja trasnkrison..." (Kriolu placeholder, italic, muted)
- [ ] Transcript text area: dark text (#1f2937), line-height 1.6, min-height 120px
- [ ] Action row: Copy, Download Audio, Try Again buttons (ghost style, icon + text)
- [ ] Copy success feedback: "Copied to clipboard" badge (green checkmark)

### FR-008: Error Handling

**Description:** Handle all failure modes with distinct card variants.
**Acceptance Criteria:**

**Mic Permission Denied:**

- [ ] Orange warning icon + "Microphone access required" heading
- [ ] Body: "To transcribe your Kriolu speech, please enable microphone permissions in your browser settings."
- [ ] Link: "How to enable" with external link indicator
- [ ] Dismissible X button in corner

**Backend Unavailable:**

- [ ] Gray server icon + "Local server not running" heading
- [ ] Body: "The backend service is unavailable. Please start the server using your terminal or switch to our cloud-based processing."
- [ ] Code block: `$ uv run python -m src.http_server`
- [ ] Buttons: "Switch to Cloud" (primary), "Check Status" (secondary)
- [ ] Dismissible X button in corner

**Processing Failed:**

- [ ] Red error icon + "Transcription failed" heading
- [ ] Body: "Something went wrong while processing the audio. Your recording has been preserved and is ready for download if you wish to try transcribing it later."
- [ ] Buttons: "Try Again" (primary), "Download Audio" (secondary)
- [ ] Dismissible X button in corner

### FR-009: Keyboard Navigation

**Description:** Full keyboard accessibility.
**Acceptance Criteria:**

- [ ] Space/Enter: Start/Stop recording
- [ ] Esc: Cancel recording
- [ ] Tab: Navigate controls
- [ ] Cmd/Ctrl+C: Copy transcript (when focused)

### FR-010: Screen Reader Support

**Description:** ARIA labels and live announcements.
**Acceptance Criteria:**

- [ ] `aria-label` on all interactive elements
- [ ] `aria-live="polite"` for status announcements
- [ ] Announce: "Recording started", "Recording stopped", "Transcription complete"

### FR-011: Responsive Layout

**Description:** Desktop (>=1024px) and mobile (<768px) layouts.
**Acceptance Criteria:**

- [ ] Desktop: Centered content (max-width 600px), full waveform, horizontal timer segments
- [ ] Mobile: Stacked layout, full-width components, vertical spacing
- [ ] Light neutral background (#fafafa)
- [ ] Generous vertical spacing between sections (32px gaps)

### FR-012: Kriolu UI Labels

**Description:** Use Cape Verdean Kriolu language for UI labels to reinforce cultural identity.
**Acceptance Criteria:**

- [ ] Timer labels: ORA, MINUTU, SEGUNDU
- [ ] Transcript header: TRASNKRISON
- [ ] Status message: "Microfone sta pronto pa grava" (Microphone ready to record)
- [ ] Empty state: "Kumesa papia pa odja trasnkrison..." (Start speaking to see transcription)
- [ ] Footer: Consider Kriolu tagline or attribution

---

## Constraints

### Design System

- Skrebe "Obsidian Light + Linear" tokens from `globals.css`
- Use existing Button, Card, Spinner, Badge components
- Colors: primary (#3b82f6), destructive (#ef4444), warning (#f59e0b), muted (#9ca3af)
- Typography: Inter (sans), JetBrains Mono (mono)

### Architecture

- Web-first per ADR-0007 (no Electron, no ZeroMQ)
- FastAPI HTTP server on localhost:8000
- `/papia` route inside skrebe-web (Next.js)

### Backend

- mlx-whisper (Apple Silicon) or faster-whisper (CUDA/CPU)
- Portuguese (`pt`) as language token (closest to Kriolu)

### Accessibility

- WCAG 2.1 AA compliance
- Reduced motion support via `prefers-reduced-motion`
- Minimum touch target: 48px

### Dependencies

- Browser: MediaRecorder API, Web Audio API
- Python: FastAPI, uvicorn, python-multipart
- Existing: mlx-whisper, faster-whisper (already installed)

---

## References

- [ADR-0007: Web-First Hybrid Architecture](../../../docs/adr/0007-asr-web-first-hybrid.md)
- [UI Design Spec](../../../docs/papia-asr/20-architecture/ui-design-papia-asr.md)
- [Stitch Prompts](../../../design-intent/google-stitch/papia-asr/prompt-v2.md)
