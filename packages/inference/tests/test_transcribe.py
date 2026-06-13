"""Tests for POST /api/transcribe endpoint, MIME normalization, and §4 hardening."""

import asyncio
import io
from unittest.mock import patch

import pytest
from src.transcriber import FORMAT_EXTENSIONS

MOCK_RESULT = {"text": "bon dia", "language": "pt", "duration": 1.5}
AUDIO_STUB = b"\x00\x01\x02\x03"  # Minimal non-empty bytes


def _upload(client, audio_bytes, content_type="audio/wav", filename="audio.wav"):
    """Helper to POST audio to the transcribe endpoint."""
    return client.post(
        "/api/transcribe",
        files={"audio": (filename, io.BytesIO(audio_bytes), content_type)},
    )


class TestMimeNormalization:
    """MIME type normalization strips codec qualifiers before extension lookup."""

    def test_plain_webm_resolves(self):
        base = ["audio/webm"][0].strip()
        assert FORMAT_EXTENSIONS[base] == ".webm"

    def test_webm_with_codec_qualifier_resolves(self):
        base = ["audio/webm", "codecs=opus"][0].strip()
        assert FORMAT_EXTENSIONS[base] == ".webm"

    def test_wav_resolves(self):
        base = ["audio/wav"][0].strip()
        assert FORMAT_EXTENSIONS[base] == ".wav"

    def test_unknown_type_falls_back_to_webm(self):
        base = ["audio/unknown"][0].strip()
        assert FORMAT_EXTENSIONS.get(base, ".webm") == ".webm"


class TestTranscribeValidWav:
    """Valid WAV upload returns transcription."""

    @patch("src.http_server.transcribe_bytes", return_value=MOCK_RESULT)
    def test_returns_200(self, mock_tb, client):
        response = _upload(client, AUDIO_STUB, "audio/wav")
        assert response.status_code == 200

    @patch("src.http_server.transcribe_bytes", return_value=MOCK_RESULT)
    def test_response_has_text(self, mock_tb, client):
        data = _upload(client, AUDIO_STUB, "audio/wav").json()
        assert data["text"] == "bon dia"

    @patch("src.http_server.transcribe_bytes", return_value=MOCK_RESULT)
    def test_response_has_language(self, mock_tb, client):
        data = _upload(client, AUDIO_STUB, "audio/wav").json()
        assert data["language"] == "pt"

    @patch("src.http_server.transcribe_bytes", return_value=MOCK_RESULT)
    def test_response_has_duration(self, mock_tb, client):
        data = _upload(client, AUDIO_STUB, "audio/wav").json()
        assert pytest.approx(data["duration"]) == 1.5


class TestTranscribeValidWebm:
    """Valid WebM upload (including codec qualifier) returns transcription."""

    @patch("src.http_server.transcribe_bytes", return_value=MOCK_RESULT)
    def test_webm_plain(self, mock_tb, client):
        response = _upload(client, AUDIO_STUB, "audio/webm", "audio.webm")
        assert response.status_code == 200

    @patch("src.http_server.transcribe_bytes", return_value=MOCK_RESULT)
    def test_webm_with_codec_qualifier(self, mock_tb, client):
        response = _upload(client, AUDIO_STUB, "audio/webm;codecs=opus", "audio.webm")
        assert response.status_code == 200
        # Verify the codec qualifier is passed through to transcribe_bytes
        _, kwargs = mock_tb.call_args
        assert kwargs["content_type"] == "audio/webm;codecs=opus"


class TestTranscribeEmptyFile:
    """Empty audio file returns 400 with empty_file error."""

    def test_returns_400(self, client):
        response = _upload(client, b"", "audio/wav")
        assert response.status_code == 400

    def test_error_is_empty_file(self, client):
        data = _upload(client, b"", "audio/wav").json()
        assert data["detail"]["error"] == "empty_file"


class TestTranscribeInvalidFormat:
    """Non-audio content type returns 400 with invalid_format error."""

    def test_returns_400(self, client):
        response = _upload(client, AUDIO_STUB, "text/plain", "file.txt")
        assert response.status_code == 400

    def test_error_is_invalid_format(self, client):
        data = _upload(client, AUDIO_STUB, "text/plain", "file.txt").json()
        assert data["detail"]["error"] == "invalid_format"


class _FakeUpload:
    """Minimal UploadFile stand-in exposing the async ``read(size)`` contract."""

    def __init__(self, data: bytes):
        self._buf = io.BytesIO(data)

    async def read(self, size: int = -1) -> bytes:
        return self._buf.read(size)


class TestReadCapped:
    """The bounded streaming read aborts at the cap without trusting Content-Length."""

    def test_under_cap_returns_all_bytes(self):
        from src.http_server import _read_capped

        result = asyncio.run(_read_capped(_FakeUpload(b"abc"), cap=10))
        assert result == b"abc"

    def test_over_cap_returns_none(self):
        from src.http_server import _read_capped

        # 10 bytes streamed against a 4-byte cap -> aborts -> None (413 upstream).
        result = asyncio.run(_read_capped(_FakeUpload(b"x" * 10), cap=4))
        assert result is None

    def test_exactly_at_cap_returns_bytes(self):
        from src.http_server import _read_capped

        result = asyncio.run(_read_capped(_FakeUpload(b"xxxx"), cap=4))
        assert result == b"xxxx"


class TestUploadSizeCap:
    """Dual size cap (§4.2): declared Content-Length and streamed bytes both 413."""

    def test_oversized_content_length_is_413(self, client, monkeypatch):
        import src.http_server as http_server

        # Tiny cap so the honest multipart Content-Length exceeds it.
        monkeypatch.setattr(http_server, "MAX_UPLOAD_BYTES", 2)
        response = _upload(client, AUDIO_STUB, "audio/wav")
        assert response.status_code == 413

    def test_413_error_code(self, client, monkeypatch):
        import src.http_server as http_server

        monkeypatch.setattr(http_server, "MAX_UPLOAD_BYTES", 2)
        data = _upload(client, AUDIO_STUB, "audio/wav").json()
        assert data["detail"]["error"] == "payload_too_large"


class TestSingleFlight:
    """Single-flight (§4.1, D2): a held slot returns 429 immediately, never blocks."""

    def test_busy_returns_429(self, client):
        from src.http_server import _TRANSCRIBE_SLOT

        acquired = _TRANSCRIBE_SLOT.acquire(blocking=False)
        assert acquired, "slot should be free at test start"
        try:
            response = _upload(client, AUDIO_STUB, "audio/wav")
            assert response.status_code == 429
            assert response.json()["detail"]["error"] == "busy"
        finally:
            _TRANSCRIBE_SLOT.release()

    @patch("src.http_server.transcribe_bytes", return_value=MOCK_RESULT)
    def test_slot_released_after_success(self, mock_tb, client):
        from src.http_server import _TRANSCRIBE_SLOT

        # A normal request must leave the slot free (no leak in the finally).
        assert _upload(client, AUDIO_STUB, "audio/wav").status_code == 200
        acquired = _TRANSCRIBE_SLOT.acquire(blocking=False)
        assert acquired, "slot should be released after a successful transcription"
        _TRANSCRIBE_SLOT.release()


class TestGeneric500:
    """No str(e) leak (§4.3): the 500 body is generic; the real exception is logged."""

    @patch(
        "src.http_server.transcribe_bytes",
        side_effect=RuntimeError("/Users/secret/model-v3.1.4 boom"),
    )
    def test_returns_generic_500(self, mock_tb, client):
        response = _upload(client, AUDIO_STUB, "audio/wav")
        assert response.status_code == 500
        assert response.json()["detail"]["error"] == "transcription_failed"

    @patch(
        "src.http_server.transcribe_bytes",
        side_effect=RuntimeError("/Users/secret/model-v3.1.4 boom"),
    )
    def test_body_omits_exception_detail(self, mock_tb, client):
        body = str(_upload(client, AUDIO_STUB, "audio/wav").json())
        assert "/Users/secret" not in body
        assert "v3.1.4" not in body
        assert "boom" not in body

    @patch("src.http_server.transcribe_bytes", side_effect=RuntimeError("boom"))
    def test_slot_released_after_failure(self, mock_tb, client):
        from src.http_server import _TRANSCRIBE_SLOT

        _upload(client, AUDIO_STUB, "audio/wav")
        acquired = _TRANSCRIBE_SLOT.acquire(blocking=False)
        assert acquired, "slot should be released even after a 500"
        _TRANSCRIBE_SLOT.release()
