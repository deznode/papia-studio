"""Server-side auth + boot guard for the managed sidecar (ADR-0027 §3).

Lifts the Phase-2 design groundwork §3 verbatim. Every *authed* endpoint must
pass three checks, ordered cheap -> expensive so DNS-rebinding requests are
rejected before the constant-time token compare:

  1. Origin  (D3) — present AND exact-match in the 5-origin allowlist, else 403.
                    Missing/``null`` Origin -> 403 (inverts the ``!origin -> allow``
                    fail-open footgun).
  2. Host    (D4) — exact-match against ``{127.0.0.1:8000, localhost:8000}``,
                    never suffix-match (CVE-2024-28224), else 403.
  3. Token   (D5) — ``Authorization: Bearer <tok>`` parsed (malformed scheme
                    rejected pre-compare), ``hmac.compare_digest`` vs
                    ``PAPIA_SIDECAR_TOKEN``, else 401.

The open, contentless liveness probe (``GET /api/health`` with no query string)
is exempt so the shell supervisor can poll without threading the token through
the watchdog (§3.5).

Boot guard (D5): ``PAPIA_SIDECAR_TOKEN`` is read once at import. If it is unset,
authed endpoints fail closed (503) rather than serve open. (Phase 1 sent the
token but did not validate it; Phase 2 flips validation on.)

Failure bodies are minimal and generic — no "missing vs wrong" distinction
(§3.4): Origin/Host -> 403, token -> 401, boot-unset -> 503.
"""

import hmac
import os

from fastapi import FastAPI
from starlette.requests import Request
from starlette.responses import JSONResponse

# Exact-match Origin allowlist — the same 5 origins as the CORS allowlist (§3.1).
# CORS and this server-side check are complementary, not redundant: CORS governs
# what the *browser* exposes to JS; this governs what the *server* acts on.
ALLOWED_ORIGINS: frozenset[str] = frozenset(
    {
        "https://papia.studio",
        "http://localhost:3001",
        "http://localhost:3000",
        "http://127.0.0.1:3001",
        "http://127.0.0.1:3000",
    }
)

# Exact-match Host allowlist — never suffix-match. ``HasSuffix(host, ".localhost")``
# is exactly CVE-2024-28224 (Ollama, CVSS 8.8): ``evil.localhost`` passes it (§3.2).
ALLOWED_HOSTS: frozenset[str] = frozenset({"127.0.0.1:8000", "localhost:8000"})

# Boot guard — read once at import. Unset -> authed endpoints fail closed (§3.3).
# Exposed as a module global so tests can monkeypatch it (see tests/conftest.py).
PAPIA_SIDECAR_TOKEN: str | None = os.environ.get("PAPIA_SIDECAR_TOKEN")


def _is_open_liveness(request: Request) -> bool:
    """Open, contentless liveness: ``GET /api/health`` with no query string (§3.5)."""
    return request.method == "GET" and request.url.path == "/api/health" and not request.url.query


def _reject(request: Request) -> JSONResponse | None:
    """Return a denial response if the request fails auth, else ``None``.

    A fresh response is constructed per call: the CORS middleware wraps this one
    and mutates response headers, so a shared singleton would accumulate headers
    across requests.
    """
    if _is_open_liveness(request):
        return None

    # Boot guard (D5): no token configured -> refuse, never serve open.
    if not PAPIA_SIDECAR_TOKEN:
        return JSONResponse({"error": "unavailable"}, status_code=503)

    # 1. Origin (D3): present AND allowlisted. Missing/null -> 403 (closed).
    origin = request.headers.get("origin")
    if origin is None or origin not in ALLOWED_ORIGINS:
        return JSONResponse({"error": "forbidden"}, status_code=403)

    # 2. Host (D4): exact-match, never suffix-match.
    host = request.headers.get("host")
    if host is None or host not in ALLOWED_HOSTS:
        return JSONResponse({"error": "forbidden"}, status_code=403)

    # 3. Token (D5): Bearer scheme parsed pre-compare; constant-time compare.
    scheme, _, token = request.headers.get("authorization", "").partition(" ")
    if scheme != "Bearer" or not token:
        return JSONResponse({"error": "unauthorized"}, status_code=401)
    if not hmac.compare_digest(token, PAPIA_SIDECAR_TOKEN):
        return JSONResponse({"error": "unauthorized"}, status_code=401)

    return None


def add_sidecar_auth(app: FastAPI) -> None:
    """Register the §3 auth middleware on ``app``.

    Call this **before** adding the CORS middleware so CORS ends up outermost and
    decorates even the 401/403 responses with CORS headers — without them, the
    renderer's ``fetch`` surfaces an opaque ``TypeError`` instead of the 401 it
    needs to detect an unmanaged sidecar (§3.4).
    """

    @app.middleware("http")
    async def _sidecar_auth(request: Request, call_next):  # type: ignore[no-untyped-def]
        denied = _reject(request)
        if denied is not None:
            return denied
        return await call_next(request)
