# Papia ASR: Web-First Implementation Plan

> Decision record: [ADR-0007](../../adr/0007-asr-web-first-hybrid.md)

This document is the implementation roadmap for pivoting Papia ASR from an Electron desktop app to a web-first hybrid architecture with local and cloud inference backends.

## Architecture Overview

```
┌─────────────────────────────────────────────────────┐
│  Browser — skrebe-web (/papia route)                │
│                                                     │
│  ┌──────────────┐  ┌────────────────────────────┐   │
│  │ RecordButton  │  │ TranscriptPanel            │   │
│  │ (MediaRecorder│  │ (streaming transcript view)│   │
│  │  API)         │  │                            │   │
│  └──────┬───────┘  └────────────┬───────────────┘   │
│         │                       │                    │
│  ┌──────▼───────────────────────▼───────────────┐   │
│  │ useAudioRecorder    useTranscribe             │   │
│  └──────────────────────┬───────────────────────┘   │
│                         │                            │
│  ┌──────────────────────▼───────────────────────┐   │
│  │ BackendToggle: local | cloud                  │   │
│  └──────┬──────────────────────┬────────────────┘   │
└─────────┼──────────────────────┼────────────────────┘
          │                      │
  ┌───────▼────────┐   ┌────────▼─────────┐
  │ FastAPI Server  │   │ Modal Endpoint   │
  │ localhost:8000  │   │ (HTTPS, GPU)     │
  │ mlx-whisper /   │   │ faster-whisper   │
  │ faster-whisper  │   │                  │
  └────────────────┘   └──────────────────┘
```

---

## Phase 1: Local FastAPI + Web UI

Goal: Working ASR in the browser, backed by a local Python server.

### Backend: FastAPI HTTP Server

Create `packages/inference/src/http_server.py`:

- **Framework**: FastAPI with `uvicorn`
- **Endpoints**:
  - `POST /api/transcribe` — accepts audio file upload (WAV/WebM), returns JSON transcript
  - `GET /api/health` — returns server status + loaded model info
- **CORS**: Allow `localhost:3001` (Next.js dev server) and the Vercel deployment origin
- **Audio handling**: Accept `multipart/form-data` with an audio file field

Modify `packages/inference/src/transcriber.py`:

- Add `transcribe_bytes(audio_bytes: bytes, format: str) -> TranscriptionResult` method
- Handles format conversion (WebM → WAV) using `ffmpeg` or `pydub`
- Reuses existing platform-aware model loading (mlx-whisper on Apple Silicon, faster-whisper elsewhere)

### Frontend: `/papia` Route

Create `packages/skrebe-web/src/app/papia/page.tsx`:

- Page component with recording UI and transcript display
- Responsive layout following the Skrebe design system

**Hooks:**

| File                            | Purpose                                                                                                                 |
| ------------------------------- | ----------------------------------------------------------------------------------------------------------------------- |
| `src/hooks/useAudioRecorder.ts` | Wraps `MediaRecorder` API. Returns `{ start, stop, audioBlob, isRecording, duration }`. Outputs WebM (Opus) by default. |
| `src/hooks/useTranscribe.ts`    | Sends audio blob to backend. Returns `{ transcript, isLoading, error }`. Accepts backend URL parameter.                 |

**Components:**

| File                                       | Purpose                                                                                                              |
| ------------------------------------------ | -------------------------------------------------------------------------------------------------------------------- |
| `src/components/papia/RecordButton.tsx`    | Large circular button with recording state (idle → recording → processing). Visual pulse animation during recording. |
| `src/components/papia/TranscriptPanel.tsx` | Displays transcript text. Supports copy-to-clipboard. Shows timing metadata.                                         |

### Dev Script

Add to root `package.json`:

```json
{
  "scripts": {
    "dev:asr": "concurrently \"pnpm dev:web\" \"cd packages/inference && uv run python -m src.http_server\""
  }
}
```

This starts both the Next.js dev server and the FastAPI backend in one command.

### Verification — Phase 1

- [x] `uv run python -m src.http_server` starts FastAPI on port 8000
- [x] `curl -X POST http://localhost:8000/api/transcribe -F "audio=@test.wav"` returns JSON transcript
- [x] `GET /api/health` returns `{"status": "ok", "model": "..."}`
- [x] Browser at `localhost:3001/papia` shows recording UI
- [ ] Click record → speak → stop → transcript appears _(code verified; live integration test not yet performed — see [retrospective](../../90-archive/2026-02-02-papia-asr-ui-retrospective.md))_
- [x] CORS headers allow cross-origin requests from Next.js dev server

---

## Phase 2: Cloud Inference + Backend Toggle

Goal: Add a cloud backend option so users can try ASR without any local setup.

### Cloud Backend: Modal Serverless

Create `packages/inference/modal_app.py`:

- **Platform**: [Modal](https://modal.com) serverless GPU functions
- **Model**: `faster-whisper` with `large-v3` on a T4 or A10G GPU
- **Endpoint**: HTTPS web endpoint that accepts audio upload, returns JSON transcript
- **Cold start**: ~10-15s for first request (model loading), then warm for subsequent requests
- **Authentication**: Modal token-based auth or API key header

### Frontend: Backend Toggle

Create `src/components/papia/BackendToggle.tsx`:

- Toggle switch: **Cloud** (default) | **Local**
- Cloud: sends requests to Modal HTTPS endpoint
- Local: sends requests to `localhost:8000`
- Persists preference in `localStorage`
- Shows connection status indicator (green dot = connected, red = unreachable)

Create `src/lib/asr-config.ts`:

- Backend URL resolution based on toggle state
- Health check polling for local mode
- API key management for cloud mode (if needed)

### Verification — Phase 2

- [ ] `modal deploy packages/inference/modal_app.py` succeeds
- [ ] Cloud endpoint returns transcript for uploaded audio
- [ ] Backend toggle switches between local and cloud
- [ ] Cloud mode works without any local Python server running
- [ ] Connection status indicator reflects actual backend availability

---

## Phase 3: Polish & Deploy

Goal: Production-ready deployment and documentation updates.

### Deployment

- Deploy `skrebe-web` to Fly.io (containerized — `/papia` route is automatic)
- Ensure Modal endpoint is deployed and stable
- Add environment variables for cloud endpoint URL

### UX Polish

- Health indicator in the UI (backend status, model info, latency)
- Error states: backend unreachable, transcription failed, microphone denied
- Loading states: model loading (local cold start), transcription in progress
- Keyboard shortcut for record (e.g., `Space` to toggle recording)

### Documentation Updates

- Update `docs/papia-asr/` to reflect the web-first pivot
- Archive or annotate Electron-specific docs
- Update `CLAUDE.md` architecture section and communication flow diagram
- Update root `README.md` if it references Electron distribution

### Verification — Phase 3

- [ ] `https://<vercel-domain>/papia` loads and works with cloud backend
- [ ] Local mode works when FastAPI server is running
- [ ] Error messages are user-friendly for all failure modes
- [ ] Documentation is consistent with new architecture

---

## File Summary

| File                                                           | Action                          | Phase |
| -------------------------------------------------------------- | ------------------------------- | ----- |
| `packages/inference/src/http_server.py`                        | Create                          | 1     |
| `packages/inference/src/transcriber.py`                        | Modify (add `transcribe_bytes`) | 1     |
| `packages/skrebe-web/src/app/papia/page.tsx`                   | Create                          | 1     |
| `packages/skrebe-web/src/hooks/useAudioRecorder.ts`            | Create                          | 1     |
| `packages/skrebe-web/src/hooks/useTranscribe.ts`               | Create                          | 1     |
| `packages/skrebe-web/src/components/papia/RecordButton.tsx`    | Create                          | 1     |
| `packages/skrebe-web/src/components/papia/TranscriptPanel.tsx` | Create                          | 1     |
| `package.json` (root)                                          | Modify (add `dev:asr` script)   | 1     |
| `packages/inference/modal_app.py`                              | Create                          | 2     |
| `packages/skrebe-web/src/components/papia/BackendToggle.tsx`   | Create                          | 2     |
| `packages/skrebe-web/src/lib/asr-config.ts`                    | Create                          | 2     |
| `docs/papia-asr/**`                                            | Update                          | 3     |
| `CLAUDE.md`                                                    | Update                          | 3     |
