"""FastAPI HTTP server for Papia ASR transcription.

Usage:
    uv run python -m src.http_server

The server provides:
    - POST /api/transcribe: Transcribe audio file to text (authed, hardened)
    - GET /api/health: Open contentless liveness; ?detail=1 returns model info (authed)

Auth (ADR-0027 §3, Phase 2) is enforced by ``auth.add_sidecar_auth`` — every
endpoint except the open liveness probe requires Origin + Host + Bearer token.
"""

import logging
import os
import platform
import threading
from typing import Annotated

from fastapi import FastAPI, File, HTTPException, Request, UploadFile
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel

from .auth import ALLOWED_ORIGINS, add_sidecar_auth
from .transcriber import transcribe_bytes
from .watchdog import start_orphan_watchdog

logger = logging.getLogger(__name__)

# API Version
VERSION = "1.0.0"

# Upload-size cap (§4.2). Placeholder ~25 MB — calibrate against real Kriolu
# narration clip lengths (the MFA-spike corpus in packages/asr-data-pipeline)
# before relying on the exact number. Structure is settled; the number is not.
MAX_UPLOAD_BYTES = 25 * 1024 * 1024

# Streaming-read chunk size for the bounded upload read (§4.2).
_READ_CHUNK_BYTES = 64 * 1024

# Single-flight slot (§4.1, D2). The Whisper call is CPU/GPU-bound, so one
# in-flight transcription at a time; a held slot returns 429 immediately rather
# than queueing (a large adversarial upload holding the slot is itself the DoS).
_TRANSCRIBE_SLOT = threading.Semaphore(1)


class TranscribeResponse(BaseModel):
    """Response from transcription endpoint."""

    text: str
    language: str
    duration: float | None = None


class HealthDetailResponse(BaseModel):
    """Authed health detail (model/device/version). Behind Origin+Host+token."""

    status: str
    model: str
    device: str
    version: str


class ErrorResponse(BaseModel):
    """Error response format."""

    error: str
    message: str


# Determine device and model based on platform
IS_APPLE_SILICON = platform.system() == "Darwin" and platform.machine() == "arm64"
DEFAULT_MODEL = "mlx-community/whisper-large-v3-mlx" if IS_APPLE_SILICON else "large-v3"
DEVICE = "mps" if IS_APPLE_SILICON else "cpu"

# Create FastAPI app
app = FastAPI(
    title="Papia ASR",
    description="Speech recognition for Cape Verdean Kriolu",
    version=VERSION,
)

# Register the §3 auth middleware BEFORE CORS so CORS wraps it (outermost) and
# decorates even 401/403 responses with CORS headers (auth.add_sidecar_auth docstring).
add_sidecar_auth(app)

# Configure CORS for local development + the hosted web app (desktop shell).
# CORS and the server-side Origin/Host check (auth.py §3) are complementary, not
# redundant — see auth.py module docstring.
app.add_middleware(
    CORSMiddleware,
    allow_origins=sorted(ALLOWED_ORIGINS),
    allow_credentials=True,
    allow_methods=["GET", "POST"],
    # Narrow surface (ADR-0027 §3): only the loopback bearer token + the
    # multipart content type.
    allow_headers=["Authorization", "Content-Type"],
)


@app.get("/api/health")
async def health(detail: bool = False) -> dict[str, str]:
    """Health check (ADR-0027 §3.5, D1).

    - ``GET /api/health`` (no query) -> open, contentless ``{"status":"ok"}``.
      The auth middleware exempts this exact shape so the shell supervisor can
      poll liveness without a token.
    - ``GET /api/health?detail=1`` -> ``{status,model,device,version}``, behind
      Origin + Host + token (the query string defeats the liveness exemption).
      The rich body is an Apple-Silicon fingerprint + CVE-targeting version, so
      it is moved behind the token.
    """
    if detail:
        return HealthDetailResponse(
            status="ok",
            model=DEFAULT_MODEL,
            device=DEVICE,
            version=VERSION,
        ).model_dump()
    return {"status": "ok"}


async def _read_capped(audio: UploadFile, cap: int) -> bytes | None:
    """Read the upload in bounded chunks, aborting if it exceeds ``cap`` (§4.2).

    Returns the bytes, or ``None`` if the stream exceeds the cap. ``Content-Length``
    is attacker-controlled and must not be trusted as the only guard (Starlette
    #2155): the only reliable cap counts received bytes.
    """
    chunks: list[bytes] = []
    total = 0
    while True:
        chunk = await audio.read(_READ_CHUNK_BYTES)
        if not chunk:
            break
        total += len(chunk)
        if total > cap:
            return None
        chunks.append(chunk)
    return b"".join(chunks)


@app.post(
    "/api/transcribe",
    response_model=TranscribeResponse,
    responses={
        400: {"model": ErrorResponse, "description": "Invalid audio format"},
        413: {"model": ErrorResponse, "description": "Upload too large"},
        429: {"model": ErrorResponse, "description": "Transcription already in progress"},
        500: {"model": ErrorResponse, "description": "Transcription failed"},
    },
)
async def transcribe(
    request: Request,
    audio: Annotated[UploadFile, File(description="Audio file to transcribe")],
) -> TranscribeResponse:
    """Transcribe audio file to text using Whisper.

    Accepts audio in various formats: WAV, WebM, MP3, OGG, FLAC, M4A.
    Returns transcribed text in the detected language.

    Hardened per §4 P0: single-flight (429 when busy), dual upload-size cap (413),
    and a generic 500 body that never leaks ``str(e)``.
    """
    # Validate content type (cheap, no slot needed).
    content_type = audio.content_type or "audio/wav"
    if not content_type.startswith("audio/"):
        raise HTTPException(
            status_code=400,
            detail=ErrorResponse(
                error="invalid_format",
                message=f"Unsupported content type: {content_type}",
            ).model_dump(),
        )

    # Early reject on declared Content-Length (§4.2) — cheap, before taking the slot.
    declared = request.headers.get("content-length")
    if declared is not None and declared.isdigit() and int(declared) > MAX_UPLOAD_BYTES:
        raise HTTPException(
            status_code=413,
            detail=ErrorResponse(
                error="payload_too_large",
                message="Audio upload exceeds the size limit",
            ).model_dump(),
        )

    # Single-flight (§4.1, D2): non-blocking acquire; held -> 429 immediately.
    if not _TRANSCRIBE_SLOT.acquire(blocking=False):
        raise HTTPException(
            status_code=429,
            detail=ErrorResponse(
                error="busy",
                message="A transcription is already in progress",
            ).model_dump(),
        )
    try:
        # Bounded streaming read — don't trust Content-Length (§4.2).
        audio_bytes = await _read_capped(audio, MAX_UPLOAD_BYTES)
        if audio_bytes is None:
            raise HTTPException(
                status_code=413,
                detail=ErrorResponse(
                    error="payload_too_large",
                    message="Audio upload exceeds the size limit",
                ).model_dump(),
            )

        if not audio_bytes:
            raise HTTPException(
                status_code=400,
                detail=ErrorResponse(
                    error="empty_file",
                    message="Audio file is empty",
                ).model_dump(),
            )

        # Transcribe
        result = transcribe_bytes(audio_bytes, content_type=content_type)

        return TranscribeResponse(
            text=result["text"],
            language=result["language"],
            duration=result.get("duration"),
        )

    except HTTPException:
        raise
    except Exception as e:
        # No str(e) in the body (§4.3): it can leak host paths, lib versions, or
        # input fragments. Log the real exception server-side only.
        logger.exception("transcription failed")
        raise HTTPException(
            status_code=500,
            detail=ErrorResponse(
                error="transcription_failed",
                message="Transcription failed",
            ).model_dump(),
        ) from e
    finally:
        _TRANSCRIBE_SLOT.release()


def main() -> None:
    """Run the server."""
    import uvicorn

    # Disable the dev reloader under the managed shell (§4 P2 #7): reload watchers
    # are needless footgun surface and the reloader subprocess confuses the
    # parent-PID watchdog. Opt back in for local dev via PAPIA_SIDECAR_RELOAD=1.
    reload = os.environ.get("PAPIA_SIDECAR_RELOAD") == "1"

    # Orphan guard (FR-003): self-terminate if the spawning shell dies. No-op for
    # an unmanaged dev launch (no PAPIA_SIDECAR_TOKEN). Started before the
    # blocking uvicorn.run; skipped under reload (the reloader subprocess owns
    # the lifecycle and would confuse the ppid check).
    if not reload:
        start_orphan_watchdog()

    # Bind to loopback only: the sidecar must not be reachable from the LAN.
    # The desktop shell (ADR-0027) and local dev both reach it via 127.0.0.1.
    uvicorn.run(
        "src.http_server:app",
        host="127.0.0.1",
        port=8000,
        reload=reload,
    )


if __name__ == "__main__":
    main()
