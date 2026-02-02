"""Whisper transcription wrapper for Apple Silicon (mlx-whisper)."""

import platform
import tempfile
from pathlib import Path

# Use mlx-whisper on Apple Silicon, faster-whisper as fallback
if platform.system() == "Darwin" and platform.machine() == "arm64":
    import mlx_whisper

    def transcribe(
        audio_path: str | Path,
        model: str = "mlx-community/whisper-large-v3-mlx",
        language: str = "pt",  # Portuguese token (closest to Kriolu)
    ) -> dict:
        """Transcribe audio using mlx-whisper on Apple Silicon.

        Args:
            audio_path: Path to audio file (WAV, MP3, etc.)
            model: HuggingFace model ID or local path
            language: Language code (pt for Portuguese/Kriolu)

        Returns:
            dict with 'text' and 'segments' keys
        """
        result = mlx_whisper.transcribe(
            str(audio_path),
            path_or_hf_repo=model,
            language=language,
        )
        return result

else:
    # Fallback for Windows/Linux
    from faster_whisper import WhisperModel

    _model: WhisperModel | None = None

    def transcribe(
        audio_path: str | Path,
        model: str = "large-v3",
        language: str = "pt",
    ) -> dict:
        """Transcribe audio using faster-whisper (CTranslate2).

        Args:
            audio_path: Path to audio file
            model: Model size (tiny, base, small, medium, large-v3)
            language: Language code

        Returns:
            dict with 'text' and 'segments' keys
        """
        global _model
        if _model is None:
            _model = WhisperModel(model, compute_type="int8")

        segments, info = _model.transcribe(str(audio_path), language=language)
        segments_list = list(segments)

        return {
            "text": " ".join(s.text for s in segments_list),
            "segments": [
                {"start": s.start, "end": s.end, "text": s.text}
                for s in segments_list
            ],
        }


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
    # Determine file extension from content type
    suffix = FORMAT_EXTENSIONS.get(content_type, ".wav")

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
