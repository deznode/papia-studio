"""Shared fixtures for inference package tests.

The Phase-2 auth boundary (src/auth.py, ADR-0027 §3) fails closed: with no
``PAPIA_SIDECAR_TOKEN`` set, every authed endpoint returns 503, and even with a
token, requests need a valid Origin + Host. To keep the existing health/transcribe
suites green, the ``client`` fixture injects a known token + a valid Origin/Host
by default. Auth-rejection tests use ``unauth_client`` (valid Host only) or build
their own client with ``make_client``.
"""

import pytest
from fastapi.testclient import TestClient

# Known token injected for the test session. The autouse fixture monkeypatches the
# module global ``auth.PAPIA_SIDECAR_TOKEN`` (read once at import) to this value.
TEST_TOKEN = "test-sidecar-token-0123456789abcdef"

# A valid loopback base URL so httpx sets ``Host: localhost:8000`` (an allowlisted
# host). The default TestClient base_url ("http://testserver") would 403 on Host.
VALID_BASE_URL = "http://localhost:8000"

# An allowlisted Origin (one of the 5 in auth.ALLOWED_ORIGINS).
VALID_ORIGIN = "http://localhost:3001"


@pytest.fixture(autouse=True)
def _set_token(monkeypatch):
    """Inject a known token so the boot guard does not fail authed endpoints closed."""
    import src.auth as auth

    monkeypatch.setattr(auth, "PAPIA_SIDECAR_TOKEN", TEST_TOKEN)


def make_client(*, base_url: str = VALID_BASE_URL, headers: dict | None = None) -> TestClient:
    """Build a TestClient with an explicit base_url (Host) and default headers."""
    from src.http_server import app

    client = TestClient(app, base_url=base_url)
    if headers:
        client.headers.update(headers)
    return client


@pytest.fixture
def client():
    """Fully authed client: valid Host + Origin + Bearer token on every request."""
    return make_client(
        headers={
            "Origin": VALID_ORIGIN,
            "Authorization": f"Bearer {TEST_TOKEN}",
        }
    )


@pytest.fixture
def unauth_client():
    """Valid Host only, no Origin/token — for auth-rejection tests."""
    return make_client()
