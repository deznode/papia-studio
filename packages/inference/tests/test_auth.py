"""Tests for the §3 auth boundary (src/auth.py) — Origin + Host + token.

The auth matrix per the design groundwork §3: Origin/Host failures -> 403
(checked before the constant-time token compare); token failures -> 401; boot
with an unset token -> authed endpoints fail closed (503); the open liveness
probe passes with no headers at all.
"""

import io

from .conftest import TEST_TOKEN, VALID_ORIGIN, make_client

# A transcribe upload is the canonical authed endpoint exercised below.
_AUDIO = b"\x00\x01\x02\x03"


def _bearer(token: str = TEST_TOKEN) -> dict[str, str]:
    return {"Origin": VALID_ORIGIN, "Authorization": f"Bearer {token}"}


def _post_transcribe(client):
    return client.post(
        "/api/transcribe",
        files={"audio": ("audio.wav", io.BytesIO(_AUDIO), "audio/wav")},
    )


class TestOriginCheck:
    """Origin must be present AND exact-match in the allowlist, else 403."""

    def test_missing_origin_is_403(self, unauth_client):
        # Valid Host, valid token, but no Origin -> 403.
        unauth_client.headers.update({"Authorization": f"Bearer {TEST_TOKEN}"})
        assert _post_transcribe(unauth_client).status_code == 403

    def test_null_origin_is_403(self, unauth_client):
        unauth_client.headers.update({"Origin": "null", "Authorization": f"Bearer {TEST_TOKEN}"})
        assert _post_transcribe(unauth_client).status_code == 403

    def test_foreign_origin_is_403(self, unauth_client):
        unauth_client.headers.update(
            {"Origin": "https://evil.example", "Authorization": f"Bearer {TEST_TOKEN}"}
        )
        assert _post_transcribe(unauth_client).status_code == 403

    def test_origin_rejected_before_token_compare(self, unauth_client):
        # Bad Origin AND bad token -> 403 (Origin wins; token never compared).
        unauth_client.headers.update(
            {"Origin": "https://evil.example", "Authorization": "Bearer wrong-token"}
        )
        assert _post_transcribe(unauth_client).status_code == 403


class TestHostCheck:
    """Host must exact-match {127.0.0.1:8000, localhost:8000}, never suffix-match."""

    def test_evil_localhost_suffix_is_403(self):
        # CVE-2024-28224: evil.localhost must NOT pass a suffix match.
        client = make_client(base_url="http://evil.localhost:8000", headers=_bearer())
        assert _post_transcribe(client).status_code == 403

    def test_lan_host_is_403(self):
        client = make_client(base_url="http://192.168.1.10:8000", headers=_bearer())
        assert _post_transcribe(client).status_code == 403

    def test_127_0_0_1_host_is_allowed(self):
        client = make_client(base_url="http://127.0.0.1:8000", headers=_bearer())
        # Passes Origin+Host+token; mocked transcriber returns 200 elsewhere, but
        # here we only assert it cleared the auth gate (not 401/403).
        assert _post_transcribe(client).status_code not in (401, 403)


class TestTokenCheck:
    """Bearer token parsed pre-compare; bad/no token -> 401 generic body."""

    def test_no_token_is_401(self, unauth_client):
        unauth_client.headers.update({"Origin": VALID_ORIGIN})
        assert _post_transcribe(unauth_client).status_code == 401

    def test_wrong_token_is_401(self, unauth_client):
        unauth_client.headers.update(
            {"Origin": VALID_ORIGIN, "Authorization": "Bearer wrong-token"}
        )
        assert _post_transcribe(unauth_client).status_code == 401

    def test_malformed_scheme_is_401(self, unauth_client):
        # Not a Bearer scheme -> rejected before compare.
        unauth_client.headers.update({"Origin": VALID_ORIGIN, "Authorization": TEST_TOKEN})
        assert _post_transcribe(unauth_client).status_code == 401

    def test_401_body_is_generic(self, unauth_client):
        unauth_client.headers.update(
            {"Origin": VALID_ORIGIN, "Authorization": "Bearer wrong-token"}
        )
        assert _post_transcribe(unauth_client).json() == {"error": "unauthorized"}

    def test_valid_trio_clears_auth(self, client):
        # Valid Origin + Host + token -> not rejected by auth (not 401/403).
        assert _post_transcribe(client).status_code not in (401, 403)


class TestBootGuard:
    """Unset PAPIA_SIDECAR_TOKEN -> authed endpoints fail closed (503)."""

    def test_unset_token_fails_closed(self, monkeypatch):
        import src.auth as auth

        monkeypatch.setattr(auth, "PAPIA_SIDECAR_TOKEN", None)
        client = make_client(headers=_bearer())
        assert _post_transcribe(client).status_code == 503

    def test_unset_token_leaves_open_liveness_alive(self, monkeypatch):
        import src.auth as auth

        monkeypatch.setattr(auth, "PAPIA_SIDECAR_TOKEN", None)
        client = make_client()
        # Liveness is exempt regardless of the boot guard.
        assert client.get("/api/health").status_code == 200


class TestCorsWrapsAuth:
    """CORS is registered before the auth middleware, so it is the outermost
    layer and decorates even 401/403 rejections with CORS headers. Without this
    ordering the renderer sees an opaque network/CORS TypeError instead of a
    readable 401 it can act on."""

    def test_401_rejection_carries_cors_header(self):
        client = make_client(
            headers={"Origin": VALID_ORIGIN, "Authorization": "Bearer wrong-token"}
        )
        resp = client.get("/api/health?detail=1")
        assert resp.status_code == 401
        assert resp.headers.get("access-control-allow-origin") == VALID_ORIGIN
