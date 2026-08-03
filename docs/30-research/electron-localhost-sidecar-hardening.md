---
title: "Securing a Managed Localhost Sidecar HTTP Server in an Electron Shell — Loopback Token, Origin Allowlist, DNS Rebinding, Health Endpoint, and Concurrency Limits"
version: "1.0.0"
status: Published
created: 2026-06-13
last_updated: 2026-06-13
slug: securing-managed-localhost-sidecar-http-server-electron-shell-loopback-token-origin-allowlist-dns-rebinding-health-endpoint-concurrency-limits
aliases:
  [
    "localhost sidecar security electron",
    "loopback token authentication desktop app",
    "dns rebinding localhost defense",
    "fastapi sidecar security",
  ]
tags:
  [
    "security",
    "electron",
    "fastapi",
    "localhost",
    "dns-rebinding",
    "sidecar",
    "whisper",
    "asr",
  ]
promoted_at: 2026-06-13T02:08:15.832206Z
last_refreshed: 2026-06-13T00:22:45.120612+00:00
sources: []
---

## <!-- AUTO-GENERATED: Start -->

slug: securing-managed-localhost-sidecar-http-server-electron-shell-loopback-token-origin-allowlist-dns-rebinding-health-endpoint-concurrency-limits
title: Securing a Managed Localhost Sidecar HTTP Server in an Electron Shell — Loopback Token, Origin Allowlist, DNS Rebinding, Health Endpoint, and Concurrency Limits
aliases:

- localhost sidecar security electron
- loopback token authentication desktop app
- dns rebinding localhost defense
- fastapi sidecar security
  researched_at: 2026-06-12T00:00:00.000Z
  expires_at: 2026-07-12T00:00:00.000Z
  tags:
- security
- electron
- fastapi
- localhost
- dns-rebinding
- sidecar
- whisper
- asr
  sources:
- url: https://modelcontextprotocol.io/specification/2025-11-25/basic/transports
  title: MCP Spec 2025-11-25 — Streamable HTTP Security Warning (MUST validate Origin)
- url: https://osv.dev/vulnerability/GHSA-w48q-cv73-mx4w
  title: CVE-2025-66414 — MCP TypeScript SDK DNS rebinding (OSV)
- url: https://nvd.nist.gov/vuln/detail/CVE-2025-66416
  title: CVE-2025-66416 — MCP Python SDK DNS rebinding (NVD)
- url: https://www.nccgroup.com/research/technical-advisory-ollama-dns-rebinding-attack-cve-2024-28224/
  title: NCC Group — Ollama CVE-2024-28224 DNS rebinding advisory
- url: https://github.com/JLLeitschuh/security-research/security/advisories/GHSA-8rgw-6xp9-2fg3
  title: Playwright MCP DNS rebinding advisory — Origin header not validated
- url: https://rafter.so/blog/mcp-dns-rebinding-localhost
  title: Rafter — MCP DNS Rebinding deep-dive (CVE-2025-66414)
- url: https://github.blog/security/application-security/localhost-dangers-cors-and-dns-rebinding/
  title: GitHub Blog — Localhost dangers, CORS and DNS rebinding (April 2025)
- url: https://github.blog/security/application-security/dns-rebinding-attacks-explained-the-lookup-is-coming-from-inside-the-house/
  title: GitHub Blog — DNS rebinding attacks explained (June 2025)
- url: https://vulnerablemcp.info/vuln/cve-2025-66414-66416-dns-rebinding-mcp-sdks.html
  title: VulnerableMCP — CVE-2025-66414/66416 analysis
- url: https://github.com/modelcontextprotocol/inspector/pull/1161
  title: MCP Inspector PR#1161 — fix missing Origin = deny (fail-closed)
- url: https://agentseal.org/mcp/figma-console-mcp/exploit-report
  title: AgentSeal — figma-console-mcp exploit: missing Origin = allow footgun
- url: https://help.figma.com/hc/en-us/articles/5601429983767-Guide-to-the-Figma-desktop-app
  title: Figma Help — FigmaAgent origin restriction to figma.com
- url: https://huggingface.co/ryansecuritytest-fanpierlabs/ollama-dns-rebinding-poc/blob/main/03-ollama-dns-rebinding-host-bypass.md
  title: Ollama overly permissive TLD allow-list Host bypass
- url: https://nvd.nist.gov/vuln/detail/CVE-2025-6514
  title: CVE-2025-6514 — mcp-remote OS command injection (JFrog)
- url: https://github.com/cursor/cursor/security/advisories/GHSA-4cxx-hrm3-49rm
  title: CVE-2025-54135 — CurXecute, Cursor MCP RCE via prompt injection
- url: https://cheatsheetseries.owasp.org/cheatsheets/File_Upload_Cheat_Sheet.html
  title: OWASP File Upload Cheat Sheet — Content-Type is client-controlled
- url: https://cwe.mitre.org/data/definitions/409
  title: CWE-409 — Improper Handling of Highly Compressed Data (Decompression Bomb)
- url: https://nvd.nist.gov/vuln/detail/cve-2024-47874
  title: CVE-2024-47874 — Starlette multipart form field unbounded buffering DoS
- url: https://github.com/encode/starlette/pull/3151
  title: Starlette PR#3151 — max_body_size and max_upload_size parameters
- url: https://github.com/encode/starlette/issues/2155
  title: Starlette issue #2155 — Content-Length is attacker-controlled, must count bytes
- url: https://github.com/pavelzbornik/whisperX-FastAPI/commit/ee91f70aa250d5419ace12619d8e4c64d273292d
  title: WhisperX-FastAPI — MAX_CONCURRENT_GPU_TASKS semaphore (semaphore=1 default)
- url: https://github.com/Artasov/fast-fast-whisper
  title: fast-fast-whisper — WHISPER_MAX_CONCURRENT_TRANSCRIPTIONS default 1
- url: https://docs.python.org/3/library/hmac.html
  title: Python docs — hmac.compare_digest for timing-safe token comparison
- url: https://docs.ollama.com/api/authentication
  title: Ollama authentication docs — no auth required for localhost
- url: https://nvd.nist.gov/vuln/detail/CVE-2025-14369
  title: CVE-2025-14369 — dr_flac integer overflow from FLAC metadata trusted fields
- url: https://github.com/mewkiz/flac/pull/77
  title: Go FLAC parser — unreasonable metadata size rejection

---

# Securing a Managed Localhost Sidecar HTTP Server in an Electron Shell

## Overview

This report addresses the security architecture of a **FastAPI/uvicorn sidecar server bound to `127.0.0.1`** that is spawned by an Electron desktop shell which loads a **hosted web app** (the renderer). The hosted renderer calls the loopback sidecar — the same topology as Figma's FigmaAgent, Anthropic's Claude Desktop MCP local connectors, and various Whisper/LLM inference servers. The threat model is explicitly cross-origin probing by other local processes and malicious web pages via DNS rebinding; it does NOT cover XSS in the renderer (any renderer JS with the token can call the sidecar).

Three concrete design decisions are resolved:

1. Whether the health/liveness endpoint should be authenticated or open.
2. Whether to use single-flight (semaphore=1) or a bounded pool for GPU inference concurrency.
3. Whether Origin enforcement should be strict (missing Origin = deny) or can be token-only.

A wave of CVEs filed in 2024–2025 against Ollama, the official MCP TypeScript and Python SDKs, Playwright MCP, and MCP Inspector all shared the same root cause: localhost services trusted the loopback address instead of validating the `Origin` and `Host` headers. The mitigations are now MUST-level mandates in the MCP specification itself.

---

## Direct Answers to the Three Design Decisions

### (a) Health endpoint — authenticate or leave open?

**Recommendation: leave a contentless liveness check OPEN (HTTP 200, empty body), but put any version/model/device detail behind the bearer token.**

Rationale: The liveness check (`GET /health` → `200 OK`, no body) can be hit by any process on the same machine regardless of authentication. Attempting to hide it provides no security benefit because a local attacker can simply try to connect to the port and observe success or failure directly. Leaking model name, device type (`mps` → Apple Silicon fingerprint), or version numbers in the unauthenticated response IS a meaningful information disclosure: it lets any local webpage or process confirm (a) the app is running, (b) the hardware class, and (c) the software version to target a known CVE. The distinction "unauthenticated liveness, authenticated detail" is well-established in real implementations: the `claude-local-bridge` project (github.com/suhteevah/claude-local-bridge) exposes `GET /health` as no-auth but gates all substantive endpoints behind a startup-generated bearer token. Ollama's `/` endpoint returns only the string `"Ollama is running"` — no model or device detail.

**Strongest supporting citation:** AgentSeal exploit report on figma-console-mcp (agentseal.org/mcp/figma-console-mcp/exploit-report) — the `CORS: *` health endpoint leaked model count and server version to any website, enabling targeted follow-on exploitation.

### (b) Concurrency — single-flight vs pool?

**Recommendation: semaphore=1 (single-flight) for the inference endpoint on a single-GPU/ANE device.**

Rationale: Running multiple Whisper inference jobs concurrently on a single MPS/ANE device does NOT shorten total wall-clock time — it saturates the accelerator, causes OOM, and can crash the process. This is empirically confirmed by the WhisperX-FastAPI server (MAX_CONCURRENT_GPU_TASKS default 1) and fast-fast-whisper (WHISPER_MAX_CONCURRENT_TRANSCRIPTIONS default 1, returns HTTP 429 when exceeded). Since the desktop-ASR use case is single-user, a request queue with semaphore=1 is both correct and simpler than a pool. Return HTTP 429 immediately when a job is already running, rather than blocking indefinitely (prevents connection exhaustion).

**Strongest supporting citation:** WhisperX-FastAPI commit ee91f70 — "When multiple requests arrive simultaneously, tasks now wait for a GPU slot instead of all running in parallel and exhausting GPU memory." (github.com/pavelzbornik/whisperX-FastAPI/commit/ee91f70aa250d5419ace12619d8e4c64d273292d)

### (c) Origin enforcement — strict (missing=deny) vs token-only?

**Recommendation: strict Origin validation is REQUIRED in addition to the bearer token. Missing or non-allowlisted Origin MUST return HTTP 403.**

Rationale: The bearer token alone does not protect against DNS rebinding. A rebinding attack keeps the Origin absent or forged, and because the renderer JS (hosted origin) holds the token, the browser will send the token as a header in the rebound fetch. Only the Origin and Host header validation prevents the browser from acting as a confused deputy. The "missing Origin → allow" footgun was the direct root cause of the MCP Inspector vulnerability fixed in PR#1161: "fail-open — when the Origin header is absent (i.e. undefined), the entire check is skipped." The MCP Streamable HTTP specification (all versions from 2025-03-26 onward, including 2025-06-18 and 2025-11-25) mandates: "Servers MUST validate the Origin header on all incoming connections to prevent DNS rebinding attacks. If the Origin header is present and invalid, servers MUST respond with HTTP 403 Forbidden." The word MUST is normative.

**Strongest supporting citation:** MCP specification 2025-11-25 §Streamable HTTP Security Warning, point 1 (modelcontextprotocol.io/specification/2025-11-25/basic/transports).

---

## Q1 — Renderer→Localhost-Sidecar Authentication

### What Real Implementations Do

**FigmaAgent** (Figma's font bridge, ports 127.0.0.1:44950/44951): Uses strict Origin allowlisting — "only allows connections from figma.com." No published per-launch token; Origin-only gatekeeping is the primary mechanism. The CORS preflight includes `Access-Control-Allow-Private-Network: true` to satisfy Chrome 94+ Local Network Access (LNA) requirements. There is no public disclosure of a bearer token scheme in FigmaAgent. The font API is read-only (enumerate/load fonts), so token-only would be a lower-risk choice here. Third-party reimplementations (figma-agent-linux, lib.rs/crates/figma-agent) replicate the same port and Origin restriction.

**AgentSeal exploit on figma-console-mcp** (a third-party Figma MCP bridge, NOT official FigmaAgent): The WebSocket health endpoint used `Access-Control-Allow-Origin: *` and the `verifyClient` passed requests with no Origin header (`!origin` = falsy = allow). Any local process or rebounded page connected unauthenticated. The exploit delivered full RCE via the MCP bridge. Root cause: `!origin` treated as trusted.

**Claude Desktop (MCP local connectors)**: Claude Desktop uses stdio transport for local MCP servers (spawns them as child processes), not HTTP transport. HTTP-based remote MCP servers accessed through Claude Desktop are expected to implement OAuth 2.1 + PKCE per the Claude connectors auth spec. The `claude-local-bridge` project (github.com/suhteevah/claude-local-bridge), an HTTP-based bridge for Claude, generates a **per-startup bearer token** at launch, never persists it, and gates all non-health endpoints behind it — the "token generated at startup" pattern matching ADR-0027's design.

**Ollama**: No authentication required for localhost access by explicit design (docs.ollama.com/api/authentication). Authentication is only required for cloud model access. Ollama was hit by CVE-2024-28224 (DNS rebinding, CVSS 8.8, NCC Group) because it bound to `127.0.0.1` but validated Host headers too permissively — `strings.HasSuffix(host, ".localhost")` accepted `evil.localhost`. The fix added strict exact matching for `localhost` and `127.0.0.1`. A secondary POC showed `.local` and `.internal` TLD suffixes were still accepted as of 2025; these are also attacker-controllable via DNS.

**LM Studio**: Unauthenticated by default for the localhost server; optional API token can be configured via the UI. The `/api/v0/models` endpoint has been used as a de-facto health check (not a dedicated `/health` endpoint). LM Studio returns HTTP 200 for unknown paths — a known bug filed as a security issue (lmstudio-ai/lmstudio-bug-tracker#1323) that causes reverse-proxy misrouting.

**MCP Inspector**: Used a `randomBytes(32).toString('hex')` session token at startup, plus an Origin validation middleware. PR#1161 fixed the fail-open behavior where `origin === undefined` → `next()`. After the fix: missing Origin → 403.

### Origin / Sec-Fetch-Site Header Validation as DNS-Rebinding Defense

The MCP specification (all versions 2025-03-26, 2025-06-18, 2025-11-25 at modelcontextprotocol.io/specification/) includes this normative text under "Streamable HTTP Transport — Security Warning":

> 1. Servers **MUST** validate the `Origin` header on all incoming connections to prevent DNS rebinding attacks.
> 2. When running locally, servers **SHOULD** bind only to localhost (127.0.0.1) rather than all network interfaces (0.0.0.0).
> 3. Servers **SHOULD** implement proper authentication for all connections.
>    Without these protections, attackers could use DNS rebinding to interact with local MCP servers from remote websites.

The spec explicitly states that if the Origin header is present and invalid, the server MUST return HTTP 403. This language was added in response to the 2025 exploit wave.

`Sec-Fetch-Site` is a newer "forbidden header" (browser-set, cannot be spoofed by scripts) and provides an additional defense layer. Browsers set `Sec-Fetch-Site: cross-site` on cross-origin requests; a sidecar can reject any request where `Sec-Fetch-Site` is present and not `same-origin` or `same-site`. However, `Sec-Fetch-Site` is NOT sent by non-browser clients (curl, malware scripts), so it is a defense-in-depth measure only, not a primary control.

### The "Missing/Null Origin → Deny" Footgun

This is the most important and widely misunderstood security pattern in localhost service development.

**What happens during DNS rebinding:** The attacker's page is loaded from `attacker.com`. After rebinding, the browser resolves `attacker.com` to `127.0.0.1`. Subsequent `fetch()` calls go to the loopback address. The browser sends `Origin: http://attacker.com`. The sidecar must reject this because `attacker.com` is not in the allowlist.

**The null/missing Origin footgun:** Non-browser clients (Python scripts, malware, `curl`, Postman, server-to-server calls) do NOT send an Origin header at all. A middleware that checks `if origin and origin not in allowlist: deny` passes requests with no Origin header (because `if None:` is falsy in Python). This was the exact bug in MCP Inspector (issue #574, PR #1161): "Before: Missing Origin → condition is false → request passes (fail-open). After: Missing Origin → !origin is true → request is rejected with 403 (fail-closed)."

**Recommended policy for a desktop ASR sidecar:**

- `Origin` header present, value matches `http://127.0.0.1:<port>` or `http://localhost:<port>` (exact match): allow, proceed to bearer token check.
- `Origin` header absent: return 403 immediately, before checking the bearer token.
- `Origin` header present but value does not match: return 403.
- `Origin: null`: return 403 (sandboxed iframe attack vector — see OWASP ASVS 3.5.2 discussion).
- Browser-originated requests also come with a `Host` header. Validate `Host` independently: must be `127.0.0.1:<port>` or `localhost:<port>`. A rebinding attack that slips past a permissive Origin check will still show the original attacker domain in `Host`.

**The complete defense stack:**

1. Bind only to `127.0.0.1`, never `0.0.0.0`.
2. Validate `Origin` against exact allowlist (not suffix-match); treat absent/null as 403.
3. Validate `Host` against exact allowlist (not suffix-match); treat mismatch as 403.
4. Require bearer token on all substantive endpoints.

Binding to `127.0.0.1` is necessary but NOT sufficient: DNS rebinding works through the browser's same-origin mechanism regardless of the IP the socket binds to. The browser sends the request to `127.0.0.1` while believing the Host is `attacker.com`. The OS delivers the packet because `127.0.0.1` is the loopback. Only header validation stops it.

### Per-Launch vs Static Tokens

The consensus pattern in 2025 real-world implementations is **per-launch (ephemeral) tokens**:

- `claude-local-bridge`: "One launch only. Regenerated next start. Never persisted." Token transport: `Authorization: Bearer ...` for fetch/SSE.
- MCP Inspector: `randomBytes(32).toString('hex')` at startup.
- desktop-shell ADR-0027 (papia-studio): 256-bit `crypto.randomBytes(32).toString('hex')` per launch, passed via Electron IPC `contextBridge.exposeInMainWorld`.
- `fast-fast-whisper`: accepts `WHISPER_MAX_CONCURRENT_TRANSCRIPTIONS` and per-request gate; security token is not in scope for a single-user local server (no auth at all in the default config), but the semaphore pattern is standard.

Static/long-lived tokens (as used by OpenPep: `APP_SECRET_KEY` in `.env`, same value embedded in frontend at build time) provide weaker security: the secret is static across launches and can be extracted from the installed binary or environment. Per-launch ephemeral tokens are strictly stronger for a desktop app where the Electron main process generates the token and delivers it to the renderer via IPC.

**Token delivery channel:** Electron `contextBridge` / IPC (not env var, not file) is the correct channel. The renderer cannot read Electron main-process memory; the IPC bridge is the only crossing point.

### Constant-Time Token Comparison

**Is `hmac.compare_digest` necessary for a 256-bit per-launch secret?** Yes, it should always be used, and Python's standard library itself recommends it for all secret comparisons.

The Python docs state: "When comparing the output of digest() to an externally supplied digest during a verification routine, it is recommended to use the compare_digest() function instead of the == operator to reduce the vulnerability to timing attacks." (docs.python.org/3/library/hmac.html).

For a 256-bit token (32 bytes of random hex = 64 hex chars), a practical timing attack requires many thousands of requests and sub-millisecond measurement precision over the loopback interface. Demonstrably feasible: a Google security researcher confirmed "localhost tests have a discernible difference based on whether the first byte is correct" (keyczar-discuss 2009). Modern implementations in security-conscious codebases (Django `constant_time_compare`, Flask `hmac.compare_digest`) always use constant-time comparison regardless of token length. The cost is zero (one function call). The failure mode of not using it is a practical oracle even for localhost.

Use `hmac.compare_digest(expected_token, provided_token)` in FastAPI middleware. For JavaScript/Node.js: `crypto.timingSafeEqual(Buffer.from(expected), Buffer.from(provided))`.

### DNS Rebinding Specifics: Host Header + Binding

**Why `127.0.0.1` binding is not sufficient:** The OS allows any process to connect to `127.0.0.1`. A browser executing JavaScript from a rebounded domain sends the HTTP request to `127.0.0.1` (because the DNS rebind pointed the attacker domain there), but sets `Host: attacker.com`. The TCP connection arrives at the loopback service. Without Host header validation, the service processes the request.

**Host header validation:** Must use exact-match allowlist: `["127.0.0.1:<port>", "localhost:<port>"]`. Do NOT use suffix matching (`.localhost`, `.local`, `.internal` are all attacker-controllable — the Ollama secondary POC showed that `evil.localhost` passes a `HasSuffix(".localhost")` check).

**Defense-in-depth layering (strongest to weakest):**

1. Per-launch bearer token (primary gate against all unauthorized access).
2. Origin header exact-allowlist validation with missing=deny.
3. Host header exact-allowlist validation.
4. Sec-Fetch-Site: cross-site rejection (browser only, not a primary gate).
5. 127.0.0.1 binding (reduces external network exposure, does not prevent loopback attacks).

---

## Q2 — Health/Liveness Endpoint Exposure on a Loopback Service

### Best Practice: Unauthenticated 200, No Body

The optimal design for a localhost-bound sidecar where the Electron shell (parent process) needs to know the sidecar is ready:

```
GET /health → 200 OK, body: {}  (or just 200 with no body)
GET /health/ready → 401 or 403 without bearer token → body contains detailed status
```

This pattern matches how `claude-local-bridge` handles it: `GET /health` is listed as "No auth required" while all other endpoints require the bearer token.

The Kubernetes-style probe design (unauthenticated by design) is inapplicable to the desktop loopback case for a key reason: in Kubernetes, the kubelet probes from within the cluster network, which already has controlled access. In the desktop case, the "network" is the entire loopback interface accessible to every local process and (via DNS rebinding) every browser tab. The threat model differs fundamentally.

### Information Disclosure Tradeoff

Leaking the following in an unauthenticated response:

- Model name (e.g., `mlx-community/whisper-large-v3-mlx`) → identifies the app, confirms ASR capability
- Device (`mps`) → fingerprints Apple Silicon, rules out virtualization
- Version string → enables targeting of known CVEs

These are meaningful disclosures. The model name + `mps` device is sufficient to identify the host as a papia-studio desktop running on Apple Silicon with a specific Whisper model. This is usable for targeted phishing ("we detected your Whisper installation...") and CVE targeting.

**What real implementations expose unauthenticated:**

- Ollama `GET /` → returns only the string `"Ollama is running"`, no model/device info.
- Ollama `GET /api/version` → returns version string unauthenticated (observable on any local machine with Ollama running). This is a deliberate trade-off: Ollama has no authentication on localhost at all.
- LM Studio `GET /lmstudio-greeting` → used as a health check internally, not publicly documented.
- WhisperX-FastAPI: exposes `MAX_CONCURRENT_GPU_TASKS` setting in `/health/ready` — but that endpoint is intended for the supervisor process, not anonymous web pages.

**Recommendation for the desktop-ASR sidecar:**

- `GET /health` → `{"status": "ok"}`, no version, no model name, no device. No auth required.
- `GET /health/ready` (or embedded in a status field) → full detail, requires bearer token.

The Electron shell can use the unauthenticated `/health` for liveness (does the process respond?) and the authenticated `/health/ready` for readiness (is the model loaded?). No external web page benefits from the liveness signal enough to justify adding model/device detail.

---

## Q3 — Concurrency and Resource-Exhaustion Limits

### CPU/GPU-Bound Inference: Single-Flight vs Pool

**For a single-GPU or single-MPS/ANE device, semaphore=1 (single-flight) is the correct default.** This is the documented behavior of every production Whisper FastAPI server surveyed:

- **WhisperX-FastAPI** (pavelzbornik/whisperX-FastAPI commit ee91f70): `MAX_CONCURRENT_GPU_TASKS = 1` default. Uses `threading.Semaphore(max_tasks)` with a singleton via `@lru_cache`. Tasks wait for a GPU slot with status `queued → processing → completed/failed`. "When multiple requests arrive simultaneously, tasks now wait for a GPU slot instead of all running in parallel and exhausting GPU memory."

- **fast-fast-whisper** (Artasov/fast-fast-whisper): `WHISPER_MAX_CONCURRENT_TRANSCRIPTIONS` default `1`. Returns HTTP 429 when exceeded, not a queue. "By default the server processes only one transcription at a time to avoid GPU overload."

- **Fast-Powerful-Whisper-AI** (Evil0ctal): `MAX_CONCURRENT_TASKS: int = 1` for single-GPU setups. "Running multiple tasks on a single GPU cannot shorten the task time." Multi-GPU setups can use > 1.

The desktop-ASR case (single-user, single Apple Silicon MPS/ANE) has no benefit from a pool larger than 1. Return HTTP 429 immediately when inference is already running; do not queue indefinitely (a malicious or buggy client could hold the semaphore via a large audio upload while other legitimate calls pile up).

For a FastAPI implementation with asyncio:

```python
import asyncio
_inference_semaphore = asyncio.Semaphore(1)

async def transcribe_endpoint(...):
    if _inference_semaphore.locked():
        raise HTTPException(status_code=429, detail="Inference already in progress")
    async with _inference_semaphore:
        result = await anyio.to_thread.run_sync(_blocking_whisper_transcribe, tmp_path)
    return result
```

Note: the Whisper model call is blocking (CPU/GPU-bound), so it must be offloaded via `anyio.to_thread.run_sync` or `asyncio.to_thread.run_in_executor` to avoid blocking the event loop.

### Upload Size Caps: Content-Length is Not a Security Boundary

The definitive statement from Starlette issue #2155 (github.com/encode/starlette/issues/2155):

> "A safeguard to prevent OOMs or other resource exhaustion attacks should never depend on a client specified header or undefined server behavior. The only reliable way to enforce such a limit is to count received bytes."

`Content-Length` is attacker-controlled. An attacker can send `Content-Length: 1000` in the header but stream indefinitely, or can omit the header entirely (chunked transfer encoding). Only a streaming byte counter that reads from the actual socket and aborts when the counter exceeds `MAX_UPLOAD_BYTES` is reliable.

**CVE-2024-47874** (Starlette, CVSS unbounded DoS): Prior to Starlette 0.40.0, multipart form fields without a `filename` were buffered as text with no size limit. This allowed arbitrary large form fields to exhaust memory. Fixed in 0.40.0.

**Current Starlette mechanism (PR#3151, tiangolo, Feb 2026):** `max_body_size` and `max_upload_size` parameters on `Starlette`, `Router`, `Route`, `Mount`. `max_upload_size` is enforced inside `MultiPartParser` by tracking total file data written. `max_body_size` applies to in-memory JSON/text body, not files (which are streamed to `SpooledTemporaryFile`). This is the correct architecture: reject the upload mid-stream, not after buffering.

For a FastAPI endpoint receiving audio uploads, the recommended pattern (pending Starlette 0.40+ or the PR#3151 merge):

```python
MAX_AUDIO_BYTES = 100 * 1024 * 1024  # 100 MB raw cap

async def read_limited(upload: UploadFile) -> bytes:
    total = 0
    chunks = []
    async for chunk in upload:
        total += len(chunk)
        if total > MAX_AUDIO_BYTES:
            raise HTTPException(413, "Upload exceeds maximum size")
        chunks.append(chunk)
    return b"".join(chunks)
```

Do NOT use `await upload.read()` without first checking `Content-Length` as a soft pre-check (can reject obviously oversized claims early) followed by a byte counter as the actual gate.

### Decompression/Duration Bomb for Audio

A compressed audio file (FLAC, Opus, OGG Vorbis) can have a compressed size of kilobytes while decoding to hours of PCM. This is a specialization of CWE-409 "Improper Handling of Highly Compressed Data (Data Amplification)." Unlike the ZIP bomb (which amplifies to large byte counts), audio decompression bombs amplify to large decode durations and PCM buffer sizes.

**CVE-2025-14369** (dr_flac): The FLAC decoder trusted the `totalPCMFrameCount` field from file metadata without bounds checking. A crafted file with `totalPCMFrameCount` set to `UINT64_MAX` caused integer overflow during buffer size calculation, allocating a tiny buffer while the decode loop tried to fill a huge one. Root cause: trusting metadata-declared sizes before validation.

**The fix pattern (from the Go FLAC parser PR#77 and the CVE-2025-14369 fix):**

- Reject files where metadata-declared block sizes or frame counts exceed a hard maximum threshold before allocation.
- Do NOT trust `totalPCMFrameCount`, `duration` fields, or `seek table` entries at face value.
- Validate the decoded sample count in a wide type (uint64) before storing in int fields.

**Practical defense for a Whisper ASR sidecar:**

1. Cap the **compressed file size** at the byte counter level (above). Whisper large-v3 processes audio in 30-second chunks; a typical 30-minute interview at decent audio quality is under 200 MB compressed.
2. After writing to a temp file, use `librosa.get_duration(path=tmp_path)` or `soundfile.info(tmp_path).duration` to check decoded duration BEFORE feeding to Whisper. Reject if `duration > MAX_AUDIO_SECONDS`. This reads only the container header (not fully decoding), fast and safe.
3. Alternatively, use `ffprobe` with a duration limit: `ffprobe -v quiet -show_entries format=duration -of csv=p=0 -t <MAX_DURATION_SECONDS> <file>`. If the declared duration exceeds the limit, reject.
4. Bound Whisper's own processing: mlx-whisper accepts a `clip_timestamps` parameter; faster-whisper will naturally process only the portions you request. But the decoder-level bomb must be caught BEFORE Whisper attempts to read the full file.

**Why content-type sniffing is not a security boundary (OWASP):**
The OWASP File Upload Cheat Sheet states explicitly: "The Content-Type for uploaded files is provided by the user, and as such cannot be trusted, as it is trivial to spoof. Although it should not be relied upon for security, it provides a quick check to prevent users from unintentionally uploading files with the incorrect type."

The OWASP Unrestricted File Upload guide documents the bypass pattern directly: set `Content-Type: audio/wav` in the multipart part header, upload a disguised file. The server accepts it because it only checks the declared MIME type. Real validation must examine the actual bytes (magic number / file signature), not the declared type.

For audio uploads: check that the first bytes match expected audio magic numbers (e.g., `RIFF....WAVE` for WAV, `fLaC` for FLAC, `OggS` for Ogg, `ID3` / `0xFF 0xFB` for MP3). This cannot be bypassed by changing `Content-Type`. Still cap the decoded duration as a second layer.

**The OWASP ASVS v5 (5.2.1):** "Verify that the application will only accept files of a size which it can process without causing a loss of performance or a denial of service attack." This means SIZE is a first-class security requirement, not just a UX nicety.

---

## Patterns and Best Practices Summary

### Complete Middleware Stack for a Desktop-ASR FastAPI Sidecar

```python
import hmac
import asyncio
from fastapi import FastAPI, Request, HTTPException, UploadFile
from fastapi.responses import JSONResponse

# --- Configuration ---
ALLOWED_ORIGINS = {
    f"http://127.0.0.1:{SIDECAR_PORT}",
    f"http://localhost:{SIDECAR_PORT}",
    # Add the hosted app's origin if it calls the sidecar directly:
    # "https://your-hosted-app.example.com",
}
ALLOWED_HOSTS = {f"127.0.0.1:{SIDECAR_PORT}", f"localhost:{SIDECAR_PORT}"}
LAUNCH_TOKEN: str  # generated at startup via secrets.token_hex(32)
MAX_AUDIO_BYTES = 100 * 1024 * 1024  # 100 MB
MAX_AUDIO_SECONDS = 3600  # 1 hour
_inference_semaphore = asyncio.Semaphore(1)

# --- Origin + Host validation middleware ---
@app.middleware("http")
async def security_middleware(request: Request, call_next):
    # Health endpoint: no auth, no body, no detail
    if request.url.path == "/health" and request.method == "GET":
        return await call_next(request)

    # Origin validation (DNS rebinding defense)
    origin = request.headers.get("origin")
    if not origin or origin not in ALLOWED_ORIGINS:
        return JSONResponse({"error": "Forbidden"}, status_code=403)

    # Host validation (defense-in-depth)
    host = request.headers.get("host", "")
    if host not in ALLOWED_HOSTS:
        return JSONResponse({"error": "Forbidden"}, status_code=403)

    # Bearer token validation (constant-time)
    auth = request.headers.get("authorization", "")
    if not auth.startswith("Bearer "):
        return JSONResponse({"error": "Unauthorized"}, status_code=401)
    provided_token = auth.removeprefix("Bearer ")
    if not hmac.compare_digest(LAUNCH_TOKEN, provided_token):
        return JSONResponse({"error": "Unauthorized"}, status_code=401)

    return await call_next(request)

# --- Unauthenticated health endpoint ---
@app.get("/health")
async def health():
    return {"status": "ok"}  # No version, no model name, no device info

# --- Inference endpoint with semaphore + upload cap + duration check ---
@app.post("/transcribe")
async def transcribe(audio: UploadFile):
    # 1. Byte-count cap (not Content-Length — attacker controlled)
    total = 0
    chunks = []
    async for chunk in audio:
        total += len(chunk)
        if total > MAX_AUDIO_BYTES:
            raise HTTPException(413, "Upload too large")
        chunks.append(chunk)
    audio_bytes = b"".join(chunks)

    # 2. Magic byte check (not Content-Type — attacker controlled)
    if not is_audio_magic(audio_bytes[:16]):
        raise HTTPException(415, "Unsupported media type")

    # 3. Single-flight semaphore
    if _inference_semaphore.locked():
        raise HTTPException(429, "Inference in progress")

    async with _inference_semaphore:
        # 4. Duration check before full decode (use soundfile or ffprobe)
        duration = await check_audio_duration(audio_bytes)
        if duration > MAX_AUDIO_SECONDS:
            raise HTTPException(413, "Audio too long")
        # 5. Run blocking inference in thread pool
        result = await anyio.to_thread.run_sync(_whisper_transcribe, audio_bytes)

    return {"text": result}
```

---

## Trade-offs and Considerations

### Token-Only vs Token + Origin

Token-only (no Origin validation) leaves DNS rebinding viable: the attacker causes the renderer's browser (which holds the token) to issue a `fetch()` to the sidecar from a rebounded domain. The browser sends the `Authorization: Bearer <token>` header. The sidecar sees a valid token and processes the request. This is the attack vector the MCP spec and Ollama CVE-2024-28224 explicitly document.

Adding Origin validation means legitimate non-browser callers (e.g., test scripts, `curl`) cannot call the sidecar without either (a) adding the `Origin` header explicitly or (b) being whitelisted. For a desktop app where the only legitimate caller is the Electron-hosted renderer, this trade-off is highly favorable. Non-browser callers that need to test the sidecar can be instructed to send `Origin: http://127.0.0.1:<port>`.

### Origin Allowlist Maintenance (Hosted App)

The tricky case is a **hosted web app** (not `localhost`) that calls the loopback sidecar. The Electron shell loads `https://your-app.example.com`. The renderer's Origin will be `https://your-app.example.com`, not `http://localhost`. The allowlist must include both `http://127.0.0.1:<port>` (for local dev/test) AND `https://your-app.example.com` (for the hosted renderer). This is well-established: Stripe's CORS setup uses `endsWith('stripe.com')` exactly for this purpose (github.blog/security/application-security/localhost-dangers-cors-and-dns-rebinding). Use exact match, not suffix match.

### Null Origin Special Case

`Origin: null` is sent by browsers from sandboxed iframes (`<iframe sandbox>`). Accepting `null` as a valid origin enables a sandboxed-iframe CSRF bypass (OWASP ASVS 3.5.2). The allowlist must NOT include `"null"` as a valid string. The check `origin not in ALLOWED_ORIGINS` handles this correctly as long as `"null"` is not in the set.

### Audio Decode Bomb: ffprobe vs Librosa

`ffprobe -show_entries format=duration` reads only the container metadata, which is very fast but can be spoofed (a malicious file can lie about its declared duration). The real protection is to pass the audio through a bounded decoder (e.g., `soundfile.read(path, stop=MAX_SAMPLES, always_2d=True)`) which physically reads at most `MAX_SAMPLES` samples. Whisper itself processes 30-second chunks; any audio beyond 30 seconds simply generates more chunks. The real risk is not Whisper transcription time (it handles long audio well) but the initial loading step that reads the file into memory or to disk.

---

## Confidence and Gaps

### High Confidence (multiple primary sources)

- MCP spec MUST language on Origin validation: confirmed from three spec versions (2025-03-26, 2025-06-18, 2025-11-25) at modelcontextprotocol.io.
- CVE-2025-66414 and CVE-2025-66416 (MCP SDK DNS rebinding): confirmed from NVD, OSV, SentinelOne, and VulnerableMCP.
- CVE-2024-28224 (Ollama DNS rebinding): confirmed from NCC Group advisory, GitHub advisory database.
- Missing Origin → deny pattern: confirmed from MCP Inspector PR#1161 (explicit code change) and AgentSeal exploit.
- Single-flight semaphore for Whisper: confirmed from WhisperX-FastAPI and fast-fast-whisper, both with DEFAULT=1 and explicit rationale.
- Content-Length not a security boundary: confirmed from Starlette issue #2155 (quote from maintainer) and CVE-2024-47874.
- OWASP Content-Type not trusted: confirmed from OWASP File Upload Cheat Sheet.
- `hmac.compare_digest` as the norm: confirmed from Python stdlib docs and multiple security references.

### Medium Confidence (inferred or partially documented)

- **FigmaAgent internals**: Figma's official help doc says "only allows connections from figma.com" (Origin allowlist). Port numbers (44950, 44951) are confirmed by third-party reimplementations. Whether FigmaAgent also uses a per-launch token is NOT publicly disclosed — the Origin-only mechanism is all that is documented. The CORS `Access-Control-Allow-Private-Network: true` pattern is documented in the community reimplementation (lib.rs/crates/figma-agent), likely reflecting the official implementation's behavior.
- **Claude Desktop's local MCP handling**: Claude Desktop uses stdio for local servers (child process), not HTTP. The claude-local-bridge project patterns (per-launch token) are community conventions, not official Anthropic internal implementation details.
- **Ollama overly permissive TLD bypass**: The `.localhost` / `.local` / `.internal` suffix bug was documented by a POC researcher on HuggingFace (ryansecuritytest-fanpierlabs). Whether this remains present in the current Ollama release is unverified.

### Low Confidence / Not Verified

- **LM Studio health endpoint**: LM Studio uses `/lmstudio-greeting` as an internal health check (per community reports) but this is undocumented. The `/api/v0/models` endpoint has been used as a de-facto liveness probe.
- **Sec-Fetch-Site enforcement in practice**: While the header is standardized and browser-enforced, no production sidecar was found to use it as a primary security gate — only Origin and Host validation are the documented norms.
- **Audio decode bomb: ffprobe duration spoofing**: The claim that `ffprobe` can be fooled by a crafted duration field is theoretically grounded (CVE-2025-14369 shows metadata fields are trusted by decoders) but the specific ffprobe behavior for declared-duration spoofing in container headers was not confirmed with a CVE.
- **Figma MCP console (agentseal.org)**: The AgentSeal report is not a CVE; it's a third-party exploit writeup for a third-party tool (`figma-console-mcp`, not Figma's own FigmaAgent). The security issues described are real and well-documented but the tool is not officially maintained by Figma.

---

## References

1. MCP Spec 2025-11-25 — Streamable HTTP Security Warning: https://modelcontextprotocol.io/specification/2025-11-25/basic/transports
2. CVE-2025-66414 (MCP TypeScript SDK DNS rebinding): https://osv.dev/vulnerability/GHSA-w48q-cv73-mx4w
3. CVE-2025-66416 (MCP Python SDK DNS rebinding): https://nvd.nist.gov/vuln/detail/CVE-2025-66416
4. VulnerableMCP — CVE-2025-66414/66416 analysis: https://vulnerablemcp.info/vuln/cve-2025-66414-66416-dns-rebinding-mcp-sdks.html
5. Rafter — MCP DNS Rebinding deep-dive: https://rafter.so/blog/mcp-dns-rebinding-localhost
6. NCC Group — Ollama CVE-2024-28224: https://www.nccgroup.com/research/technical-advisory-ollama-dns-rebinding-attack-cve-2024-28224/
7. Ollama overly permissive TLD bypass POC: https://huggingface.co/ryansecuritytest-fanpierlabs/ollama-dns-rebinding-poc/blob/main/03-ollama-dns-rebinding-host-bypass.md
8. Playwright MCP GHSA-8rgw-6xp9-2fg3: https://github.com/JLLeitschuh/security-research/security/advisories/GHSA-8rgw-6xp9-2fg3
9. MCP Inspector PR#1161 — fail-closed Origin: https://github.com/modelcontextprotocol/inspector/pull/1161
10. GitHub Blog — Localhost CORS and DNS rebinding (April 2025): https://github.blog/security/application-security/localhost-dangers-cors-and-dns-rebinding/
11. GitHub Blog — DNS rebinding explained (June 2025): https://github.blog/security/application-security/dns-rebinding-attacks-explained-the-lookup-is-coming-from-inside-the-house/
12. AgentSeal — figma-console-mcp exploit: https://agentseal.org/mcp/figma-console-mcp/exploit-report
13. Figma Help — FigmaAgent: https://help.figma.com/hc/en-us/articles/5601429983767-Guide-to-the-Figma-desktop-app
14. MCP Inspector origin fix commit: https://github.com/christian-posta/mcp-inspector/commit/15ecb59a965d0de66358af22c8f2d33e88e0b1bd
15. CVE-2025-6514 — mcp-remote command injection: https://nvd.nist.gov/vuln/detail/CVE-2025-6514
16. CVE-2025-54135 — CurXecute (Cursor RCE): https://github.com/cursor/cursor/security/advisories/GHSA-4cxx-hrm3-49rm
17. WhisperX-FastAPI MAX_CONCURRENT_GPU_TASKS: https://github.com/pavelzbornik/whisperX-FastAPI/commit/ee91f70aa250d5419ace12619d8e4c64d273292d
18. fast-fast-whisper concurrency guard: https://github.com/Artasov/fast-fast-whisper
19. Starlette CVE-2024-47874 (multipart DoS): https://nvd.nist.gov/vuln/detail/cve-2024-47874
20. Starlette issue #2155 — count received bytes: https://github.com/encode/starlette/issues/2155
21. Starlette PR#3151 — max_body_size/max_upload_size: https://github.com/encode/starlette/pull/3151
22. OWASP File Upload Cheat Sheet: https://cheatsheetseries.owasp.org/cheatsheets/File_Upload_Cheat_Sheet.html
23. OWASP Unrestricted File Upload: https://owasp.org/www-community/vulnerabilities/Unrestricted_File_Upload
24. CWE-409 Decompression Bomb: https://cwe.mitre.org/data/definitions/409
25. CVE-2025-14369 — dr_flac integer overflow: https://www.sentinelone.com/vulnerability-database/cve-2025-14369/
26. Go FLAC parser metadata bomb fix: https://github.com/mewkiz/flac/pull/77
27. Python hmac.compare_digest docs: https://docs.python.org/3/library/hmac.html
28. Ollama authentication docs: https://docs.ollama.com/api/authentication
29. claude-local-bridge (per-launch token pattern): https://github.com/suhteevah/claude-local-bridge
30. OWASP ASVS v5 File Handling — 5.2.1: https://asvs.dev/v5.0.0/V5-File-Handling/

<!-- AUTO-GENERATED: End -->

<!-- TEAM-NOTES: Start -->

## Team Context

_Add project-specific notes, implementation references, and team knowledge here._

<!-- TEAM-NOTES: End -->
