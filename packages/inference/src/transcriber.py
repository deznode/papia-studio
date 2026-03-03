"""Whisper transcription wrapper with platform-aware backend selection."""

import platform
import tempfile
from pathlib import Path

# Try to import mlx-whisper (Apple Silicon)
try:
    import mlx_whisper

    HAS_MLX_WHISPER = True
except ImportError:
    HAS_MLX_WHISPER = False

# Try to import faster-whisper (Windows/Linux fallback)
try:
    from faster_whisper import WhisperModel

    HAS_FASTER_WHISPER = True
except ImportError:
    HAS_FASTER_WHISPER = False

IS_APPLE_SILICON = platform.system() == "Darwin" and platform.machine() == "arm64"

# Cached faster-whisper model instance
_faster_whisper_model = None
_faster_whisper_model_name: str | None = None


def transcribe(
    audio_path: str | Path,
    model: str | None = None,
    language: str = "pt",  # Portuguese token (closest to Kriolu)
) -> dict:
    """Transcribe audio using the best available backend.

    Args:
        audio_path: Path to audio file (WAV, MP3, etc.)
        model: Model ID or path. Defaults depend on backend.
        language: Language code (pt for Portuguese/Kriolu)

    Returns:
        dict with 'text' and 'segments' keys

    Raises:
        RuntimeError: If no ASR backend is available
    """
    if HAS_MLX_WHISPER and IS_APPLE_SILICON:
        mlx_model = model or "mlx-community/whisper-large-v3-mlx"
        return mlx_whisper.transcribe(
            str(audio_path),
            path_or_hf_repo=mlx_model,
            language=language,
        )

    if HAS_FASTER_WHISPER:
        global _faster_whisper_model, _faster_whisper_model_name
        fw_model = model or "large-v3"
        if _faster_whisper_model is None or _faster_whisper_model_name != fw_model:
            _faster_whisper_model = WhisperModel(fw_model, compute_type="int8")
            _faster_whisper_model_name = fw_model

        segments, info = _faster_whisper_model.transcribe(
            str(audio_path), language=language
        )
        segments_list = list(segments)

        return {
            "text": " ".join(s.text for s in segments_list),
            "segments": [
                {"start": s.start, "end": s.end, "text": s.text}
                for s in segments_list
            ],
        }

    raise RuntimeError(
        "No ASR backend available. "
        "Install mlx-whisper (Apple Silicon) or faster-whisper."
    )


# Format extension mapping for temp files
FORMAT_EXTENSIONS = {
    "audio/webm": ".webm",
    "audio/wav": ".wav",
    "audio/wave": ".wav",
    "audio/x-wav": ".wav",
    "audio/mpeg": ".mp3",
    "audio/mp3": ".mp3",
    "audio/ogg": ".ogg",
    "audio/flac": ".flac",
    "audio/m4a": ".m4a",
    "audio/mp4": ".m4a",
}


def transcribe_bytes(
    audio_bytes: bytes,
    content_type: str = "audio/wav",
    model: str | None = None,
    language: str = "pt",
) -> dict:
    """Transcribe audio from raw bytes.

    Args:
        audio_bytes: Raw audio data
        content_type: MIME type of the audio (e.g., 'audio/webm', 'audio/wav')
        model: Optional model override
        language: Language code (pt for Portuguese/Kriolu)

    Returns:
        dict with 'text', 'language', and 'duration' keys
    """
    # Strip codec qualifier (e.g., "audio/webm;codecs=opus" → "audio/webm")
    base_type = content_type.split(";")[0].strip()
    suffix = FORMAT_EXTENSIONS.get(base_type, ".webm")

    # Write to temp file and transcribe
    with tempfile.NamedTemporaryFile(suffix=suffix, delete=False) as tmp:
        tmp.write(audio_bytes)
        tmp_path = Path(tmp.name)

    try:
        # Call the platform-specific transcribe function
        if model:
            result = transcribe(tmp_path, model=model, language=language)
        else:
            result = transcribe(tmp_path, language=language)

        # Calculate duration from segments if available
        duration = None
        if result.get("segments"):
            last_segment = result["segments"][-1]
            duration = last_segment.get("end")

        return {
            "text": result.get("text", "").strip(),
            "language": language,
            "duration": duration,
        }
    finally:
        # Clean up temp file
        tmp_path.unlink(missing_ok=True)
