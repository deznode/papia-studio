# @papia/desktop

Electron + React desktop shell for Papia ASR.

> **Scaffolding only — deprioritized.** The active ASR surface is the `/papia` route in [`@papia/skrebe-web`](../skrebe-web/README.md), per [ADR-0007](../../docs/adr/0007-asr-web-first-hybrid.md). This package is kept around in case native features (system tray, global hotkeys) are needed later, but is not under active development.

## What this was

An Electron app intended to host the Papia ASR UI alongside a Python sidecar:

- **Main process** (`src/main/index.ts`) — spawns the Python ASR server and manages window lifecycle. Uses `fix-path` so Homebrew tools (e.g. `uv`) resolve when the app is launched from Finder/Dock on macOS.
- **Preload** (`src/preload/index.ts`) — IPC bridge exposing `window.api`.
- **Renderer** (`src/renderer/`) — React 19 + Vite + Tailwind CSS 4.
- **Build tooling** — `electron-vite`.

The Python sidecar is the ZeroMQ server in [`packages/inference/src/server.py`](../inference/README.md#legacy-zeromq-server), spawned on `localhost:5555`.

## Why it's deprioritized

The web-first hybrid architecture lets users transcribe locally (`http://localhost:8000`, FastAPI) or in the cloud (Modal) directly from the browser — no per-platform Electron builds, no notarization, no 2GB downloads. See [ADR-0007](../../docs/adr/0007-asr-web-first-hybrid.md) and [`README-PAPIA-ASR.md`](../../README-PAPIA-ASR.md).

## If you want to revive it

The Python sidecar is gated by a hardcoded flag at `src/main/index.ts:17`:

```ts
const ENABLE_PYTHON_BACKEND = false; // flip to true
```

Then:

```bash
pnpm install
uv sync
pnpm --filter @papia/desktop dev    # electron-vite dev
pnpm --filter @papia/desktop build  # produces a packageable build
```

The sidecar contract (`src.server` over ZMQ on port 5555) lives in [`packages/inference`](../inference/README.md). Switching to the FastAPI HTTP backend would mean targeting `http://localhost:8000` from the renderer instead of going through IPC.

## Related

- [ADR-0007 — ASR web-first hybrid](../../docs/adr/0007-asr-web-first-hybrid.md)
- [`README-PAPIA-ASR.md`](../../README-PAPIA-ASR.md)
- [`packages/inference`](../inference/README.md) — both the active FastAPI server and the legacy ZMQ sidecar live here.
