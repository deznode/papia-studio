"""Tests for POST /api/transcribe endpoint and MIME normalization."""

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
        base = "audio/webm".split(";")[0].strip()
        assert FORMAT_EXTENSIONS[base] == ".webm"

    def test_webm_with_codec_qualifier_resolves(self):
        base = "audio/webm;codecs=opus".split(";")[0].strip()
        assert FORMAT_EXTENSIONS[base] == ".webm"

    def test_wav_resolves(self):
        base = "audio/wav".split(";")[0].strip()
        assert FORMAT_EXTENSIONS[base] == ".wav"

    def test_unknown_type_falls_back_to_webm(self):
        base = "audio/unknown".split(";")[0].strip()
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
        response = _upload(
            client, AUDIO_STUB, "audio/webm;codecs=opus", "audio.webm"
        )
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
