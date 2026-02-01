# Papia ASR UI Specification

**ID:** 03-papia-asr-ui
**Created:** 2026-02-01
**Status:** Approved

---

## Overview

Voice recording interface at `/papia` route for Cape Verdean Kriolu speech-to-text transcription, using browser MediaRecorder and FastAPI backend.

---

## Requirements

### FR-001: Audio Recording
**Description:** Record audio from browser microphone via MediaRecorder API.
**Acceptance Criteria:**
- [ ] Request microphone permission on first use
- [ ] Capture audio in web-compatible format (webm/opus or wav)
- [ ] Preserve recorded audio blob for retry/download

### FR-002: Recording Button States
**Description:** 6-state button reflecting recording lifecycle.
**Acceptance Criteria:**
- [ ] Initial: Mic icon, "Start Recording", primary color
- [ ] Starting: Spinner, "Connecting...", muted color
- [ ] Recording: Solid circle, "Stop Recording", red + pulse animation
- [ ] Processing: Spinner, "Transcribing...", muted color
- [ ] Complete: Mic icon, "Record Again", primary color
- [ ] Error: Warning icon, "Try Again", warning color

### FR-003: Audio Visualization
**Description:** Real-time waveform display during recording.
**Acceptance Criteria:**
- [ ] Display frequency bars using Web Audio API
- [ ] Update visualization in real-time while recording
- [ ] Respect `prefers-reduced-motion`

### FR-004: Recording Timer
**Description:** Display elapsed recording time.
**Acceptance Criteria:**
- [ ] Show format `0:00` -> `0:23` etc.
- [ ] Update in real-time during recording

### FR-005: Transcription Service
**Description:** Send audio to backend, receive transcript.
**Acceptance Criteria:**
- [ ] POST audio to `/api/transcribe` endpoint
- [ ] Support local mode (localhost:8000) and cloud mode (Modal)
- [ ] Return JSON with transcript text

### FR-006: Backend Toggle
**Description:** Switch between local and cloud inference.
**Acceptance Criteria:**
- [ ] Visual toggle in header (Local / Cloud)
- [ ] Persist preference
- [ ] Default to cloud for lowest friction

### FR-007: Transcript Display
**Description:** Show transcription result with actions.
**Acceptance Criteria:**
- [ ] Display transcript text
- [ ] Copy button (copy to clipboard)
- [ ] Download Audio button
- [ ] Try Again button

### FR-008: Error Handling
**Description:** Handle all failure modes gracefully.
**Acceptance Criteria:**
- [ ] Mic permission denied: Show settings instructions
- [ ] Backend unavailable: Show server start command + cloud switch option
- [ ] Processing failed: Preserve audio, offer download + retry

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
- [ ] Desktop: Centered content, full waveform
- [ ] Mobile: Stacked layout, hamburger menu

---

## Constraints

### Design System
- Skrebe "Obsidian Light + Linear" tokens from `globals.css`
- Use existing Button, Card, Spinner, Badge components

### Architecture
- Web-first per ADR-0007 (no Electron, no ZeroMQ)
- FastAPI HTTP server on localhost:8000

### Backend
- mlx-whisper (Apple Silicon) or faster-whisper (CUDA/CPU)
- Portuguese (`pt`) as language token (closest to Kriolu)

### Accessibility
- WCAG 2.1 AA compliance
- Reduced motion support via `prefers-reduced-motion`

### Dependencies
- Browser: MediaRecorder API, Web Audio API
- Python: FastAPI, uvicorn, python-multipart
- Existing: mlx-whisper, faster-whisper (already installed)

---

## References

- [ADR-0007: Web-First Hybrid Architecture](../../../docs/adr/0007-asr-web-first-hybrid.md)
- [UI Design Spec](../../../docs/papia-asr/20-architecture/ui-design-papia-asr.md)
- [Implementation Plan](../../../docs/papia-asr/20-architecture/glistening-purring-forest.md)
