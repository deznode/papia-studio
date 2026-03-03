"""Tests for GET /api/health endpoint."""

from src.http_server import VERSION


class TestHealthEndpoint:
    """Health endpoint returns server status and model metadata."""

    def test_returns_200(self, client):
        response = client.get("/api/health")
        assert response.status_code == 200

    def test_status_is_ok(self, client):
        data = client.get("/api/health").json()
        assert data["status"] == "ok"

    def test_model_is_non_empty(self, client):
        data = client.get("/api/health").json()
        assert data["model"]

    def test_device_is_non_empty(self, client):
        data = client.get("/api/health").json()
        assert data["device"]

    def test_version_matches_constant(self, client):
        data = client.get("/api/health").json()
        assert data["version"] == VERSION
