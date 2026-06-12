"""FastAPI HTTP server for Papia ASR transcription.

Usage:
    uv run python -m src.http_server

The server provides:
    - POST /api/transcribe: Transcribe audio file to text
    - GET /api/health: Check server status and model info
"""

import platform
from typing import Annotated

from fastapi import FastAPI, File, HTTPException, UploadFile
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel

from .transcriber import transcribe_bytes

# API Version
VERSION = "1.0.0"


class TranscribeResponse(BaseModel):
    """Response from transcription endpoint."""

    text: str
    language: str
    duration: float | None = None


class HealthResponse(BaseModel):
    """Response from health check endpoint."""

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

# Configure CORS for local development + the hosted web app (desktop shell)
app.add_middleware(
    CORSMiddleware,
    allow_origins=[
        "http://localhost:3001",  # Next.js dev server
        "http://localhost:3000",  # Alternative port
        "http://127.0.0.1:3001",
        "http://127.0.0.1:3000",
        "https://papia.studio",  # Hosted web app inside the desktop shell (ADR-0027 §3)
    ],
    allow_credentials=True,
    allow_methods=["GET", "POST"],
    # Narrow surface (ADR-0027 §3): only the loopback bearer token + the
    # multipart content type. Phase 2 adds server-side token validation.
    allow_headers=["Authorization", "Content-Type"],
)


@app.get("/api/health", response_model=HealthResponse)
async def health() -> HealthResponse:
    """Check server status and model information."""
    return HealthResponse(
        status="ok",
        model=DEFAULT_MODEL,
        device=DEVICE,
        version=VERSION,
    )


@app.post(
    "/api/transcribe",
    response_model=TranscribeResponse,
    responses={
        400: {"model": ErrorResponse, "description": "Invalid audio format"},
        500: {"model": ErrorResponse, "description": "Transcription failed"},
    },
)
async def transcribe(
    audio: Annotated[UploadFile, File(description="Audio file to transcribe")],
) -> TranscribeResponse:
    """Transcribe audio file to text using Whisper.

    Accepts audio in various formats: WAV, WebM, MP3, OGG, FLAC, M4A.
    Returns transcribed text in the detected language.
    """
    # Validate content type
    content_type = audio.content_type or "audio/wav"
    if not content_type.startswith("audio/"):
        raise HTTPException(
            status_code=400,
            detail=ErrorResponse(
                error="invalid_format",
                message=f"Unsupported content type: {content_type}",
            ).model_dump(),
        )

    try:
        # Read audio bytes
        audio_bytes = await audio.read()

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
        raise HTTPException(
            status_code=500,
            detail=ErrorResponse(
                error="transcription_failed",
                message=str(e),
            ).model_dump(),
        ) from e


def main() -> None:
    """Run the server."""
    import uvicorn

    # Bind to loopback only: the sidecar must not be reachable from the LAN.
    # The desktop shell (ADR-0027) and local dev both reach it via 127.0.0.1.
    uvicorn.run(
        "src.http_server:app",
        host="127.0.0.1",
        port=8000,
        reload=True,
    )


if __name__ == "__main__":
    main()
