"""Whisper transcription wrapper for Apple Silicon (mlx-whisper)."""

import platform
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
