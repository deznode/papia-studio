# inference

FastAPI HTTP server for Papia ASR — offline-capable speech recognition for Cape Verdean Kriolu. Uses `mlx-whisper` on Apple Silicon and `faster-whisper` everywhere else.

## Architecture

Per [ADR-0007](../../docs/adr/0007-asr-web-first-hybrid.md), Papia ASR uses a web-first hybrid:

```
Browser (/papia route) ─┬─[local mode]─> FastAPI on http://localhost:8000  (this package)
                        └─[cloud mode]─> Modal HTTPS endpoint                (faster-whisper, GPU)
```

The `/papia` route in [`@papia/skrebe-web`](../skrebe-web/README.md) is the production client. See the product overview in [`README-PAPIA-ASR.md`](../../README-PAPIA-ASR.md).

## Quick start

From the repo root:

```bash
pnpm install
uv sync
pnpm dev:inference    # cd packages/inference && uv run python -m src.http_server
```

The server listens on `http://localhost:8000`. Health-check it:

```bash
curl http://localhost:8000/api/health
```

## Endpoints

| Method | Path              | Description                                  |
| ------ | ----------------- | -------------------------------------------- |
| `GET`  | `/api/health`     | Server status + active model + device.       |
| `POST` | `/api/transcribe` | Multipart audio upload → JSON transcription. |

`POST /api/transcribe` accepts WAV/WebM/MP3/OGG/FLAC/M4A and returns `{ text, language, duration }`.

## Models & platform

| Platform                       | Backend          | Default model                        |
| ------------------------------ | ---------------- | ------------------------------------ |
| Apple Silicon (`darwin-arm64`) | `mlx-whisper`    | `mlx-community/whisper-large-v3-mlx` |
| Linux / Windows / Intel macOS  | `faster-whisper` | `large-v3` (CPU `int8`)              |

The transcriber is platform-aware (`src/transcriber.py`) — it picks the backend automatically.

Both backends use `pt` (Portuguese) as the language token. There is no Whisper token for Kriolu; Portuguese is the closest available proxy and produces the best baseline transcripts (see ADR-0007 for rationale).

## Configuration

Model and language are passed per call (`src/transcriber.py:transcribe_bytes`). The HTTP layer currently uses defaults; to override, extend `http_server.py` to accept `model` and `language` query parameters.

## Legacy ZeroMQ server

`src/server.py` implements a ZMQ REP socket and exists for the (deprioritized) Electron sidecar in [`packages/desktop`](../desktop/README.md). It is kept in case desktop is revived; the active path is `http_server.py`.

## Development

```bash
pnpm install && uv sync         # one-time setup from repo root
pnpm dev:inference              # run server with reload
pnpm test:inference             # cd packages/inference && uv run pytest
```

Lint follows the repo's Ruff config (rules `E,F,I,UP,B,SIM`, line length 100, Python 3.11+). See [`CLAUDE.md`](../../CLAUDE.md) for shared style rules.

## See also

- [`README-PAPIA-ASR.md`](../../README-PAPIA-ASR.md) — product overview and roadmap.
- [ADR-0007](../../docs/adr/0007-asr-web-first-hybrid.md) — web-first hybrid decision.
- [`@papia/skrebe-web`](../skrebe-web/README.md) — UI consumer of `/api/transcribe`.
- [`packages/training`](../training/README.md) — fine-tuning pipeline (scaffold).
