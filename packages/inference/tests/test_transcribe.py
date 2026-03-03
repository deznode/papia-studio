"""Tests for POST /api/transcribe endpoint."""

import io
from unittest.mock import patch

import pytest

MOCK_RESULT = {"text": "bon dia", "language": "pt", "duration": 1.5}
AUDIO_STUB = b"\x00\x01\x02\x03"  # Minimal non-empty bytes


def _upload(client, audio_bytes, content_type="audio/wav", filename="audio.wav"):
    """Helper to POST audio to the transcribe endpoint."""
    return client.post(
        "/api/transcribe",
        files={"audio": (filename, io.BytesIO(audio_bytes), content_type)},
    )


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
