# ADR-0007: Web-First Hybrid Architecture for Papia ASR

## Status

Accepted

Supersedes [ADR-0003](./0003-zeromq-ipc.md) for the ASR use case.

## Context

The Papia ASR desktop app was originally designed as an Electron + ZeroMQ architecture (ADR-0003). In practice, the Electron app remains scaffolding-only:

- **No working audio pipeline**: The desktop app has no functional recording or transcription flow
- **Python backend disabled**: `ENABLE_PYTHON_BACKEND` is `false` by default in the Electron main process
- **Shipping burden**: An Electron desktop app requires PyInstaller packaging for the Python sidecar, macOS code signing, notarization, and produces ~2GB downloads
- **Skrebe already ships as a web app**: The `skrebe-web` package (Next.js on Vercel) is the project's primary shipped product

The core motivation is **faster time to MVP**. Rather than solving Electron packaging, code signing, and sidecar bundling, we can leverage the existing web infrastructure to deliver ASR functionality sooner.

## Decision

Pivot Papia ASR from an Electron desktop app to a **web-first hybrid architecture**:

### 1. Replace ZeroMQ with FastAPI HTTP Server

The Python inference server switches from ZeroMQ REP socket to a FastAPI HTTP server. This eliminates the ZeroMQ dependency in both Python and JavaScript ecosystems and uses standard HTTP/REST, which is debuggable with curl, browser DevTools, and any HTTP client.

### 2. ASR UI Lives Inside Skrebe Web

Instead of a separate Electron app, the ASR interface is a `/papia` route inside `skrebe-web`. This unifies the codebase and gives ASR the same deployment pipeline (Vercel) as Skrebe.

### 3. Two Backend Modes

Users choose between two inference backends via a toggle:

- **Local mode**: FastAPI server running on `localhost` with `mlx-whisper` (Apple Silicon) or `faster-whisper` (CUDA/CPU). User starts the server from the terminal. Best for privacy and offline use.
- **Cloud mode**: Modal serverless GPU function running `faster-whisper`. No local setup required. Best for frictionless sharing and demo scenarios. Cloud is the default for lowest friction.

### Architecture

```
Browser (skrebe-web /papia route)
    │
    ├── useAudioRecorder hook ─── MediaRecorder API
    │
    └── useTranscribe hook
            │
            ├──[local]──> FastAPI (localhost:8000)
            │                  └── mlx-whisper / faster-whisper
            │
            └──[cloud]──> Modal endpoint (HTTPS)
                               └── faster-whisper (GPU)
```

## Consequences

### Positive

- **Faster shipping**: No Electron packaging, code signing, notarization, or 2GB downloads
- **URL-shareable**: Anyone can use ASR via a link — no install required (cloud mode)
- **Unified codebase**: ASR and Skrebe share the same Next.js app, design system, and deployment
- **Standard protocols**: HTTP/REST replaces ZeroMQ — debuggable with standard tools
- **Incremental delivery**: Local mode ships first; cloud mode adds reach later
- **Lower maintenance**: One deployment target (Vercel + optional local server) instead of per-platform Electron builds

### Negative

- **Local mode requires terminal**: Users must run `uv run python -m src.http_server` manually — no Dock icon or system tray
- **Cloud mode sends audio off-device**: Privacy-sensitive users must use local mode
- **Cloud mode has latency**: Network round-trip adds delay compared to local inference
- **Modal costs**: Cloud GPU inference has per-request costs (mitigated by serverless cold-start model)
- **No offline cloud**: Cloud mode requires internet connectivity

### Neutral

- Electron desktop package (`packages/desktop`) remains in the repo but is deprioritized — it may be revisited if native features (system tray, global hotkeys) are needed
- ZeroMQ IPC (ADR-0003) remains valid for any future Electron revival, but is not used in the web-first path
- The Python inference package (`packages/inference`) gains a new HTTP entry point alongside the existing ZeroMQ server

## References

- Superseded: [ADR-0003](./0003-zeromq-ipc.md) — ZeroMQ for Electron-Python IPC
- Implementation plan: `docs/papia-asr/20-architecture/web-first-plan.md`
- Related: [ADR-0004](./0004-local-first-indexeddb.md) — Local-first architecture (local mode preserves this principle)
