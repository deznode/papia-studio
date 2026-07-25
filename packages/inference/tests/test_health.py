"""Tests for GET /api/health — open liveness vs authed detail split (D1)."""

from src.http_server import VERSION

from .conftest import VALID_ORIGIN, make_client


class TestOpenLiveness:
    """GET /api/health with no query string is open + contentless."""

    def test_returns_200(self, unauth_client):
        # No Origin, no Host allowlist concern, no token — still 200.
        response = unauth_client.get("/api/health")
        assert response.status_code == 200

    def test_status_is_ok(self, unauth_client):
        assert unauth_client.get("/api/health").json() == {"status": "ok"}

    def test_body_omits_model_device_version(self, unauth_client):
        data = unauth_client.get("/api/health").json()
        assert "model" not in data
        assert "device" not in data
        assert "version" not in data

    def test_liveness_works_with_arbitrary_host(self):
        # The supervisor liveness path needs no token and no valid Origin/Host.
        client = make_client(base_url="http://anything.example")
        assert client.get("/api/health").status_code == 200


class TestAuthedDetail:
    """GET /api/health?detail=1 is behind Origin + Host + token."""

    def test_authed_returns_full_detail(self, client):
        data = client.get("/api/health", params={"detail": 1}).json()
        assert data["status"] == "ok"
        assert data["model"]
        assert data["device"]
        assert data["version"] == VERSION

    def test_detail_without_token_is_401(self, unauth_client):
        # Valid Host, valid Origin, but no token -> 401.
        resp = unauth_client.get(
            "/api/health", params={"detail": 1}, headers={"Origin": VALID_ORIGIN}
        )
        assert resp.status_code == 401

    def test_detail_without_origin_is_403(self, unauth_client):
        # Valid Host, no Origin -> 403 (Origin checked before token).
        resp = unauth_client.get("/api/health", params={"detail": 1})
        assert resp.status_code == 403
